// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

/**
 * @title IVaultroJackpot
 * @author Vaultro Labs
 * @notice Interface for the Vaultro Jackpot (Lottery) system.
 */
interface IVaultroJackpot {
    
    /// @notice A player's ticket for one draw round.
    struct Ticket {
        address player;
        uint256 roundId;
        uint8[] numbers;
    }

    /// @notice Winning combination quotas accumulated for a player during bounded scoring.
    struct WinnerQuotas {
        uint256 match6;
        uint256 match5;
        uint256 match4;
    }

    /// @notice Monotonic cursors and aggregate counts for one draw's bounded settlement.
    struct DrawProgress {
        uint256 ticketCursor;
        uint256 tokenCursor;
        uint256 refundCursor;
        uint256 count6;
        uint256 count5;
        uint256 count4;
        bool entropyGenerated;
        bool refundMode;
        bool finalized;
    }

    struct RoundInfo {
        /// @notice Drawn numbers for the round. Empty until draw execution is finalized.
        uint8[] drawnNumbers;
        /// @notice Total tickets sold in the round.
        uint256 totalTickets;
        /// @notice Total winning 6-hit quotas for the round (not unique wallets when tickets use 7-10 numbers).
        uint256 winners6;
        /// @notice Total winning 5-hit quotas for the round (not unique wallets when tickets use 7-10 numbers).
        uint256 winners5;
        /// @notice Total winning 4-hit quotas for the round (not unique wallets when tickets use 7-10 numbers).
        uint256 winners4;
        /// @notice Operator-provided USD pool snapshot captured during draw lock (18 decimals expected by integrations).
        uint256 usdValuePoolSnapshot;
        /// @notice Block timestamp when draw was executed.
        uint256 timestamp;
    }

    /**
     * @notice Exact per-token settlement snapshot for a completed round.
     * @dev This is the authoritative token-level historical accounting record for analytics/audits.
     */
    struct RoundTokenStats {
        /// @notice Token pool balance before round settlement for this token.
        uint256 poolBefore;
        /// @notice Total amount paid to 6-hit winners for this token.
        uint256 prizePaid6;
        /// @notice Total amount paid to 5-hit winners for this token.
        uint256 prizePaid5;
        /// @notice Total amount paid to 4-hit winners for this token.
        uint256 prizePaid4;
        /// @notice Carry-over remaining in the pool after settlement for this token.
        uint256 carryOver;
        /// @notice Prize per winning quota for 6-hit tier (zero if no winners).
        uint256 prizePerWinner6;
        /// @notice Prize per winning quota for 5-hit tier (zero if no winners).
        uint256 prizePerWinner5;
        /// @notice Prize per winning quota for 4-hit tier (zero if no winners).
        uint256 prizePerWinner4;
    }

