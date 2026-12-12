// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "../upgradeable/VaultroJackpot.sol";

/**
 * @title VaultroJackpotV2Mock
 * @author Vaultro Labs
 * @notice Versioned implementation mock used to exercise VaultroJackpot proxy upgrades.
 * @dev Kept in its own compilation unit so the production Jackpot artifact is emitted
 *      only by the size-optimized job (see hardhat.config.ts).
 */
contract VaultroJackpotV2Mock is VaultroJackpot {
    /**
     * @notice Returns the mock implementation version number.
     * @return The version number of this mock implementation.
     */
    function version() external pure returns (uint256) {
        return 2;
    }
}
