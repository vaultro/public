// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import "@openzeppelin/contracts/proxy/ERC1967/ERC1967Utils.sol";

/**
 * @title VaultroERC1967Proxy
 * @author Vaultro Labs
 * @notice Stable-address proxy for Vaultro product contracts.
 * @dev This proxy keeps upgrade authority in the proxy itself, which avoids
 *      bloating every implementation with UUPS logic and keeps the app
 *      permanently pointed at proxy addresses.
 */
contract VaultroERC1967Proxy is ERC1967Proxy {
    /// @notice Thrown when the caller is not the current proxy admin.
    error UnauthorizedProxyAdmin();
    /// @notice Thrown when the caller is not the pending proxy admin.
    error UnauthorizedPendingProxyAdmin();
    /// @notice Thrown when a disabled proxy admin action is attempted.
    error ProxyAdminActionDisabled();
    /// @notice Thrown when an admin address is zero.
    error InvalidAdmin();
    /// @notice Thrown when no initialization calldata is supplied at construction.
    error EmptyInitializationData();
    /// @notice Thrown when the requested upgrade delay exceeds the maximum.
    error InvalidUpgradeDelay();
    /// @notice Thrown when an immediate upgrade is attempted while a delay is configured.
    error UpgradeDelayActive();
    /// @notice Thrown when no upgrade is pending where one is required.
    error NoPendingUpgrade();
    /// @notice Thrown when a scheduled upgrade is executed before its delay elapses.
    /// @param readyAt Earliest timestamp at which the upgrade can be executed.
    error UpgradeNotReady(uint256 readyAt);
    /// @notice Thrown when supplied migration calldata differs from the scheduled hash.
    error UpgradeDataMismatch();
    /// @notice Thrown when an implementation address is zero or equal to the proxy.
    error InvalidImplementation();
    /// @notice Thrown when the upgrade delay is changed while an implementation upgrade is pending.
    error PendingUpgradeActive();
    /// @notice Thrown when a second delay reduction is scheduled while one is already pending.
    error PendingDelayChangeActive();
    /// @notice Thrown when no delay change is pending where one is required.
    error NoPendingDelayChange();

    /// @notice Emitted when a two-step proxy admin transfer is started.
    /// @param previousAdmin Current proxy admin.
    /// @param pendingAdmin New admin awaiting acceptance.
    event ProxyAdminTransferStarted(address indexed previousAdmin, address indexed pendingAdmin);
    /// @notice Emitted when a pending proxy admin transfer is finalized.
    /// @param previousAdmin Previous proxy admin.
    /// @param newAdmin New proxy admin.
    event ProxyAdminTransferred(address indexed previousAdmin, address indexed newAdmin);
    /// @notice Emitted when a two-step proxy admin transfer is cancelled.
    /// @param previousAdmin Proxy admin that remains in control.
    event ProxyAdminTransferCancelled(address indexed previousAdmin);
    /// @notice Emitted when an implementation upgrade is scheduled.
    /// @param implementation Pending logic contract address.
    /// @param dataHash Hash of the migration calldata supplied at scheduling time.
    /// @param executeAfter Earliest timestamp at which the upgrade can be executed.
    event UpgradeScheduled(address indexed implementation, bytes32 indexed dataHash, uint256 executeAfter);
    /// @notice Emitted when a scheduled implementation upgrade is cancelled.
    /// @param implementation Cancelled logic contract address.
    event UpgradeCancelled(address indexed implementation);
    /// @notice Emitted when the upgrade delay takes effect immediately.
    /// @param previousDelay Previous delay in seconds.
    /// @param newDelay New delay in seconds.
    event UpgradeDelayUpdated(uint256 previousDelay, uint256 newDelay);
    /// @notice Emitted when a scheduled implementation upgrade is executed.
    /// @param implementation New logic contract address.
    /// @param dataHash Hash of the executed migration calldata.
    event UpgradeExecuted(address indexed implementation, bytes32 indexed dataHash);
    /// @notice Emitted when a delay reduction is queued behind the current timelock.
    /// @param newDelay Delay that will take effect on execution.
    /// @param executeAfter Earliest timestamp at which the change can be executed.
    event UpgradeDelayChangeScheduled(uint256 newDelay, uint256 executeAfter);
    /// @notice Emitted when a queued delay reduction is cancelled.
    /// @param newDelay Delay that will not take effect.
    event UpgradeDelayChangeCancelled(uint256 newDelay);
    /// @notice Emitted when an immediate (zero-delay) upgrade is executed.
    /// @param implementation New logic contract address.
    event ImmediateUpgradeExecuted(address indexed implementation);

    uint256 private constant MAX_UPGRADE_DELAY = 30 days;

    bytes32 private constant PENDING_PROXY_ADMIN_SLOT =
        bytes32(uint256(keccak256("vaultro.storage.proxy.pendingAdmin")) - 1);

    bytes32 private constant UPGRADE_DELAY_SLOT =
        bytes32(uint256(keccak256("vaultro.storage.proxy.upgradeDelay")) - 1);

    bytes32 private constant PENDING_UPGRADE_IMPLEMENTATION_SLOT =
        bytes32(uint256(keccak256("vaultro.storage.proxy.pendingUpgradeImplementation")) - 1);

    bytes32 private constant PENDING_UPGRADE_DATA_HASH_SLOT =
        bytes32(uint256(keccak256("vaultro.storage.proxy.pendingUpgradeDataHash")) - 1);

    bytes32 private constant PENDING_UPGRADE_EXECUTE_AFTER_SLOT =
        bytes32(uint256(keccak256("vaultro.storage.proxy.pendingUpgradeExecuteAfter")) - 1);

    /// @dev ERC-7201 namespaced slot for a queued (timelocked) upgrade-delay reduction.
    bytes32 private constant PENDING_DELAY_SLOT =
        bytes32(uint256(keccak256("vaultro.storage.proxy.pendingDelay")) - 1);

    /// @dev ERC-7201 namespaced slot for the execution time of a queued delay reduction.
    ///      A non-zero value is also the "pending change" flag, so a queued zero delay is tracked.
    bytes32 private constant DELAY_EXECUTE_AFTER_SLOT =
        bytes32(uint256(keccak256("vaultro.storage.proxy.delayExecuteAfter")) - 1);

    constructor(address implementation, bytes memory data, address initialAdmin)
        ERC1967Proxy(implementation, data)
    {
        if (data.length == 0) revert EmptyInitializationData();
        if (initialAdmin == address(0)) revert InvalidAdmin();
        ERC1967Utils.changeAdmin(initialAdmin);
    }

    modifier onlyProxyAdmin() {
        if (msg.sender != ERC1967Utils.getAdmin()) revert UnauthorizedProxyAdmin();
        _;
    }

    function _getPendingProxyAdmin() internal view returns (address pendingAdmin) {
        bytes32 slot = PENDING_PROXY_ADMIN_SLOT;
        assembly {
            pendingAdmin := sload(slot)
        }
    }

    function _setPendingProxyAdmin(address pendingAdmin) internal {
        bytes32 slot = PENDING_PROXY_ADMIN_SLOT;
        assembly {
            sstore(slot, pendingAdmin)
        }
    }

    function _getUpgradeDelay() internal view returns (uint256 delay) {
        bytes32 slot = UPGRADE_DELAY_SLOT;
        assembly {
            delay := sload(slot)
        }
    }

    function _setUpgradeDelay(uint256 delay) internal {
        bytes32 slot = UPGRADE_DELAY_SLOT;
        assembly {
            sstore(slot, delay)
        }
    }

    function _getPendingUpgrade()
        internal
        view
        returns (address implementation, bytes32 dataHash, uint256 executeAfter)
    {
        bytes32 implSlot = PENDING_UPGRADE_IMPLEMENTATION_SLOT;
        bytes32 hashSlot = PENDING_UPGRADE_DATA_HASH_SLOT;
        bytes32 readySlot = PENDING_UPGRADE_EXECUTE_AFTER_SLOT;
        assembly {
            implementation := sload(implSlot)
            dataHash := sload(hashSlot)
            executeAfter := sload(readySlot)
        }
    }

    function _setPendingUpgrade(address implementation, bytes32 dataHash, uint256 executeAfter) internal {
        bytes32 implSlot = PENDING_UPGRADE_IMPLEMENTATION_SLOT;
        bytes32 hashSlot = PENDING_UPGRADE_DATA_HASH_SLOT;
        bytes32 readySlot = PENDING_UPGRADE_EXECUTE_AFTER_SLOT;
        assembly {
            sstore(implSlot, implementation)
            sstore(hashSlot, dataHash)
            sstore(readySlot, executeAfter)
        }
    }

    function _clearPendingUpgrade() internal {
        _setPendingUpgrade(address(0), bytes32(0), 0);
    }

    function _getPendingDelay() internal view returns (uint256 newDelay) {
        bytes32 slot = PENDING_DELAY_SLOT;
        assembly {
            newDelay := sload(slot)
        }
    }

    function _setPendingDelay(uint256 newDelay) internal {
        bytes32 slot = PENDING_DELAY_SLOT;
        assembly {
            sstore(slot, newDelay)
        }
    }

    function _getDelayExecuteAfter() internal view returns (uint256 executeAfter) {
        bytes32 slot = DELAY_EXECUTE_AFTER_SLOT;
        assembly {
            executeAfter := sload(slot)
        }
    }

    function _setDelayExecuteAfter(uint256 executeAfter) internal {
        bytes32 slot = DELAY_EXECUTE_AFTER_SLOT;
        assembly {
            sstore(slot, executeAfter)
        }
    }

    function _clearPendingDelayChange() internal {
        _setPendingDelay(0);
        _setDelayExecuteAfter(0);
    }

    /**
     * @notice Returns the current proxy admin address.
     * @return Current admin allowed to execute upgrades and admin transfers.
     */
    function proxyAdmin() external view returns (address) {
        return ERC1967Utils.getAdmin();
    }

    /**
     * @notice Returns the pending proxy admin awaiting acceptance.
     * @return Pending admin allowed to finalize the admin handoff.
     */
    function pendingProxyAdmin() external view returns (address) {
        return _getPendingProxyAdmin();
    }

    /**
     * @notice Returns the current implementation used by this proxy.
     * @return Current logic contract address.
     */
    function proxyImplementation() external view returns (address) {
        return ERC1967Utils.getImplementation();
    }

    /**
     * @notice Returns the configured delay between scheduling and executing a proxy upgrade.
     * @dev A zero delay keeps the legacy immediate-upgrade path available for bootstrap/testnet use.
     * @return Configured delay in seconds.
     */
    function upgradeDelay() external view returns (uint256) {
        return _getUpgradeDelay();
    }

    /**
     * @notice Returns the currently scheduled upgrade, if any.
     * @return implementation Pending logic contract address.
     * @return dataHash Hash of the migration calldata that must be supplied at execution time.
     * @return executeAfter Earliest timestamp at which the upgrade can be executed.
     */
    function pendingUpgrade() external view returns (address implementation, bytes32 dataHash, uint256 executeAfter) {
        return _getPendingUpgrade();
    }

    /**
     * @notice Configures the mandatory delay for scheduled upgrades.
     * @dev Increases (and equal values) apply immediately. Reductions are timelocked whenever the
     *      current delay is non-zero: they are queued behind that delay and only take effect through
     *      {executeUpgradeDelayChange}. Only one reduction may be pending at a time, so an admin cannot
     *      shorten an in-flight review window. With a zero current delay the change is immediate, which
     *      keeps the bootstrap/testnet path available. The delay cannot be changed at all while an
     *      implementation upgrade is pending.
     * @param newDelay New delay in seconds (maximum 30 days).
     */
    function setUpgradeDelay(uint256 newDelay) external onlyProxyAdmin {
        if (newDelay > MAX_UPGRADE_DELAY) revert InvalidUpgradeDelay();
        if (_getPendingUpgradeImpl() != address(0)) revert PendingUpgradeActive();

        uint256 previousDelay = _getUpgradeDelay();
        if (newDelay >= previousDelay || previousDelay == 0) {
            _setUpgradeDelay(newDelay);
            emit UpgradeDelayUpdated(previousDelay, newDelay);
            return;
        }

        if (_getDelayExecuteAfter() != 0) revert PendingDelayChangeActive();
        uint256 executeAfter = block.timestamp + previousDelay;
        _setPendingDelay(newDelay);
        _setDelayExecuteAfter(executeAfter);
        emit UpgradeDelayChangeScheduled(newDelay, executeAfter);
    }

    /**
     * @notice Applies a previously scheduled upgrade-delay reduction.
     * @dev The queued change must have waited the full current delay before it can take effect.
     */
    function executeUpgradeDelayChange() external onlyProxyAdmin {
        uint256 executeAfter = _getDelayExecuteAfter();
        if (executeAfter == 0) revert NoPendingDelayChange();
        if (block.timestamp < executeAfter) revert UpgradeNotReady(executeAfter);

        uint256 newDelay = _getPendingDelay();
        uint256 previousDelay = _getUpgradeDelay();
        _clearPendingDelayChange();
        _setUpgradeDelay(newDelay);
        emit UpgradeDelayUpdated(previousDelay, newDelay);
    }

    /**
     * @notice Cancels a queued upgrade-delay reduction, leaving the current delay unchanged.
     */
    function cancelUpgradeDelayChange() external onlyProxyAdmin {
        uint256 executeAfter = _getDelayExecuteAfter();
        if (executeAfter == 0) revert NoPendingDelayChange();

        uint256 newDelay = _getPendingDelay();
        _clearPendingDelayChange();
        emit UpgradeDelayChangeCancelled(newDelay);
    }

    /**
     * @notice Schedules an implementation upgrade after the configured delay.
     * @dev The migration calldata is not stored, only its hash. The executor must therefore
     *      provide the exact same calldata when calling {executeScheduledUpgrade}.
     * @param newImplementation New logic contract address.
     * @param data Encoded migration or reinitializer calldata (may be empty).
     */
    function scheduleUpgrade(address newImplementation, bytes calldata data) external onlyProxyAdmin {
        _validateImplementationAddress(newImplementation);

        uint256 executeAfter = block.timestamp + _getUpgradeDelay();
        bytes32 dataHash = keccak256(data);
        _setPendingUpgrade(newImplementation, dataHash, executeAfter);

        emit UpgradeScheduled(newImplementation, dataHash, executeAfter);
    }

    /// @notice Cancels a scheduled implementation upgrade.
    function cancelScheduledUpgrade() external onlyProxyAdmin {
        (address implementation,,) = _getPendingUpgrade();
        if (implementation == address(0)) revert NoPendingUpgrade();

        _clearPendingUpgrade();
        emit UpgradeCancelled(implementation);
    }

    /**
     * @notice Executes a previously scheduled upgrade after the delay has elapsed.
     * @dev The calldata hash must match the scheduled hash exactly, preventing a compromised
     *      admin key from swapping the reviewed migration payload at execution time.
     * @param data Exact migration calldata supplied when the upgrade was scheduled.
     */
    function executeScheduledUpgrade(bytes calldata data) external payable onlyProxyAdmin {
        (address implementation, bytes32 dataHash, uint256 executeAfter) = _getPendingUpgrade();
        if (implementation == address(0)) revert NoPendingUpgrade();
        if (keccak256(data) != dataHash) revert UpgradeDataMismatch();
        if (block.timestamp < executeAfter) revert UpgradeNotReady(executeAfter);

        _clearPendingUpgrade();
        ERC1967Utils.upgradeToAndCall(implementation, data);

        emit UpgradeExecuted(implementation, dataHash);
    }

    /**
     * @notice Upgrades the proxy to a new implementation without post-upgrade call data.
     * @dev Only available while the upgrade delay is zero and no delay change is queued.
     *      Production proxies must schedule upgrades.
     * @param newImplementation New logic contract address.
     */
    function upgradeTo(address newImplementation) external onlyProxyAdmin {
        _requireImmediateUpgradeAllowed();
        _validateImplementationAddress(newImplementation);
        ERC1967Utils.upgradeToAndCall(newImplementation, "");
        emit ImmediateUpgradeExecuted(newImplementation);
    }

    /// @notice Upgrades the proxy to a new implementation and executes migration/setup data atomically.
    /// @dev Only available while the upgrade delay is zero and no delay change is queued.
    ///      Production proxies must schedule upgrades.
    /// @param newImplementation New logic contract address.
    /// @param data Encoded migration or reinitializer calldata.
    function upgradeToAndCall(address newImplementation, bytes calldata data) external payable onlyProxyAdmin {
        _requireImmediateUpgradeAllowed();
        _validateImplementationAddress(newImplementation);
        ERC1967Utils.upgradeToAndCall(newImplementation, data);
        emit ImmediateUpgradeExecuted(newImplementation);
    }

    function _validateImplementationAddress(address newImplementation) private view {
        if (newImplementation == address(0) || newImplementation == address(this)) revert InvalidImplementation();
    }

    function _getPendingUpgradeImpl() internal view returns (address implementation) {
        (implementation,,) = _getPendingUpgrade();
    }

    function _requireImmediateUpgradeAllowed() internal {
        if (_getUpgradeDelay() != 0) revert UpgradeDelayActive();
        if (_getDelayExecuteAfter() != 0) revert PendingDelayChangeActive();
        _clearPendingUpgrade();
    }

    /// @notice Starts a two-step proxy admin transfer to a new address.
    /// @dev The pending admin must call {acceptProxyAdmin} to finalize the handoff.
    /// @param newAdmin New admin address that will be allowed to accept control.
    function transferProxyAdmin(address newAdmin) external onlyProxyAdmin {
        if (newAdmin == address(0)) revert InvalidAdmin();
        _setPendingProxyAdmin(newAdmin);
        emit ProxyAdminTransferStarted(ERC1967Utils.getAdmin(), newAdmin);
    }

    /// @notice Cancels an in-flight proxy admin transfer.
    /// @dev This keeps the current admin unchanged and clears the pending admin slot.
    function cancelProxyAdminTransfer() external onlyProxyAdmin {
        address currentAdmin = ERC1967Utils.getAdmin();
        _setPendingProxyAdmin(address(0));
        emit ProxyAdminTransferCancelled(currentAdmin);
    }

    /// @notice Finalizes a pending proxy admin transfer.
    /// @dev Can only be called by the pending proxy admin selected in {transferProxyAdmin}.
    function acceptProxyAdmin() external {
        address pendingAdmin = _getPendingProxyAdmin();
        if (msg.sender != pendingAdmin) revert UnauthorizedPendingProxyAdmin();

        address currentAdmin = ERC1967Utils.getAdmin();
        _setPendingProxyAdmin(address(0));
        ERC1967Utils.changeAdmin(pendingAdmin);
        emit ProxyAdminTransferred(currentAdmin, pendingAdmin);
    }

    /**
     * @notice Disabled on purpose to prevent accidentally leaving proxies without an admin.
     */
    function renounceProxyAdmin() external pure {
        revert ProxyAdminActionDisabled();
    }

    /**
     * @notice Accepts native coin and forwards execution to the current implementation fallback.
     */
    receive() external payable {
        _fallback();
    }
}
