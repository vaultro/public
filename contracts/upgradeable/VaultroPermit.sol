// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";

/**
 * @title VaultroPermit
 * @author Vaultro Labs
 * @notice Immutable token allowance manager for the Vaultro Settler.
 * @dev Users approve this contract instead of an upgradeable Settler. Caps are consumed
 *      per pull so a compromised implementation cannot drain unbounded allowances.
 */
contract VaultroPermit is ReentrancyGuardTransient {
    using SafeERC20 for IERC20;

    /// @notice Largest finite cap accepted by `approveToken` (2^255).
    uint256 public constant MAX_ALLOWANCE = 1 << 255;

    address public immutable settler;
    address public immutable owner;
    mapping(address => mapping(address => uint256)) public allowance;

    /**
     * @notice Emitted when this Permit is deployed with its Settler and owner.
     * @param settler Immutable Settler allowed to pull approved tokens.
     * @param owner Immutable owner allowed to rescue stuck assets.
     */
    event PermitInitialized(address indexed settler, address indexed owner);

    /**
     * @notice Emitted when a user grants a finite Settler allowance.
     * @param user User that granted the allowance.
     * @param token ERC-20 token approved for Settler pulls.
     * @param amount Finite allowance granted to the Settler.
     */
    event TokenApproved(address indexed user, address indexed token, uint256 amount);

    /**
     * @notice Emitted when a user revokes a Settler allowance.
     * @param user User that revoked the allowance.
     * @param token ERC-20 token whose allowance was revoked.
     */
    event TokenRevoked(address indexed user, address indexed token);

    /**
     * @notice Emitted when the Settler consumes part of a user allowance.
     * @param user User whose allowance was consumed.
     * @param token ERC-20 token pulled from the user.
     * @param amount Token amount pulled to the Settler.
     * @param remaining Allowance left after the pull.
     */
    event AllowanceConsumed(address indexed user, address indexed token, uint256 amount, uint256 remaining);

    /**
     * @notice Emitted when untracked surplus is rescued from this contract.
     * @param token Token address, or the zero address for native coin.
     * @param to Recipient receiving the rescued surplus.
     * @param amount Surplus amount rescued.
     */
    event TokensRescued(address indexed token, address indexed to, uint256 amount);

    /// @notice Reverts when the caller lacks the required role.
    error Unauthorized();

    /// @notice Reverts when a required address is the zero address.
    error InvalidAddress();

    /// @notice Reverts when an allowance amount is zero or exceeds the finite cap.
    error InvalidAmount();

    /// @notice Reverts when a user allowance cannot cover a pull.
    error InsufficientAllowance();

    /// @notice Reverts when a native-coin or ERC-20 transfer fails.
    error TransferFailed();

    /// @notice Reverts when an ERC-20 transfer delivers a different amount than requested.
    /// @param expected Exact amount requested by the Settler.
    /// @param received Amount actually credited to the Settler.
    error UnsupportedTokenTransfer(uint256 expected, uint256 received);

    modifier onlySettler() {
        if (msg.sender != settler) revert Unauthorized();
        _;
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized();
        _;
    }

    constructor(address settler_, address initialOwner) {
        if (settler_ == address(0) || initialOwner == address(0)) revert InvalidAddress();
        settler = settler_;
        owner = initialOwner;
        emit PermitInitialized(settler_, initialOwner);
    }

    /**
     * @notice Sets a finite token allowance for the Settler to pull from the caller.
     * @param token ERC20 token approved for Settler pulls.
     * @param amount Finite allowance granted to the Settler.
     */
    function approveToken(address token, uint256 amount) external {
        if (token == address(0)) revert InvalidAddress();
        // Never accept an infinite (2^256-1) cap, and never exceed the finite
        // 2^255 budget so every approval remains auditable and consumable.
        if (amount == 0 || amount > MAX_ALLOWANCE) revert InvalidAmount();
        allowance[msg.sender][token] = amount;
        emit TokenApproved(msg.sender, token, amount);
    }

    /**
     * @notice Revokes the Settler allowance for a token approved by the caller.
     * @param token ERC20 token whose allowance is revoked.
     */
    function revokeToken(address token) external {
        allowance[msg.sender][token] = 0;
        emit TokenRevoked(msg.sender, token);
    }

    /**
     * @notice Pulls approved tokens from a user to the Settler.
     * @param user User who granted the allowance.
     * @param token ERC20 token to pull.
     * @param amount Token amount to pull.
     * @return remaining Allowance left after the pull.
     */
    function pull(address user, address token, uint256 amount) external onlySettler nonReentrant returns (uint256 remaining) {
        if (user == address(0) || token == address(0)) revert InvalidAddress();
        if (amount == 0) revert InvalidAmount();

        uint256 cap = allowance[user][token];
        if (cap < amount) revert InsufficientAllowance();

        unchecked {
            remaining = cap - amount;
        }
        allowance[user][token] = remaining;

        uint256 settlerBalanceBefore = IERC20(token).balanceOf(settler);
        IERC20(token).safeTransferFrom(user, settler, amount);
        uint256 received = IERC20(token).balanceOf(settler) - settlerBalanceBefore;
        if (received != amount) revert UnsupportedTokenTransfer(amount, received);
        emit AllowanceConsumed(user, token, amount, remaining);
    }

    /**
     * @notice Rescues the full balance of one asset held by this contract.
     * @param token Token address or zero for native coin.
     * @param to Rescue recipient.
     */
    function rescueAll(address token, address to) external onlyOwner nonReentrant {
        _doRescue(token, to);
    }

    /**
     * @notice Rescues the full balance of multiple assets held by this contract.
     * @param tokens Token list, using zero address for native coin.
     * @param to Rescue recipient.
     */
    function rescueAllBatch(address[] calldata tokens, address to) external onlyOwner nonReentrant {
        if (to == address(0)) revert InvalidAddress();
        for (uint256 i = 0; i < tokens.length;) {
            _doRescue(tokens[i], to);
            unchecked { ++i; }
        }
    }

    function _doRescue(address token, address to) internal {
        if (to == address(0)) revert InvalidAddress();
        uint256 balance = token == address(0) ? address(this).balance : IERC20(token).balanceOf(address(this));
        if (balance > 0) {
            if (token == address(0)) {
                (bool success, ) = payable(to).call{value: balance}("");
                if (!success) revert TransferFailed();
            } else {
                IERC20(token).safeTransfer(to, balance);
            }
            emit TokensRescued(token, to, balance);
        }
    }

    /**
     * @notice Accepts native coin sent to this contract.
     */
    receive() external payable {}
}
