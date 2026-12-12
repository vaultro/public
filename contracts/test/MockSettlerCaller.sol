// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

/// @notice Reverts when a forwarded target call fails without a revert reason.
/// @param reason Raw revert data returned by the failed call.
error CallFailed(bytes reason);
/// @notice Reverts when an epoch reset is configured to fail in this harness.
/// @param user User whose epoch reset was rejected.
error EpochResetRejected(address user);

/**
 * @title MockSettlerCaller
 * @author Vaultro Labs
 * @notice Test harness that reproduces the Settler intent context for branded gateways.
 * @dev Targets query `activeIntentUser/Token/Amount/Value` on the configured Settler, so the
 *      mock must expose the same views and keep the context for the duration of the call.
 */
contract MockSettlerCaller {
    address private _activeIntentUser;
    address private _activeIntentToken;
    uint256 private _activeIntentAmount;
    uint256 private _activeIntentValue;

    /**
     * @notice Returns the user currently set as the active intent owner.
     * @return The active intent user address.
     */
    function activeIntentUser() external view returns (address) {
        return _activeIntentUser;
    }

    /**
     * @notice Returns the token currently set as the active intent principal.
     * @return The active intent token address.
     */
    function activeIntentToken() external view returns (address) {
        return _activeIntentToken;
    }

    /**
     * @notice Returns the amount currently set for the active intent.
     * @return The active intent amount.
     */
    function activeIntentAmount() external view returns (uint256) {
        return _activeIntentAmount;
    }

    /**
     * @notice Returns the native value currently set for the active intent.
     * @return The active intent value in wei.
     */
    function activeIntentValue() external view returns (uint256) {
        return _activeIntentValue;
    }

    /**
     * @notice Reports whether the given address is a relayer in this test harness.
     * @param relayer Address checked for relayer status.
     * @return Always false in this mock.
     */
    function isRelayer(address relayer) external pure returns (bool) {
        return false;
    }

    /**
     * @notice Reports whether the given address is an approved target in this test harness.
     * @param target Address checked for approval.
     * @return Always true in this mock.
     */
    function isApprovedTarget(address target) external pure returns (bool) {
        return true;
    }

    /// @notice Number of successful epoch resets recorded per user.
    mapping(address => uint256) public epochResetCount;
    /// @notice Last user whose epoch was reset.
    address public lastEpochResetUser;
    /// @notice When true, `resetUserIntentEpoch` reverts to simulate a failed reset.
    bool public revertEpochResets;

    /**
     * @notice Configures whether epoch resets should revert for failure-path tests.
     * @param value True to make epoch resets revert.
     */
    function setRevertEpochResets(bool value) external {
        revertEpochResets = value;
    }

    /**
     * @notice Records recovery-driven epoch resets (IVaultroSettler surface).
     * @dev Can be configured to revert so tests prove revealSeed fails atomically.
     * @param user User whose intent epoch is being reset.
     */
    function resetUserIntentEpoch(address user) external {
        if (revertEpochResets) revert EpochResetRejected(user);
        epochResetCount[user] += 1;
        lastEpochResetUser = user;
    }

    /**
     * @notice Calls a target on behalf of an explicit intent user with attached native value.
     * @param target Contract to call.
     * @param data Calldata forwarded to the target.
     * @param user Explicit intent user propagated to the target.
     * @return result Raw return data from the target call.
     */
    function callWithUser(address target, bytes calldata data, address user) external payable returns (bytes memory) {
        return _call(target, data, user, address(0), 0, msg.value);
    }

    /**
     * @notice Calls a target with the full intent context (user, token, amount and value).
     * @param target Contract to call.
     * @param data Calldata forwarded to the target.
     * @param user Explicit intent user propagated to the target.
     * @param token Principal token of the intent.
     * @param amount Principal amount of the intent.
     * @param value Native value context of the intent.
     * @return result Raw return data from the target call.
     */
    function callWithUser(
        address target,
        bytes calldata data,
        address user,
        address token,
        uint256 amount,
        uint256 value
    ) external payable returns (bytes memory) {
        return _call(target, data, user, token, amount, value);
    }

    /**
     * @notice Forwards a call while exposing a synthetic intent context to the target.
     * @param target Contract to call.
     * @param data Calldata forwarded to the target.
     * @param user Explicit intent user propagated to the target.
     * @param token Principal token of the intent.
     * @param amount Principal amount of the intent.
     * @param value Native value context of the intent.
     * @return Raw return data from the target call.
     */
    function _call(
        address target,
        bytes calldata data,
        address user,
        address token,
        uint256 amount,
        uint256 value
    ) internal returns (bytes memory) {
        _activeIntentUser = user;
        _activeIntentToken = token;
        _activeIntentAmount = amount;
        _activeIntentValue = value;

        (bool success, bytes memory result) = target.call{value: msg.value}(data);

        delete _activeIntentUser;
        delete _activeIntentToken;
        delete _activeIntentAmount;
        delete _activeIntentValue;

        if (!success) {
            if (result.length > 0) {
                assembly {
                    revert(add(result, 32), mload(result))
                }
            }
            revert CallFailed("");
        }
        return result;
    }

    /**
     * @notice Accepts native coin sent directly to this harness.
     */
    receive() external payable {}
}