    /// @notice Emitted when a player buys a ticket for the current round.
    /// @param player Player that bought the ticket.
    /// @param roundId Round the ticket participates in.
    /// @param numbers Chosen ticket numbers.
    event TicketPurchased(address indexed player, uint256 indexed roundId, uint8[] numbers);
    /// @notice Emitted when a round is locked and the salt commitment is published.
    /// @param roundId Round entering the commit phase.
    /// @param targetBlock First block used for future entropy sampling.
    /// @param commitHash Commitment to the salt published in the same transaction.
    event DrawRequested(uint256 indexed roundId, uint256 targetBlock, bytes32 commitHash);
    /// @notice Emitted when a draw is finalized and winning numbers are stored.
    /// @param roundId Completed round identifier.
    /// @param winningNumbers Drawn numbers for the round.
    /// @param winners6 Total 6-hit winning quotas.
    /// @param winners5 Total 5-hit winning quotas.
    /// @param winners4 Total 4-hit winning quotas.
    event DrawExecuted(uint256 indexed roundId, uint8[] winningNumbers, uint256 winners6, uint256 winners5, uint256 winners4);
    /// @notice Emitted once entropy is fixed and bounded ticket scoring begins.
    /// @param roundId Round whose winning numbers are now immutable.
    /// @param winningNumbers The fixed winning numbers.
    event DrawNumbersGenerated(uint256 indexed roundId, uint8[] winningNumbers);
    /// @notice Emitted after one bounded range of tickets has been scored.
    /// @param roundId Round being processed.
    /// @param fromInclusive First ticket index processed.
    /// @param toExclusive Next ticket index after the processed range.
    event DrawBatchProcessed(uint256 indexed roundId, uint256 fromInclusive, uint256 toExclusive);
    /// @notice Emitted after one bounded range of active pool tokens has been accounted.
    /// @param roundId Round being finalized.
    /// @param fromInclusive First token index processed.
    /// @param toExclusive Next token index after the processed range.
    event DrawTokenBatchProcessed(uint256 indexed roundId, uint256 fromInclusive, uint256 toExclusive);
    /// @notice Emitted at commit time, when the salt is published alongside its commitment.
    /// @param roundId Round whose salt is published.
    /// @param salt Salt used by `DrawPay`; fixed before the entropy blocks are mined.
    event DrawSaltPublished(uint256 indexed roundId, bytes32 salt);
    /// @notice Emitted when an expired draw lock is reset without finalizing.
    /// @param roundId Round whose lock was cleared.
    /// @param targetBlock Target block of the expired draw.
    /// @param resetBlock Block at which the reset was executed.
    event DrawReset(uint256 indexed roundId, uint256 targetBlock, uint256 resetBlock);
    /// @notice Emitted when an expired draw permanently closes and begins refund accounting.
    /// @param roundId Expired round whose ticket purchases can be refunded.
    /// @param ticketCount Number of tickets eligible for refunds.
    event DrawRefundOpened(uint256 indexed roundId, uint256 ticketCount);
    /// @notice Emitted after one bounded range of active payment-token pools has been processed for refunds.
    /// @param roundId Expired round being processed.
    /// @param processedCount Number of active token entries processed in the batch.
    /// @param nextCursor Cursor for the next active token entry to process.
    event DrawRefundBatchProcessed(uint256 indexed roundId, uint256 processedCount, uint256 nextCursor);
    /// @notice Emitted when a user receives their aggregated refund for one expired round and token.
    /// @param roundId Expired round containing the ticket.
    /// @param player Ticket owner receiving the refund.
    /// @param token Refunded token, or zero for native currency.
    /// @param amount Total refunded ticket purchase amount for the buyer and token.
    event TicketRefunded(uint256 indexed roundId, address indexed player, address indexed token, uint256 amount);
    /// @notice Emitted with the per-quota prize amount for one tier and token.
    /// @param roundId Completed round identifier.
    /// @param token Prize token address, or zero for native coin.
    /// @param tier Winning tier (4, 5 or 6).
    /// @param prizePerWinner Prize amount per winning quota.
    event PrizeDistributed(uint256 indexed roundId, address indexed token, uint8 tier, uint256 prizePerWinner);
    /// @notice Emitted when a prize becomes claimable by a winner.
    /// @param roundId Completed round identifier.
    /// @param token Prize token address, or zero for native coin.
    /// @param winner Address entitled to the prize.
    /// @param amount Aggregated claimable amount.
    event PrizeClaimable(uint256 indexed roundId, address indexed token, address indexed winner, uint256 amount);
    /// @notice Emitted when a winner claims their prize.
    /// @param roundId Completed round identifier.
    /// @param token Prize token address, or zero for native coin.
    /// @param winner Address that claimed.
    /// @param amount Claimed amount.
    event PrizeClaimed(uint256 indexed roundId, address indexed token, address indexed winner, uint256 amount);
    /// @notice Emitted when untracked surplus is rescued for one token.
    /// @param token Token address, or zero for native coin.
    /// @param to Rescue recipient.
    /// @param amount Surplus amount transferred.
    event TokensRescued(address indexed token, address indexed to, uint256 amount);
    /// @notice Emitted when the minimum ticket payment for a token changes.
    /// @param token Payment token address (`address(0)` for native).
    /// @param minAmount New minimum payment amount.
    event MinTicketAmountUpdated(address indexed token, uint256 minAmount);
    /// @notice Emitted when value is credited to a jackpot pool.
    /// @param token Pool token address (`address(0)` for native).
    /// @param amount Credited amount.
    event PoolDeposited(address indexed token, uint256 amount);
    /// @notice Emitted when the automated draw executor changes.
    /// @param previousExecutor Previous executor address.
    /// @param newExecutor New executor address.
    event ExecutorUpdated(address indexed previousExecutor, address indexed newExecutor);
    /// @notice Emitted when the emergency guardian changes.
    /// @param previousGuardian Previous guardian address.
    /// @param newGuardian New guardian address.
    event GuardianUpdated(address indexed previousGuardian, address indexed newGuardian);
    /// @notice Emitted when an ERC20 token payment asset is enabled/disabled.
    /// @param token ERC20 token address.
    /// @param enabled New acceptance status.
    event AcceptedPaymentTokenUpdated(address indexed token, bool enabled);
    /// @notice Emitted with exact per-token settlement totals for a completed round.
    /// @param roundId Completed round identifier.
    /// @param token Settled token address (`address(0)` for native).
    /// @param poolBefore Pool balance before settlement.
    /// @param prizePaid6 Total paid to 6-hit winners.
    /// @param prizePaid5 Total paid to 5-hit winners.
    /// @param prizePaid4 Total paid to 4-hit winners.
    /// @param carryOver Amount carried over after settlement.
    /// @param prizePerWinner6 Prize per 6-hit quota.
    /// @param prizePerWinner5 Prize per 5-hit quota.
    /// @param prizePerWinner4 Prize per 4-hit quota.
    event RoundTokenSettled(
        uint256 indexed roundId,
        address indexed token,
        uint256 poolBefore,
        uint256 prizePaid6,
        uint256 prizePaid5,
        uint256 prizePaid4,
        uint256 carryOver,
        uint256 prizePerWinner6,
        uint256 prizePerWinner5,
        uint256 prizePerWinner4
    );
    /// @notice Emitted when the Settler proxy authorized to invoke the gateway changes.
    /// @param oldSettler Previous Settler address.
    /// @param newSettler New Settler address.
    event SettlerUpdated(address indexed oldSettler, address indexed newSettler);
    /// @notice Emitted for every explorer-labeled action routed through the gateway.
    /// @param user Explicit intent owner.
    /// @param action Action label (e.g. "Jackpot").
    /// @param count Number of self-calls in the batch.
    event VaultroAction(address indexed user, string action, uint256 count);
    /// @notice Emitted during initialization with the starting executor and round id.
    /// @param executor Initial delegated draw executor.
    /// @param roundId Initial round identifier.
    event JackpotInitialized(address indexed executor, uint256 roundId);

