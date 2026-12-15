// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

/**
 * @title IVaultroRegistry
 * @author Vaultro Labs
 * @notice Central allowlist for non-critical Vaultro execution targets.
 */
interface IVaultroRegistry {
    /**
     * @notice Emitted when the registry is initialized with its first owner.
     * @param initialOwner Address receiving ownership of the registry.
     */
    event RegistryInitialized(address indexed initialOwner);

    /**
     * @notice Emitted when the emergency guardian changes.
     * @param previousGuardian Previous guardian address.
     * @param newGuardian New guardian address.
     */
    event GuardianUpdated(address indexed previousGuardian, address indexed newGuardian);

    /**
     * @notice Emitted when a role is granted to or revoked from an account.
     * @param role Role identifier that changed.
     * @param account Account whose role membership changed.
     * @param allowed True when the role was granted, false when revoked.
     * @param caller Address that performed the update.
     */
    event RoleUpdated(bytes32 indexed role, address indexed account, bool allowed, address indexed caller);

    /**
     * @notice Emitted when untracked surplus is rescued from the registry.
     * @param token Token address, or the zero address for native coin.
     * @param to Recipient receiving the rescued assets.
     * @param amount Amount rescued.
     */
    event TokensRescued(address indexed token, address indexed to, uint256 amount);

    /**
     * @notice Returns the role identifier for approved execution targets.
     * @return Role identifier as a bytes32 value.
     */
    function TARGET_ROLE() external view returns (bytes32);

    /**
     * @notice Returns the role identifier for approved swap aggregators.
     * @return Role identifier as a bytes32 value.
     */
    function SWAP_AGGREGATOR_ROLE() external view returns (bytes32);

    /**
     * @notice Returns the role identifier for approved bridge protocols.
     * @return Role identifier as a bytes32 value.
     */
    function BRIDGE_ROLE() external view returns (bytes32);

    /**
     * @notice Returns the role identifier for approved relayers.
     * @return Role identifier as a bytes32 value.
     */
    function RELAYER_ROLE() external view returns (bytes32);

    /**
     * @notice Returns the role identifier for explicitly supported settlement tokens.
     * @return Role identifier granted only to reviewed exact-transfer, non-rebasing tokens.
     */
    function SETTLEMENT_TOKEN_ROLE() external view returns (bytes32);

    /**
     * @notice Checks whether an account is allowed for a given role.
     * @param role Role identifier to check.
     * @param account Account to inspect.
     * @return True when the account holds the role.
     */
    function isAllowed(bytes32 role, address account) external view returns (bool);

    /**
     * @notice Allows or revokes a role for one account.
     * @param role Role identifier to update.
     * @param account Account whose role membership changes.
     * @param allowed True to grant the role, false to revoke it.
     */
    function setRole(bytes32 role, address account, bool allowed) external;

    /**
     * @notice Allows or revokes several roles for several accounts in one call.
     * @param roles Role identifiers to update.
     * @param accounts Accounts whose role memberships change.
     * @param allowed Grant flags aligned with the other arrays.
     */
    function setRoles(bytes32[] calldata roles, address[] calldata accounts, bool[] calldata allowed) external;

    /**
     * @notice Rescues a stuck token to the designated recipient.
     * @param token Token to rescue.
     * @param to Recipient receiving the rescued tokens.
     */
    function rescueAll(address token, address to) external;

    /**
     * @notice Rescues several stuck tokens to the designated recipient.
     * @param tokens Tokens to rescue.
     * @param to Recipient receiving the rescued tokens.
     */
    function rescueAllBatch(address[] calldata tokens, address to) external;
}
