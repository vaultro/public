// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import "../libraries/VaultroJackpotMathLib.sol";
import "../interfaces/IVaultroJackpot.sol";
import "../interfaces/IVaultroSettler.sol";

/**
 * @title VaultroJackpot
 * @author Vaultro Labs
 * @notice Jackpot implementation with bounded, permissionless draw settlement behind a proxy.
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
    /// @notice Maximum tickets scored by one settlement call.
    uint256 public constant MAX_DRAW_BATCH_SIZE = 32;
    /// @notice Maximum pool tokens accounted for by one finalization call.
    uint256 public constant MAX_FINALIZE_TOKEN_BATCH_SIZE = 16;
    /// @notice Maximum entries returned by one paginated view.
    uint256 public constant MAX_VIEW_PAGE_SIZE = 100;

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
    mapping(address => uint256) private _acceptedPaymentTokenIndexPlusOne;
    address[] public supportedTokens;
    mapping(address => bool) private _isTokenRegistered;
    mapping(address => uint256) private _supportedTokenIndexPlusOne;
    mapping(uint256 => mapping(address => RoundTokenStats)) private _roundTokenStats;
    mapping(uint256 => address[]) private _roundTokens;
    mapping(uint256 => mapping(address => bool)) private _roundTokenRecorded;
    mapping(uint256 => uint8[]) public winningNumbers;
    mapping(uint256 => Ticket[]) private _roundTickets;
    mapping(uint256 => mapping(address => uint256[])) private _userTicketIndexes;
    address public vaultroExecutor;
    mapping(uint256 => mapping(address => IVaultroJackpot.WinnerQuotas)) internal _winnerQuotas;
    mapping(uint256 => IVaultroJackpot.DrawProgress) internal _drawProgress;
    mapping(uint256 => mapping(address => mapping(address => bool))) private _prizeClaimed;
    mapping(uint256 => mapping(address => uint256)) private _ticketSalesByToken;
    mapping(uint256 => mapping(address => mapping(address => uint256))) private _userRefundAmounts;
    mapping(uint256 => mapping(address => mapping(address => bool))) private _refundClaimed;
    mapping(uint256 => mapping(address => bool)) private _refundTokenProcessed;
    mapping(uint256 => mapping(address => address[])) private _userRefundTokens;
    mapping(uint256 => mapping(address => mapping(address => bool))) private _userRefundTokenListed;
    mapping(address => uint256) public claimableReserve;
    mapping(address => uint256) public refundReserve;
    mapping(address => uint256) public minTicketAmount;
    /// @notice Draw salt published by `PauseDraw` at commit time and reused by `DrawPay`.
    bytes32 public drawSalt;
    /// @notice Emergency guardian allowed to pause jackpot operations but never to unpause or move funds.
    address public guardian;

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
    /// @notice Reverts when a product gateway receives no inner calls.
    error EmptyBatch();
    /// @notice Reverts when the caller has no claimable prize for the round and token.
    error NoClaimablePrize();
    /// @notice Reverts when a requested processing or view page size is invalid.
    error InvalidPageSize();
    /// @notice Reverts when a draw has not generated winning numbers yet.
    error DrawNotReady();
    /// @notice Reverts when another draw is already waiting for processing or finalization.
    error DrawProcessingPending();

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
            _acceptedPaymentTokenIndexPlusOne[token] = _acceptedPaymentTokensList.length;
        } else if (!enabled && _acceptedPaymentTokenListed[token]) {
            uint256 index = _acceptedPaymentTokenIndexPlusOne[token] - 1;
            uint256 lastIndex = _acceptedPaymentTokensList.length - 1;
            if (index != lastIndex) {
                address lastToken = _acceptedPaymentTokensList[lastIndex];
                _acceptedPaymentTokensList[index] = lastToken;
                _acceptedPaymentTokenIndexPlusOne[lastToken] = index + 1;
            }
            _acceptedPaymentTokensList.pop();
            delete _acceptedPaymentTokenIndexPlusOne[token];
            _acceptedPaymentTokenListed[token] = false;
        }
        emit AcceptedPaymentTokenUpdated(token, enabled);
    }

    function _registerSupportedToken(address token) internal {
        if (!_isTokenRegistered[token]) {
            _isTokenRegistered[token] = true;
            supportedTokens.push(token);
            _supportedTokenIndexPlusOne[token] = supportedTokens.length;
        }
    }

    /**
     * @dev Removes a zero-balance token from the active set using swap-and-pop.
     *      Round history is retained separately in `_roundTokens`.
     * @param token Token whose live pool balance is zero.
     */
    function _unregisterSupportedToken(address token) internal {
        uint256 indexPlusOne = _supportedTokenIndexPlusOne[token];
        if (indexPlusOne == 0) return;

        uint256 index = indexPlusOne - 1;
        uint256 lastIndex = supportedTokens.length - 1;
        if (index != lastIndex) {
            address lastToken = supportedTokens[lastIndex];
            supportedTokens[index] = lastToken;
            _supportedTokenIndexPlusOne[lastToken] = index + 1;
        }
        supportedTokens.pop();
        delete _supportedTokenIndexPlusOne[token];
        _isTokenRegistered[token] = false;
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
        if (data.length == 0) revert EmptyBatch();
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

        _registerTicket(player, numbers, address(0), msg.value);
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

        _registerTicket(player, numbers, token, amount);
        emit TicketPurchased(player, currentRoundId, numbers);
    }

    /**
     * @notice Adds native sponsorship value to the jackpot pool.
     */
    function sponsorPoolNative() external payable override nonReentrant whenNotPaused {
        if (isRoundLocked) revert RoundLocked();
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
        if (isRoundLocked) revert RoundLocked();
        if (_activeUser != address(0)) revert Unauthorized();
        if (token == address(0)) revert InvalidAddress();
        if (!_acceptedPaymentToken[token]) revert UnsupportedPaymentToken();
        if (amount == 0) revert InvalidState();
        uint256 balanceBefore = IERC20(token).balanceOf(address(this));
        SafeERC20.safeTransferFrom(IERC20(token), msg.sender, address(this), amount);
        uint256 received = IERC20(token).balanceOf(address(this)) - balanceBefore;
        if (received != amount) revert InvalidAmount();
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

    function _registerTicket(address player, uint8[] calldata numbers, address token, uint256 paidAmount) internal {
        _ticketSalesByToken[currentRoundId][token] += paidAmount;
        _userRefundAmounts[currentRoundId][player][token] += paidAmount;
        if (!_userRefundTokenListed[currentRoundId][player][token]) {
            _userRefundTokenListed[currentRoundId][player][token] = true;
            _userRefundTokens[currentRoundId][player].push(token);
        }
        Ticket[] storage tickets = _roundTickets[currentRoundId];
        tickets.push(Ticket({player: player, roundId: currentRoundId, numbers: numbers}));
        _userTicketIndexes[currentRoundId][player].push(tickets.length - 1);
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
        delete _drawProgress[currentRoundId];

        emit DrawSaltPublished(currentRoundId, salt);
        emit DrawRequested(currentRoundId, targetBlock, drawCommitHash);
    }

    /**
     * @notice Fixes the winning numbers and begins bounded permissionless ticket scoring.
     * @dev This function never allocates memory proportional to the number of tickets. It
     *      scores at most `MAX_DRAW_BATCH_SIZE` tickets; callers continue with
     *      `processDrawBatch` until scoring and token accounting finish.
     * @param salt Salt published by `PauseDraw` and validated here.
     */
    function DrawPay(bytes32 salt) external nonReentrant whenNotPaused {
        if (!isRoundLocked) revert NotLocked();
        IVaultroJackpot.DrawProgress storage progress = _drawProgress[currentRoundId];
        if (progress.entropyGenerated || progress.refundMode) revert InvalidState();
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
            unchecked { ++i; }
        }

        uint256 roundId = currentRoundId;
        uint8[] memory drawnNumbers = new uint8[](TICKET_SIZE);
        uint256 seed = uint256(keccak256(abi.encodePacked(entropy, salt, roundId, address(this))));
        uint256 pickedMask;
        uint256 count;
        uint256 nonce;
        while (count < TICKET_SIZE) {
            uint8 number = uint8((uint256(keccak256(abi.encodePacked(seed, nonce))) % MAX_NUMBER) + 1);
            uint256 mask = uint256(1) << number;
            if ((pickedMask & mask) == 0) {
                pickedMask |= mask;
                drawnNumbers[count] = number;
                ++count;
            }
            ++nonce;
        }

        winningNumbers[roundId] = drawnNumbers;
        progress.entropyGenerated = true;
        emit DrawNumbersGenerated(roundId, drawnNumbers);
        _processDrawBatch(roundId, MAX_DRAW_BATCH_SIZE);
        if (progress.ticketCursor == _roundTickets[roundId].length) {
            _processDrawTokenBatch(roundId, MAX_FINALIZE_TOKEN_BATCH_SIZE);
        }
    }

    /**
     * @notice Scores the next bounded range of tickets for the active draw.
     * @param count Number of tickets to process, between one and `MAX_DRAW_BATCH_SIZE`.
     */
    function processDrawBatch(uint256 count) external nonReentrant whenNotPaused {
        uint256 roundId = currentRoundId;
        IVaultroJackpot.DrawProgress storage progress = _drawProgress[roundId];
        if (!isRoundLocked || !progress.entropyGenerated || progress.refundMode || progress.finalized) {
            revert DrawNotReady();
        }
        _processDrawBatch(roundId, count);
        if (progress.ticketCursor == _roundTickets[roundId].length) {
            _processDrawTokenBatch(roundId, MAX_FINALIZE_TOKEN_BATCH_SIZE);
        }
    }

    function _processDrawBatch(uint256 roundId, uint256 count) internal {
        if (count == 0 || count > MAX_DRAW_BATCH_SIZE) revert InvalidPageSize();
        IVaultroJackpot.DrawProgress storage progress = _drawProgress[roundId];
        VaultroJackpotMathLib.processTicketBatch(
            roundId,
            count,
            _roundTickets[roundId],
            _winnerQuotas[roundId],
            progress,
            winningNumbers[roundId]
        );
    }

    /**
     * @notice Processes the next bounded range of active pool tokens for the locked draw.
     * @param count Number of active tokens to process, between one and `MAX_FINALIZE_TOKEN_BATCH_SIZE`.
     */
    function finalizeDrawTokenBatch(uint256 count) external nonReentrant whenNotPaused {
        uint256 roundId = currentRoundId;
        IVaultroJackpot.DrawProgress storage progress = _drawProgress[roundId];
        if (!isRoundLocked || !progress.entropyGenerated || progress.refundMode || progress.finalized) {
            revert DrawNotReady();
        }
        if (progress.ticketCursor != _roundTickets[roundId].length) revert DrawNotReady();
        _processDrawTokenBatch(roundId, count);
    }

    function _processDrawTokenBatch(uint256 roundId, uint256 count) internal {
        if (count == 0 || count > MAX_FINALIZE_TOKEN_BATCH_SIZE) revert InvalidPageSize();
        IVaultroJackpot.DrawProgress storage progress = _drawProgress[roundId];
        uint256 processed;

        while (processed < count && progress.tokenCursor < supportedTokens.length) {
            address token = supportedTokens[progress.tokenCursor];
            uint256 totalPool = token == address(0) ? poolNative : poolToken[token];
            if (totalPool > 0) _settleRoundToken(roundId, token, totalPool, progress.count6, progress.count5, progress.count4);

            uint256 remainingPool = token == address(0) ? poolNative : poolToken[token];
            if (remainingPool == 0) {
                _unregisterSupportedToken(token);
            } else {
                progress.tokenCursor++;
            }
            unchecked { ++processed; }
        }

        emit DrawTokenBatchProcessed(roundId, processed, progress.tokenCursor);
        if (progress.tokenCursor == supportedTokens.length) _completeDraw(roundId, progress);
    }

    function _completeDraw(uint256 roundId, IVaultroJackpot.DrawProgress storage progress) internal {
        if (progress.finalized) revert InvalidState();
        uint8[] memory drawnNumbers = winningNumbers[roundId];
        rounds[roundId] = RoundInfo({
            drawnNumbers: drawnNumbers,
            totalTickets: _roundTickets[roundId].length,
            winners6: progress.count6,
            winners5: progress.count5,
            winners4: progress.count4,
            usdValuePoolSnapshot: lockedUsdValue,
            timestamp: block.timestamp
        });
        progress.finalized = true;
        _clearDrawState();
        currentRoundId = roundId + 1;
        emit DrawExecuted(roundId, drawnNumbers, progress.count6, progress.count5, progress.count4);
    }

    /**
     * @notice Closes an unrevealed draw after its blockhash window and opens ticket refunds.
     * @dev An expired draw is never recommitted, preventing entropy re-rolls. Ticket and pool
     *      settlement proceeds in bounded batches; unspent sponsorship remains in the pool.
     */
    function ExpireDraw() external nonReentrant whenNotPaused {
        if (!isRoundLocked) revert NotLocked();
        if (targetBlock == 0) revert InvalidState();
        IVaultroJackpot.DrawProgress storage progress = _drawProgress[currentRoundId];
        if (progress.entropyGenerated || progress.refundMode) revert InvalidState();
        if (block.number <= targetBlock + DRAW_ENTROPY_BLOCKS - 1 + DRAW_FINALIZE_MAX_DELAY_BLOCKS) {
            revert DrawResetTooEarly();
        }
        uint256 roundId = currentRoundId;
        progress.refundMode = true;
        emit DrawReset(roundId, targetBlock, block.number);
        emit DrawRefundOpened(roundId, _roundTickets[roundId].length);
        _processExpiredRefundBatch(roundId, MAX_DRAW_BATCH_SIZE);
    }

    /**
     * @notice Reserves refunds for the next bounded range of sold tokens in an expired round.
     * @param count Number of active tokens to process, between one and `MAX_DRAW_BATCH_SIZE`.
     */
    function processExpiredRefundBatch(uint256 count) external nonReentrant whenNotPaused {
        uint256 roundId = currentRoundId;
        if (!_drawProgress[roundId].refundMode) revert DrawNotReady();
        _processExpiredRefundBatch(roundId, count);
    }

    function _processExpiredRefundBatch(uint256 roundId, uint256 count) internal {
        if (count == 0 || count > MAX_DRAW_BATCH_SIZE) revert InvalidPageSize();
        IVaultroJackpot.DrawProgress storage progress = _drawProgress[roundId];
        if (!progress.refundMode || progress.entropyGenerated) revert DrawNotReady();

        uint256 processed;
        while (processed < count && progress.refundCursor < supportedTokens.length) {
            address token = supportedTokens[progress.refundCursor];
            _refundTokenProcessed[roundId][token] = true;
            uint256 sales = _ticketSalesByToken[roundId][token];
            if (sales > 0) {
                if (token == address(0)) {
                    if (poolNative < sales) revert InsufficientPoolBacking();
                    poolNative -= sales;
                } else {
                    uint256 tokenPool = poolToken[token];
                    if (tokenPool < sales) revert InsufficientPoolBacking();
                    poolToken[token] = tokenPool - sales;
                }
                refundReserve[token] += sales;
                delete _ticketSalesByToken[roundId][token];
            }

            uint256 remainingPool = token == address(0) ? poolNative : poolToken[token];
            if (remainingPool == 0) {
                _unregisterSupportedToken(token);
            } else {
                progress.refundCursor++;
            }
            unchecked { ++processed; }
        }

        emit DrawRefundBatchProcessed(roundId, processed, progress.refundCursor);
        if (progress.refundCursor == supportedTokens.length) {
            progress.finalized = true;
            _clearDrawState();
            currentRoundId = roundId + 1;
        }
    }

    /**
     * @notice Returns all of the caller's expired-round purchases in one payment token.
     * @dev The owner pays gas. Sponsorship is excluded from the refundable sales total.
     * @param roundId Expired round identifier.
     * @param token Purchase token, or zero for native currency.
     * @return amount Aggregated refund returned to the caller.
     */
    function refundExpiredTickets(uint256 roundId, address token)
        external
        nonReentrant
        whenNotPaused
        returns (uint256 amount)
    {
        IVaultroJackpot.DrawProgress storage progress = _drawProgress[roundId];
        if (!progress.refundMode || !progress.finalized) revert DrawNotReady();
        if (!_refundTokenProcessed[roundId][token]) revert DrawNotReady();
        if (_refundClaimed[roundId][msg.sender][token]) revert InvalidState();
        amount = _userRefundAmounts[roundId][msg.sender][token];
        if (amount == 0 || refundReserve[token] < amount) revert InvalidState();
        _refundClaimed[roundId][msg.sender][token] = true;
        refundReserve[token] -= amount;
        if (token == address(0)) {
            (bool success, ) = payable(msg.sender).call{value: amount}("");
            if (!success) revert NativePayoutFailed();
        } else {
            IERC20 asset = IERC20(token);
            uint256 balanceBefore = asset.balanceOf(msg.sender);
            SafeERC20.safeTransfer(asset, msg.sender, amount);
            if (asset.balanceOf(msg.sender) - balanceBefore != amount) revert InvalidAmount();
        }
        emit TicketRefunded(roundId, msg.sender, token, amount);
    }

    /**
     * @notice Returns the caller's recorded refund and whether its reserve is ready to claim.
     * @dev The amount is cumulative paid ticket value; donations are never included.
     * @param roundId Expired round identifier.
     * @param user Ticket buyer whose refund state is queried.
     * @param token Purchase token, or zero for native currency.
     * @return amount Ticket value recorded for this buyer and token.
     * @return processed True after the round's bounded refund accounting has reserved this token.
     * @return claimed True if the buyer has already withdrawn this refund.
     */
    function getRefundableAmount(uint256 roundId, address user, address token)
        external
        view
        override
        returns (uint256 amount, bool processed, bool claimed)
    {
        amount = _userRefundAmounts[roundId][user][token];
        processed = _refundTokenProcessed[roundId][token];
        claimed = _refundClaimed[roundId][user][token];
    }

    /**
     * @notice Returns a bounded page of tokens in which a buyer has purchases to refund.
     * @dev This per-buyer list lets clients discover payment tokens independently of the current
     *      accepted-token configuration, which may change after the purchase.
     * @param roundId Expired round identifier.
     * @param user Ticket buyer whose refund tokens are queried.
     * @param start First token index.
     * @param count Maximum number of entries, from one through `MAX_VIEW_PAGE_SIZE`.
     * @return tokens Payment-token page; native currency is represented by the zero address.
     */
    function getUserRefundTokens(uint256 roundId, address user, uint256 start, uint256 count)
        external
        view
        override
        returns (address[] memory tokens)
    {
        address[] storage stored = _userRefundTokens[roundId][user];
        uint256 length = _pageLength(stored.length, start, count);
        tokens = new address[](length);
        for (uint256 i = 0; i < length;) {
            tokens[i] = stored[start + i];
            unchecked { ++i; }
        }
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
     * @notice Computes one user's unclaimed prize from their stored winning quotas.
     * @dev Winner payouts are derived lazily, avoiding a settlement-time loop over every winner.
     * @param roundId Completed round identifier.
     * @param token Prize token address, or zero for native coin.
     * @param winner Address whose prize is queried.
     * @return amount Amount available to claim.
     */
    function claimable(uint256 roundId, address token, address winner) public view override returns (uint256 amount) {
        if (_prizeClaimed[roundId][token][winner] || !_drawProgress[roundId].finalized) return 0;
        IVaultroJackpot.WinnerQuotas storage quotas = _winnerQuotas[roundId][winner];
        amount = (quotas.match6 * tierPrizes[roundId][token][6]) +
            (quotas.match5 * tierPrizes[roundId][token][5]) +
            (quotas.match4 * tierPrizes[roundId][token][4]);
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
        amount = claimable(roundId, token, user);
        if (amount == 0) revert NoClaimablePrize();

        _prizeClaimed[roundId][token][user] = true;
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
        uint256 accountedPool = (token == address(0) ? poolNative : poolToken[token]) + claimableReserve[token] + refundReserve[token];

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
     * @notice Returns whether an ERC-20 token is currently accepted for jackpot flows.
     * @param token ERC-20 token address.
     * @return True when the token is accepted.
     */
    function isAcceptedPaymentToken(address token) external view returns (bool) {
        return _acceptedPaymentToken[token];
    }

    /**
     * @notice Returns one bounded page of active accepted ERC20 payment tokens.
     * @param start First active accepted token index.
     * @param count Maximum page size, from one through `MAX_VIEW_PAGE_SIZE`.
     * @return tokens Active accepted token page.
     */
    function getAcceptedPaymentTokens(uint256 start, uint256 count)
        external
        view
        override
        returns (address[] memory tokens)
    {
        uint256 length = _pageLength(_acceptedPaymentTokensList.length, start, count);
        tokens = new address[](length);
        for (uint256 i = 0; i < length;) {
            tokens[i] = _acceptedPaymentTokensList[start + i];
            unchecked { ++i; }
        }
    }

    /**
     * @notice Returns one bounded page of live pool balances.
     * @param start First active token index.
     * @param count Maximum page size, from one through `MAX_VIEW_PAGE_SIZE`.
     * @return pools Active pool balance page.
     */
    function getAllPools(uint256 start, uint256 count)
        external
        view
        override
        returns (IVaultroJackpot.PoolInfo[] memory pools)
    {
        uint256 length = _pageLength(supportedTokens.length, start, count);
        pools = new IVaultroJackpot.PoolInfo[](length);
        for (uint256 i = 0; i < length;) {
            address token = supportedTokens[start + i];
            pools[i] = IVaultroJackpot.PoolInfo({token: token, balance: token == address(0) ? poolNative : poolToken[token]});
            unchecked { ++i; }
        }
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
    function getRoundTokenStatsBatch(uint256 roundId, uint256 start, uint256 count)
        external
        view
        override
        returns (address[] memory tokens, RoundTokenStats[] memory stats)
    {
        uint256 total = _roundTokens[roundId].length;
        uint256 length = _pageLength(total, start, count);
        tokens = new address[](length);
        stats = new RoundTokenStats[](length);
        for (uint256 i = 0; i < length;) {
            address token = _roundTokens[roundId][start + i];
            tokens[i] = token;
            stats[i] = _roundTokenStats[roundId][token];
            unchecked { ++i; }
        }
    }

    /**
     * @notice Returns the payment token list that participated in a round.
     * @param roundId Round identifier.
     * @return tokens Token page for the round.
     */
    function getRoundTokens(uint256 roundId, uint256 start, uint256 count)
        external
        view
        override
        returns (address[] memory tokens)
    {
        uint256 length = _pageLength(_roundTokens[roundId].length, start, count);
        tokens = new address[](length);
        for (uint256 i = 0; i < length;) {
            tokens[i] = _roundTokens[roundId][start + i];
            unchecked { ++i; }
        }
    }

    /**
     * @notice Returns all tickets purchased by one player in a given round.
     * @param roundId Round identifier.
     * @param player Player address.
     * @return tickets Ticket page for the player in the round.
     */
    function getUserTickets(uint256 roundId, address player, uint256 start, uint256 count)
        external
        view
        override
        returns (Ticket[] memory tickets)
    {
        uint256[] storage indexes = _userTicketIndexes[roundId][player];
        uint256 length = _pageLength(indexes.length, start, count);
        tickets = new Ticket[](length);
        for (uint256 i = 0; i < length;) {
            tickets[i] = _roundTickets[roundId][indexes[start + i]];
            unchecked { ++i; }
        }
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
        uint256 length = _pageLength(currentRoundId, startId, count);
        RoundInfo[] memory results = new RoundInfo[](length);
        for (uint256 i = 0; i < length;) {
            results[i] = rounds[startId + i];
            unchecked {
                ++i;
            }
        }
        return results;
    }

    /**
     * @notice Returns ticket and token processing cursors for a round.
     * @param roundId Round identifier.
     * @return ticketCursor Number of tickets already scored; remains zero in refund mode.
     * @return ticketCount Total tickets in the round.
     * @return tokenCursor Current active token cursor.
     * @return tokenCount Current length of the active-token set; zero-balance entries are removed as processed.
     * @return entropyGenerated Whether the winning numbers are fixed.
     * @return refundMode Whether the expired round is processing ticket refunds.
     * @return finalized Whether scoring/finalization or refund processing has completed.
     */
    function getDrawProgress(uint256 roundId)
        external
        view
        override
        returns (uint256 ticketCursor, uint256 ticketCount, uint256 tokenCursor, uint256 tokenCount, bool entropyGenerated, bool refundMode, bool finalized)
    {
        IVaultroJackpot.DrawProgress storage progress = _drawProgress[roundId];
        return (
            progress.ticketCursor,
            _roundTickets[roundId].length,
            progress.refundMode ? progress.refundCursor : progress.tokenCursor,
            supportedTokens.length,
            progress.entropyGenerated,
            progress.refundMode,
            progress.finalized
        );
    }

    function _pageLength(uint256 total, uint256 start, uint256 count) internal pure returns (uint256) {
        if (count == 0 || count > MAX_VIEW_PAGE_SIZE) revert InvalidPageSize();
        if (start >= total) return 0;
        uint256 remaining = total - start;
        return count < remaining ? count : remaining;
    }

    function _settleRoundToken(
        uint256 roundId,
        address token,
        uint256 totalPool,
        uint256 count6,
        uint256 count5,
        uint256 count4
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

        if (count6 > 0) {
            uint256 prizePool = (totalPool * 80) / 100;
            uint256 paid6Token = prizePool - (prizePool % count6);
            tokenStats.prizePerWinner6 = paid6Token / count6;
            tierPrizes[roundId][token][6] = tokenStats.prizePerWinner6;
            tokenStats.prizePaid6 = paid6Token;
            emit PrizeDistributed(roundId, token, 6, tokenStats.prizePerWinner6);
        }

        if (count5 > 0) {
            uint256 prizePool = (totalPool * 15) / 100;
            uint256 paid5Token = prizePool - (prizePool % count5);
            tokenStats.prizePerWinner5 = paid5Token / count5;
            tierPrizes[roundId][token][5] = tokenStats.prizePerWinner5;
            tokenStats.prizePaid5 = paid5Token;
            emit PrizeDistributed(roundId, token, 5, tokenStats.prizePerWinner5);
        }

        if (count4 > 0) {
            uint256 prizePool = (totalPool * 5) / 100;
            uint256 paid4Token = prizePool - (prizePool % count4);
            tokenStats.prizePerWinner4 = paid4Token / count4;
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
        claimableReserve[token] += tokenStats.prizePaid6 + tokenStats.prizePaid5 + tokenStats.prizePaid4;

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

    uint256[30] private __gap;
}