    /// @notice Returns whether the current round is locked awaiting finalization with the published salt.
    /// @return True if Phase 1 (commit) has been executed and the round is awaiting reveal.
    function isRoundLocked() external view returns (bool);
    /// @notice Returns the target block number used for draw randomness reveal.
    /// @return Block number selected during `PauseDraw`.
    function targetBlock() external view returns (uint256);
    /// @notice Returns the salt published during `PauseDraw` (zero after finalize/expire).
    /// @return Salt fixed at commit time and reused by `DrawPay`, or zero when no draw is pending.
    function drawSalt() external view returns (bytes32);
    /// @notice Returns the locked USD snapshot captured at draw commit time.
    /// @return USD pool snapshot value (integration-defined decimals, commonly 18).
    function lockedUsdValue() external view returns (uint256);

    /// @notice Per-token live pool balance snapshot.
    struct PoolInfo {
        /// @notice Token address (`address(0)` for native currency).
        address token;
        /// @notice Current tracked pool balance for the token in native token units.
        uint256 balance;
    }
    /// @notice Returns one bounded page of live balances for registered prize-pool tokens.
    /// @param start First token index to return.
    /// @param count Maximum number of entries; must not exceed the contract page limit.
    /// @return pools Page of token/balance pairs.
    function getAllPools(uint256 start, uint256 count) external view returns (PoolInfo[] memory pools);
    /// @notice Returns one bounded page of ERC20 payment tokens currently allowed for ticket purchases.
    /// @param start First token index to return.
    /// @param count Maximum number of entries; must not exceed the contract page limit.
    /// @return tokens Page of accepted payment token addresses.
    function getAcceptedPaymentTokens(uint256 start, uint256 count) external view returns (address[] memory tokens);
    /// @notice Returns whether an ERC20 payment token is enabled.
    /// @param token Token address to query.
    /// @return True if the token is accepted for ticket purchases / sponsorship.
    function isAcceptedPaymentToken(address token) external view returns (bool);

