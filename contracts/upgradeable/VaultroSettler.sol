// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/IERC20Permit.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import "../interfaces/IVaultroFee.sol";
import "../interfaces/IVaultroRegistry.sol";
import "../interfaces/IVaultroSettler.sol";
import "./VaultroIntentEpoch.sol";
import "./VaultroPermit.sol";

// --- External Interfaces ---

/**
 * @title VaultroSettler
 * @author Vaultro Labs
 * @notice Intent settlement layer implementation for atomic and gasless Vaultro transactions behind a proxy.
 */
contract VaultroSettler is
    Initializable,
    IVaultroSettler,
    VaultroIntentEpoch,
    Ownable2StepUpgradeable,
    ReentrancyGuardTransient,
    PausableUpgradeable
{
    using ECDSA for bytes32;
    using SafeERC20 for IERC20;

    /**
     * @dev Security audit note:
     * - Signature malleability is mitigated by Intent Bitmaps (intentId consumed before execution).
     * - Fee pull occurs BEFORE external calls (CEI pattern maintained).
     * - Gasless mode is selected by explicit gasless entrypoints, not by tx context heuristics.
     */

    // --- State Variables ---
    /// @notice Fee treasury contract for native/token fee accounting.
    IVaultroFee public vaultroFee;
    /// @notice Recovery contract authorized to reset user epochs after reveal.
    address public vaultroRecoveryTSS;
    /// @notice Router used as the trusted execution target.
    address public vaultroRouter;
    /// @notice Allowance manager approved by users (owner-configurable).
    VaultroPermit public vaultroPermit;
    /// @notice Central allowlist registry.
    IVaultroRegistry public vaultroRegistry;

    /// @notice Passport activation state per user.
    mapping(address => bool) private _hasPassport;

    /// @notice User bound to the intent currently being executed.
    address private _activeIntentUser;
    /// @notice Principal token bound to the intent currently being executed.
    address private _activeIntentToken;
    /// @notice Principal amount bound to the intent currently being executed.
    uint256 private _activeIntentAmount;
    /// @notice Native value bound to the intent currently being executed.
    uint256 private _activeIntentValue;
    /// @notice Per-target selector allowlist for externally registered targets.
    mapping(address => mapping(bytes4 => bool)) private _allowedSelectors;
    /// @notice Jackpot contract explicitly allowlisted for settlement calls.
    address public vaultroJackpotContract;
    /// @notice Emergency guardian allowed to pause but never to unpause or move funds.
    address public guardian;

    /// @notice EIP-712 type hash for settlement intents.
    bytes32 public constant INTENT_TYPEHASH = keccak256(
        "Intent(address user,address target,bytes data,uint256 value,uint256 amount,uint256 intentId,uint256 epoch,uint256 deadline,address token,address feeToken,uint256 serviceFee,uint256 gasFee,uint256 feeType,bool isGasless)"
    );

    /// @notice EIP-712 type hash for passport activation.
    bytes32 public constant PASSPORT_TYPEHASH = keccak256(
        "VaultroPassport(address user,uint256 intentId,uint256 epoch,uint256 deadline)"
    );

    /// @notice EIP-712 type hash for permit activation.
    bytes32 public constant ACTIVATION_TYPEHASH = keccak256(
        "VaultroActivation(address user,address token,uint256 intentId,uint256 epoch,uint256 deadline)"
    );
    bytes32 private constant PASSPORT_MARKER = keccak256("VaultroPassport");
    bytes32 private constant ACTIVATION_MARKER = keccak256("VaultroActivation");

    /// @notice Fixed Router selectors allowed for settlement intents.
    bytes4 private constant SELECTOR_ROUTER_TRANSFER = bytes4(keccak256("vaultroTransfer(address,bytes[])"));
    bytes4 private constant SELECTOR_ROUTER_PAY = bytes4(keccak256("vaultroPay(address,bytes[])"));
    bytes4 private constant SELECTOR_ROUTER_SWAP = bytes4(keccak256("vaultroSwap(address,bytes[])"));
    bytes4 private constant SELECTOR_ROUTER_BRIDGE = bytes4(keccak256("vaultroBridge(address,bytes[])"));
    bytes4 private constant SELECTOR_ROUTER_MULTICALL = bytes4(keccak256("multicall(address,bytes[])"));
    /// @notice Fixed RecoveryTSS selector allowed for settlement intents.
    bytes4 private constant SELECTOR_RECOVERY = bytes4(keccak256("vaultroRecovery(address,bytes[])"));
    /// @notice Fixed Jackpot selector allowed for settlement intents.
    bytes4 private constant SELECTOR_JACKPOT = bytes4(keccak256("vaultroJackpot(address,bytes[])"));
    /// @notice Fixed Jackpot selector for gasless prize claims bound to the active intent user.
    bytes4 private constant SELECTOR_JACKPOT_CLAIM = bytes4(keccak256("vaultroClaimPrize(address,uint256,address)"));

    // --- Events ---
    // All settlement events are declared in IVaultroSettler and inherited here;
    // this implementation only emits them. See the interface for NatSpec.

    // --- Errors ---
    /// @notice Thrown when caller is not an approved relayer in gasless mode.
    error UnauthorizedRelayer();
    /// @notice Thrown when intent target is invalid.
    error InvalidTarget();
    /// @notice Thrown when signed deadline has expired.
    error IntentExpired();
    /// @notice Thrown when downstream action call fails without payload.
    error AtomicExecutionFailed();
    /// @notice Thrown when caller is unauthorized.
    error Unauthorized();
    /// @notice Thrown when amount is invalid.
    error InvalidAmount();
    /// @notice Thrown when address is invalid.
    error InvalidAddress();
    /// @notice Thrown when required dependency is not configured.
    error NotConfigured();
    /// @notice Thrown when an atomic call in a batch fails.
    /// @param index Failing call index.
    /// @param reason Revert payload.
    error AtomicCallFailed(uint256 index, bytes reason);
    // InvalidSignature is inherited from VaultroIntentEpoch
    /// @notice Thrown when signed epoch does not match current epoch.
    error InvalidEpoch();
    /// @notice Thrown when native transfer operation fails.
    error NativeTransferFailed();
    /// @notice Thrown when a token is not explicitly approved for exact-transfer settlement.
    /// @param token ERC-20 token that is not supported by the current settlement policy.
    error UnsupportedSettlementToken(address token);
    /// @notice Thrown when an ERC-20 transfer does not credit the exact nominal amount.
    /// @param token Token whose transfer was inexact.
    /// @param expected Expected token amount.
    /// @param received Actual amount credited to the recipient.
    error UnsupportedTokenTransfer(address token, uint256 expected, uint256 received);

    /**
     * @notice Restricts calls to the configured recovery contract.
     * @dev Used for epoch resets after successful recovery reveal.
     */
    modifier onlyRecoveryTSS() {
        if (msg.sender != vaultroRecoveryTSS) revert Unauthorized();
        _;
    }

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /**
     * @notice Initializes Settler proxy state and marks owner as an approved relayer.
     * @param initialOwner Initial owner / relayer admin.
     */
    function initialize(address initialOwner) external initializer {
        if (initialOwner == address(0)) revert InvalidTarget();
        __VaultroIntentEpoch_init("VaultroSettler", "1");
        __Ownable_init(initialOwner);
        __Ownable2Step_init();
        __Pausable_init();
    }

    function _settleCompleteIntent(
        Intent calldata intent,
        PermitData[] calldata permits,
        SetupData calldata setup,
        bool gasless
    ) private {
        _activateIfNeeded(intent.user, setup);
        _handlePermits(permits);

        if (gasless) {
            _settleIntent(intent, true);
        } else {
            _settleIntent(intent);
        }
    }

    // --- Core Universal Entry Point ---
    /**
     * @notice Settles a signed intent using the complete Vaultro intent entrypoint.
     * @dev Callers should pass an empty permit array and zeroed setup bundle when no bootstrap is required.
     * @param intent Signed intent payload.
     * @param permits Optional ERC20 permit data list.
     * @param setup Optional setup signatures for first-use activation.
     */
    function settleIntent(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup)
        external
        payable
        nonReentrant
        whenNotPaused
    {
        _settleCompleteIntent(intent, permits, setup, false);
    }

    // --- Branded Entry Points ---
    /**
     * @dev Product wrappers preserve semantic identity for explorers, analytics
     * and fee attribution while each wrapper now keeps one complete ABI.
     */
    /// @notice Explorer-labeled transfer settlement entrypoint.
    /// @param intent Signed intent payload.
    /// @param permits Optional ERC20 permit data list.
    /// @param setup Optional setup signatures for first-use activation.
    function vaultroTransfer(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable nonReentrant whenNotPaused { _settleCompleteIntent(intent, permits, setup, false); }
    /// @notice Explorer-labeled pay settlement entrypoint.
    /// @param intent Signed intent payload.
    /// @param permits Optional ERC20 permit data list.
    /// @param setup Optional setup signatures for first-use activation.
    function vaultroPay(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable nonReentrant whenNotPaused { _settleCompleteIntent(intent, permits, setup, false); }
    /// @notice Explorer-labeled swap settlement entrypoint.
    /// @param intent Signed intent payload.
    /// @param permits Optional ERC20 permit data list.
    /// @param setup Optional setup signatures for first-use activation.
    function vaultroSwap(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable nonReentrant whenNotPaused { _settleCompleteIntent(intent, permits, setup, false); }
    /// @notice Explorer-labeled bridge settlement entrypoint.
    /// @param intent Signed intent payload.
    /// @param permits Optional ERC20 permit data list.
    /// @param setup Optional setup signatures for first-use activation.
    function vaultroBridge(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable nonReentrant whenNotPaused { _settleCompleteIntent(intent, permits, setup, false); }

    /// @notice Explorer-labeled recovery settlement entrypoint.
    /// @param intent Signed recovery intent payload.
    /// @param permits Optional ERC20 permit data list.
    /// @param setup Optional setup signatures for first-use activation.
    function vaultroRecovery(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable nonReentrant whenNotPaused { _settleCompleteIntent(intent, permits, setup, false); }
    /// @notice Explorer-labeled jackpot settlement entrypoint.
    /// @param intent Signed intent payload.
    /// @param permits Optional ERC20 permit data list.
    /// @param setup Optional setup signatures for first-use activation.
    function vaultroJackpot(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable nonReentrant whenNotPaused { _settleCompleteIntent(intent, permits, setup, false); }

    /// @notice Explorer-labeled gasless transfer settlement entrypoint.
    /// @param intent Signed intent payload.
    /// @param permits Optional ERC20 permit data list.
    /// @param setup Optional setup signatures for first-use activation.
    function vaultroTransferGasless(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable nonReentrant whenNotPaused { _settleCompleteIntent(intent, permits, setup, true); }
    /// @notice Explorer-labeled gasless pay settlement entrypoint.
    /// @param intent Signed intent payload.
    /// @param permits Optional ERC20 permit data list.
    /// @param setup Optional setup signatures for first-use activation.
    function vaultroPayGasless(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable nonReentrant whenNotPaused { _settleCompleteIntent(intent, permits, setup, true); }
    /// @notice Explorer-labeled gasless swap settlement entrypoint.
    /// @param intent Signed intent payload.
    /// @param permits Optional ERC20 permit data list.
    /// @param setup Optional setup signatures for first-use activation.
    function vaultroSwapGasless(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable nonReentrant whenNotPaused { _settleCompleteIntent(intent, permits, setup, true); }
    /// @notice Explorer-labeled gasless bridge settlement entrypoint.
    /// @param intent Signed intent payload.
    /// @param permits Optional ERC20 permit data list.
    /// @param setup Optional setup signatures for first-use activation.
    function vaultroBridgeGasless(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable nonReentrant whenNotPaused { _settleCompleteIntent(intent, permits, setup, true); }

    /// @notice Explorer-labeled gasless recovery settlement entrypoint.
    /// @param intent Signed recovery intent payload.
    /// @param permits Optional ERC20 permit data list.
    /// @param setup Optional setup signatures for first-use activation.
    function vaultroRecoveryGasless(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable nonReentrant whenNotPaused { _settleCompleteIntent(intent, permits, setup, true); }
    /// @notice Explorer-labeled gasless jackpot settlement entrypoint.
    /// @param intent Signed intent payload.
    /// @param permits Optional ERC20 permit data list.
    /// @param setup Optional setup signatures for first-use activation.
    function vaultroJackpotGasless(Intent calldata intent, PermitData[] calldata permits, SetupData calldata setup) external payable nonReentrant whenNotPaused { _settleCompleteIntent(intent, permits, setup, true); }

    // --- Legacy / Satellite ---
    /**
     * @notice Returns whether user already has Vaultro Passport activated.
     * @param user User address.
     * @return True when passport is active.
     */
    function hasVaultroPassport(address user) external view returns (bool) { return _hasPassport[user]; }

    /**
     * @notice Activates the Vaultro Passport for a user.
     * @dev requires a valid EIP-712 signature.
     * @param user Passport owner.
     * @param intentId Intent id bound to this activation.
     * @param deadline Signature deadline.
     * @param signature User signature over passport payload.
     */
    function vaultroPassport(address user, uint256 intentId, uint256 deadline, bytes calldata signature) external payable nonReentrant whenNotPaused {
        if (block.timestamp > deadline) revert IntentExpired();
        if (_hasPassport[user]) {
            emit PassportAlreadyActive(user);
            return;
        }

        address signer = _recoverPassportSigner(user, intentId, deadline, signature);
        if (signer != user) revert InvalidSignature(signer, user);

        _hasPassport[user] = true;
        _markIntentExecuted(PASSPORT_MARKER, user, intentId);
    }

    /**
     * @notice Verifies and consumes a Vaultro Permit Activation intent.
     * @dev Used during gasless setup to authorize token approvals atomically.
     * @param user Activation owner.
     * @param token Token linked to activation.
     * @param intentId Intent id bound to this activation.
     * @param deadline Signature deadline.
     * @param signature User signature over activation payload.
     */
    function verifyVaultroActivation(address user, address token, uint256 intentId, uint256 deadline, bytes calldata signature) external payable nonReentrant whenNotPaused {
        if (block.timestamp > deadline) revert IntentExpired();

        address signer = _recoverActivationSigner(user, token, intentId, deadline, signature);
        if (signer != user) revert InvalidSignature(signer, user);

        _markIntentExecuted(ACTIVATION_MARKER, user, intentId);
    }

    // --- Core Logic ---

    /**
     * @notice Activates VaultroPassport and VaultroPermit if signatures are provided.
     * @dev Called by the SetupData overloads to enable first-TX activation.
     * @param user User whose setup signatures are being processed.
     * @param setup Setup signature bundle.
     */
    function _activateIfNeeded(address user, SetupData calldata setup) internal {
        bytes32 domainSeparator = _domainSeparatorV4();
        uint256 epoch = _permitEpoch[user];

        // Activate VaultroPassport if signature is provided and user doesn't have one
        if (setup.passportSignature.length > 0 && !_hasPassport[user]) {
            if (block.timestamp <= setup.passportDeadline) {
                address signer = _recoverPassportSigner(
                    user,
                    setup.passportIntentId,
                    epoch,
                    setup.passportDeadline,
                    domainSeparator,
                    setup.passportSignature
                );
                if (signer == user) {
                    _hasPassport[user] = true;
                    _markIntentExecuted(PASSPORT_MARKER, user, setup.passportIntentId);
                }
            }
        }

        // Activate VaultroPermit if signature is provided
        if (setup.permitSignature.length > 0 && setup.permitToken != address(0)) {
            if (block.timestamp <= setup.permitDeadline) {
                address signer = _recoverActivationSigner(
                    user,
                    setup.permitToken,
                    setup.permitIntentId,
                    epoch,
                    setup.permitDeadline,
                    domainSeparator,
                    setup.permitSignature
                );
                if (signer == user) {
                    _markIntentExecuted(ACTIVATION_MARKER, user, setup.permitIntentId);
                }
            }
        }
    }

    function _markIntentExecuted(bytes32 marker, address user, uint256 intentId) private {
        _useIntent(user, intentId);
        emit IntentExecuted(marker, user, intentId);
    }

    function _recoverPassportSigner(
        address user,
        uint256 intentId,
        uint256 deadline,
        bytes calldata signature
    ) private view returns (address) {
        return _recoverPassportSigner(user, intentId, _permitEpoch[user], deadline, _domainSeparatorV4(), signature);
    }

    function _recoverPassportSigner(
        address user,
        uint256 intentId,
        uint256 epoch,
        uint256 deadline,
        bytes32 domainSeparator,
        bytes calldata signature
    ) private pure returns (address) {
        bytes32 structHash = keccak256(abi.encode(PASSPORT_TYPEHASH, user, intentId, epoch, deadline));
        return MessageHashUtils.toTypedDataHash(domainSeparator, structHash).recover(signature);
    }

    function _recoverActivationSigner(
        address user,
        address token,
        uint256 intentId,
        uint256 deadline,
        bytes calldata signature
    ) private view returns (address) {
        return _recoverActivationSigner(user, token, intentId, _permitEpoch[user], deadline, _domainSeparatorV4(), signature);
    }

    function _recoverActivationSigner(
        address user,
        address token,
        uint256 intentId,
        uint256 epoch,
        uint256 deadline,
        bytes32 domainSeparator,
        bytes calldata signature
    ) private pure returns (address) {
        bytes32 structHash = keccak256(abi.encode(ACTIVATION_TYPEHASH, user, token, intentId, epoch, deadline));
        return MessageHashUtils.toTypedDataHash(domainSeparator, structHash).recover(signature);
    }

    /**
     * @notice Core settlement pipeline for explicit normal-mode entrypoints.
     * @param intent Signed intent payload.
     */
    function _settleIntent(Intent calldata intent) internal {
        _settleIntent(intent, false);
    }

    /**
     * @notice Core settlement pipeline for normal and gasless intents.
     * @dev Gasless mode is selected by explicit `*Gasless` entrypoints, never by tx context heuristics.
     * @param intent Signed intent payload.
     * @param isGasless Explicit settlement mode selected by the entrypoint.
     */
    function _settleIntent(Intent calldata intent, bool isGasless) internal {
        if (isGasless) {
            if (msg.sender != intent.user && !isRelayer(msg.sender) && msg.sender != address(this)) revert UnauthorizedRelayer();
        } else if (msg.sender != intent.user && msg.sender != address(this)) {
            revert Unauthorized();
        }
        if (intent.user == address(0)) revert InvalidAddress();
        if (intent.target == address(this) || intent.target == address(0)) revert InvalidTarget();
        if (!isApprovedTarget(intent.target)) revert InvalidTarget();
        if (!isAllowedSelector(intent.target, _selectorOf(intent.data))) revert InvalidTarget();

        bytes32 digest = _validateSignature(intent, isGasless);
        _useIntent(intent.user, intent.intentId);

        if (intent.amount == 0 && intent.serviceFee == 0 && intent.gasFee == 0) revert InvalidAmount();

        if (intent.token != address(0) && intent.amount > 0) _requireSupportedSettlementToken(intent.token);

        // 1. Calculate required native envelope for the transaction.
        uint256 requiredNative = intent.value;
        uint256 sumTokenFees = intent.serviceFee;

        // In gasless mode, gasFee is paid in feeToken. If feeToken is native, gasFee is native.
        if (isGasless || intent.feeToken == address(0)) {
            sumTokenFees += intent.gasFee;
        }

        if (sumTokenFees > 0 && intent.feeToken != address(0)) {
            _requireSupportedSettlementToken(intent.feeToken);
        }

        if (intent.feeToken == address(0)) {
            requiredNative += intent.serviceFee + intent.gasFee;
        } else if (!isGasless) {
            // Normal mode token-fee: gasFee component is native markup.
            requiredNative += intent.gasFee;
        }

        if (msg.value < requiredNative) revert InvalidAmount();

        uint256 excessNative = msg.value > requiredNative ? msg.value - requiredNative : 0;

        // 2. Pull principal and fee ERC20s upfront from the configured allowance manager.
        VaultroPermit permit = vaultroPermit;
        if (intent.token != address(0) && intent.amount > 0) {
            if (address(permit) == address(0)) revert NotConfigured();
            permit.pull(intent.user, intent.token, intent.amount);
        }
        if (sumTokenFees > 0 && intent.feeToken != address(0)) {
            if (address(permit) == address(0)) revert NotConfigured();
            permit.pull(intent.user, intent.feeToken, sumTokenFees);
        }

        // 3. Process fee accounting.
        IVaultroFee.FeeType intentFeeType = IVaultroFee.FeeType(intent.feeType);
        uint256 gasFeeNative = 0;
        uint256 gasFeeToken = 0;
        uint256 serviceFeeNative = 0;
        uint256 serviceFeeToken = 0;

        if (intent.serviceFee > 0) {
            _processFee(intent.feeToken, intent.serviceFee, intentFeeType);
        }

        if (intent.gasFee > 0) {
            if (isGasless) {
                _processFee(intent.feeToken, intent.gasFee, intentFeeType);
            } else {
                _processFee(address(0), intent.gasFee, intentFeeType);
            }
        }

        if (intent.feeToken == address(0)) {
            gasFeeNative = intent.gasFee;
            serviceFeeNative = intent.serviceFee;
        } else {
            gasFeeNative = !isGasless ? intent.gasFee : 0;
            gasFeeToken = isGasless ? intent.gasFee : 0;
            serviceFeeToken = intent.serviceFee;
        }

        // 4. Execute pivot action.
        if (intent.token != address(0) && intent.amount > 0) {
            uint256 targetBalanceBefore = IERC20(intent.token).balanceOf(intent.target);
            IERC20(intent.token).safeTransfer(intent.target, intent.amount);
            if (IERC20(intent.token).balanceOf(intent.target) - targetBalanceBefore != intent.amount) {
                revert InvalidAmount();
            }
        }

        _activeIntentUser = intent.user;
        _activeIntentToken = intent.token;
        _activeIntentAmount = intent.amount;
        _activeIntentValue = intent.value;

        (bool success, bytes memory result) = intent.target.call{value: intent.value}(intent.data);

        delete _activeIntentUser;
        delete _activeIntentToken;
        delete _activeIntentAmount;
        delete _activeIntentValue;

        if (!success) {
            if (result.length > 0) {
                assembly { revert(add(32, result), mload(result)) }
            } else {
                revert AtomicExecutionFailed();
            }
        }

        _emitEvents(digest, intent, isGasless, gasFeeNative, gasFeeToken, serviceFeeNative, serviceFeeToken);

        if (intentFeeType == IVaultroFee.FeeType.JACKPOT) {
            emit JackpotBreakdown(intent.user, intent.token, intent.amount, gasFeeNative, gasFeeToken);
        }

        if (excessNative > 0) {
            (bool refunded, ) = payable(intent.user).call{value: excessNative}("");
            if (!refunded) revert NativeTransferFailed();
            emit ExcessRefunded(intent.user, intent.token, excessNative);
        }
    }

    /**
     * @notice Processes one fee component in native or token form without conversion logic.
     * @param token Fee token address or zero for native.
     * @param amount Fee amount.
     * @param feeType Product fee type.
     */
    function _processFee(address token, uint256 amount, IVaultroFee.FeeType feeType) internal {
        if (amount == 0) return;
        if (address(vaultroFee) == address(0)) revert NotConfigured();

        if (token == address(0)) {
            vaultroFee.depositNative{value: amount}(feeType);
            emit FeeProcessed(token, amount, feeType, true);
            return;
        }

        uint256 feeBalanceBefore = IERC20(token).balanceOf(address(vaultroFee));
        IERC20(token).safeTransfer(address(vaultroFee), amount);
        uint256 received = IERC20(token).balanceOf(address(vaultroFee)) - feeBalanceBefore;
        if (received != amount) revert UnsupportedTokenTransfer(token, amount, received);
        vaultroFee.notifyDeposit(feeType, token, amount);
        emit FeeProcessed(token, amount, feeType, false);
    }

    /**
     * @notice Requires token governance to explicitly allow the token for settlement.
     * @dev Registry membership is the protocol's review gate for exact-transfer,
     *      non-rebasing assets. Runtime delta checks provide an additional defense
     *      against fee-on-transfer behavior but cannot identify every rebase model.
     * @param token ERC-20 token to validate.
     */
    function _requireSupportedSettlementToken(address token) internal view {
        IVaultroRegistry registry = vaultroRegistry;
        if (
            address(registry) == address(0) ||
            !registry.isAllowed(registry.SETTLEMENT_TOKEN_ROLE(), token)
        ) {
            revert UnsupportedSettlementToken(token);
        }
    }

    /**
     * @notice Best-effort execution of ERC-2612 permits before settlement.
     * @dev The spender must be the VaultroPermit contract (or the explicitly configured
     *      `permitSpender`), because `VaultroPermit.pull` calls `safeTransferFrom` with
     *      VaultroPermit as `msg.sender`. Grants to the Settler itself would not authorize
     *      that pull. Permit failures are intentionally swallowed because final authorization
     *      is still enforced by the later token pull. This keeps the flow compatible
     *      with tokens that expose non-standard or flaky permit behavior.
     * @param permits Optional permit payload list.
     */
    function _handlePermits(PermitData[] calldata permits) internal {
        address spender = permitSpender;
        if (spender == address(0)) spender = address(vaultroPermit);
        for (uint256 i = 0; i < permits.length;) {
            PermitData calldata p = permits[i];
            try IERC20Permit(p.token).permit(p.owner, spender, p.value, p.deadline, p.v, p.r, p.s) {} catch {}
            unchecked {
                ++i;
            }
        }
    }

    /**
     * @notice Validates intent timing/epoch and signature when required.
     * @param intent Signed intent payload.
     * @param isGasless Explicit settlement mode selected by the entrypoint.
     * @return digest Computed EIP-712 intent digest.
     */
    function _validateSignature(Intent calldata intent, bool isGasless) internal view returns (bytes32 digest) {
        if (block.timestamp > intent.deadline) revert IntentExpired();
        if (intent.epoch != _permitEpoch[intent.user]) revert InvalidEpoch();

        bytes32 structHash = keccak256(bytes.concat(
            abi.encode(
                INTENT_TYPEHASH,
                intent.user,
                intent.target,
                keccak256(intent.data),
                intent.value,
                intent.amount,
                intent.intentId,
                intent.epoch
            ),
            abi.encode(
                intent.deadline,
                intent.token,
                intent.feeToken,
                intent.serviceFee,
                intent.gasFee,
                intent.feeType,
                isGasless
            )
        ));

        digest = MessageHashUtils.toTypedDataHash(_domainSeparatorV4(), structHash);
        if (msg.sender == intent.user) return digest;
        address signer = digest.recover(intent.signature);
        if (signer != intent.user) revert InvalidSignature(signer, intent.user);
    }

    /**
     * @notice Extracts the four-byte selector from calldata.
     * @param data Signed intent calldata.
     * @return selector Function selector.
     */
    function _selectorOf(bytes calldata data) private pure returns (bytes4 selector) {
        if (data.length < 4) revert InvalidTarget();
        assembly {
            // `offset` points at the payload for calldata bytes. `bytes4` is left-aligned,
            // so the raw word is assigned directly (no right shift).
            selector := calldataload(data.offset)
        }
    }

    /**
     * @notice Emits settlement and fee accounting events.
     * @param digest Intent digest.
     * @param intent Settled intent payload.
     * @param isGasless Whether settlement was gasless.
     * @param gNative Gas fee in native.
     * @param gToken Gas fee in token.
     * @param sNative Service fee in native.
     * @param sToken Service fee in token.
     */
    function _emitEvents(bytes32 digest, Intent calldata intent, bool isGasless, uint256 gNative, uint256 gToken, uint256 sNative, uint256 sToken) private {
        emit IntentSettled(intent.user, intent.token, intent.amount, (intent.serviceFee + intent.gasFee), intent.intentId);
        emit FeeBreakdown(intent.user, uint8(intent.feeType), isGasless, intent.feeToken, gNative, gToken, sNative, sToken);
        emit IntentExecuted(digest, intent.user, intent.intentId);
    }

    /**
     * @notice Updates fee treasury contract address.
     * @param _vaultroFee New VaultroFee contract address.
     */
    function setVaultroFee(address _vaultroFee) external onlyOwner {
        if (_vaultroFee == address(0)) revert InvalidAddress();
        emit VaultroFeeUpdated(address(vaultroFee), _vaultroFee);
        vaultroFee = IVaultroFee(_vaultroFee);
    }

    /**
     * @notice Updates Router used by Settler for fee-token rebalance to native.
     * @param _router New VaultroRouter contract address.
     */
    function setRouter(address _router) external onlyOwner {
        if (_router == address(0)) revert InvalidAddress();
        emit RouterUpdated(vaultroRouter, _router);
        vaultroRouter = _router;
    }

    /**
     * @notice Updates recovery contract authorized to reset user epochs.
     * @param _recoveryTSS New recovery contract address.
     */
    function setRecoveryTSS(address _recoveryTSS) external onlyOwner {
        if (_recoveryTSS == address(0)) revert InvalidAddress();
        emit RecoveryTSSUpdated(vaultroRecoveryTSS, _recoveryTSS);
        vaultroRecoveryTSS = _recoveryTSS;
    }

    /**
     * @notice Updates the emergency guardian.
     * @dev The guardian can pause settlement but cannot unpause, change
     * configuration or move funds. Zero address disables the role.
     * @param newGuardian New guardian wallet.
     */
    function setGuardian(address newGuardian) external onlyOwner {
        emit GuardianUpdated(guardian, newGuardian);
        guardian = newGuardian;
    }

    /**
     * @notice Pauses all settlement and activation entrypoints.
     * @dev Callable by the owner or the guardian.
     */
    function pause() external {
        if (msg.sender != owner() && msg.sender != guardian) revert Unauthorized();
        _pause();
    }

    /**
     * @notice Unpauses settlement.
     * @dev Only the owner can unpause, so a compromised guardian cannot lock
     * the system.
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    /**
     * @notice Returns whether a target is allowed for settlement calls.
     * @param target Target contract address.
     * @return True when the target is the Router, RecoveryTSS, or allowed by the Registry.
     */
    function isApprovedTarget(address target) public view returns (bool) {
        address router = vaultroRouter;
        address recoveryTSS = vaultroRecoveryTSS;
        address jackpot = vaultroJackpotContract;
        if (target == router || target == recoveryTSS || target == jackpot) return true;

        IVaultroRegistry registry = vaultroRegistry;
        return address(registry) != address(0) && registry.isAllowed(registry.TARGET_ROLE(), target);
    }

    /**
     * @notice Returns whether a target/selector pair is allowed to be called by an intent.
     * @dev Core Vaultro targets have fixed selectors. The Jackpot accepts its branded gateway
     *      and the intent-bound gasless prize claim; externally registered targets must be
     *      explicitly enabled by the owner through `setTargetSelector`.
     * @param target Target contract address.
     * @param selector Target function selector.
     * @return True when the selector is allowed for the target.
     */
    function isAllowedSelector(address target, bytes4 selector) public view returns (bool) {
        if (_allowedSelectors[target][selector]) return true;
        if (target == vaultroRouter) {
            return selector == SELECTOR_ROUTER_TRANSFER
                || selector == SELECTOR_ROUTER_PAY
                || selector == SELECTOR_ROUTER_SWAP
                || selector == SELECTOR_ROUTER_BRIDGE
                || selector == SELECTOR_ROUTER_MULTICALL;
        }
        if (target == vaultroRecoveryTSS) return selector == SELECTOR_RECOVERY;
        if (target == vaultroJackpotContract) {
            return selector == SELECTOR_JACKPOT || selector == SELECTOR_JACKPOT_CLAIM;
        }
        return false;
    }

    /**
     * @notice Updates the Jackpot contract explicitly allowlisted by the Settler.
     * @param newJackpot New VaultroJackpot proxy address.
     */
    function setVaultroJackpot(address newJackpot) external onlyOwner {
        if (newJackpot == address(0)) revert InvalidAddress();
        emit JackpotUpdated(vaultroJackpotContract, newJackpot);
        vaultroJackpotContract = newJackpot;
    }

    /**
     * @notice Allows or blocks one selector for an externally allowlisted target.
     * @dev Core Router/Recovery/Jackpot selectors are fixed in code and cannot be changed here.
     * @param target Target contract address.
     * @param selector Function selector.
     * @param allowed New allowlist status.
     */
    function setTargetSelector(address target, bytes4 selector, bool allowed) external onlyOwner {
        if (target == address(0) || target == address(this)) revert InvalidAddress();
        if (selector == bytes4(0)) revert InvalidTarget();
        _allowedSelectors[target][selector] = allowed;
        emit TargetSelectorUpdated(target, selector, allowed);
    }

    /**
     * @notice Updates the allowance manager used to pull user tokens.
     * @dev Keeps `permitSpender` aligned when it was unset or still pointed at the old
     *      VaultroPermit, so ERC-2612 approvals keep matching the contract that pulls.
     * @param newPermit New VaultroPermit address.
     */
    function setVaultroPermit(address newPermit) external onlyOwner {
        if (newPermit == address(0)) revert InvalidAddress();
        address previousPermit = address(vaultroPermit);
        emit VaultroPermitUpdated(previousPermit, newPermit);
        vaultroPermit = VaultroPermit(payable(newPermit));
        address previousSpender = permitSpender;
        if (previousSpender == address(0) || previousSpender == previousPermit) {
            permitSpender = newPermit;
            emit PermitSpenderUpdated(previousSpender, newPermit);
        }
    }

    /**
     * @notice Updates the ERC-2612 spender authorized on user tokens before settlement.
     * @dev Must match the address that executes `VaultroPermit.pull`. The owner may point it
     *      at a dedicated spender when the allowance manager is changed independently.
     * @param newSpender New permit spender address.
     */
    function setPermitSpender(address newSpender) external onlyOwner {
        if (newSpender == address(0)) revert InvalidAddress();
        emit PermitSpenderUpdated(permitSpender, newSpender);
        permitSpender = newSpender;
    }

    /**
     * @notice Updates the central allowlist registry.
     * @param newRegistry New VaultroRegistry address.
     */
    function setRegistry(address newRegistry) external onlyOwner {
        if (newRegistry == address(0)) revert InvalidAddress();
        emit RegistryUpdated(address(vaultroRegistry), newRegistry);
        vaultroRegistry = IVaultroRegistry(newRegistry);
    }

    /**
     * @notice Rescues the full balance of one asset held by the Settler.
     * @dev Because the proxy holds balances, this must execute through the proxy after upgrade.
     * @param token Token address or zero address for native coin.
     * @param to Rescue recipient.
     */
    function rescueAll(address token, address to) external onlyOwner nonReentrant {
        _doRescue(token, to);
    }

    /**
     * @notice Rescues the full balance of multiple assets held by the Settler.
     * @param tokens Token list, using zero address for native coin.
     * @param to Rescue recipient.
     */
    function rescueAllBatch(address[] calldata tokens, address to) external onlyOwner nonReentrant {
        if (to == address(0)) revert InvalidAddress();
        for (uint256 i = 0; i < tokens.length;) {
            _doRescue(tokens[i], to);
            unchecked {
                ++i;
            }
        }
    }

    /**
     * @notice Internal helper to rescue stranded assets from the Settler proxy.
     * @param token Token address or zero address for native coin.
     * @param to Rescue recipient.
     */
    function _doRescue(address token, address to) internal {
        if (to == address(0)) revert InvalidAddress();
        uint256 balance = token == address(0) ? address(this).balance : IERC20(token).balanceOf(address(this));
        if (balance > 0) {
            if (token == address(0)) {
                (bool success, ) = payable(to).call{value: balance}("");
                if (!success) revert NativeTransferFailed();
            } else {
                IERC20(token).safeTransfer(to, balance);
            }
            emit TokensRescued(token, to, balance);
        }
    }

    /**
     * @notice Returns whether address is an approved relayer.
     * @param relayer Address to query.
     * @return True when relayer is approved.
     */
    function isRelayer(address relayer) public view returns (bool) {
        return address(vaultroRegistry) != address(0) && vaultroRegistry.isAllowed(vaultroRegistry.RELAYER_ROLE(), relayer);
    }

    // --- IVaultroSettler Interface Implementation ---
    /**
     * @notice Returns current epoch for a user.
     * @param user User address.
     * @return Current epoch value.
     */
    function intentEpoch(address user) external view returns (uint256) { return permitEpoch(user); }
    /// @notice Increments sender epoch, invalidating its pending intents.
    function resetIntentEpoch() external { _incrementEpoch(msg.sender); }
    /**
     * @notice Resets a user epoch after a successful recovery completion.
     * @dev Callable only by the configured RecoveryTSS contract.
     * @param user Account whose epoch will be incremented.
     */
    function resetUserIntentEpoch(address user) external onlyRecoveryTSS {
        if (user == address(0)) revert InvalidAddress();
        _incrementEpoch(user);
    }

    /// @notice Returns the user bound to the intent currently being executed.
    /// @return The active intent user address.
    function activeIntentUser() external view returns (address) { return _activeIntentUser; }

    /// @notice Returns the principal token bound to the intent currently being executed.
    /// @return The active principal token address.
    function activeIntentToken() external view returns (address) { return _activeIntentToken; }

    /// @notice Returns the principal amount bound to the intent currently being executed.
    /// @return The active principal amount.
    function activeIntentAmount() external view returns (uint256) { return _activeIntentAmount; }

    /// @notice Returns the native value bound to the intent currently being executed.
    /// @return The active native value in wei.
    function activeIntentValue() external view returns (uint256) { return _activeIntentValue; }

    /// @notice Accepts native coin for settlement and fee flows.
    receive() external payable {}

    uint256[39] private __gap;

    /// @notice ERC-2612 spender authorized on user tokens; VaultroPermit executes the pull.
    address public permitSpender;
}

