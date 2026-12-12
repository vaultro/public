// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import "../interfaces/IVaultroJackpot.sol";
import "../interfaces/IVaultroSettler.sol";

/**
 * @title VaultroJackpot
 * @author Vaultro Labs
 * @notice Jackpot implementation preserving Vaultro's public product ABI behind a proxy.
 */
contract VaultroJackpot is
    Initializable,
    IVaultroJackpot,
    Ownable2StepUpgradeable,
    ReentrancyGuardTransient,
    PausableUpgradeable
{
    uint256 public constant TICKET_SIZE = 6;
    uint256 public constant MAX_TICKET_NUMBERS = 10;
    uint256 public constant MAX_NUMBER = 30;
    uint256 public constant DRAW_FINALIZE_MAX_DELAY_BLOCKS = 256;
    /// @notice Number of consecutive future blocks mixed into the draw seed.
    uint8 public constant DRAW_ENTROPY_BLOCKS = 8;

    uint256 public currentRoundId;
    mapping(uint256 => RoundInfo) public rounds;
    bool public isRoundLocked;
    uint256 public targetBlock;
    uint256 public lockedUsdValue;
    bytes32 public drawCommitHash;
    mapping(uint256 => mapping(address => mapping(uint8 => uint256))) public tierPrizes;
    address public vaultroSettler;
    address private _activeUser;
    uint256 public poolNative;
    mapping(address => uint256) public poolToken;
    mapping(address => bool) private _acceptedPaymentToken;
    address[] private _acceptedPaymentTokensList;
    mapping(address => bool) private _acceptedPaymentTokenListed;
    address[] public supportedTokens;
    mapping(address => bool) private _isTokenRegistered;
    mapping(uint256 => mapping(address => RoundTokenStats)) private _roundTokenStats;
    mapping(uint256 => address[]) private _roundTokens;
    mapping(uint256 => mapping(address => bool)) private _roundTokenRecorded;
    mapping(uint256 => uint8[]) public winningNumbers;
    mapping(uint256 => mapping(address => uint8[][])) private _userTickets;
    mapping(uint256 => Ticket[]) private _roundTickets;
    address public vaultroExecutor;
    mapping(uint256 => mapping(address => mapping(address => uint256))) public claimable;
    mapping(address => uint256) public claimableReserve;
    mapping(address => uint256) public minTicketAmount;
    /// @notice Draw salt published by `PauseDraw` at commit time and reused by `DrawPay`.
    bytes32 public drawSalt;
    /// @notice Emergency guardian allowed to pause jackpot operations but never to unpause or move funds.
    address public guardian;

    /// @notice Aggregated per-winner quota buckets used during round settlement.
    struct WinnerBuckets {
        address[] winners;
        uint256[] quotasMatch6;
        uint256[] quotasMatch5;
        uint256[] quotasMatch4;
        uint256 uniqueCount;
        uint256 count6;
        uint256 count5;
        uint256 count4;
    }

    /// @notice Reverts when the caller is not authorized for the requested operation.
    error Unauthorized();
    /// @notice Reverts when a supplied address is invalid (typically the zero address).
    error InvalidAddress();
    /// @notice Reverts when a supplied amount does not match the active intent.
    error InvalidAmount();
    /// @notice Reverts when the contract or draw is in an invalid state for the operation.
    error InvalidState();
    /// @notice Reverts when a payment token has not been accepted for jackpot flows.
    error UnsupportedPaymentToken();
    /// @notice Reverts when an inner batched call fails without a revert reason.
    error ExecutionFailed();
    /// @notice Reverts when the caller is not the configured Settler proxy.
    error OnlySettler();
    /// @notice Reverts when trying to buy a ticket while the round is locked.
    error RoundLocked();
    /// @notice Reverts when the current round is already locked for drawing.
    error AlreadyLocked();
    /// @notice Reverts when no tickets were purchased in the round being locked.
    error NoTickets();
    /// @notice Reverts when a ticket has an invalid number of picked numbers.
    error InvalidTicketSize();
    /// @notice Reverts when a picked number is outside the allowed range.
    error NumberOutOfRange();
    /// @notice Reverts when a ticket contains duplicate numbers.
    error DuplicateNumber();
    /// @notice Reverts when the draw is not locked.
    error NotLocked();
    /// @notice Reverts when a provided salt is zero or does not match the committed hash.
    error InvalidSalt();
    /// @notice Reverts when finalization is attempted before the entropy window closes.
    error WaitForTargetBlock();
    /// @notice Reverts when the blockhash finalization window has expired.
    error BlockhashExpired();
    /// @notice Reverts when an expired draw is reset before the deadline.
    error DrawResetTooEarly();
    /// @notice Reverts when one of the entropy block hashes is unavailable.
    error InvalidBlockhash();
    /// @notice Reverts when a native prize payout fails.
    error NativePayoutFailed();
    /// @notice Reverts when a native rescue transfer fails.
    error TransferFailed();
    /// @notice Reverts when the contract lacks ERC20 backing for a pool update.
    error InsufficientPoolBacking();
    /// @notice Reverts when a ticket payment is below the configured minimum.
    error BelowMinimumTicketAmount();
    /// @notice Reverts when the caller has no claimable prize for the round and token.
    error NoClaimablePrize();

    modifier onlySettler() {
        if (msg.sender != vaultroSettler) revert OnlySettler();
        _;
    }

    modifier onlySelf() {
        if (msg.sender != address(this)) revert Unauthorized();
        _;
    }

    modifier onlyExecutor() {
        if (msg.sender != vaultroExecutor) revert Unauthorized();
        _;
    }

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /**
     * @notice Initializes the jackpot proxy state.
     * @param initialOwner Initial owner allowed to administer jackpot settings and draws.
     * @param settler_ Settler proxy allowed to enter the branded jackpot gateway.
     */
    function initialize(address initialOwner, address settler_) external initializer {
        if (initialOwner == address(0) || settler_ == address(0)) revert InvalidAddress();
        __Ownable_init(initialOwner);
        __Ownable2Step_init();
        __Pausable_init();
        vaultroSettler = settler_;
        vaultroExecutor = initialOwner;
        currentRoundId = 1;
        emit JackpotInitialized(vaultroExecutor, currentRoundId);
    }

    function _getUser() internal view returns (address) {
        address activeUser = _activeUser;
        return activeUser == address(0) ? msg.sender : activeUser;
    }

    /**
     * @notice Updates the Settler allowed to invoke jackpot batched product entrypoints.
     * @param newSettler New Settler proxy address.
     */
    function setSettler(address newSettler) external onlyOwner {
        if (newSettler == address(0)) revert InvalidAddress();
        emit SettlerUpdated(vaultroSettler, newSettler);
        vaultroSettler = newSettler;
    }

    /**
     * @notice Updates the delegated executor that can run automated draw operations.
     * @param newExecutor New executor wallet.
     */
    function setExecutor(address newExecutor) external onlyOwner {
        if (newExecutor == address(0)) revert InvalidAddress();
        emit ExecutorUpdated(vaultroExecutor, newExecutor);
        vaultroExecutor = newExecutor;
    }

    /**
     * @notice Updates the emergency guardian allowed to pause jackpot operations.
     * @dev The guardian cannot unpause, move funds or change any setting.
     * @param newGuardian New guardian wallet.
     */
    function setGuardian(address newGuardian) external onlyOwner {
        if (newGuardian == address(0)) revert InvalidAddress();
        emit GuardianUpdated(guardian, newGuardian);
        guardian = newGuardian;
    }

    /**
     * @notice Pauses mutable jackpot operations. Callable by the owner or the emergency guardian.
     */
    function pause() external {
        if (msg.sender != owner() && msg.sender != guardian) revert Unauthorized();
        _pause();
    }

    /**
     * @notice Unpauses mutable jackpot operations.
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    /**
     * @notice Sets the minimum payment amount accepted for one ticket token.
     * @dev Use address(0) for the native coin.
     * @param token Payment token address.
     * @param minAmount Minimum amount required by `buyTicket`/`buyTicketERC20`.
     */
    function setMinTicketAmount(address token, uint256 minAmount) external onlyOwner {
        minTicketAmount[token] = minAmount;
        emit MinTicketAmountUpdated(token, minAmount);
    }

    /**
     * @notice Enables or disables one ERC-20 payment token for ticket purchases and sponsorship.
     * @param token ERC-20 token address.
     * @param enabled New acceptance status.
     */
    function setAcceptedPaymentToken(address token, bool enabled) external onlyOwner {
        _setAcceptedPaymentToken(token, enabled);
    }

    /**
     * @notice Enables or disables multiple ERC-20 payment tokens for jackpot flows.
     * @param tokens ERC-20 token list.
     * @param enabled New acceptance status applied to every token.
     */
    function setAcceptedPaymentTokensBatch(address[] calldata tokens, bool enabled) external onlyOwner {
        for (uint256 i = 0; i < tokens.length;) {
            _setAcceptedPaymentToken(tokens[i], enabled);
            unchecked {
                ++i;
            }
        }
    }

    function _setAcceptedPaymentToken(address token, bool enabled) internal {
        if (token == address(0)) revert InvalidAddress();
        _acceptedPaymentToken[token] = enabled;
        if (enabled && !_acceptedPaymentTokenListed[token]) {
            _acceptedPaymentTokenListed[token] = true;
            _acceptedPaymentTokensList.push(token);
        }
        emit AcceptedPaymentTokenUpdated(token, enabled);
    }

    function _registerSupportedToken(address token) internal {
        if (!_isTokenRegistered[token]) {
            _isTokenRegistered[token] = true;
            supportedTokens.push(token);
        }
    }

    /**
     * @notice Explorer-labeled jackpot batch entrypoint restricted to Settler.
     * @param user Explicit intent owner.
     * @param data Self-call payload list executed atomically against this contract.
     * @return results Return payload list for each inner call.
     */
    function vaultroJackpot(address user, bytes[] calldata data) external payable onlySettler whenNotPaused returns (bytes[] memory results) {
        if (user == address(0) || user != IVaultroSettler(vaultroSettler).activeIntentUser()) revert Unauthorized();
        emit VaultroAction(user, "Jackpot", data.length);
        return _multicall(user, data);
    }

    /**
     * @notice Dispatches a batch of self-calls on behalf of the active intent user.
     * @param user Explicit intent owner propagated to each inner call.
     * @param data Self-call payload list executed atomically against this contract.
     * @return results Return payload list for each inner call.
     */
    function _multicall(address user, bytes[] calldata data) internal returns (bytes[] memory results) {
        if (user == address(0) || user != IVaultroSettler(vaultroSettler).activeIntentUser()) revert Unauthorized();
        results = new bytes[](data.length);
        _activeUser = user;

        uint256 valuePerCall = data.length > 0 ? msg.value / data.length : 0;
        uint256 valueRemainder = data.length > 0 ? msg.value % data.length : 0;

        for (uint256 i = 0; i < data.length;) {
            bool success;
            bytes memory result;
            uint256 callValue = valuePerCall + (i == data.length - 1 ? valueRemainder : 0);
            (success, result) = address(this).call{value: callValue}(data[i]);

            if (!success) {
                if (result.length > 0) {
                    assembly {
                        revert(add(32, result), mload(result))
                    }
                } else {
                    revert ExecutionFailed();
                }
            }
            results[i] = result;
            unchecked {
                ++i;
            }
        }
        _activeUser = address(0);
        return results;
    }

    /**
     * @notice Buys a native-funded jackpot ticket for the current round.
     * @param numbers Unique chosen numbers with size between 6 and 10.
     */
    function buyTicket(uint8[] calldata numbers) external payable override onlySelf whenNotPaused nonReentrant {
        if (isRoundLocked) revert RoundLocked();
        address player = _getUser();
        _validateTicket(numbers);

        if (msg.value != IVaultroSettler(vaultroSettler).activeIntentValue()) revert InvalidAmount();
        if (msg.value == 0 || msg.value < minTicketAmount[address(0)]) revert BelowMinimumTicketAmount();
        poolNative += msg.value;
        _registerSupportedToken(address(0));
        emit PoolDeposited(address(0), msg.value);

        _registerTicket(player, numbers);
        emit TicketPurchased(player, currentRoundId, numbers);
    }

    /**
     * @notice Buys an ERC-20 funded jackpot ticket for the current round.
     * @param token Accepted ERC-20 payment token.
     * @param amount Ticket payment amount already routed to this contract.
     * @param numbers Unique chosen numbers with size between 6 and 10.
     */
    function buyTicketERC20(address token, uint256 amount, uint8[] calldata numbers)
        external
        onlySelf
        whenNotPaused
        nonReentrant
    {
        if (isRoundLocked) revert RoundLocked();
        address player = _getUser();
        if (token == address(0)) revert InvalidAddress();
        if (!_acceptedPaymentToken[token]) revert UnsupportedPaymentToken();
        _validateTicket(numbers);

        IVaultroSettler settler = IVaultroSettler(vaultroSettler);
        if (token != settler.activeIntentToken() || amount != settler.activeIntentAmount()) revert InvalidAmount();
        if (amount == 0 || amount < minTicketAmount[token]) revert BelowMinimumTicketAmount();
        _registerSupportedToken(token);
        uint256 newPool = poolToken[token] + amount;
        if (IERC20(token).balanceOf(address(this)) < newPool) revert InsufficientPoolBacking();
        poolToken[token] = newPool;
        emit PoolDeposited(token, amount);

        _registerTicket(player, numbers);
        emit TicketPurchased(player, currentRoundId, numbers);
    }

    /**
     * @notice Adds native sponsorship value to the jackpot pool.
     */
    function sponsorPoolNative() external payable override nonReentrant whenNotPaused {
        if (_activeUser != address(0)) revert Unauthorized();
        if (msg.value == 0) revert InvalidState();
        poolNative += msg.value;
        _registerSupportedToken(address(0));
        emit PoolDeposited(address(0), msg.value);
    }

    /**
     * @notice Adds ERC-20 sponsorship value to the jackpot pool.
     * @param token Accepted ERC-20 payment token.
     * @param amount Sponsored token amount.
     */
    function sponsorPoolERC20(address token, uint256 amount) external override nonReentrant whenNotPaused {
        if (_activeUser != address(0)) revert Unauthorized();
        if (token == address(0)) revert InvalidAddress();
        if (!_acceptedPaymentToken[token]) revert UnsupportedPaymentToken();
        if (amount == 0) revert InvalidState();
        SafeERC20.safeTransferFrom(IERC20(token), msg.sender, address(this), amount);
        poolToken[token] += amount;
        _registerSupportedToken(token);
        emit PoolDeposited(token, amount);
    }

    function _validateTicket(uint8[] calldata numbers) internal pure {
        if (numbers.length < TICKET_SIZE || numbers.length > MAX_TICKET_NUMBERS) revert InvalidTicketSize();
        uint256 seenMask = 0;
        for (uint256 i = 0; i < numbers.length;) {
            uint8 num = numbers[i];
            if (num == 0 || num > MAX_NUMBER) revert NumberOutOfRange();
            uint256 mask = uint256(1) << num;
            if ((seenMask & mask) != 0) revert DuplicateNumber();
            seenMask |= mask;
            unchecked {
                ++i;
            }
        }
    }

    function _registerTicket(address player, uint8[] calldata numbers) internal {
        _userTickets[currentRoundId][player].push(numbers);
        _roundTickets[currentRoundId].push(Ticket({player: player, roundId: currentRoundId, numbers: numbers}));
    }

    /**
     * @notice Locks the current round and publishes the salt that will finalize the draw.
     * @dev The salt AND its commitment are published at commit time; the salt is no longer
     *      withheld until `DrawPay`. Because the salt is fixed before the future entropy blocks
     *      are mined, the executor cannot discard an unfavorable outcome by expiring the draw
     *      and re-committing with a different salt. `DrawPay` accepts only this published salt.
     * @param usdValuePoolSnapshot Off-chain USD valuation snapshot for round analytics.
     * @param salt Draw salt published now and reused by `DrawPay` (must be non-zero).
     */
    function PauseDraw(uint256 usdValuePoolSnapshot, bytes32 salt) external onlyExecutor {
        if (isRoundLocked) revert AlreadyLocked();
        if (_roundTickets[currentRoundId].length == 0) revert NoTickets();
        if (salt == bytes32(0)) revert InvalidSalt();

        isRoundLocked = true;
        targetBlock = block.number + 5;
        lockedUsdValue = usdValuePoolSnapshot;
        drawSalt = salt;
        drawCommitHash = keccak256(abi.encodePacked(salt));

        emit DrawSaltPublished(currentRoundId, salt);
        emit DrawRequested(currentRoundId, targetBlock, drawCommitHash);
    }

    /**
     * @notice Finalizes the locked round, derives winning numbers, and distributes prizes.
     * @dev Permissionless once the entropy window closes: the salt was published in `PauseDraw`,
     *      so anyone can submit that exact salt. Withholding/re-rolling is impossible because
     *      the salt cannot change after the entropy blocks are mined. The seed mixes
     *      `DRAW_ENTROPY_BLOCKS` consecutive block hashes, so a single block producer cannot
     *      grind the result; all of them would have to collude. Draw finalization is disabled
     *      while paused; user claims remain available at all times.
     * @param salt Draw salt published by `PauseDraw` and validated here.
     */
    function DrawPay(bytes32 salt) external nonReentrant whenNotPaused {
        if (!isRoundLocked) revert NotLocked();
        if (salt == bytes32(0) || salt != drawSalt || keccak256(abi.encodePacked(salt)) != drawCommitHash) {
            revert InvalidSalt();
        }

        uint256 finalEntropyBlock = targetBlock + DRAW_ENTROPY_BLOCKS - 1;
        if (block.number <= finalEntropyBlock) revert WaitForTargetBlock();
        if (block.number > finalEntropyBlock + DRAW_FINALIZE_MAX_DELAY_BLOCKS) revert BlockhashExpired();

        bytes32 entropy = bytes32(0);
        for (uint256 i = 0; i < DRAW_ENTROPY_BLOCKS;) {
            bytes32 blockEntropy = blockhash(targetBlock + i);
            if (blockEntropy == bytes32(0)) revert InvalidBlockhash();
            entropy = keccak256(abi.encodePacked(entropy, blockEntropy));
            unchecked {
                ++i;
            }
        }

        uint256 roundId = currentRoundId;
        uint8[] memory drawnNumbers = new uint8[](TICKET_SIZE);
        uint256 seed = uint256(keccak256(abi.encodePacked(entropy, salt, roundId, address(this))));

        uint256 pickedMask = 0;
        uint256 count = 0;
        uint256 nonce = 0;
        while (count < TICKET_SIZE) {
            uint8 num = uint8((uint256(keccak256(abi.encodePacked(seed, nonce))) % MAX_NUMBER) + 1);
            uint256 mask = uint256(1) << num;
            if ((pickedMask & mask) == 0) {
                pickedMask |= mask;
                drawnNumbers[count] = num;
                count++;
            }
            nonce++;
        }

        winningNumbers[roundId] = drawnNumbers;

        uint256 roundTicketCount = _roundTickets[roundId].length;
        address[] memory winners = new address[](roundTicketCount);
        uint256[] memory quotasMatch6 = new uint256[](roundTicketCount);
        uint256[] memory quotasMatch5 = new uint256[](roundTicketCount);
        uint256[] memory quotasMatch4 = new uint256[](roundTicketCount);
        uint256 uniqueCount = 0;
        uint256 count6 = 0;
        uint256 count5 = 0;
        uint256 count4 = 0;

        for (uint256 j = 0; j < roundTicketCount;) {
            Ticket storage ticket = _roundTickets[roundId][j];
            (uint256 q6, uint256 q5, uint256 q4) = _calculateWinningQuotas(ticket.numbers, pickedMask);
            if (q6 + q5 + q4 != 0) {
                uint256 winnerIndex = _findWinnerIndex(winners, uniqueCount, ticket.player);
                if (winnerIndex == type(uint256).max) {
                    winnerIndex = uniqueCount;
                    winners[winnerIndex] = ticket.player;
                    uniqueCount++;
                }

                quotasMatch6[winnerIndex] += q6;
                quotasMatch5[winnerIndex] += q5;
                quotasMatch4[winnerIndex] += q4;

                count6 += q6;
                count5 += q5;
                count4 += q4;
            }
            unchecked {
                ++j;
            }
        }

        WinnerBuckets memory winnerBuckets = WinnerBuckets({
            winners: winners,
            quotasMatch6: quotasMatch6,
            quotasMatch5: quotasMatch5,
            quotasMatch4: quotasMatch4,
            uniqueCount: uniqueCount,
            count6: count6,
            count5: count5,
            count4: count4
        });

        rounds[roundId] = RoundInfo({
            drawnNumbers: drawnNumbers,
            totalTickets: roundTicketCount,
            winners6: count6,
            winners5: count5,
            winners4: count4,
            usdValuePoolSnapshot: lockedUsdValue,
            timestamp: block.timestamp
        });

        _clearDrawState();
        currentRoundId = roundId + 1;

        uint256 supportedTokensLength = supportedTokens.length;
        for (uint256 t = 0; t < supportedTokensLength;) {
            address token = supportedTokens[t];
            uint256 totalPool = token == address(0) ? poolNative : poolToken[token];

            if (totalPool > 0) {
                _settleRoundToken(roundId, token, totalPool, winnerBuckets);
            }
            unchecked {
                ++t;
            }
        }

        emit DrawExecuted(roundId, drawnNumbers, count6, count5, count4);
    }

    /**
     * @notice Expires a draw after the blockhash finalization window elapsed.
     * @dev Permissionless while unpaused. Keeps pool and tickets intact, only clearing the
     *      expired draw lock. A new commitment publishes a fresh salt transparently, so an
     *      expired draw cannot be used to re-roll a hidden outcome. User claims stay available.
     */
    function ExpireDraw() external whenNotPaused {
        if (!isRoundLocked) revert NotLocked();
        if (targetBlock == 0) revert InvalidState();
        if (block.number <= targetBlock + DRAW_ENTROPY_BLOCKS - 1 + DRAW_FINALIZE_MAX_DELAY_BLOCKS) {
            revert DrawResetTooEarly();
        }
        uint256 lockedTargetBlock = targetBlock;
        _clearDrawState();
        emit DrawReset(currentRoundId, lockedTargetBlock, block.number);
    }

    function _clearDrawState() internal {
        isRoundLocked = false;
        targetBlock = 0;
        lockedUsdValue = 0;
        drawCommitHash = bytes32(0);
        drawSalt = bytes32(0);
    }

    /**
     * @notice Claims the caller's allocated prize for one round and token.
     * @dev The public product ABI is unchanged, including the active-intent guard.
     * @param roundId Completed round identifier.
     * @param token Prize token address, or zero for native coin.
     * @return amount Claimed amount.
     */
    function claimPrize(uint256 roundId, address token) external nonReentrant returns (uint256 amount) {
        if (_activeUser != address(0)) revert Unauthorized();
        amount = _creditPrize(roundId, token, _getUser());
    }

    /**
     * @notice Credits an allocated prize to the active Settler intent user (gasless claim path).
     * @dev Only the configured Settler can call this entrypoint. The recipient is bound to the
     *      signed intent user, so a relayer cannot redirect the payout to itself. The public
     *      `claimPrize` guard is intentionally left unchanged.
     * @param user Intent owner and prize recipient; must equal the Settler's active intent user.
     * @param roundId Completed round identifier.
     * @param token Prize token address, or zero for native coin.
     * @return amount Claimed amount credited to `user`.
     */
    function vaultroClaimPrize(address user, uint256 roundId, address token)
        external
        payable
        onlySettler
        whenNotPaused
        nonReentrant
        returns (uint256 amount)
    {
        if (user == address(0)) revert InvalidAddress();
        if (user != IVaultroSettler(vaultroSettler).activeIntentUser()) revert Unauthorized();
        amount = _creditPrize(roundId, token, user);
    }

    /**
     * @notice Credits one allocated prize and debits its accounted reserve.
     * @dev Preserves the exact `claimable`/`claimableReserve` accounting of the original
     *      public `claimPrize` implementation.
     * @param roundId Completed round identifier.
     * @param token Prize token address, or zero for native coin.
     * @param user Address entitled to the prize and receiving the payout.
     * @return amount Claimed amount.
     */
    function _creditPrize(uint256 roundId, address token, address user) internal returns (uint256 amount) {
        amount = claimable[roundId][token][user];
        if (amount == 0) revert NoClaimablePrize();

        claimable[roundId][token][user] = 0;
        claimableReserve[token] -= amount;

        if (token == address(0)) {
            (bool success, ) = payable(user).call{value: amount}("");
            if (!success) revert NativePayoutFailed();
        } else {
            SafeERC20.safeTransfer(IERC20(token), user, amount);
        }

        emit PrizeClaimed(roundId, token, user, amount);
    }

    /**
     * @notice Rescues untracked surplus for one token without touching accounted jackpot pools.
     * @param token Token address or zero for native coin.
     * @param to Rescue recipient.
     */
    function rescueAll(address token, address to) external onlyOwner nonReentrant {
        _doRescue(token, to);
    }

    /**
     * @notice Rescues untracked surplus for multiple tokens without touching accounted jackpot pools.
     * @param tokens Token list, using zero address for native coin.
     * @param to Rescue recipient.
     */
    function rescueAllBatch(address[] calldata tokens, address to) external onlyOwner nonReentrant {
        for (uint256 i = 0; i < tokens.length;) {
            _doRescue(tokens[i], to);
            unchecked {
                ++i;
            }
        }
    }

    function _doRescue(address token, address to) internal {
        if (to == address(0)) revert InvalidAddress();

        uint256 actualBalance = token == address(0) ? address(this).balance : IERC20(token).balanceOf(address(this));
        uint256 accountedPool = (token == address(0) ? poolNative : poolToken[token]) + claimableReserve[token];

        if (actualBalance > accountedPool) {
            uint256 surplus = actualBalance - accountedPool;
            if (token == address(0)) {
                (bool success, ) = payable(to).call{value: surplus}("");
                if (!success) revert TransferFailed();
            } else {
                SafeERC20.safeTransfer(IERC20(token), to, surplus);
            }
            emit TokensRescued(token, to, surplus);
        }
    }

    /**
     * @notice Returns the token registry ever seen by the jackpot pools.
     * @return Supported token list, including zero address for native coin.
     */
    function getSupportedTokens() external view returns (address[] memory) {
        return supportedTokens;
    }

    /**
     * @notice Returns whether an ERC-20 token is currently accepted for jackpot flows.
     * @param token ERC-20 token address.
     * @return True when the token is accepted.
     */
    function isAcceptedPaymentToken(address token) external view returns (bool) {
        return _acceptedPaymentToken[token];
    }

    /**
     * @notice Returns the active accepted payment token list.
     * @return tokens Filtered list of currently enabled ERC-20 payment tokens.
     */
    function getAcceptedPaymentTokens() external view returns (address[] memory tokens) {
        uint256 activeCount = 0;
        uint256 acceptedTokensLength = _acceptedPaymentTokensList.length;
        for (uint256 i = 0; i < acceptedTokensLength;) {
            if (_acceptedPaymentToken[_acceptedPaymentTokensList[i]]) activeCount++;
            unchecked {
                ++i;
            }
        }

        tokens = new address[](activeCount);
        uint256 out = 0;
        for (uint256 i = 0; i < acceptedTokensLength;) {
            address token = _acceptedPaymentTokensList[i];
            if (_acceptedPaymentToken[token]) {
                tokens[out] = token;
                out++;
            }
            unchecked {
                ++i;
            }
        }
    }

    /**
     * @notice Returns all current pool balances for every supported token.
     * @return Pool info list with token addresses and current balances.
     */
    function getAllPools() external view override returns (IVaultroJackpot.PoolInfo[] memory) {
        uint256 supportedTokensLength = supportedTokens.length;
        IVaultroJackpot.PoolInfo[] memory pools = new IVaultroJackpot.PoolInfo[](supportedTokensLength);
        for (uint256 i = 0; i < supportedTokensLength;) {
            address token = supportedTokens[i];
            pools[i] = IVaultroJackpot.PoolInfo({token: token, balance: token == address(0) ? poolNative : poolToken[token]});
            unchecked {
                ++i;
            }
        }
        return pools;
    }

    /**
     * @notice Returns one stored round snapshot.
     * @param id Round identifier.
     * @return Round info snapshot.
     */
    function getRound(uint256 id) external view override returns (RoundInfo memory) {
        return rounds[id];
    }

    /**
     * @notice Returns the per-token settlement snapshot for one round.
     * @param roundId Round identifier.
     * @param token Token whose snapshot is inspected.
     * @return stats Authoritative token-level round statistics.
     */
    function getRoundTokenStats(uint256 roundId, address token)
        external
        view
        override
        returns (RoundTokenStats memory stats)
    {
        return _roundTokenStats[roundId][token];
    }

    /**
     * @notice Returns every per-token settlement snapshot recorded for one round.
     * @param roundId Round identifier.
     * @return tokens Tokens with recorded statistics in the round.
     * @return stats Token-level round statistics aligned with `tokens`.
     */
    function getRoundTokenStatsBatch(uint256 roundId)
        external
        view
        override
        returns (address[] memory tokens, RoundTokenStats[] memory stats)
    {
        tokens = _roundTokens[roundId];
        stats = new RoundTokenStats[](tokens.length);
        for (uint256 i = 0; i < tokens.length;) {
            stats[i] = _roundTokenStats[roundId][tokens[i]];
            unchecked {
                ++i;
            }
        }
    }

    /**
     * @notice Returns the payment token list that participated in a round.
     * @param roundId Round identifier.
     * @return Token list for the round.
     */
    function getRoundTokens(uint256 roundId) external view override returns (address[] memory) {
        return _roundTokens[roundId];
    }

    /**
     * @notice Returns all tickets purchased by one player in a given round.
     * @param roundId Round identifier.
     * @param player Player address.
     * @return Ticket list for the player in the round.
     */
    function getUserTickets(uint256 roundId, address player) external view returns (uint8[][] memory) {
        return _userTickets[roundId][player];
    }

    /**
     * @notice Returns the total ticket count recorded for a round.
     * @param roundId Round identifier.
     * @return Ticket count.
     */
    function getRoundTicketCount(uint256 roundId) external view returns (uint256) {
        return _roundTickets[roundId].length;
    }

    /**
     * @notice Returns a sequential batch of round snapshots.
     * @param startId First round identifier.
     * @param count Number of rounds to return.
     * @return Round info batch.
     */
    function getBatchRounds(uint256 startId, uint256 count) external view returns (RoundInfo[] memory) {
        RoundInfo[] memory results = new RoundInfo[](count);
        for (uint256 i = 0; i < count;) {
            results[i] = rounds[startId + i];
            unchecked {
                ++i;
            }
        }
        return results;
    }

    function _calculateWinningQuotas(
        uint8[] memory playerNumbers,
        uint256 drawMask
    ) internal pure returns (uint256 q6, uint256 q5, uint256 q4) {
        uint256 matches = _countMatches(playerNumbers, drawMask);
        uint256 ticketSize = playerNumbers.length;
        uint256 misses = ticketSize - matches;

        if (matches == 6) q6 = 1;
        if (matches >= 5 && misses >= 1) q5 = _nCr(matches, 5) * _nCr(misses, 1);
        if (matches >= 4 && misses >= 2) q4 = _nCr(matches, 4) * _nCr(misses, 2);
    }

    function _nCr(uint256 n, uint256 r) internal pure returns (uint256) {
        if (r > n) return 0;
        if (r == 0 || r == n) return 1;
        if (r > n - r) r = n - r;

        uint256 result = 1;
        for (uint256 i = 1; i <= r;) {
            result = (result * (n - r + i)) / i;
            unchecked {
                ++i;
            }
        }
        return result;
    }

    function _findWinnerIndex(address[] memory winners, uint256 length, address player) internal pure returns (uint256) {
        for (uint256 i = 0; i < length;) {
            if (winners[i] == player) return i;
            unchecked {
                ++i;
            }
        }
        return type(uint256).max;
    }

    function _countMatches(uint8[] memory playerNumbers, uint256 drawMask) internal pure returns (uint256) {
        uint256 matches = 0;
        uint256 countedMask = 0;
        for (uint256 i = 0; i < playerNumbers.length;) {
            uint8 playerNum = playerNumbers[i];
            uint256 playerMask = uint256(1) << playerNum;
            if (
                playerNum != 0 &&
                playerNum <= MAX_NUMBER &&
                (countedMask & playerMask) == 0 &&
                (drawMask & playerMask) != 0
            ) {
                matches++;
                countedMask |= playerMask;
            }
            unchecked {
                ++i;
            }
        }
        return matches;
    }

    function _settleRoundToken(
        uint256 roundId,
        address token,
        uint256 totalPool,
        WinnerBuckets memory winnerBuckets
    ) internal {
        RoundTokenStats memory tokenStats = RoundTokenStats({
            poolBefore: 0,
            prizePaid6: 0,
            prizePaid5: 0,
            prizePaid4: 0,
            carryOver: 0,
            prizePerWinner6: 0,
            prizePerWinner5: 0,
            prizePerWinner4: 0
        });
        tokenStats.poolBefore = totalPool;

        if (winnerBuckets.count6 > 0) {
            uint256 prizePool = (totalPool * 80) / 100;
            uint256 paid6Token = prizePool - (prizePool % winnerBuckets.count6);
            tokenStats.prizePerWinner6 = paid6Token / winnerBuckets.count6;
            tierPrizes[roundId][token][6] = tokenStats.prizePerWinner6;
            tokenStats.prizePaid6 = paid6Token;
            emit PrizeDistributed(roundId, token, 6, tokenStats.prizePerWinner6);
        }

        if (winnerBuckets.count5 > 0) {
            uint256 prizePool = (totalPool * 15) / 100;
            uint256 paid5Token = prizePool - (prizePool % winnerBuckets.count5);
            tokenStats.prizePerWinner5 = paid5Token / winnerBuckets.count5;
            tierPrizes[roundId][token][5] = tokenStats.prizePerWinner5;
            tokenStats.prizePaid5 = paid5Token;
            emit PrizeDistributed(roundId, token, 5, tokenStats.prizePerWinner5);
        }

        if (winnerBuckets.count4 > 0) {
            uint256 prizePool = (totalPool * 5) / 100;
            uint256 paid4Token = prizePool - (prizePool % winnerBuckets.count4);
            tokenStats.prizePerWinner4 = paid4Token / winnerBuckets.count4;
            tierPrizes[roundId][token][4] = tokenStats.prizePerWinner4;
            tokenStats.prizePaid4 = paid4Token;
            emit PrizeDistributed(roundId, token, 4, tokenStats.prizePerWinner4);
        }

        tokenStats.carryOver = tokenStats.poolBefore - tokenStats.prizePaid6 - tokenStats.prizePaid5 - tokenStats.prizePaid4;
        if (token == address(0)) poolNative = tokenStats.carryOver;
        else poolToken[token] = tokenStats.carryOver;

        if (!_roundTokenRecorded[roundId][token]) {
            _roundTokenRecorded[roundId][token] = true;
            _roundTokens[roundId].push(token);
        }

        _roundTokenStats[roundId][token] = tokenStats;

        if (tokenStats.prizePaid6 + tokenStats.prizePaid5 + tokenStats.prizePaid4 > 0) {
            _distributeAggregated(
                roundId,
                token,
                winnerBuckets,
                tokenStats.prizePerWinner6,
                tokenStats.prizePerWinner5,
                tokenStats.prizePerWinner4
            );
        }

        emit RoundTokenSettled(
            roundId,
            token,
            tokenStats.poolBefore,
            tokenStats.prizePaid6,
            tokenStats.prizePaid5,
            tokenStats.prizePaid4,
            tokenStats.carryOver,
            tokenStats.prizePerWinner6,
            tokenStats.prizePerWinner5,
            tokenStats.prizePerWinner4
        );
    }

    /**
     * @notice Accepts direct native transfers as untracked surplus (not as ticket payments).
     */
    receive() external payable {
        // Intentionally left blank: direct native transfers are accepted as surplus only.
    }

    function _distributeAggregated(
        uint256 roundId,
        address token,
        WinnerBuckets memory winners,
        uint256 prizePerQuota6,
        uint256 prizePerQuota5,
        uint256 prizePerQuota4
    ) internal {
        for (uint256 i = 0; i < winners.uniqueCount;) {
            uint256 totalPayout =
                (winners.quotasMatch6[i] * prizePerQuota6) +
                (winners.quotasMatch5[i] * prizePerQuota5) +
                (winners.quotasMatch4[i] * prizePerQuota4);

            if (totalPayout != 0) {
                address winner = winners.winners[i];
                claimable[roundId][token][winner] += totalPayout;
                claimableReserve[token] += totalPayout;
                emit PrizeClaimable(roundId, token, winner, totalPayout);
            }
            unchecked {
                ++i;
            }
        }
    }

    uint256[34] private __gap;
}