    /**
     * @notice Purchase a lottery ticket with a set of numbers.
     * @param numbers The 6 to 10 numbers chosen (e.g., 1 to 30).
     */
    function buyTicket(uint8[] calldata numbers) external payable;
    /**
     * @notice Purchase a lottery ticket using an ERC20 token.
     * @dev Intended to be forwarded through the Settler/Jackpot gateway.
     * @param token ERC20 token address used for pool contribution.
     * @param amount Net amount credited to the jackpot pool (after external fee handling).
     * @param numbers The 6 to 10 selected ticket numbers.
     */
    function buyTicketERC20(address token, uint256 amount, uint8[] calldata numbers) external;
    /**
     * @notice Explicitly sponsors the native jackpot pool.
     * @dev Direct native transfers are accepted as untracked surplus, but this function is
     *      preferred when contributing to the accounted pool.
     */
    function sponsorPoolNative() external payable;

    /**
     * @notice Claims the caller's allocated prize for one round and token.
     * @dev The public entrypoint keeps its active-intent guard; use `vaultroClaimPrize` for gasless flows.
     * @param roundId Identifier of the completed round.
     * @param token Token in which the prize is denominated.
     * @return amount Prize amount transferred to the caller.
     */
    function claimPrize(uint256 roundId, address token) external returns (uint256 amount);

    /**
     * @notice Credits an allocated prize to the user of the active Settler intent (gasless claim).
     * @dev Callable only by the configured Settler while unpaused. The recipient must match the
     *      Settler's active intent user, so the payout always goes to the signer, never the relayer.
     *      Native value attached by the intent is accepted but does not alter the prize accounting.
     * @param user Intent owner and prize recipient; must not be the zero address.
     * @param roundId Identifier of the completed round.
     * @param token Token in which the prize is denominated (`address(0)` for native coin).
     * @return amount Prize amount credited to `user`.
     */
    function vaultroClaimPrize(address user, uint256 roundId, address token) external payable returns (uint256 amount);

    /**
     * @notice Returns the amount claimable by a winner for one round and token.
     * @param roundId Identifier of the completed round.
     * @param token Token in which the prize is denominated.
     * @param winner Address eligible to claim the prize.
     * @return Claimable prize amount for the winner.
     */
    function claimable(uint256 roundId, address token, address winner) external view returns (uint256);

    /**
     * @notice Returns the total amount reserved for unclaimed prizes of one token.
     * @param token Token whose reserve is inspected.
     * @return Amount reserved for outstanding prize claims.
     */
    function claimableReserve(address token) external view returns (uint256);
    /// @notice Returns the amount reserved for refunds of expired tickets in one token.
    /// @param token Token whose refund reserve is inspected.
    /// @return Amount reserved for unclaimed ticket refunds.
    function refundReserve(address token) external view returns (uint256);

    /**
     * @notice Returns the minimum payment amount accepted for one ticket token.
     * @param token Accepted payment token.
     * @return Minimum ticket payment amount for the token.
     */
    function minTicketAmount(address token) external view returns (uint256);
    /**
     * @notice Explicitly sponsors an accepted ERC20 jackpot pool.
     * @param token ERC20 token address.
     * @param amount Amount transferred from caller and credited to the pool.
     */
    function sponsorPoolERC20(address token, uint256 amount) external;

