// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import "../interfaces/IVaultroFee.sol";
import "../interfaces/IVaultroSettler.sol";

/**
 * @title VaultroFee
 * @author Vaultro Labs
 * @notice Treasury and fee management implementation for Vaultro behind a proxy.
 */
contract VaultroFee is
    Initializable,
    IVaultroFee,
    Ownable2StepUpgradeable,
    ReentrancyGuardTransient,
    PausableUpgradeable
{
    using SafeERC20 for IERC20;

    address public vaultroSettler;
    address public vaultroRebalancer;
    uint256 public feeBalanceNative;
    mapping(address => uint256) public feeBalanceToken;
    address public vaultroTreasury;
    uint256 public totalNativeCollected;
    address public vaultroExecutor;
    /// @notice Emergency guardian allowed to pause but never to unpause or move funds.
    address public guardian;

    /// @notice Reverts when the caller lacks the required role.
    error Unauthorized();

    /// @notice Reverts when a required address is the zero address.
    error InvalidAddress();

    /// @notice Reverts when a native-coin or ERC-20 transfer fails.
    error TransferFailed();

    /// @notice Reverts when tracked fee balances cannot cover the requested operation.
    error FeeInsufficientBalance();

    /// @notice Reverts when an amount is zero or when array lengths do not match.
    error InvalidAmount();

    /// @notice Reverts when a relayer refuel recipient is not allowlisted by the Settler.
    /// @param recipient Relayer recipient that failed the allowlist check.
    error RefuelRecipientNotAllowed(address recipient);

    modifier onlySettler() {
        if (msg.sender != vaultroSettler) revert Unauthorized();
        _;
    }

    modifier onlySettlerOrRebalancer() {
        if (msg.sender != vaultroSettler && msg.sender != vaultroRebalancer) revert Unauthorized();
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
     * @notice Initializes the fee treasury proxy state.
     * @param initialOwner Initial owner allowed to administer treasury settings.
     * @param vaultroTreasury_ Wallet receiving explicit fee withdrawals.
     */
    function initialize(address initialOwner, address vaultroTreasury_) external initializer {
        if (initialOwner == address(0) || vaultroTreasury_ == address(0)) revert InvalidAddress();
        __Ownable_init(initialOwner);
        __Ownable2Step_init();
        __Pausable_init();
        vaultroTreasury = vaultroTreasury_;
        emit TreasuryWalletUpdated(address(0), vaultroTreasury_);
    }

    /**
     * @notice Credits native fees into tracked fee balances.
     * @param feeType Product fee bucket used for accounting and observability.
     */
    function depositNative(FeeType feeType) external payable override whenNotPaused {
        if (msg.value > 0) {
            feeBalanceNative += msg.value;
            totalNativeCollected += msg.value;
            emit FeeDeposited(address(0), msg.value, feeType);
        }
    }

    /**
     * @notice Credits native proceeds obtained from swapping fee tokens.
     * @param feeType Product fee bucket used for accounting and observability.
     * @param tokenIn Fee token consumed by the swap.
     * @param tokenAmountIn Fee-token amount consumed by the swap.
     */
    function depositSwapToNative(
        FeeType feeType,
        address tokenIn,
        uint256 tokenAmountIn
    ) external payable override onlySettlerOrRebalancer whenNotPaused {
        if (tokenIn == address(0)) revert InvalidAddress();
        if (tokenAmountIn == 0 || msg.value == 0) revert InvalidAmount();

        feeBalanceNative += msg.value;
        totalNativeCollected += msg.value;
        emit FeeSwapDeposited(tokenIn, tokenAmountIn, msg.value, feeType);
    }

    /**
     * @notice Credits an ERC-20 fee deposit already transferred in by Settler.
     * @param feeType Product fee bucket used for accounting and observability.
     * @param token Fee token address.
     * @param amount Amount credited to tracked balances.
     */
    function notifyDeposit(FeeType feeType, address token, uint256 amount) external override onlySettlerOrRebalancer whenNotPaused {
        if (token == address(0)) revert InvalidAddress();
        if (amount == 0) revert InvalidAmount();
        uint256 expectedBalance = feeBalanceToken[token] + amount;
        if (IERC20(token).balanceOf(address(this)) < expectedBalance) revert FeeInsufficientBalance();
        feeBalanceToken[token] = expectedBalance;
        emit FeeDeposited(token, amount, feeType);
    }

    /**
     * @notice Releases tracked fee tokens to the rebalancer caller.
     * @param token Fee token to release.
     * @param amount Token amount to release.
     * @param to Recipient receiving the tokens, which must be the caller.
     * @return releasedAmount Amount actually released.
     */
    function releaseTokenForRebalance(
        address token,
        uint256 amount,
        address to
    ) external override onlySettlerOrRebalancer whenNotPaused nonReentrant returns (uint256 releasedAmount) {
        if (token == address(0) || to == address(0)) revert InvalidAddress();
        if (to != msg.sender) revert Unauthorized();
        if (amount == 0) revert InvalidAmount();

        uint256 tracked = feeBalanceToken[token];
        if (tracked < amount) revert FeeInsufficientBalance();

        feeBalanceToken[token] = tracked - amount;
        IERC20(token).safeTransfer(to, amount);
        emit FeeTokenReleasedForRebalance(token, to, amount);
        return amount;
    }

    /**
     * @notice Refuels relayer wallets from accumulated native fees.
     * @param recipients Relayer recipient addresses.
     * @param amounts Native amounts sent to each recipient.
     */
    function RefuelRelayers(address[] calldata recipients, uint256[] calldata amounts) external onlyExecutor nonReentrant whenNotPaused {
        if (recipients.length != amounts.length) revert InvalidAmount();
        if (vaultroSettler == address(0)) revert InvalidAddress();

        IVaultroSettler currentSettler = IVaultroSettler(vaultroSettler);

        uint256 totalNeeded = 0;
        for (uint256 i = 0; i < amounts.length;) {
            if (recipients[i] == address(0)) revert InvalidAddress();
            if (amounts[i] == 0) revert InvalidAmount();
            if (!currentSettler.isRelayer(recipients[i])) revert RefuelRecipientNotAllowed(recipients[i]);
            totalNeeded += amounts[i];
            unchecked { ++i; }
        }

        if (feeBalanceNative < totalNeeded) revert FeeInsufficientBalance();
        feeBalanceNative -= totalNeeded;

        for (uint256 i = 0; i < recipients.length;) {
            (bool success, ) = payable(recipients[i]).call{value: amounts[i]}("");
            if (!success) revert TransferFailed();
            emit RelayerRefueled(recipients[i], amounts[i]);
            unchecked { ++i; }
        }
    }

    /**
     * @notice Updates the operational wallet allowed to refuel relayers without full owner powers.
     * @param newExecutor New executor wallet.
     */
    function setExecutor(address newExecutor) external onlyOwner {
        if (newExecutor == address(0)) revert InvalidAddress();
        emit ExecutorUpdated(vaultroExecutor, newExecutor);
        vaultroExecutor = newExecutor;
    }

    /**
     * @notice Updates the emergency guardian.
     * @dev The guardian can pause accounting operations but cannot unpause,
     * change configuration or move funds. Zero address disables the role.
     * @param newGuardian New guardian wallet.
     */
    function setGuardian(address newGuardian) external onlyOwner {
        emit GuardianUpdated(guardian, newGuardian);
        guardian = newGuardian;
    }

    /**
     * @notice Pauses fee deposits, releases and refuels.
     * @dev Callable by the owner or the guardian. Owner withdrawals and
     * rescues remain available during a pause.
     */
    function pause() external {
        if (msg.sender != owner() && msg.sender != guardian) revert Unauthorized();
        _pause();
    }

    /**
     * @notice Unpauses the fee contract.
     * @dev Only the owner can unpause, so a compromised guardian cannot lock
     * the system or prevent an emergency exit.
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    /**
     * @notice Withdraws the full tracked balance of one token to the treasury wallet.
     * @param token Token address or zero for native coin.
     */
    function withdrawAll(address token) external onlyOwner nonReentrant {
        _doWithdraw(token);
    }

    /**
     * @notice Withdraws the full tracked balances of multiple tokens to the treasury wallet.
     * @param tokens Token list, using zero address for native coin.
     */
    function withdrawAllBatch(address[] calldata tokens) external onlyOwner nonReentrant {
        for (uint256 i = 0; i < tokens.length;) {
            _doWithdraw(tokens[i]);
            unchecked { ++i; }
        }
    }

    function _doWithdraw(address token) private {
        address treasury = vaultroTreasury;
        if (treasury == address(0)) revert InvalidAddress();

        uint256 amount;
        if (token == address(0)) {
            amount = feeBalanceNative;
            if (amount > 0) {
                feeBalanceNative = 0;
                (bool success, ) = payable(treasury).call{value: amount}("");
                if (!success) revert TransferFailed();
                emit FeesWithdrawn(token, treasury, amount);
            }
        } else {
            amount = feeBalanceToken[token];
            if (amount > 0) {
                feeBalanceToken[token] = 0;
                IERC20(token).safeTransfer(treasury, amount);
                emit FeesWithdrawn(token, treasury, amount);
            }
        }
    }

    /**
     * @notice Rescues untracked surplus for one token without touching accounted fee balances.
     * @param token Token address or zero for native coin.
     * @param to Recipient of the rescued surplus.
     */
    function rescueAll(address token, address to) external onlyOwner nonReentrant {
        _doRescue(token, to);
    }

    /**
     * @notice Rescues untracked surplus for multiple tokens without touching accounted fee balances.
     * @param tokens Token list, using zero address for native coin.
     * @param to Recipient of the rescued surplus.
     */
    function rescueAllBatch(address[] calldata tokens, address to) external onlyOwner nonReentrant {
        if (to == address(0)) revert InvalidAddress();
        for (uint256 i = 0; i < tokens.length;) {
            _doRescue(tokens[i], to);
            unchecked { ++i; }
        }
    }

    function _doRescue(address token, address to) internal {
        if (to == address(0)) revert InvalidAddress();

        uint256 actualBalance = token == address(0) ? address(this).balance : IERC20(token).balanceOf(address(this));
        uint256 accountedFees = token == address(0) ? feeBalanceNative : feeBalanceToken[token];

        if (actualBalance > accountedFees) {
            uint256 surplus = actualBalance - accountedFees;
            if (token == address(0)) {
                (bool success, ) = payable(to).call{value: surplus}("");
                if (!success) revert TransferFailed();
            } else {
                IERC20(token).safeTransfer(to, surplus);
            }
            emit TokensRescued(token, to, surplus);
        }
    }

    /**
     * @notice Updates the treasury wallet receiving owner withdrawals.
     * @param vaultroTreasury_ New treasury wallet.
     */
    function setTreasuryWallet(address vaultroTreasury_) external onlyOwner {
        if (vaultroTreasury_ == address(0)) revert InvalidAddress();
        emit TreasuryWalletUpdated(vaultroTreasury, vaultroTreasury_);
        vaultroTreasury = vaultroTreasury_;
    }

    /**
     * @notice Updates the Settler allowed to mutate tracked fee balances.
     * @param settler_ New Settler proxy address.
     */
    function setSettler(address settler_) external onlyOwner {
        if (settler_ == address(0)) revert InvalidAddress();
        emit SettlerUpdated(vaultroSettler, settler_);
        vaultroSettler = settler_;
    }

    /**
     * @notice Updates the rebalancer authorized to release and re-credit rebalance flows.
     * @param rebalancer_ New VaultroRebalancer address.
     */
    function setRebalancer(address rebalancer_) external onlyOwner {
        if (rebalancer_ == address(0)) revert InvalidAddress();
        emit RebalancerUpdated(vaultroRebalancer, rebalancer_);
        vaultroRebalancer = rebalancer_;
    }

    /**
     * @notice Accepts native fee inflows and explicit funding.
     */
    receive() external payable {}

    uint256[42] private __gap;
}

