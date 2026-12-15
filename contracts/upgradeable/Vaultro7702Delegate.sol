// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";

/**
 * @title Vaultro7702Delegate
 * @author Vaultro Labs
 * @notice Immutable EIP-7702 execution delegate with signed atomic batches.
 * @dev The authorized EOA is `address(this)` when this code runs through delegation.
 */
contract Vaultro7702Delegate is ReentrancyGuardTransient {
    using ECDSA for bytes32;

    /// @notice One encoded call in a signed atomic batch.
    struct Call {
        address target;
        uint256 value;
        bytes data;
    }

    bytes32 public constant EXECUTE_TYPEHASH =
        keccak256("Vaultro7702Execute(address account,uint256 nonce,uint256 deadline,bytes32 callsHash)");
    bytes32 private constant DOMAIN_TYPEHASH =
        keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");
    bytes32 private constant NAME_HASH = keccak256("Vaultro7702Delegate");
    bytes32 private constant VERSION_HASH = keccak256("1");
    /// @notice Maximum number of calls accepted in one signed batch.
    uint256 public constant MAX_BATCH_CALLS = 12;

    /// @dev ERC-1271 success value and ERC-165 interface ids.
    bytes4 public constant ERC1271_MAGICVALUE = 0x1626ba7e;
    bytes4 private constant ERC1271_INVALID = 0xffffffff;
    bytes4 private constant ERC165_INTERFACE_ID = 0x01ffc9a7;

    /// @notice Used unordered nonce bits for this delegated EOA.
    /// @dev The signed nonce stores `wordPos` in its high 248 bits and `bitPos` in its low 8 bits.
    mapping(uint248 => uint256) public nonceBitmap;

    /// @notice Emitted after a signed batch finished executing all of its calls.
    /// @param account Delegated account that authorized the batch.
    /// @param nonce Nonce consumed by the batch.
    /// @param callCount Number of calls executed in the batch.
    event BatchExecuted(address indexed account, uint256 indexed nonce, uint256 callCount);
    /// @notice Emitted when the delegated account invalidates unordered nonces.
    /// @param account Delegated account that invalidated the nonces.
    /// @param wordPos Bitmap word position.
    /// @param mask Bits marked unavailable.
    event UnorderedNoncesInvalidated(address indexed account, uint248 indexed wordPos, uint256 mask);
    /// @notice Emitted for each individual call executed by the delegated account.
    /// @param account Delegated account that executed the call.
    /// @param target Contract that was called.
    /// @param value Native value forwarded with the call.
    /// @param result Raw return data from the target call.
    event CallExecuted(address indexed account, address indexed target, uint256 value, bytes result);

    /// @notice Reverts when the caller is not the delegated account itself.
    error Unauthorized();
    /// @notice Reverts when a recovered signer does not match the delegated account.
    /// @param recovered Address recovered from the signature.
    /// @param expected Address that was expected to have signed.
    error InvalidSignature(address recovered, address expected);
    /// @notice Reverts when the unordered nonce was already consumed or invalidated.
    /// @param nonce Nonce supplied by the caller.
    error InvalidNonce(uint256 nonce);
    /// @notice Reverts when a batch is empty or contains too many calls.
    error InvalidBatchLength();
    /// @notice Reverts when a nonce invalidation is not called by the delegated account.
    error UnauthorizedNonceInvalidation();
    /// @notice Reverts when a nonce invalidation mask is zero.
    error InvalidNonceMask();
    /// @notice Reverts when the batch deadline has passed.
    error Expired();
    /// @notice Reverts when a call targets the zero address.
    error InvalidCall();
    /// @notice Reverts when an inner call fails.
    /// @param index Index of the failed call in the batch.
    /// @param reason Raw revert reason or return data from the failed call.
    error CallFailed(uint256 index, bytes reason);

    /**
     * @notice Executes a signed batch of calls on behalf of the delegated account.
     * @param calls Calls to execute with target, value and calldata.
     * @param nonce Unordered nonce protecting the batch against replay.
     * @param deadline Timestamp after which the batch is invalid.
     * @param signature EIP-712 signature authorizing the batch.
     * @return results Raw return data from each executed call.
     */
    function executeBatch(
        Call[] calldata calls,
        uint256 nonce,
        uint256 deadline,
        bytes calldata signature
    ) external payable nonReentrant returns (bytes[] memory results) {
        address account = address(this);
        if (block.timestamp > deadline) revert Expired();
        if (calls.length == 0 || calls.length > MAX_BATCH_CALLS) revert InvalidBatchLength();
        uint248 wordPos = uint248(nonce >> 8);
        uint8 bitPos = uint8(nonce);
        uint256 bit = uint256(1) << bitPos;
        uint256 bitmap = nonceBitmap[wordPos];
        if ((bitmap & bit) != 0) revert InvalidNonce(nonce);

        if (msg.sender != account) {
            bytes32 callsHash = keccak256(abi.encode(calls));
            bytes32 structHash = keccak256(abi.encode(EXECUTE_TYPEHASH, account, nonce, deadline, callsHash));
            bytes32 digest = MessageHashUtils.toTypedDataHash(_domainSeparator(account), structHash);
            address recovered = digest.recover(signature);
            if (recovered != account) revert InvalidSignature(recovered, account);
        }

        // Consume before external calls. Reverts later in the batch roll this write back atomically.
        nonceBitmap[wordPos] = bitmap | bit;
        results = new bytes[](calls.length);

        for (uint256 i = 0; i < calls.length;) {
            Call calldata call = calls[i];
            if (call.target == address(0)) revert InvalidCall();
            (bool success, bytes memory result) = call.target.call{value: call.value}(call.data);
            if (!success) revert CallFailed(i, result);
            results[i] = result;
            emit CallExecuted(account, call.target, call.value, result);
            unchecked {
                ++i;
            }
        }

        emit BatchExecuted(account, nonce, calls.length);
    }

    /**
     * @notice Invalidates selected unordered nonces for this delegated account.
     * @dev Callable directly by the account or through a self-call inside a signed batch.
     *      Used bits cannot be cleared or reused.
     * @param wordPos Bitmap word position encoded in the high 248 nonce bits.
     * @param mask Bits to mark as unavailable.
     */
    function invalidateUnorderedNonces(uint248 wordPos, uint256 mask) external {
        if (msg.sender != address(this)) revert UnauthorizedNonceInvalidation();
        if (mask == 0) revert InvalidNonceMask();
        nonceBitmap[wordPos] |= mask;
        emit UnorderedNoncesInvalidated(address(this), wordPos, mask);
    }

    /**
     * @notice Executes a single call from the delegated account itself.
     * @param target Contract to call.
     * @param value Native value forwarded with the call.
     * @param data Calldata forwarded to the target.
     * @return result Raw return data from the target call.
     */
    function execute(address target, uint256 value, bytes calldata data)
        external
        payable
        nonReentrant
        returns (bytes memory result)
    {
        address account = address(this);
        if (msg.sender != account) revert Unauthorized();
        if (target == address(0)) revert InvalidCall();
        bool success;
        (success, result) = target.call{value: value}(data);
        if (!success) revert CallFailed(0, result);
        emit CallExecuted(account, target, value, result);
    }

    /**
     * @notice Returns the EIP-712 domain separator used for batch signatures.
     * @return The domain separator for the delegated account.
     */
    function domainSeparator() external view returns (bytes32) {
        return _domainSeparator(address(this));
    }

    /**
     * @notice ERC-1271 signature validation for the delegated account.
     * @dev `hash` is the final digest: an EIP-712 typed-data hash or an EIP-191
     * personal-message hash. The signature must recover to `address(this)`,
     * which is the EOA delegating to this implementation. ERC-1271 is a
     * read-only check; replay protection belongs to the signed payload
     * (nonce/deadline).
     * @param hash Final digest to validate.
     * @param signature Signature expected to recover to the delegated account.
     * @return ERC-1271 magic value when the signature is valid, otherwise the invalid marker.
     */
    function isValidSignature(bytes32 hash, bytes calldata signature)
        external
        view
        returns (bytes4)
    {
        if (signature.length != 65) return ERC1271_INVALID;

        (address recovered, ECDSA.RecoverError recoverError, ) = ECDSA.tryRecover(hash, signature);
        if (recoverError != ECDSA.RecoverError.NoError || recovered != address(this)) {
            return ERC1271_INVALID;
        }

        return ERC1271_MAGICVALUE;
    }

    /// @notice ERC-165: exposes ERC-1271 (0x1626ba7e) alongside ERC-165 itself.
    /// @param interfaceId Interface identifier to check.
    /// @return True when the interface is supported.
    function supportsInterface(bytes4 interfaceId) external pure returns (bool) {
        return interfaceId == ERC165_INTERFACE_ID || interfaceId == ERC1271_MAGICVALUE;
    }

    function _domainSeparator(address account) internal view returns (bytes32) {
        return keccak256(abi.encode(DOMAIN_TYPEHASH, NAME_HASH, VERSION_HASH, block.chainid, account));
    }

    /**
     * @notice Accepts native coin sent directly to the delegated account.
     */
    receive() external payable {}
}