    /**
     * @notice Unified Entry Point for Jackpot actions.
     * @param user Explicit intent owner for the batch.
     * @param data Encoded self-call payloads to execute via Jackpot multicall.
     * @return Results ABI-encoded return data for each executed action.
     */
    function vaultroJackpot(address user, bytes[] calldata data) external payable returns (bytes[] memory);

    /**
     * @notice Starts the draw and publishes the salt that will finalize it.
     * @dev Both salt and commitment are published now. Fixing the salt before the entropy
     *      blocks are mined removes the executor's ability to withhold a bad reveal and
     *      re-commit with another salt (re-roll).
     * @param usdValuePoolSnapshot Off-chain estimated USD snapshot for analytics/notifications.
     * @param salt Draw salt published now and reused by `DrawPay`.
     */
    function PauseDraw(uint256 usdValuePoolSnapshot, bytes32 salt) external;
    /**
     * @notice Finalizes the draw with the salt published by `PauseDraw`.
     * @dev Permissionless while unpaused once the entropy window closes: any caller can submit
     *      the public salt that matches the stored commitment. Claims stay available while paused.
     * @param salt Draw salt published in `PauseDraw`.
     */
    function DrawPay(bytes32 salt) external;
    /**
     * @notice Scores the next bounded page of tickets after `DrawPay` generates winning numbers.
     * @param count Number of tickets to process, from 1 through `MAX_DRAW_BATCH_SIZE`.
     */
    function processDrawBatch(uint256 count) external;
    /**
     * @notice Accounts for a bounded page of prize-pool tokens after all tickets are scored.
     * @param count Number of tokens to process, from 1 through `MAX_FINALIZE_TOKEN_BATCH_SIZE`.
     */
    function finalizeDrawTokenBatch(uint256 count) external;
    /**
     * @notice Reserves ticket refunds for a bounded page of active payment tokens after `ExpireDraw`.
     * @dev Donations remain in the pool; ticket-sale liabilities move to `refundReserve`.
     * @param count Number of active tokens to process, from 1 through `MAX_DRAW_BATCH_SIZE`.
     */
    function processExpiredRefundBatch(uint256 count) external;
    /**
     * @notice Returns all of one user's expired-round ticket purchases in one token.
     * @param roundId Expired round identifier.
     * @param token Purchase token, or zero for native currency.
     * @return amount Aggregated refund for the caller and token.
     */
    function refundExpiredTickets(uint256 roundId, address token) external returns (uint256 amount);
    /**
     * @notice Returns a user's recorded refund amount and its processing/claim state.
     * @param roundId Expired round identifier.
     * @param user Ticket buyer.
     * @param token Purchase token, or zero for native currency.
     * @return amount Amount the buyer can refund after reservation.
     * @return processed Whether token accounting has reserved this token's refunds.
     * @return claimed Whether the buyer already claimed this token's refund.
     */
    function getRefundableAmount(uint256 roundId, address user, address token)
        external view returns (uint256 amount, bool processed, bool claimed);
    /**
     * @notice Returns a bounded page of payment tokens in which a buyer has expired-round tickets.
     * @param roundId Expired round identifier.
     * @param user Ticket buyer.
     * @param start First token index.
     * @param count Maximum number of entries, from one through `MAX_VIEW_PAGE_SIZE`.
     * @return tokens Purchase tokens; zero address represents native currency.
     */
    function getUserRefundTokens(uint256 roundId, address user, uint256 start, uint256 count)
        external view returns (address[] memory tokens);
    /**
     * @notice Closes a locked draw whose blockhash window elapsed without finalization.
     * @dev Permissionless while unpaused. The same round cannot be recommitted; ticket sale
     *      amounts are reserved for user-paid pull refunds, and donations remain in the pool.
     */
    function ExpireDraw() external;
    /**
     * @notice Sets the minimum payment amount accepted for one ticket token.
     * @param token Payment token address (`address(0)` is native).
     * @param minAmount Minimum amount required by ticket purchases.
     */
    function setMinTicketAmount(address token, uint256 minAmount) external;

