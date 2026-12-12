// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "../upgradeable/VaultroFee.sol";
import "../upgradeable/VaultroRecoveryTSS.sol";

/**
 * @title VaultroFeeV2Mock
 * @author Vaultro Labs
 * @notice Versioned implementation mock used to exercise VaultroFee proxy upgrades.
 */
contract VaultroFeeV2Mock is VaultroFee {
    /**
     * @notice Returns the mock implementation version number.
     * @return The version number of this mock implementation.
     */
    function version() external pure returns (uint256) {
        return 2;
    }
}

/**
 * @title VaultroRecoveryTSSV2Mock
 * @author Vaultro Labs
 * @notice Versioned implementation mock used to exercise VaultroRecoveryTSS proxy upgrades.
 */
contract VaultroRecoveryTSSV2Mock is VaultroRecoveryTSS {
    /**
     * @notice Returns the mock implementation version number.
     * @return The version number of this mock implementation.
     */
    function version() external pure returns (uint256) {
        return 2;
    }
}

