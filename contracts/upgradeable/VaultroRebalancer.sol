// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable2Step.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import "../interfaces/IVaultroFee.sol";
import "../interfaces/IVaultroRebalancer.sol";
import "../interfaces/IVaultroRouter.sol";

/**
 * @title VaultroRebalancer
 * @author Vaultro Labs
 * @notice Immutable orchestrator for accumulated fee-token conversion into native coin.
 * @dev Swap execution stays in VaultroRouter. This contract only coordinates Fee -> Router -> Fee.
 */
contract VaultroRebalancer is IVaultroRebalancer, Ownable2Step, ReentrancyGuardTransient, Pausable {
    using SafeERC20 for IERC20;

    IVaultroFee public immutable vaultroFee;
    IVaultroRouter public immutable router;

    /// @notice Emergency guardian allowed to pause rebalancing but never to unpause or move funds.
    address public guardian;
    /// @notice Operational wallet allowed to execute rebalances without full owner powers.
    address public executor;

    /// @notice Reverts when a required address is the zero address.
    error InvalidAddress();

    /// @notice Reverts when an amount is zero or a batch is empty.
    error InvalidAmount();

    /// @notice Reverts when fee-swap parameters are inconsistent or expired.
    error InvalidFeeSwapData();

    /// @notice Reverts when the native proceeds are below the configured minimum.
    error SlippageExceeded();

    /// @notice Reverts when a native-coin or ERC-20 transfer fails.
    error TransferFailed();

    /// @notice Reverts when the caller is not the owner, the executor or the guardian as required.
    error Unauthorized();

    /// @notice Restricts a call to the owner or the designated executor.
    modifier onlyExecutorOrOwner() {
        if (msg.sender != owner() && msg.sender != executor) revert Unauthorized();
        _;
    }

    constructor(address fee_, address router_, address initialOwner) Ownable(initialOwner) {
        if (fee_ == address(0) || router_ == address(0) || initialOwner == address(0)) revert InvalidAddress();
        vaultroFee = IVaultroFee(fee_);
        router = IVaultroRouter(router_);
    }

    /**
     * @notice Converts one fee-token batch into native through the Router.
     * @param request Rebalance parameters including token and swap data.
     * @return nativeReceived Native amount received from the swap.
     */
    function rebalance(RebalanceRequest calldata request)
        external
        override
        onlyExecutorOrOwner
        whenNotPaused
        nonReentrant
        returns (uint256 nativeReceived)
    {
        nativeReceived = _rebalance(request);
    }

    /**
     * @notice Converts several fee-token batches into native through the Router.
     * @param requests Rebalance parameters for each batch.
     * @return totalNativeReceived Total native amount received across all swaps.
     */
    function rebalanceBatch(RebalanceRequest[] calldata requests)
        external
        override
        onlyExecutorOrOwner
        whenNotPaused
        nonReentrant
        returns (uint256 totalNativeReceived)
    {
        if (requests.length == 0) revert InvalidAmount();
        for (uint256 i = 0; i < requests.length;) {
            totalNativeReceived += _rebalance(requests[i]);
            unchecked { ++i; }
        }
    }

    /**
     * @notice Updates the operational wallet allowed to execute rebalances.
     * @dev The executor cannot rescue assets, change settings or pause the contract.
     * @param newExecutor New executor wallet.
     */
    function setExecutor(address newExecutor) external onlyOwner {
        if (newExecutor == address(0)) revert InvalidAddress();
        emit ExecutorUpdated(executor, newExecutor);
        executor = newExecutor;
    }

    /**
     * @notice Updates the emergency guardian allowed to pause rebalancing.
     * @dev The guardian cannot unpause, move funds or change any setting.
     * @param newGuardian New guardian wallet.
     */
    function setGuardian(address newGuardian) external onlyOwner {
        if (newGuardian == address(0)) revert InvalidAddress();
        emit GuardianUpdated(guardian, newGuardian);
        guardian = newGuardian;
    }

    /**
     * @notice Pauses rebalancing. Callable by the owner or the emergency guardian.
     */
    function pause() external {
        if (msg.sender != owner() && msg.sender != guardian) revert Unauthorized();
        _pause();
    }

    /**
     * @notice Resumes rebalancing. Only the owner can unpause.
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    function _rebalance(RebalanceRequest calldata request) private returns (uint256 nativeReceived) {
        if (request.token == address(0) || request.amountIn == 0) revert InvalidAmount();
        if (request.feeSwap.aggregator == address(0) || request.feeSwap.data.length == 0) revert InvalidFeeSwapData();
        if (request.feeSwap.tokenIn != request.token || request.feeSwap.tokenOut != address(0)) revert InvalidFeeSwapData();
        if (request.feeSwap.amountIn != request.amountIn || request.feeSwap.minAmountOut == 0) revert InvalidFeeSwapData();
        if (request.feeSwap.deadline < block.timestamp) revert InvalidFeeSwapData();

        IVaultroFee.FeeType feeType = IVaultroFee.FeeType(request.feeType);
        uint256 releasedAmount = vaultroFee.releaseTokenForRebalance(request.token, request.amountIn, address(this));

        // The Router executes the swap from its own balance, so the released tokens
        // must be delivered before the call. Approving alone leaves the Router empty.
        IERC20(request.token).safeTransfer(address(router), releasedAmount);
        nativeReceived = router.swapFeeToNative(
            IVaultroRouter.FeeSwapParams({
                tokenIn: request.feeSwap.tokenIn,
                tokenOut: request.feeSwap.tokenOut,
                amountIn: request.feeSwap.amountIn,
                minAmountOut: request.feeSwap.minAmountOut,
                aggregator: request.feeSwap.aggregator,
                data: request.feeSwap.data,
                spender: request.feeSwap.spender,
                deadline: request.feeSwap.deadline
            })
        );

        if (nativeReceived < request.feeSwap.minAmountOut) revert SlippageExceeded();

        uint256 leftover = IERC20(request.token).balanceOf(address(this));
        if (leftover > 0) {
            IERC20(request.token).safeTransfer(address(vaultroFee), leftover);
            vaultroFee.notifyDeposit(feeType, request.token, leftover);
        }

        uint256 consumed = releasedAmount > leftover ? releasedAmount - leftover : 0;
        vaultroFee.depositSwapToNative{value: nativeReceived}(feeType, request.token, consumed);

        emit FeeTokenRebalanced(request.token, consumed, nativeReceived, feeType, request.feeSwap.aggregator);
    }

    /**
     * @notice Rescues the full balance of one asset held by this contract.
     * @param token Token address or zero for native coin.
     * @param to Rescue recipient.
     */
    function rescueAll(address token, address to) external onlyOwner nonReentrant {
        _doRescue(token, to);
    }

    /**
     * @notice Rescues the full balance of multiple assets held by this contract.
     * @param tokens Token list, using zero address for native coin.
     * @param to Rescue recipient.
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
        uint256 balance = token == address(0) ? address(this).balance : IERC20(token).balanceOf(address(this));
        if (balance > 0) {
            if (token == address(0)) {
                (bool success, ) = payable(to).call{value: balance}("");
                if (!success) revert TransferFailed();
            } else {
                IERC20(token).safeTransfer(to, balance);
            }
            emit TokensRescued(token, to, balance);
        }
    }

    /**
     * @notice Accepts native coin sent to this contract.
     */
    receive() external payable {}
}