    /**
     * @notice Enables or disables an ERC20 payment token for ticket purchases/sponsorship.
     * @param token ERC20 token address (`address(0)` is not allowed; native is implicit).
     * @param enabled True to allow, false to block.
     */
    function setAcceptedPaymentToken(address token, bool enabled) external;
    /**
     * @notice Batch variant of `setAcceptedPaymentToken`.
     * @param tokens ERC20 token addresses to update.
     * @param enabled Shared status to apply to all tokens.
     */
    function setAcceptedPaymentTokensBatch(address[] calldata tokens, bool enabled) external;
    /**
     * @notice Updates the delegated executor that can run automated draw operations.
     * @param newExecutor New executor wallet or zero address to disable delegated operations.
     */
    function setExecutor(address newExecutor) external;
    /**
     * @notice Updates the emergency guardian allowed to pause jackpot operations.
     * @param newGuardian New guardian wallet.
     */
    function setGuardian(address newGuardian) external;

    /**
     * @notice Returns full round data by ID.
     * @dev Exact per-token accounting lives in `getRoundTokenStatsBatch`.
     * @param id Round identifier.
     * @return Full round metadata snapshot.
     */
    function getRound(uint256 id) external view returns (RoundInfo memory);
    /**
     * @notice Returns the token list that participated in settlement for a completed round.
     * @param roundId Round identifier.
     * @return tokens Tokens with non-zero `poolBefore` during settlement.
     */
    function getRoundTokens(uint256 roundId, uint256 start, uint256 count) external view returns (address[] memory tokens);
    /**
     * @notice Returns exact per-token settlement totals for a completed round.
     * @param roundId Round identifier.
     * @param token Token address.
     * @return stats Token-level settlement snapshot.
     */
    function getRoundTokenStats(uint256 roundId, address token) external view returns (RoundTokenStats memory stats);
    /**
     * @notice Returns token-level settlement totals for all tokens settled in a round.
     * @param roundId Round identifier.
     * @return tokens Tokens settled in the round.
     * @return stats Token-level settlement snapshots aligned by index with `tokens`.
     */
    function getRoundTokenStatsBatch(uint256 roundId, uint256 start, uint256 count)
        external
        view
        returns (address[] memory tokens, RoundTokenStats[] memory stats);

    /**
     * @notice Returns a bounded page of tickets purchased by a player in one round.
     * @param roundId Round identifier.
     * @param player Ticket owner.
     * @param start Zero-based index within the player's ticket list.
     * @param count Maximum number of entries; must not exceed the contract page limit.
     * @return tickets Page of player tickets.
     */
    function getUserTickets(uint256 roundId, address player, uint256 start, uint256 count)
        external
        view
        returns (Ticket[] memory tickets);
    /**
     * @notice Returns ticket and token processing cursors for one round.
     * @param roundId Round identifier.
     * @return ticketCursor Tickets scored so far; remains zero in refund mode.
     * @return ticketCount Total tickets in the round.
     * @return tokenCursor Active-token settlement cursor, or refund-token cursor when `refundMode` is true.
     * @return tokenCount Current active-token-set length; zero-balance entries are removed as processed.
     * @return entropyGenerated Whether winning numbers are fixed.
     * @return refundMode Whether the round is closing via ticket refunds.
     * @return finalized Whether settlement or refund reservation has completed.
     */
    function getDrawProgress(uint256 roundId)
        external
        view
        returns (
            uint256 ticketCursor,
            uint256 ticketCount,
            uint256 tokenCursor,
            uint256 tokenCount,
            bool entropyGenerated,
            bool refundMode,
            bool finalized
        );

    /**
     * @notice Rescues surplus (unaccounted) balance for a single token.
     * @dev Must not withdraw tracked jackpot pool balances.
     * @param token Token to rescue (`address(0)` for native).
     * @param to Recipient address for rescued funds.
     */
    function rescueAll(address token, address to) external;
    /**
     * @notice Rescues surplus balances for multiple tokens in a single transaction.
     * @param tokens Token list to evaluate for surplus rescue.
     * @param to Recipient address for rescued funds.
     */
    function rescueAllBatch(address[] calldata tokens, address to) external;
}

