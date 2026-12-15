// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import "../interfaces/IVaultroRegistry.sol";

/**
 * @title VaultroRegistry
 * @author Vaultro Labs
 * @notice Central allowlist for routable targets, aggregators, bridges and relayers.
 * @dev Critical addresses stay in their consumers. This contract only answers allowlist queries.
 */
contract VaultroRegistry is
    Initializable,
    IVaultroRegistry,
    Ownable2StepUpgradeable,
    PausableUpgradeable,
    ReentrancyGuardTransient
{
    using SafeERC20 for IERC20;

    bytes32 public constant override TARGET_ROLE = keccak256("VAULTRO_ROLE_TARGET");
    bytes32 public constant override SWAP_AGGREGATOR_ROLE = keccak256("VAULTRO_ROLE_SWAP_AGGREGATOR");
    bytes32 public constant override BRIDGE_ROLE = keccak256("VAULTRO_ROLE_BRIDGE");
    bytes32 public constant override RELAYER_ROLE = keccak256("VAULTRO_ROLE_RELAYER");
    /// @notice Allowlisted ERC-20 tokens reviewed for exact transfers and non-rebasing balances.
    bytes32 public constant override SETTLEMENT_TOKEN_ROLE = keccak256("VAULTRO_ROLE_SETTLEMENT_TOKEN");

    mapping(bytes32 => mapping(address => bool)) private _allowed;
    /// @notice Emergency guardian allowed to pause the registry but never to unpause or change roles.
    address public guardian;

    /// @notice Reverts when a required address is the zero address or a non-relayer account is not a contract.
    error InvalidAddress();

    /// @notice Reverts when a role is unknown or batch array lengths do not match.
    error InvalidRole();

    /// @notice Reverts when a native-coin or ERC-20 transfer fails.
    error TransferFailed();

    /// @notice Reverts when the caller is neither the owner nor the emergency guardian.
    error Unauthorized();

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /**
     * @notice Initializes the proxy with the first owner and enables pausing.
     * @param initialOwner Address receiving ownership of the registry.
     */
    function initialize(address initialOwner) external initializer {
        if (initialOwner == address(0)) revert InvalidAddress();
        __Ownable_init(initialOwner);
        __Ownable2Step_init();
        __Pausable_init();
        emit RegistryInitialized(initialOwner);
    }

    /**
     * @notice Checks whether an account is allowed for a role while the registry is unpaused.
     * @param role Role identifier to check.
     * @param account Account to inspect.
     * @return True when the account holds the role and the registry is active.
     */
    function isAllowed(bytes32 role, address account) public view override returns (bool) {
        if (paused()) return false;
        return _allowed[role][account];
    }

    /**
     * @notice Allows or revokes a role for one account.
     * @param role Role identifier to update.
     * @param account Account whose role membership changes.
     * @param allowed True to grant the role, false to revoke it.
     */
    function setRole(bytes32 role, address account, bool allowed)
        external
        override
        onlyOwner
        whenNotPaused
        nonReentrant
    {
        _setRole(role, account, allowed);
    }

    /**
     * @notice Allows or revokes several roles for several accounts in one call.
     * @param roles Role identifiers to update.
     * @param accounts Accounts whose role memberships change.
     * @param allowed Grant flags aligned with the other arrays.
     */
    function setRoles(
        bytes32[] calldata roles,
        address[] calldata accounts,
        bool[] calldata allowed
    ) external override onlyOwner whenNotPaused nonReentrant {
        if (roles.length != accounts.length || roles.length != allowed.length) revert InvalidRole();
        for (uint256 i = 0; i < roles.length;) {
            _setRole(roles[i], accounts[i], allowed[i]);
            unchecked { ++i; }
        }
    }

    /**
     * @notice Updates the emergency guardian allowed to pause the registry.
     * @dev The guardian cannot unpause, change roles or move funds.
     * @param newGuardian New guardian wallet.
     */
    function setGuardian(address newGuardian) external onlyOwner {
        if (newGuardian == address(0)) revert InvalidAddress();
        emit GuardianUpdated(guardian, newGuardian);
        guardian = newGuardian;
    }

    /**
     * @notice Pauses all role-based permissions. Callable by the owner or the emergency guardian.
     */
    function pause() external {
        if (msg.sender != owner() && msg.sender != guardian) revert Unauthorized();
        _pause();
    }

    /**
     * @notice Resumes role-based permissions in the registry.
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    function _setRole(bytes32 role, address account, bool allowed) internal {
        if (account == address(0)) revert InvalidAddress();
        if (
            role != TARGET_ROLE && role != SWAP_AGGREGATOR_ROLE && role != BRIDGE_ROLE &&
            role != RELAYER_ROLE && role != SETTLEMENT_TOKEN_ROLE
        ) {
            revert InvalidRole();
        }
        if (allowed && role != RELAYER_ROLE && account.code.length == 0) revert InvalidAddress();
        _allowed[role][account] = allowed;
        emit RoleUpdated(role, account, allowed, msg.sender);
    }

    /**
     * @notice Rescues the full balance of one asset held by the registry.
     * @param token Token address or zero for native coin.
     * @param to Rescue recipient.
     */
    function rescueAll(address token, address to) external onlyOwner nonReentrant {
        _doRescue(token, to);
    }

    /**
     * @notice Rescues the full balance of multiple assets held by the registry.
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
     * @notice Accepts native coin sent to the registry.
     */
    receive() external payable {}

    uint256[47] private __gap;
}
