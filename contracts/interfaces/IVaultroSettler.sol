// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "./IVaultroFee.sol";

/**
 * @title IVaultroSettler
 * @author Vaultro Labs
 * @notice Interface for the Settlement Layer.
 * @dev This interface documents the stable intent/recovery/rebalance primitives used off-chain.
 *      Each branded action exposes one complete normal entrypoint and one complete gasless entrypoint
 *      so explorers preserve product identity without duplicating overload families.
 */
interface IVaultroSettler {
    
    /**
     * @notice Signed intent payload executed by Settler.
     */
    struct Intent {
        /// @notice End user authorizing this intent.
        address user;
        /// @notice Target contract called by Settler.
        address target;
        /// @notice Encoded target calldata.
        bytes data;
        /// @notice Native value forwarded to target call.
        uint256 value;
        /// @notice Principal amount involved in operation.
        uint256 amount;
        /// @notice Unique intent identifier within epoch.
        uint256 intentId;
        /// @notice User epoch for mass-invalidation control.
        uint256 epoch;
        /// @notice Intent expiration timestamp.
        uint256 deadline;
        /// @notice Principal token pulled from user.
        address token;     // Token to pull (Principal)
        /// @notice Token used for fee payment.
        address feeToken;  // Token to pay fee in
        /// @notice Product service fee.
        uint256 serviceFee; // Fee for the product service (Swap, etc)
        /// @notice Gas fee component (native markup or token gasless fee).
        uint256 gasFee;     // Fee for the network gas (Markup or Gasless)
        /// @notice Minimum output for fee conversion safety.
        uint256 minAmountOut; // Slippage protection for Fee Swap
        /// @notice Fee type enum serialized as uint256.
        uint256 feeType;   // Enum mapped to uint256
        /// @notice User EIP-712 signature over this intent.
        bytes signature;
    }

    /**
     * @notice Fee-swap payload used only in gasless settlements.
     * @dev This payload is executed by Settler via Router against an approved aggregator.
     */
    struct FeeSwapData {
        /// @notice Input fee token address.
        address tokenIn;
        /// @notice Output token address (must be native zero address).
        address tokenOut;
        /// @notice Input amount expected by aggregator calldata.
        uint256 amountIn;
        /// @notice Minimum native output required for slippage protection.
        uint256 minAmountOut;
        /// @notice Aggregator contract to call (must be approved in Router).
        address aggregator;
        /// @notice Aggregator calldata.
        bytes data;
        /// @notice Optional approval spender override.
        address spender;
        /// @notice Expiration timestamp for this fee swap route.
        uint256 deadline;
    }

    /**
     * @notice Rebalance request used to convert accumulated fee tokens into native coin.
     */
    struct FeeRebalanceRequest {
        /// @notice Fee token tracked in VaultroFee.
        address token;
        /// @notice Amount to convert from token to native.
        uint256 amountIn;
        /// @notice Product type used for accounting attribution in VaultroFee.
        uint256 feeType;
        /// @notice Swap route payload validated and executed through Router.
        FeeSwapData feeSwap;
    }

    /**
     * @notice EIP-2612 permit payload consumed before intent execution.
     */
    struct PermitData {
        /// @notice Token contract supporting permit.
        address token;
        /// @notice Token owner signing the permit.
        address owner;
        /// @notice Allowance value granted to the configured ERC-2612 spender (VaultroPermit).
        uint256 value;
        /// @notice Permit deadline timestamp.
        uint256 deadline;
        /// @notice Signature v field.
        uint8 v;
        /// @notice Signature r field.
        bytes32 r;
        /// @notice Signature s field.
        bytes32 s;
    }

    /**
     * @notice Setup data for activating VaultroPassport and VaultroPermit in a single transaction.
     * @dev Used on first transactions to combine activation with the intent execution.
     */
    struct SetupData {
        // VaultroPassport activation (optional - leave signature empty to skip)
        /// @notice Passport activation intent id.
        uint256 passportIntentId;
        /// @notice Passport activation deadline.
        uint256 passportDeadline;
        /// @notice Passport activation signature.
        bytes passportSignature;
        // VaultroPermit activation (optional - leave signature empty to skip)
        /// @notice Token linked to activation permit.
        address permitToken;
        /// @notice Permit activation intent id.
        uint256 permitIntentId;
        /// @notice Permit activation deadline.
        uint256 permitDeadline;
        /// @notice Permit activation signature.
        bytes permitSignature;
    }

