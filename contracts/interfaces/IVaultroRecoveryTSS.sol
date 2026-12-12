// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

/**
 * @title IVaultroRecoveryTSS
 * @author Vaultro Labs
 * @notice Interface for Recovery TSS Social Recovery.
 */
interface IVaultroRecoveryTSS {

    /**
     * @notice Lifecycle states for a recovery request.
     */
    enum RecoveryState {
        NONE,          // No active recovery
        INITIATED      // Recovery committed, waiting for timelock
    }

    /**
     * @notice Recovery configuration stored on-chain for transparency.
     * @dev Guardians are NOT immutable: the account can rotate them with
     *      `requestGuardianUpdate` followed by `finalizeGuardianUpdate` after the timelock.
     *      The authorized signer is temporary and only acts inside `revealSeed` (with its own
     *      intent); it never signs on behalf of the account at the Settler, and no ERC-1271
     *      account-abstraction signing is implemented here.
     */
    struct RecoveryConfig {
        /// @notice Number of guardians required for quorum.
        uint256 threshold;
        /// @notice Guardian addresses for this account, rotatable through the update flow.
        address[] recoverys;  // Stored on-chain for trustless verification
        /// @notice Encrypted recovery seed payload (sealed).
        bytes sealedSeed;
    }

    /// @notice Emitted when protection is first configured for an account.
    /// @param account Protected account.
    /// @param threshold Initial guardian approval threshold.
    event ProtectionSetup(address indexed account, uint256 threshold);
    /// @notice Emitted when a guardian/threshold rotation is queued behind a timelock.
    /// @param account Protected account whose guardians are rotated.
    /// @param previousThreshold Threshold before the requested rotation.
    /// @param newThreshold Threshold after the rotation is applied.
    /// @param executableAt Timestamp when the rotation becomes executable.
    event GuardianUpdateRequested(
        address indexed account, uint256 indexed previousThreshold, uint256 newThreshold, uint256 executableAt
    );
    /// @notice Emitted when a queued guardian/threshold rotation is applied.
    /// @param account Protected account whose rotation was applied.
    /// @param previousThreshold Threshold before the rotation.
    /// @param newThreshold Threshold after the rotation.
    event GuardianUpdateFinalized(address indexed account, uint256 previousThreshold, uint256 newThreshold);
    /// @notice Emitted when a queued guardian/threshold rotation is cancelled.
    /// @param account Protected account whose rotation was cancelled.
    event GuardianUpdateCancelled(address indexed account);
    /// @notice Emitted when a timelocked recovery request is committed.
    /// @param account Protected account undergoing recovery.
    /// @param authorizedSigner Temporary signer authorized during the reveal window.
    /// @param revealTime Timestamp from which the seed may be revealed.
    event RecoveryTSSInitiated(address indexed account, address indexed authorizedSigner, uint256 revealTime);
    /// @notice Emitted at initialization to capture the starting recovery nonce.
    /// @param account Account whose initial nonce is recorded (the initial owner).
    /// @param nonce Initial recovery nonce value (zero for a fresh proxy).
    event RecoveryNonceInitialized(address indexed account, uint256 nonce);
    /// @notice Emitted when the sealed recovery seed is revealed to the account.
    /// @param account Protected account whose seed was revealed.
    event SeedTSSRevealed(address indexed account);
    /// @notice Emitted when an in-flight recovery is cancelled or expires.
    /// @param account Protected account whose recovery was cancelled.
    /// @param reason Human-readable cancellation reason.
    event RecoveryCancelled(address indexed account, string reason);
    /// @notice Emitted when the Settler authority changes.
    /// @param oldSettler Previous Settler address.
    /// @param newSettler New Settler address.
    event SettlerUpdated(address indexed oldSettler, address indexed newSettler);
    /// @notice Emitted when the emergency guardian changes.
    /// @param previousGuardian Previous guardian address.
    /// @param newGuardian New guardian address.
    event GuardianUpdated(address indexed previousGuardian, address indexed newGuardian);
    /// @notice Emitted for every explorer-labeled action routed through the gateway.
    /// @param user Explicit intent owner.
    /// @param action Action label (e.g. "Recovery").
    /// @param count Number of self-calls in the batch.
    event VaultroAction(address indexed user, string action, uint256 count);
    /// @notice Emitted when untracked surplus is rescued for one token.
    /// @param token Token address, or zero for native coin.
    /// @param to Rescue recipient.
    /// @param amount Surplus amount transferred.
    event TokensRescued(address indexed token, address indexed to, uint256 amount);

