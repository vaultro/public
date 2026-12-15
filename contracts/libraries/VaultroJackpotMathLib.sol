// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "../interfaces/IVaultroJackpot.sol";

/**
 * @title VaultroJackpotMathLib
 * @author Vaultro Labs
 * @notice Shared combinatorial scoring for the jackpot's bounded ticket processor.
 * @dev The storage-reference parameter is read through Solidity's linked-library delegatecall;
 *      ticket contents are not copied into memory, and the function does not mutate storage.
 */
library VaultroJackpotMathLib {
    /** @notice Maximum number permitted on a jackpot ticket. */
    uint256 internal constant MAX_NUMBER = 30;

    /// @notice Emitted when one bounded range of tickets has been scored.
    event DrawBatchProcessed(uint256 indexed roundId, uint256 fromInclusive, uint256 toExclusive);

    /**
     * @notice Scores a bounded range of tickets and aggregates quotas by player.
     * @dev This linked-library operation uses the caller's proxy storage by delegatecall. It is
     *      linear in `count`; each ticket is scored once and no winner-list search is performed.
     * @param roundId Round being scored.
     * @param count Maximum number of tickets to score in this call.
     * @param tickets Full round ticket storage array.
     * @param winnerQuotas Per-round winning quotas indexed by player.
     * @param progress Per-round cursor and aggregate counters.
     * @param drawnNumbers Fixed winning numbers for the round.
     */
    function processTicketBatch(
        uint256 roundId,
        uint256 count,
        IVaultroJackpot.Ticket[] storage tickets,
        mapping(address => IVaultroJackpot.WinnerQuotas) storage winnerQuotas,
        IVaultroJackpot.DrawProgress storage progress,
        uint8[] storage drawnNumbers
    ) public {
        uint256 start = progress.ticketCursor;
        uint256 end = start + count;
        if (end > tickets.length) end = tickets.length;

        uint256 drawMask;
        for (uint256 i = 0; i < drawnNumbers.length;) {
            drawMask |= uint256(1) << drawnNumbers[i];
            unchecked { ++i; }
        }

        for (uint256 i = start; i < end;) {
            IVaultroJackpot.Ticket storage ticket = tickets[i];
            (uint256 q6, uint256 q5, uint256 q4) = _calculateWinningQuotas(ticket.numbers, drawMask);
            if (q6 + q5 + q4 > 0) {
                IVaultroJackpot.WinnerQuotas storage quotas = winnerQuotas[ticket.player];
                quotas.match6 += q6;
                quotas.match5 += q5;
                quotas.match4 += q4;
                progress.count6 += q6;
                progress.count5 += q5;
                progress.count4 += q4;
            }
            unchecked { ++i; }
        }

        progress.ticketCursor = end;
        emit DrawBatchProcessed(roundId, start, end);
    }

    /**
     * @notice Counts winning combinations for one validated ticket.
     * @dev Ticket numbers have already passed the jackpot's range and uniqueness checks.
     * @param playerNumbers Stored numbers for a single ticket.
     * @param drawMask Bitmask containing the six drawn numbers.
     * @return q6 Number of exact six-number winning combinations.
     * @return q5 Number of five-number winning combinations.
     * @return q4 Number of four-number winning combinations.
     */
    function _calculateWinningQuotas(uint8[] storage playerNumbers, uint256 drawMask)
        private
        view
        returns (uint256 q6, uint256 q5, uint256 q4)
    {
        uint256 matches;
        for (uint256 i = 0; i < playerNumbers.length;) {
            // `_validateTicket` enforces range and uniqueness before tickets are stored.
            if ((drawMask & (uint256(1) << playerNumbers[i])) != 0) matches++;
            unchecked { ++i; }
        }

        uint256 misses = playerNumbers.length - matches;
        if (matches == 6) q6 = 1;
        if (matches == 5 && misses >= 1) q5 = misses;
        else if (matches == 6 && misses >= 1) q5 = 6 * misses;

        if (matches >= 4 && matches <= 6 && misses >= 2) {
            uint256 matchingCombinations = matches == 4 ? 1 : matches == 5 ? 5 : 15;
            q4 = matchingCombinations * ((misses * (misses - 1)) / 2);
        }
    }
}
