// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/utils/cryptography/EIP712Upgradeable.sol";

/**
 * @title VaultroIntentEpoch
 * @author Vaultro Labs
 * @notice Bitmap+epoch replay engine for Vaultro intents behind a proxy.
 */
abstract contract VaultroIntentEpoch is Initializable, EIP712Upgradeable {
    mapping(address => mapping(uint256 => uint256)) private _intentBitmaps;
    mapping(address => uint256) internal _permitEpoch;

    /// @notice Reverts when a recovered signer does not match the expected owner.
    /// @param recovered Address recovered from the signature.
    /// @param expected Address that was expected to have signed.
    error InvalidSignature(address recovered, address expected);
    /// @notice Reverts when an intent identifier has already been consumed by its owner.
    error IntentAlreadyProcessed();

    /// @notice Emitted whenever an owner's intent epoch is incremented, including explicit resets.
    /// @param user Owner whose epoch was incremented.
    /// @param newEpoch New epoch value after the increment.
    event IntentEpochReset(address indexed user, uint256 newEpoch);

    function __VaultroIntentEpoch_init(string memory name, string memory version) internal onlyInitializing {
        __EIP712_init(name, version);
    }

    function _useIntent(address owner, uint256 intentId) internal {
        uint256 wordIndex = intentId / 256;
        uint256 bitIndex = intentId % 256;
        uint256 mask = uint256(1) << bitIndex;

        if ((_intentBitmaps[owner][wordIndex] & mask) != 0) revert IntentAlreadyProcessed();
        _intentBitmaps[owner][wordIndex] |= mask;
    }

    /**
     * @notice Increments an owner's epoch and emits the resulting value.
     * @dev Covers both normal increments and explicit resets invoked by the Settler.
     * @param owner Owner whose epoch is incremented.
     */
    function _incrementEpoch(address owner) internal {
        _permitEpoch[owner]++;
        emit IntentEpochReset(owner, _permitEpoch[owner]);
    }

    /**
     * @notice Returns the current permit epoch for an owner.
     * @param owner User whose epoch is inspected.
     * @return The owner's current permit epoch.
     */
    function permitEpoch(address owner) public view returns (uint256) {
        return _permitEpoch[owner];
    }

    /**
     * @notice Checks whether an intent identifier has already been consumed.
     * @param owner User who signed the intent.
     * @param intentId Intent identifier to check.
     * @return True when the intent has already been used.
     */
    function isIntentUsed(address owner, uint256 intentId) public view returns (bool) {
        uint256 wordIndex = intentId / 256;
        uint256 bitIndex = intentId % 256;
        uint256 mask = uint256(1) << bitIndex;
        return (_intentBitmaps[owner][wordIndex] & mask) != 0;
    }

    uint256[48] private __gap;
}
