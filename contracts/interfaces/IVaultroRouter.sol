// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

/**
 * @title IVaultroRouter
 * @author Vaultro Labs
 * @notice Interface for Vaultro's main Router.
 */
interface IVaultroRouter {
    /**
     * @notice Router exposes semantic wrappers so explorers and analytics can distinguish
     *         Transfer, Pay, Swap and Bridge even though they all execute via the same core multicall path.
     */
    
    /**
     * @notice Parameters for swap execution through an approved aggregator.
     */
    struct SwapParams {
        /// @notice Input token address (zero for native).
        address tokenIn;
        /// @notice Output token address (zero for native).
        address tokenOut;
        /// @notice Amount of input token consumed.
        uint256 amountIn;
        /// @notice Minimum acceptable output amount.
        uint256 minAmountOut;
        /// @notice Approved aggregator to execute external swap calldata.
        address aggregator;
        /// @notice Aggregator-specific calldata.
        bytes data;
        /// @notice Optional spender override for token approval.
        address spender; // 0x0 if aggregator is spender
        /// @notice Unix deadline for swap validity.
        uint256 deadline;
    }

    /**
     * @notice Parameters for fee-token-to-native swap execution initiated by Settler.
     * @dev Used by gasless accounting flows to replenish native relayer budget.
     */
    struct FeeSwapParams {
        /// @notice Input token address (must be ERC20 in gasless fee flows).
        address tokenIn;
        /// @notice Output token address (must be zero/native).
        address tokenOut;
        /// @notice Amount of input token consumed.
        uint256 amountIn;
        /// @notice Minimum acceptable native output.
        uint256 minAmountOut;
        /// @notice Approved aggregator to execute external swap calldata.
        address aggregator;
        /// @notice Aggregator-specific calldata.
        bytes data;
        /// @notice Optional spender override for token approval.
        address spender;
        /// @notice Unix deadline for swap validity.
        uint256 deadline;
    }

    /**
     * @notice Parameters for token/native transfer operations.
     */
    struct TransferParams {
        /// @notice Token address (zero for native).
        address token;
        /// @notice Transfer amount.
        uint256 amount;
        /// @notice Recipient address.
        address to;
    }

    /**
     * @notice Parameters for bridge execution through approved protocol.
     */
    struct BridgeParams {
        /// @notice Approved bridge protocol contract.
        address bridgeAggregator;
        /// @notice Bridged token address (zero for native).
        address token;
        /// @notice Bridged amount.
        uint256 amount;
        /// @notice Bridge-specific calldata.
        bytes data;
        /// @notice Optional deadline (zero means no explicit deadline).
        uint256 deadline;
    }



    /**
     * @notice Parameters for configuring recovery protection.
     */
    struct RecoverySetupParams {
        /// @notice Account owner protected by this setup.
        address account;
        /// @notice Guardian list used by recovery contract.
        address[] recoverys;
        /// @notice Required guardian quorum.
        uint256 threshold;
        /// @notice Encrypted seed payload stored by recovery contract.
        bytes sealedSeed;
    }

    // --- Events ---
    /// @notice Emitted after a successful swap execution.
    /// @param user Intent owner receiving the output.
    /// @param tokenIn Input token address or zero for native.
    /// @param tokenOut Output token address or zero for native.
    /// @param amountIn Input amount consumed.
    /// @param amountOut Output amount received.
    event SwapExecuted(address indexed user, address indexed tokenIn, address indexed tokenOut, uint256 amountIn, uint256 amountOut);

    /// @notice Emitted after bridge initiation.
    /// @param user Intent owner initiating the bridge.
    /// @param token Bridged token address or zero for native.
    /// @param amount Bridged amount.
    /// @param bridgeAggregator Approved bridge protocol contract.
    event BridgeInitiated(address indexed user, address indexed token, uint256 amount, address bridgeAggregator);

    /// @notice Emitted when stranded assets are rescued from the Router proxy.
    /// @param token Token address or zero for native coin.
    /// @param to Rescue recipient.
    /// @param amount Amount rescued.
    event TokensRescued(address indexed token, address indexed to, uint256 amount);

    /// @notice Emitted when a product family pause flag is toggled.
    /// @param selector Product selector label encoded as bytes4 keccak tag.
    /// @param paused New pause status.
    event ProductPausedToggle(bytes4 indexed selector, bool paused);

    /// @notice Emitted with fee attribution for a router action.
    /// @param user Intent owner.
    /// @param product Product identifier.
    /// @param gasless Whether the settlement was gasless.
    /// @param token Fee token address.
    /// @param serviceFee Service fee component.
    /// @param gasFee Gas fee component.
    event FeeBreakdown(address indexed user, uint8 indexed product, bool gasless, address token, uint256 serviceFee, uint256 gasFee);

