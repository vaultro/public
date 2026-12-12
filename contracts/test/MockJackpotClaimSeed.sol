// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "../upgradeable/VaultroJackpot.sol";

/**
 * @title MockJackpotClaimSeed
 * @author Vaultro Labs
 * @notice Test-only Jackpot harness that seeds accounted claimable prizes without running a draw.
 * @dev Inherits the production contract and its exact storage layout; it adds no state variables.
 *      This contract is a test fixture and must never be deployed as a proxy implementation.
 */
contract MockJackpotClaimSeed is VaultroJackpot {
    /**
     * @notice Seeds an accounted claimable prize using the same accounting as round settlement.
     * @dev Test-only helper: mirrors `_distributeAggregated` bookkeeping so claim paths can be
     *      exercised deterministically. The test funds this contract separately for the payout.
     * @param roundId Completed round identifier.
     * @param token Prize token address, or zero for native coin.
     * @param user Address entitled to the prize.
     * @param amount Prize amount to credit.
     */
    function seedClaimable(uint256 roundId, address token, address user, uint256 amount) external {
        claimable[roundId][token][user] += amount;
        claimableReserve[token] += amount;
    }
}
