// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "./IVaultroFee.sol";

/**
 * @title IVaultroRebalancer
 * @author Vaultro Labs
 * @notice Immutable fee-token to native orchestrator.
 */
interface IVaultroRebalancer {
    /**
     * @notice Parameters describing a fee-token swap executed through a router.
     */
    struct FeeSwapData {
        address tokenIn;
        address tokenOut;
        uint256 amountIn;
        uint256 minAmountOut;
        address aggregator;
        bytes data;
        address spender;
        uint256 deadline;
    }

    /**
     * @notice Parameters describing a single fee-token rebalance batch.
     */
    struct RebalanceRequest {
        address token;
        uint256 amountIn;
        uint8 feeType;
        FeeSwapData feeSwap;
    }

    /**
     * @notice Emitted when fee tokens are converted into native coin.
     * @param tokenIn Fee token consumed by the swap.
     * @param amountIn Fee-token amount consumed by the swap.
     * @param nativeOut Native amount received from the swap.
     * @param feeType Product fee bucket used for accounting.
     * @param aggregator Aggregator used to execute the swap.
     */
    event FeeTokenRebalanced(
        address indexed tokenIn,
        uint256 amountIn,
        uint256 nativeOut,
        IVaultroFee.FeeType feeType,
        address indexed aggregator
    );

    /**
     * @notice Emitted when untracked surplus is rescued from the rebalancer.
     * @param token Token address, or the zero address for native coin.
     * @param to Recipient receiving the rescued assets.
     * @param amount Amount rescued.
     */
    event TokensRescued(address indexed token, address indexed to, uint256 amount);

    /**
     * @notice Emitted when the operational executor changes.
     * @param previousExecutor Previous executor address.
     * @param newExecutor New executor address.
     */
    event ExecutorUpdated(address indexed previousExecutor, address indexed newExecutor);

    /**
     * @notice Emitted when the emergency guardian changes.
     * @param previousGuardian Previous guardian address.
     * @param newGuardian New guardian address.
     */
    event GuardianUpdated(address indexed previousGuardian, address indexed newGuardian);

    /**
     * @notice Converts fee tokens to native through an approved aggregator.
     * @param request Rebalance parameters including token and swap data.
     * @return nativeReceived Native amount received from the swap.
     */
    function rebalance(RebalanceRequest calldata request) external returns (uint256 nativeReceived);

    /**
     * @notice Executes several fee-token rebalances in one batch.
     * @param requests Rebalance parameters for each swap.
     * @return totalNativeReceived Total native amount received across all swaps.
     */
    function rebalanceBatch(RebalanceRequest[] calldata requests) external returns (uint256 totalNativeReceived);

    /**
     * @notice Updates the operational wallet allowed to execute rebalances.
     * @param newExecutor New executor wallet.
     */
    function setExecutor(address newExecutor) external;

    /**
     * @notice Updates the emergency guardian allowed to pause rebalancing.
     * @param newGuardian New guardian wallet.
     */
    function setGuardian(address newGuardian) external;

    /**
     * @notice Pauses rebalancing; callable by the owner or the emergency guardian.
     */
    function pause() external;

    /**
     * @notice Resumes rebalancing; only the owner can unpause.
     */
    function unpause() external;
}