    /// @notice Emitted for an explorer-labeled branded router action.
    /// @param user Intent owner.
    /// @param action Product action label.
    /// @param count Number of calls in the batch.
    event VaultroAction(address indexed user, string action, uint256 count);

    /// @notice Emitted after fee tokens are swapped to native for the rebalancer.
    /// @param tokenIn Fee token swapped.
    /// @param amountIn Input amount consumed.
    /// @param amountOut Native amount received.
    /// @param aggregator Approved aggregator executing the swap.
    event FeeSwapExecuted(address indexed tokenIn, uint256 amountIn, uint256 amountOut, address indexed aggregator);

    /// @notice Emitted when the Settler address is updated.
    /// @param previousSettler Previous Settler address.
    /// @param newSettler New Settler address.
    event SettlerUpdated(address indexed previousSettler, address indexed newSettler);

    /// @notice Emitted when the rebalancer address is updated.
    /// @param previousRebalancer Previous rebalancer address.
    /// @param newRebalancer New rebalancer address.
    event RebalancerUpdated(address indexed previousRebalancer, address indexed newRebalancer);

    /// @notice Emitted when the central allowlist registry address is updated.
    /// @param previousRegistry Previous VaultroRegistry address.
    /// @param newRegistry New VaultroRegistry address.
    event RegistryUpdated(address indexed previousRegistry, address indexed newRegistry);

    /// @notice Emitted when the emergency guardian address is updated.
    /// @param previousGuardian Previous guardian address.
    /// @param newGuardian New guardian address.
    event GuardianUpdated(address indexed previousGuardian, address indexed newGuardian);

    /// @notice Emitted after a transfer action completes for the active intent user.
    /// @param user Intent owner.
    /// @param token Token address or zero for native.
    /// @param recipient Transfer recipient.
    /// @param amount Amount transferred.
    event VaultroTransferExecuted(address indexed user, address indexed token, address indexed recipient, uint256 amount);

    /// @notice Emitted after a multicall batch completes.
    /// @param user Intent owner.
    /// @param callCount Number of executed calls in the batch.
    event MulticallExecuted(address indexed user, uint256 callCount);

    /// @notice Emitted when an aggregator token approval is set or cleared.
    /// @param token Token address approved.
    /// @param spender Aggregator spender address.
    /// @param amount New allowance granted (zero when cleared).
    event AggregatorApprovalUpdated(address indexed token, address indexed spender, uint256 amount);

    /**
     * @notice Swaps fee tokens held in Router to native and returns proceeds to Settler.
     * @param params Fee swap parameters routed through an approved aggregator.
     * @return amountOut Native amount received.
     */
    function swapFeeToNative(FeeSwapParams calldata params) external payable returns (uint256 amountOut);

    /**
     * @notice Generic multicall gateway reserved for Settler.
     * @param user Explicit intent owner.
     * @param data Encoded router action calls.
     * @return results ABI-encoded subcall results.
     */
    function multicall(address user, bytes[] calldata data) external returns (bytes[] memory results);

    /**
     * @notice Explorer-labeled transfer gateway.
     * @param user Explicit intent owner for the batch.
     * @param data Encoded transfer action calls.
     * @return results ABI-encoded subcall results.
     */
    function vaultroTransfer(address user, bytes[] calldata data) external payable returns (bytes[] memory results);

    /**
     * @notice Explorer-labeled pay gateway.
     * @param user Explicit intent owner for the batch.
     * @param data Encoded pay action calls.
     * @return results ABI-encoded subcall results.
     */
    function vaultroPay(address user, bytes[] calldata data) external payable returns (bytes[] memory results);

    /**
     * @notice Explorer-labeled swap gateway.
     * @param user Explicit intent owner for the batch.
     * @param data Encoded swap action calls.
     * @return results ABI-encoded subcall results.
     */
    function vaultroSwap(address user, bytes[] calldata data) external payable returns (bytes[] memory results);

    /**
     * @notice Explorer-labeled bridge gateway.
     * @param user Explicit intent owner for the batch.
     * @param data Encoded bridge action calls.
     * @return results ABI-encoded subcall results.
     */
    function vaultroBridge(address user, bytes[] calldata data) external payable returns (bytes[] memory results);

    /**
     * @notice Executes one transfer action.
     * @param params Transfer parameters.
     */
    function transfer(TransferParams calldata params) external payable;

    /**
     * @notice Executes one swap action.
     * @param params Swap parameters.
     * @return amountOut Output amount returned to the user.
     */
    function swap(SwapParams calldata params) external payable returns (uint256 amountOut);

    /**
     * @notice Executes one bridge action.
     * @param params Bridge parameters.
     */
    function bridge(BridgeParams calldata params) external payable;
}

