// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

/**
 * @title MockVaultroJackpotMathHarness
 * @author Vaultro Labs
 * @notice Test harness exposing the jackpot winning-quota math for direct verification.
 */
contract MockVaultroJackpotMathHarness {
    uint256 private constant TICKET_SIZE = 6;
    uint256 private constant MAX_NUMBER = 30;

    /**
     * @notice Exposes the jackpot winning-quota calculation for direct test verification.
     * @param playerNumbers Numbers selected on the player ticket.
     * @param draw Drawn numbers for the round.
     * @return q6 Number of six-hit winning quotas.
     * @return q5 Number of five-hit winning quotas.
     * @return q4 Number of four-hit winning quotas.
     */
    function exposedCalculateWinningQuotas(
        uint8[] memory playerNumbers,
        uint8[] memory draw
    ) external pure returns (uint256 q6, uint256 q5, uint256 q4) {
        uint256 matches = _countMatches(playerNumbers, draw);
        uint256 ticketSize = playerNumbers.length;
        uint256 misses = ticketSize - matches;

        if (matches == 6) q6 = 1;
        if (matches >= 5 && misses >= 1) q5 = _nCr(matches, 5) * _nCr(misses, 1);
        if (matches >= 4 && misses >= 2) q4 = _nCr(matches, 4) * _nCr(misses, 2);
    }

    /**
     * @notice Returns the binomial coefficient of `n` choose `r`.
     * @param n Total number of items.
     * @param r Number of items to choose.
     * @return The number of distinct combinations.
     */
    function _nCr(uint256 n, uint256 r) private pure returns (uint256) {
        if (r > n) return 0;
        if (r == 0 || r == n) return 1;
        if (r > n - r) r = n - r;

        uint256 result = 1;
        for (uint256 i = 1; i <= r; i++) {
            result = (result * (n - r + i)) / i;
        }
        return result;
    }

    /**
     * @notice Counts distinct player numbers that appear in the drawn numbers.
     * @param playerNumbers Numbers selected on the player ticket.
     * @param draw Drawn numbers for the round.
     * @return Number of distinct matches.
     */
    function _countMatches(uint8[] memory playerNumbers, uint8[] memory draw) private pure returns (uint256) {
        uint256 matches = 0;
        bool[MAX_NUMBER + 1] memory counted;
        for (uint256 i = 0; i < playerNumbers.length; i++) {
            uint8 playerNum = playerNumbers[i];
            if (playerNum == 0 || playerNum > MAX_NUMBER || counted[playerNum]) continue;
            for (uint256 j = 0; j < TICKET_SIZE; j++) {
                if (playerNum == draw[j]) {
                    matches++;
                    counted[playerNum] = true;
                    break;
                }
            }
        }
        return matches;
    }
}