    /**
     * @notice Active recovery request details for an account.
     */
    struct RecoveryRequest {
        /// @notice Current state of the recovery request.
        RecoveryState state;
        /// @notice Timestamp when recovery was initiated.
        uint256 initiationTime;
        /// @notice Temporary signer authorized during reveal window.
        address authorizedSigner;
        /// @notice Encrypted seed snapshot used for this request.
        bytes sealedSeed;
        /// @notice Commitment hash binding request inputs.
        bytes32 recoveryCommit;
    }

    /**
     * @notice Configures or updates social recovery protection for an account.
     * @param account Account owner protected by this configuration.
     * @param recoverys Guardian list for threshold approval model.
     * @param threshold Minimum guardian quorum required.
     * @param sealedSeed Encrypted seed payload stored on-chain.
     */
    function setupRecoveryTSS(
        address account,
        address[] calldata recoverys,
        uint256 threshold,
        bytes calldata sealedSeed
    ) external;

    /**
     * @notice Starts a recovery request after off-chain guardian approvals.
     * @param account Account being recovered.
     * @param authorizedSigner Temporary signer for reveal completion.
     * @param sealedSeed Encrypted seed payload to be revealed later; must match the configured sealed seed.
     * @param signatures Guardian EIP-712 approvals binding account, signer, sealedSeedHash and nonce.
     */
    function recoverSeedTSS(
        address account,
        address authorizedSigner,
        bytes calldata sealedSeed,
        bytes[] calldata signatures
    ) external;

    /**
     * @notice Reveals the sealed seed once timelock and authorization checks pass.
     * @param account Account being recovered.
     * @return Encrypted seed payload for client-side decryption.
     */
    function revealSeed(address account) external returns (bytes memory);

    /**
     * @notice Cancels an active recovery request.
     * @param account Account whose request should be cancelled.
     */
    function cancelRecovery(address account) external;

    // Viewers
    /**
     * @notice Returns the temporary signer active only inside a valid reveal window.
     * @dev The signer is limited to the `revealSeed` recovery flow (with its own intent) and
     *      never signs on behalf of the account at the Settler. Guardians are rotatable via
     *      `requestGuardianUpdate`/`finalizeGuardianUpdate`; no EIP-1271 signing is implemented.
     * @param account Account to inspect.
     * @return Authorized reveal-window signer, or the account itself when none is active.
     */
    function getAuthorizedSigner(address account) external view returns (address);

    /**
     * @notice Returns whether account has recovery protection configured.
     * @param account Account to inspect.
     * @return True when protection exists.
     */
    function hasProtection(address account) external view returns (bool);

    /**
     * @notice Returns current state of the recovery request.
     * @param account Account to inspect.
     * @return Current request state.
     */
    function getRecoveryState(address account) external view returns (RecoveryState);

    /**
     * @notice Returns full recovery request struct.
     * @param account Account to inspect.
     * @return Active recovery request data.
     */
    function getRecoveryRequest(address account) external view returns (RecoveryRequest memory);

    /**
     * @notice Returns full recovery configuration struct.
     * @param account Account to inspect.
     * @return Current recovery configuration.
     */
    function getRecoveryConfig(address account) external view returns (RecoveryConfig memory);

    /**
     * @notice Returns guardian list for an account.
     * @param account Account to inspect.
     * @return Guardian addresses.
     */
    function getRecoverys(address account) external view returns (address[] memory);

    /**
     * @notice Queues a timelocked guardian/threshold rotation for an account.
     * @param account Account whose guardians are being rotated.
     * @param recoverys New guardian list for the account.
     * @param threshold New approval threshold.
     * @param sealedSeed New sealed recovery seed payload.
     */
    function requestGuardianUpdate(
        address account,
        address[] calldata recoverys,
        uint256 threshold,
        bytes calldata sealedSeed
    ) external;

    /**
     * @notice Applies a queued guardian/threshold rotation after its timelock.
     * @param account Account whose queued rotation is applied.
     */
    function finalizeGuardianUpdate(address account) external;

    /**
     * @notice Cancels a queued rotation without touching the active configuration.
     * @param account Account whose queued rotation is cancelled.
     */
    function cancelGuardianUpdate(address account) external;

    /**
     * @notice Returns the queued rotation for an account.
     * @param account Account whose pending rotation is inspected.
     * @return guardians Guardians in the queued rotation.
     * @return threshold Approval threshold in the queued rotation.
     * @return executableAt Timestamp when the rotation becomes executable.
     */
    function getPendingGuardianUpdate(address account)
        external
        view
        returns (address[] memory guardians, uint256 threshold, uint256 executableAt);

    /**
     * @notice Executes a recovery batch with an explicit intent owner.
     * @param user Explicit intent owner.
     * @param data Encoded recovery self-calls.
     * @return results ABI-encoded self-call results.
     */
    function vaultroRecovery(address user, bytes[] calldata data) external payable returns (bytes[] memory results);
}