    // --- Events ---
    /// @notice Emitted when an intent digest is successfully executed.
    /// @param intentHash Signed intent digest.
    /// @param user Intent owner.
    /// @param intentId Intent identifier.
    event IntentExecuted(bytes32 indexed intentHash, address indexed user, uint256 intentId);
    /// @notice Emitted when settlement flow completes.
    /// @param user Intent owner.
    /// @param token Principal token.
    /// @param amount Principal amount.
    /// @param fee Total charged fee.
    /// @param intentId Intent identifier.
    event IntentSettled(address indexed user, address indexed token, uint256 amount, uint256 fee, uint256 intentId);
    /// @notice Emitted when one fee component is processed.
    /// @param token Fee token address or zero for native.
    /// @param amount Fee amount.
    /// @param feeType Fee product type.
    /// @param converted True when token fee was converted to native.
    event FeeProcessed(address indexed token, uint256 amount, IVaultroFee.FeeType feeType, bool converted);
    /// @notice Emitted with full fee split for observability.
    /// @param user Intent owner.
    /// @param product Product identifier.
    /// @param gasless Whether settlement was gasless.
    /// @param token Fee token.
    /// @param gasFeeNative Gas fee charged in native coin.
    /// @param gasFeeToken Gas fee charged in token.
    /// @param serviceFeeNative Service fee charged in native coin.
    /// @param serviceFeeToken Service fee charged in token.
    event FeeBreakdown(address indexed user, uint8 indexed product, bool gasless, address token, uint256 gasFeeNative, uint256 gasFeeToken, uint256 serviceFeeNative, uint256 serviceFeeToken);
    /// @notice Emitted with jackpot granular split.
    /// @param user Intent owner.
    /// @param token Principal token.
    /// @param poolAmount Amount sent to jackpot pool.
    /// @param gasFeeNative Gas fee charged in native coin.
    /// @param gasFeeToken Gas fee charged in token.
    event JackpotBreakdown(address indexed user, address token, uint256 poolAmount, uint256 gasFeeNative, uint256 gasFeeToken);
    /// @notice Emitted when the VaultroFee contract address is updated.
    /// @param previousVaultroFee Previous VaultroFee contract address.
    /// @param newVaultroFee New VaultroFee contract address.
    event VaultroFeeUpdated(address indexed previousVaultroFee, address indexed newVaultroFee);
    /// @notice Emitted when the trusted Router address is updated.
    /// @param previousRouter Previous Router address.
    /// @param newRouter New Router address.
    event RouterUpdated(address indexed previousRouter, address indexed newRouter);
    /// @notice Emitted when the recovery contract address is updated.
    /// @param previousRecoveryTSS Previous recovery contract address.
    /// @param newRecoveryTSS New recovery contract address.
    event RecoveryTSSUpdated(address indexed previousRecoveryTSS, address indexed newRecoveryTSS);
    /// @notice Emitted when the VaultroPermit allowance manager address is updated.
    /// @param previousPermit Previous VaultroPermit address.
    /// @param newPermit New VaultroPermit address.
    event VaultroPermitUpdated(address indexed previousPermit, address indexed newPermit);
    /// @notice Emitted when the ERC-2612 spender used for permit approvals changes.
    /// @param previousSpender Previous permit spender address.
    /// @param newSpender New permit spender address.
    event PermitSpenderUpdated(address indexed previousSpender, address indexed newSpender);
    /// @notice Emitted when the central allowlist registry address is updated.
    /// @param previousRegistry Previous VaultroRegistry address.
    /// @param newRegistry New VaultroRegistry address.
    event RegistryUpdated(address indexed previousRegistry, address indexed newRegistry);
    /// @notice Emitted when the allowlisted Jackpot contract address is updated.
    /// @param previousJackpot Previous Jackpot contract address.
    /// @param newJackpot New Jackpot contract address.
    event JackpotUpdated(address indexed previousJackpot, address indexed newJackpot);
    /// @notice Emitted when a target/selector pair allowlist entry changes.
    /// @param target Target contract address.
    /// @param selector Target function selector.
    /// @param allowed New allowlist status.
    event TargetSelectorUpdated(address indexed target, bytes4 indexed selector, bool allowed);
    /// @notice Emitted when stranded assets are rescued from the Settler proxy.
    /// @param token Token address or zero for native coin.
    /// @param to Rescue recipient.
    /// @param amount Amount rescued.
    event TokensRescued(address indexed token, address indexed to, uint256 amount);
    /// @notice Emitted when the emergency guardian address is updated.
    /// @param previousGuardian Previous guardian address.
    /// @param newGuardian New guardian address.
    event GuardianUpdated(address indexed previousGuardian, address indexed newGuardian);
    /// @notice Emitted when excess native value supplied with an intent is refunded to the user.
    /// @param user Intent owner receiving the refund.
    /// @param token Principal token of the settled intent.
    /// @param amount Native amount refunded.
    event ExcessRefunded(address indexed user, address indexed token, uint256 amount);
    /// @notice Emitted when passport activation is requested for an already active user.
    /// @param user User whose passport was already active.
    event PassportAlreadyActive(address indexed user);

