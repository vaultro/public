// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import "../interfaces/IVaultroRecoveryTSS.sol";
import "../interfaces/IVaultroSettler.sol";

/**
 * @title VaultroRecoveryTSS
 * @author Vaultro Labs
 * @notice Social recovery and asset protection implementation based on TSS behind a proxy.
 */
contract VaultroRecoveryTSS is
    Initializable,
    IVaultroRecoveryTSS,
    Ownable2StepUpgradeable,
    ReentrancyGuardTransient,
    PausableUpgradeable
{
    using SafeERC20 for IERC20;

    uint256 public constant REVEAL_WINDOW = 48 hours;
    uint256 public constant RECOVERY_TIMELOCK = 24 hours;
    uint256 public constant GUARDIAN_UPDATE_TIMELOCK = 24 hours;
    /// @notice Maximum guardian count accepted for bounded validation and recovery verification.
    uint256 public constant MAX_RECOVERYS = 10;

    bytes32 private constant RECOVERY_APPROVAL_TYPEHASH =
        keccak256("RecoveryApproval(address account,address authorizedSigner,bytes32 sealedSeedHash,uint256 nonce)");
    bytes32 private constant EIP712_DOMAIN_TYPEHASH =
        keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");
    bytes32 private constant EIP712_NAME_HASH = keccak256("VaultroRecoveryTSS");
    bytes32 private constant EIP712_VERSION_HASH = keccak256("1");

    /// @notice Queued guardian/threshold rotation, executable after a fixed timelock.
    struct PendingGuardianUpdate {
        address[] guardians;
        uint256 threshold;
        uint256 executableAt;
        bytes sealedSeed;
    }

    address public vaultroSettler;
    address private _activeUser;
    mapping(address => RecoveryConfig) private _configs;
    mapping(address => RecoveryRequest) private _recoveryRequests;
    mapping(address => uint256) private _recoveryNonce;
    mapping(address => PendingGuardianUpdate) private _pendingGuardianUpdates;
    /// @notice Emergency guardian allowed to pause recovery operations but never to unpause or move funds.
    address public guardian;

    /// @notice Reverts when the caller is not allowed to invoke the operation.
    error Unauthorized();
    /// @notice Reverts when the account has no recovery protection configured.
    error NotProtected();
    /// @notice Reverts when a recovery request is already active for the account.
    error RecoveryInProgress();
    /// @notice Reverts when no recovery request exists for the account.
    error NoRecoveryFound();
    /// @notice Reverts when the recovery request is in an invalid state for the operation.
    error InvalidState();
    /// @notice Reverts when the recovery timelock has not elapsed yet.
    error TimelockActive();
    /// @notice Reverts when a supplied address is invalid (typically the zero address).
    error InvalidAddress();
    /// @notice Reverts when the guardian threshold is zero or exceeds the guardian count.
    error InvalidThreshold();
    /// @notice Reverts when the guardian list is empty.
    error InvalidRecoverys();
    /// @notice Reverts when a guardian address is the zero address.
    error InvalidRecoveryGuardian();
    /// @notice Reverts when the guardian list contains duplicates.
    error DuplicateRecoveryGuardian();
    /// @notice Reverts when a product gateway receives no inner calls.
    error EmptyBatch();
    /// @notice Reverts when the sealed seed payload is empty.
    error EmptySealedSeed();
    /// @notice Reverts when the sealed seed does not match the stored commitment.
    error InvalidSealedSeed();
    /// @notice Reverts when an inner batched call fails.
    error ExecutionFailed();
    /// @notice Reverts when a native rescue transfer fails.
    error TransferFailed();
    /// @notice Reverts when guardian approvals are insufficient or invalid.
    error InvalidRecoverySignatures();
    /// @notice Reverts when no guardian rotation is pending for the account.
    error NoPendingGuardianUpdate();
    /// @notice Reverts when a queued guardian rotation is not yet executable.
    /// @param executableAt Timestamp when the rotation becomes executable.
    error GuardianUpdateNotReady(uint256 executableAt);

    /**
     * @notice Restricts calls to the Settler proxy, an approved relayer, or a self-call from the batch gateway.
     * @dev Self-calls are only reachable through `_multicall`, which validates the live Settler
     *      intent context before dispatching. `recoverSeedTSS` additionally enforces `account == _getUser()`.
     */
    modifier onlySettler() {
        if (msg.sender != vaultroSettler && msg.sender != address(this) && !IVaultroSettler(vaultroSettler).isRelayer(msg.sender)) {
            revert Unauthorized();
        }
        _;
    }

    /**
     * @notice Restricts calls to the Settler proxy itself.
     * @dev Unlike `onlySettler`, this excludes approved relayers because the gateway
     *      requires a live Settler intent context.
     */
    modifier onlySettlerStrict() {
        if (msg.sender != vaultroSettler) revert Unauthorized();
        _;
    }

    modifier onlySelf() {
        if (msg.sender != address(this)) revert Unauthorized();
        _;
    }

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /**
     * @notice Initializes the recovery proxy state.
     * @param initialOwner Initial owner allowed to administer recovery settings.
     * @param vaultroSettler_ Settler proxy allowed to invoke the recovery gateway.
     */
    function initialize(address initialOwner, address vaultroSettler_) external initializer {
        if (initialOwner == address(0) || vaultroSettler_ == address(0)) revert InvalidAddress();
        __Ownable_init(initialOwner);
        __Ownable2Step_init();
        __Pausable_init();
        vaultroSettler = vaultroSettler_;
        emit RecoveryNonceInitialized(initialOwner, _recoveryNonce[initialOwner]);
    }

    function _getUser() internal view returns (address) {
        address activeUser = _activeUser;
        return activeUser == address(0) ? msg.sender : activeUser;
    }

    /**
     * @notice Explorer-labeled recovery batch entrypoint restricted to Settler.
     * @param user Explicit intent owner.
     * @param data Self-call payload list executed atomically against this contract.
     * @return results Return payload list for each inner call.
     */
    function vaultroRecovery(address user, bytes[] calldata data) external payable onlySettlerStrict returns (bytes[] memory results) {
        if (user == address(0) || user != IVaultroSettler(vaultroSettler).activeIntentUser()) revert Unauthorized();
        emit VaultroAction(user, "Recovery", data.length);
        return _multicall(user, data);
    }

    /**
     * @notice Dispatches a batch of self-calls on behalf of the active intent user.
     * @param user Explicit intent owner propagated to each inner call.
     * @param data Self-call payload list executed atomically against this contract.
     * @return results Return payload list for each inner call.
     */
    function _multicall(address user, bytes[] calldata data) internal returns (bytes[] memory results) {
        if (data.length == 0) revert EmptyBatch();
        if (user == address(0) || user != IVaultroSettler(vaultroSettler).activeIntentUser()) revert Unauthorized();
        results = new bytes[](data.length);
        _activeUser = user;

        for (uint256 i = 0; i < data.length;) {
            bool success;
            bytes memory result;
            (success, result) = address(this).call{value: 0}(data[i]);

            if (!success) {
                if (result.length > 0) {
                    assembly {
                        revert(add(32, result), mload(result))
                    }
                } else {
                    revert ExecutionFailed();
                }
            }
            results[i] = result;
            unchecked {
                ++i;
            }
        }
        _activeUser = address(0);
        return results;
    }

    /**
     * @notice Returns the temporary signer authorized only during an active reveal window.
     * @dev The signer participates solely in the `revealSeed` recovery flow (with its own
     *      intent). It does not sign on behalf of the account at the Settler and no ERC-1271
     *      delegation is performed here.
     * @param account Protected account.
     * @return Authorized signer during the reveal window, or the account itself when no active authorization exists.
     */
    function getAuthorizedSigner(address account) public view override returns (address) {
        RecoveryRequest storage request = _recoveryRequests[account];
        uint256 deadline = request.initiationTime + RECOVERY_TIMELOCK + REVEAL_WINDOW;
        if (
            request.state == RecoveryState.INITIATED &&
            block.timestamp >= request.initiationTime + RECOVERY_TIMELOCK &&
            block.timestamp <= deadline
        ) {
            return request.authorizedSigner;
        }
        return account;
    }

    /**
     * @notice Returns whether an account has recovery protection configured.
     * @param account Account to query.
     * @return True when a non-zero threshold is configured.
     */
    function hasProtection(address account) public view override returns (bool) {
        return _configs[account].threshold > 0;
    }

    /**
     * @notice Returns the current recovery state for an account.
     * @param account Protected account.
     * @return Current recovery state enum.
     */
    function getRecoveryState(address account) external view override returns (RecoveryState) {
        return _recoveryRequests[account].state;
    }

    /**
     * @notice Returns the active recovery request data for an account.
     * @param account Protected account.
     * @return Recovery request struct.
     */
    function getRecoveryRequest(address account) external view override returns (RecoveryRequest memory) {
        return _recoveryRequests[account];
    }

    /**
     * @notice Returns the configured recovery policy for an account.
     * @param account Protected account.
     * @return Recovery configuration struct.
     */
    function getRecoveryConfig(address account) external view override returns (RecoveryConfig memory) {
        return _configs[account];
    }

    /**
     * @notice Returns the recovery guardian list for an account.
     * @param account Protected account.
     * @return Guardian list.
     */
    function getRecoverys(address account) external view override returns (address[] memory) {
        return _configs[account].recoverys;
    }

    /**
     * @notice Returns the monotonic recovery nonce used in recovery commits.
     * @param account Protected account.
     * @return Current recovery nonce.
     */
    function getRecoveryNonce(address account) external view returns (uint256) {
        return _recoveryNonce[account];
    }

    /**
     * @notice Sets up TSS social recovery protection for the caller account.
     * @param account Protected account, which must be the active intent user.
     * @param recoverys Guardian addresses authorized to approve recovery.
     * @param threshold Number of guardian approvals required.
     * @param sealedSeed Encrypted recovery seed payload.
     */
    function setupRecoveryTSS(
        address account,
        address[] calldata recoverys,
        uint256 threshold,
        bytes calldata sealedSeed
    ) external override onlySelf nonReentrant whenNotPaused {
        if (_recoveryRequests[account].state != RecoveryState.NONE) revert RecoveryInProgress();
        if (account != _getUser()) revert Unauthorized();

        _validateGuardianSet(recoverys, threshold, sealedSeed);
        _configs[account] = RecoveryConfig({threshold: threshold, recoverys: recoverys, sealedSeed: sealedSeed});
        emit ProtectionSetup(account, threshold);
    }

    /**
     * @notice Queues a guardian/threshold rotation behind a 24h timelock.
     * @dev Callable by the account through the Settler batch gateway. The active
     *      configuration remains usable until `finalizeGuardianUpdate` runs.
     * @param account Protected account whose guardians are rotated.
     * @param recoverys New guardian list for the account.
     * @param threshold New approval threshold.
     * @param sealedSeed New sealed recovery seed payload.
     */
    function requestGuardianUpdate(
        address account,
        address[] calldata recoverys,
        uint256 threshold,
        bytes calldata sealedSeed
    ) external onlySelf nonReentrant whenNotPaused {
        if (account != _getUser()) revert Unauthorized();
        if (!hasProtection(account)) revert NotProtected();
        if (_recoveryRequests[account].state != RecoveryState.NONE) revert RecoveryInProgress();
        if (_pendingGuardianUpdates[account].executableAt != 0) revert TimelockActive();
        _validateGuardianSet(recoverys, threshold, sealedSeed);

        uint256 executableAt = block.timestamp + GUARDIAN_UPDATE_TIMELOCK;
        PendingGuardianUpdate storage pending = _pendingGuardianUpdates[account];
        pending.guardians = recoverys;
        pending.threshold = threshold;
        pending.executableAt = executableAt;
        pending.sealedSeed = sealedSeed;
        emit GuardianUpdateRequested(account, _configs[account].threshold, threshold, executableAt);
    }

    /**
     * @notice Applies a queued guardian/threshold rotation after the timelock.
     * @dev Permissionless so the account cannot be locked out by an unresponsive
     *      operator; a queued rotation's values are fixed once requested (it can only be cancelled).
     * @param account Protected account whose queued rotation is applied.
     */
    function finalizeGuardianUpdate(address account) external nonReentrant whenNotPaused {
        PendingGuardianUpdate storage pending = _pendingGuardianUpdates[account];
        if (pending.executableAt == 0) revert NoPendingGuardianUpdate();
        if (block.timestamp < pending.executableAt) revert GuardianUpdateNotReady(pending.executableAt);
        if (_recoveryRequests[account].state != RecoveryState.NONE) revert RecoveryInProgress();

        uint256 previousThreshold = _configs[account].threshold;
        uint256 newThreshold = pending.threshold;
        _configs[account] = RecoveryConfig({
            threshold: newThreshold,
            recoverys: pending.guardians,
            sealedSeed: pending.sealedSeed
        });
        delete _pendingGuardianUpdates[account];
        emit GuardianUpdateFinalized(account, previousThreshold, newThreshold);
    }

    /**
     * @notice Cancels a queued rotation, keeping the active configuration intact.
     * @param account Protected account whose queued rotation is cancelled.
     */
    function cancelGuardianUpdate(address account) external onlySelf nonReentrant whenNotPaused {
        if (account != _getUser()) revert Unauthorized();
        if (_pendingGuardianUpdates[account].executableAt == 0) revert NoPendingGuardianUpdate();
        delete _pendingGuardianUpdates[account];
        emit GuardianUpdateCancelled(account);
    }

    /**
     * @notice Returns a queued rotation for an account.
     * @param account Protected account whose pending rotation is inspected.
     * @return guardians Guardians in the queued rotation.
     * @return threshold Approval threshold in the queued rotation.
     * @return executableAt Timestamp when the rotation becomes executable.
     */
    function getPendingGuardianUpdate(address account)
        external
        view
        returns (address[] memory guardians, uint256 threshold, uint256 executableAt)
    {
        PendingGuardianUpdate storage pending = _pendingGuardianUpdates[account];
        return (pending.guardians, pending.threshold, pending.executableAt);
    }

    /**
     * @notice Validates a guardian set and the accompanying sealed seed commitment.
     * @param recoverys Guardian addresses to validate.
     * @param threshold Required approval threshold.
     * @param sealedSeed Sealed recovery seed payload.
     */
    function _validateGuardianSet(address[] calldata recoverys, uint256 threshold, bytes calldata sealedSeed)
        internal
        pure
    {
        if (threshold == 0 || threshold > recoverys.length) revert InvalidThreshold();
        if (recoverys.length == 0) revert InvalidRecoverys();
        if (recoverys.length > MAX_RECOVERYS) revert InvalidRecoverys();
        if (sealedSeed.length == 0) revert EmptySealedSeed();

        for (uint256 i = 0; i < recoverys.length;) {
            if (recoverys[i] == address(0)) revert InvalidRecoveryGuardian();
            for (uint256 j = i + 1; j < recoverys.length;) {
                if (recoverys[i] == recoverys[j]) revert DuplicateRecoveryGuardian();
                unchecked {
                    ++j;
                }
            }
            unchecked {
                ++i;
            }
        }
    }

    /**
     * @notice Initiates a timelocked TSS recovery with guardian approvals.
     * @param account Protected account undergoing recovery.
     * @param authorizedSigner Temporary signer authorized during the reveal window.
     * @param sealedSeed Sealed recovery seed matching the stored commitment.
     * @param signatures Guardian approvals over the recovery commit.
     */
    function recoverSeedTSS(
        address account,
        address authorizedSigner,
        bytes calldata sealedSeed,
        bytes[] calldata signatures
    ) external override nonReentrant onlySettler whenNotPaused {
        if ((msg.sender == vaultroSettler || msg.sender == address(this)) && account != _getUser()) revert Unauthorized();
        if (!hasProtection(account)) revert NotProtected();
        if (authorizedSigner == address(0)) revert InvalidAddress();
        if (sealedSeed.length == 0) revert EmptySealedSeed();
        if (_recoveryRequests[account].state != RecoveryState.NONE) revert RecoveryInProgress();

        uint256 nonce = _recoveryNonce[account];
        bytes32 sealedSeedHash = keccak256(sealedSeed);
        if (keccak256(_configs[account].sealedSeed) != sealedSeedHash) revert InvalidSealedSeed();

        _verifyRecoveryApprovals(account, authorizedSigner, nonce, sealedSeedHash, signatures);
        _recoveryNonce[account] = nonce + 1;

        bytes32 recoveryCommit = computeRecoveryCommit(account, authorizedSigner, sealedSeedHash, nonce);

        _recoveryRequests[account] = RecoveryRequest({
            state: RecoveryState.INITIATED,
            initiationTime: block.timestamp,
            authorizedSigner: authorizedSigner,
            sealedSeed: sealedSeed,
            recoveryCommit: recoveryCommit
        });

        emit RecoveryTSSInitiated(account, authorizedSigner, block.timestamp + RECOVERY_TIMELOCK);
    }

    /**
     * @notice Reveals the sealed seed after the recovery timelock and resets the user epoch.
     * @param account Protected account whose recovery is revealed.
     * @return The revealed recovery seed, or empty bytes when the reveal window expired.
     */
    function revealSeed(address account)
        external
        override
        onlySelf
        nonReentrant
        whenNotPaused
        returns (bytes memory)
    {
        RecoveryRequest storage request = _recoveryRequests[account];
        if (request.state != RecoveryState.INITIATED) revert InvalidState();
        if (block.timestamp < request.initiationTime + RECOVERY_TIMELOCK) revert TimelockActive();

        uint256 deadline = request.initiationTime + RECOVERY_TIMELOCK + REVEAL_WINDOW;
        if (block.timestamp > deadline) {
            _cleanup(account, "Recovery Window Expired");
            return bytes("");
        }

        address user = _getUser();
        if (user != account && user != request.authorizedSigner) revert Unauthorized();

        // The epoch reset is security-critical: if it fails, previously signed
        // intents would stay valid after the seed is revealed. Reset first and
        // without swallowing errors so any failure reverts the whole reveal:
        // the seed is not exposed and the recovery request stays intact.
        IVaultroSettler(vaultroSettler).resetUserIntentEpoch(account);

        bytes memory seed = request.sealedSeed;
        delete _recoveryRequests[account];

        emit SeedTSSRevealed(account);
        return seed;
    }

    /**
     * @notice Cancels an in-flight recovery initiated for the caller account.
     * @param account Protected account whose recovery should be cancelled.
     */
    function cancelRecovery(address account) external override onlySelf nonReentrant whenNotPaused {
        if (_recoveryRequests[account].state == RecoveryState.NONE) revert NoRecoveryFound();

        address user = _getUser();
        if (user != account) revert Unauthorized();

        _cleanup(account, "User Cancelled");
    }

    function _cleanup(address account, string memory reason) internal {
        delete _recoveryRequests[account];
        emit RecoveryCancelled(account, reason);
    }

    /**
     * @notice Computes the EIP-712 recovery approval digest for a sealed seed.
     * @param account Protected account undergoing recovery.
     * @param authorizedSigner Temporary signer authorized during the reveal window.
     * @param sealedSeedHash Hash of the sealed recovery seed.
     * @param nonce Recovery nonce preventing replay.
     * @return The recovery approval commit hash.
     */
    function computeRecoveryCommit(
        address account,
        address authorizedSigner,
        bytes32 sealedSeedHash,
        uint256 nonce
    ) public pure returns (bytes32) {
        return keccak256(abi.encode(account, authorizedSigner, sealedSeedHash, nonce));
    }

    /**
     * @notice Verifies that distinct guardians approved the recovery commit.
     * @param account Protected account undergoing recovery.
     * @param authorizedSigner Temporary signer bound to the approval digest.
     * @param nonce Recovery nonce bound to the approval digest.
     * @param sealedSeedHash Hash of the sealed recovery seed.
     * @param signatures Guardian EIP-712 approvals to verify.
     */
    function _verifyRecoveryApprovals(
        address account,
        address authorizedSigner,
        uint256 nonce,
        bytes32 sealedSeedHash,
        bytes[] calldata signatures
    ) internal view {
        RecoveryConfig storage config = _configs[account];
        uint256 threshold = config.threshold;
        if (signatures.length < threshold) revert InvalidRecoverySignatures();

        bytes32 digest = _hashRecoveryApproval(account, authorizedSigner, sealedSeedHash, nonce);
        address[] storage guardians = config.recoverys;
        bool[] memory counted = new bool[](guardians.length);
        uint256 valid;

        for (uint256 i = 0; i < signatures.length;) {
            address signer = ECDSA.recover(digest, signatures[i]);
            for (uint256 j = 0; j < guardians.length;) {
                if (!counted[j] && guardians[j] == signer) {
                    counted[j] = true;
                    valid++;
                    break;
                }
                unchecked {
                    ++j;
                }
            }
            unchecked {
                ++i;
            }
        }

        if (valid < threshold) revert InvalidRecoverySignatures();
    }

    function _hashRecoveryApproval(
        address account,
        address authorizedSigner,
        bytes32 sealedSeedHash,
        uint256 nonce
    ) internal view returns (bytes32) {
        bytes32 structHash = keccak256(
            abi.encode(RECOVERY_APPROVAL_TYPEHASH, account, authorizedSigner, sealedSeedHash, nonce)
        );
        return keccak256(abi.encodePacked("\x19\x01", _domainSeparator(), structHash));
    }

    function _domainSeparator() internal view returns (bytes32) {
        return keccak256(
            abi.encode(
                EIP712_DOMAIN_TYPEHASH,
                EIP712_NAME_HASH,
                EIP712_VERSION_HASH,
                block.chainid,
                address(this)
            )
        );
    }

    /**
     * @notice Updates the Settler authority allowed to trigger protected recovery operations.
     * @param vaultroSettler_ New Settler proxy address.
     */
    function setSettler(address vaultroSettler_) external onlyOwner {
        if (vaultroSettler_ == address(0)) revert InvalidAddress();
        emit SettlerUpdated(vaultroSettler, vaultroSettler_);
        vaultroSettler = vaultroSettler_;
    }

    /**
     * @notice Updates the emergency guardian allowed to pause recovery operations.
     * @dev The guardian cannot unpause, move funds or change any setting.
     * @param newGuardian New guardian wallet.
     */
    function setGuardian(address newGuardian) external onlyOwner {
        if (newGuardian == address(0)) revert InvalidAddress();
        emit GuardianUpdated(guardian, newGuardian);
        guardian = newGuardian;
    }

    /**
     * @notice Pauses mutable recovery operations. Callable by the owner or the emergency guardian.
     */
    function pause() external {
        if (msg.sender != owner() && msg.sender != guardian) revert Unauthorized();
        _pause();
    }

    /**
     * @notice Unpauses mutable recovery operations.
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    /**
     * @notice Rescues the full balance of one token held by this contract.
     * @param token Token address or zero for native coin.
     * @param to Rescue recipient.
     */
    function rescueAll(address token, address to) external onlyOwner nonReentrant {
        _doRescue(token, to);
    }

    /**
     * @notice Rescues the full balance of multiple tokens held by this contract.
     * @param tokens Token list, using zero address for native coin.
     * @param to Rescue recipient.
     */
    function rescueAllBatch(address[] calldata tokens, address to) external onlyOwner nonReentrant {
        for (uint256 i = 0; i < tokens.length;) {
            _doRescue(tokens[i], to);
            unchecked {
                ++i;
            }
        }
    }

    function _doRescue(address token, address to) private {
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
     * @notice Accepts native coin sent to the recovery contract.
     */
    receive() external payable {}

    uint256[43] private __gap;
}