    // Epoch Management
    /**
     * @notice Returns current user intent epoch.
     * @param user User address.
     * @return Current epoch value.
     */
    function intentEpoch(address user) external view returns (uint256);

    /**
     * @notice Increments caller epoch, invalidating previously signed intents.
     */
    function resetIntentEpoch() external;

    /**
     * @notice Increments epoch for a specific user after successful recovery.
     * @param user User address whose epoch should be incremented.
     */
    function resetUserIntentEpoch(address user) external;

    // Passport & Activation
    /**
     * @notice Consumes VaultroPassport activation signature.
     * @param user User being activated.
     * @param intentId Intent id used for replay protection.
     * @param deadline Signature deadline.
     * @param signature EIP-712 signature payload.
     */
    function vaultroPassport(address user, uint256 intentId, uint256 deadline, bytes calldata signature) external payable;

    /**
     * @notice Consumes VaultroPermit activation signature.
     * @param user User being activated.
     * @param token Token linked to activation context.
     * @param intentId Intent id used for replay protection.
     * @param deadline Signature deadline.
     * @param signature EIP-712 signature payload.
     */
    function verifyVaultroActivation(address user, address token, uint256 intentId, uint256 deadline, bytes calldata signature) external payable;

    /**
     * @notice Returns whether an address is an approved relayer.
     * @param relayer Address to check.
     * @return True if the address is an approved relayer.
     */
    function isRelayer(address relayer) external view returns (bool);

    /**
     * @notice Updates the allowance manager used by Settler.
     * @param newPermit New VaultroPermit address.
     */
    function setVaultroPermit(address newPermit) external;

    /**
     * @notice Updates the ERC-2612 spender authorized on user tokens.
     * @dev Must match the VaultroPermit contract that performs `pull`, otherwise the
     *      signed allowance will not authorize the subsequent token transfer.
     * @param newSpender New permit spender address.
     */
    function setPermitSpender(address newSpender) external;

    /**
     * @notice Updates the central allowlist registry.
     * @param newRegistry New VaultroRegistry address.
     */
    function setRegistry(address newRegistry) external;

    /**
     * @notice Rescues the full balance of one asset held by the Settler.
     * @dev Intended for accidental transfers or stranded balances on the proxy.
     * @param token Token address or zero address for native coin.
     * @param to Rescue recipient.
     */
    function rescueAll(address token, address to) external;

    /**
     * @notice Rescues the full balance of multiple assets held by the Settler.
     * @dev Intended for accidental transfers or stranded balances on the proxy.
     * @param tokens Token list, using zero address for native coin.
     * @param to Rescue recipient.
     */
    function rescueAllBatch(address[] calldata tokens, address to) external;

    /**
     * @notice Settles a signed intent using the complete Vaultro intent entrypoint.
     * @dev Callers should pass an empty permit array and zeroed setup bundle when no bootstrap is required.
     * @param intent Signed intent payload.
     * @param permits Optional permit payload list.
     * @param setup Optional first-use activation bundle.
     */
    function settleIntent(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable;

    /**
     * @notice Explorer-labeled transfer settlement entrypoint.
     * @param intent Signed intent payload.
     * @param permits Optional permit payload list.
     * @param setup Optional first-use activation bundle.
     */
    function vaultroTransfer(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable;

    /**
     * @notice Explorer-labeled pay settlement entrypoint.
     * @param intent Signed intent payload.
     * @param permits Optional permit payload list.
     * @param setup Optional first-use activation bundle.
     */
    function vaultroPay(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable;

    /**
     * @notice Explorer-labeled swap settlement entrypoint.
     * @param intent Signed intent payload.
     * @param permits Optional permit payload list.
     * @param setup Optional first-use activation bundle.
     */
    function vaultroSwap(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable;

    /**
     * @notice Explorer-labeled bridge settlement entrypoint.
     * @param intent Signed intent payload.
     * @param permits Optional permit payload list.
     * @param setup Optional first-use activation bundle.
     */
    function vaultroBridge(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable;

    /**
     * @notice Explorer-labeled recovery settlement entrypoint.
     * @param intent Signed intent payload.
     * @param permits Optional permit payload list.
     * @param setup Optional first-use activation bundle.
     */
    function vaultroRecovery(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable;

    /**
     * @notice Explorer-labeled jackpot settlement entrypoint.
     * @param intent Signed intent payload.
     * @param permits Optional permit payload list.
     * @param setup Optional first-use activation bundle.
     */
    function vaultroJackpot(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable;

    /**
     * @notice Explorer-labeled gasless transfer settlement entrypoint.
     * @param intent Signed intent payload.
     * @param permits Optional permit payload list.
     * @param setup Optional first-use activation bundle.
     */
    function vaultroTransferGasless(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable;

    /**
     * @notice Explorer-labeled gasless pay settlement entrypoint.
     * @param intent Signed intent payload.
     * @param permits Optional permit payload list.
     * @param setup Optional first-use activation bundle.
     */
    function vaultroPayGasless(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable;

    /**
     * @notice Explorer-labeled gasless swap settlement entrypoint.
     * @param intent Signed intent payload.
     * @param permits Optional permit payload list.
     * @param setup Optional first-use activation bundle.
     */
    function vaultroSwapGasless(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable;

    /**
     * @notice Explorer-labeled gasless bridge settlement entrypoint.
     * @param intent Signed intent payload.
     * @param permits Optional permit payload list.
     * @param setup Optional first-use activation bundle.
     */
    function vaultroBridgeGasless(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable;

    /**
     * @notice Explorer-labeled gasless recovery settlement entrypoint.
     * @param intent Signed intent payload.
     * @param permits Optional permit payload list.
     * @param setup Optional first-use activation bundle.
     */
    function vaultroRecoveryGasless(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable;

    /**
     * @notice Explorer-labeled gasless jackpot settlement entrypoint.
     * @param intent Signed intent payload.
     * @param permits Optional permit payload list.
     * @param setup Optional first-use activation bundle.
     */
    function vaultroJackpotGasless(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable;

    // --- Intent Execution Context ---
    /**
     * @notice Returns the user bound to the intent currently being executed by the Settler.
     * @dev Targets use this view to reject calldata that is not bound to the signed intent.
     * @return Address of the active intent user, or zero outside execution.
     */
    function activeIntentUser() external view returns (address);

    /**
     * @notice Returns the principal amount bound to the intent currently being executed.
     * @return Active intent principal amount, or zero outside execution.
     */
    function activeIntentAmount() external view returns (uint256);

    /**
     * @notice Returns the native value bound to the intent currently being executed.
     * @return Active intent native value, or zero outside execution.
     */
    function activeIntentValue() external view returns (uint256);

    /**
     * @notice Returns the principal token bound to the intent currently being executed.
     * @return Active intent principal token, or zero outside execution.
     */
    function activeIntentToken() external view returns (address);

    /**
     * @notice Returns whether a target/selector pair is allowed to be called by an intent.
     * @param target Target contract address.
     * @param selector Target function selector.
     * @return True when the selector is allowed for the target.
     */
    function isAllowedSelector(address target, bytes4 selector) external view returns (bool);

    /**
     * @notice Allows or blocks one selector for an externally allowlisted target.
     * @dev Router, RecoveryTSS and Jackpot selectors are fixed in code and cannot be changed here.
     * @param target Target contract address.
     * @param selector Function selector.
     * @param allowed New allowlist status.
     */
    function setTargetSelector(address target, bytes4 selector, bool allowed) external;

    /**
     * @notice Updates the Jackpot contract explicitly allowlisted by the Settler.
     * @param newJackpot New VaultroJackpot proxy address.
     */
    function setVaultroJackpot(address newJackpot) external;
}
