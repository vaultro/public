// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/Address.sol";
import "@openzeppelin/contracts-upgradeable/access/Ownable2StepUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import "../interfaces/IVaultroRegistry.sol";
import "../interfaces/IVaultroRouter.sol";
import "../interfaces/IVaultroSettler.sol";

/**
 * @title VaultroRouter
 * @author Vaultro Labs
 * @notice Unified execution surface implementation for Vaultro products behind a proxy.
 */
contract VaultroRouter is
    Initializable,
    IVaultroRouter,
    Ownable2StepUpgradeable,
    ReentrancyGuardTransient,
    PausableUpgradeable
{
    using SafeERC20 for IERC20;

    address public vaultroSettler;
    address public vaultroRebalancer;
    IVaultroRegistry public vaultroRegistry;
    address private _activeUser;
    uint256 public pauseFlags;
    /// @notice Emergency guardian allowed to pause but never to unpause or move funds.
    address public guardian;

    uint256 private constant PAUSE_SWAP = 1 << 0;
    uint256 private constant PAUSE_BRIDGE = 1 << 1;
    uint256 private constant PAUSE_TRANSFER_PAY = 1 << 2;

    address public constant NATIVE = address(0);

    // --- Events ---
    // All router events are declared in IVaultroRouter and inherited here;
    // this implementation only emits them. See the interface for NatSpec.

    // --- Errors ---
    /// @notice Thrown when the aggregator is not allowlisted in the registry.
    error InvalidAggregator();
    /// @notice Thrown when a supplied amount is zero or otherwise invalid.
    error InvalidAmount();
    /// @notice Thrown when a native swap payout transfer fails.
    error SwapFailed();
    /// @notice Thrown when a native transfer fails.
    /// @param reason Revert payload returned by the failed transfer.
    error NativeTransferFailed(bytes reason);
    /// @notice Thrown when a required address is zero or missing.
    error InvalidAddress();
    /// @notice Thrown when a route deadline has expired.
    error Expired();
    /// @notice Thrown when the product family is paused.
    error ProductPaused();
    /// @notice Thrown when the swap output is below the configured minimum.
    /// @param amountOut Actual output amount.
    /// @param minAmountOut Minimum acceptable output amount.
    error InsufficientOutput(uint256 amountOut, uint256 minAmountOut);
    /// @notice Thrown when a multicall subcall fails without revert data.
    error RouterCallFailed();
    /// @notice Thrown when a product gateway receives no inner calls.
    error EmptyBatch();
    /// @notice Thrown when the caller is not authorized for the operation.
    error Unauthorized();
    /// @notice Thrown when an unrecognized product selector is supplied.
    error InvalidProductSelector();
    /// @notice Thrown when a native rescue transfer fails.
    error TransferFailed();

    modifier onlySettler() {
        if (msg.sender != vaultroSettler) revert Unauthorized();
        _;
    }

    modifier onlySelf() {
        if (msg.sender != address(this)) revert Unauthorized();
        _;
    }

    modifier onlyRebalancer() {
        if (msg.sender != vaultroRebalancer) revert Unauthorized();
        _;
    }

    modifier whenSwapNotPaused() {
        if ((pauseFlags & PAUSE_SWAP) != 0) revert ProductPaused();
        _;
    }

    modifier whenBridgeNotPaused() {
        if ((pauseFlags & PAUSE_BRIDGE) != 0) revert ProductPaused();
        _;
    }

    modifier whenTransferPayNotPaused() {
        if ((pauseFlags & PAUSE_TRANSFER_PAY) != 0) revert ProductPaused();
        _;
    }

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /**
     * @notice Initializes the router proxy state.
     * @param initialOwner Initial owner allowed to administer router configuration.
     */
    function initialize(address initialOwner) external initializer {
        if (initialOwner == address(0)) revert InvalidAddress();
        __Ownable_init(initialOwner);
        __Ownable2Step_init();
        __Pausable_init();
    }

    /**
     * @notice Settler-only batching primitive used by branded router entrypoints.
     * @param user Explicit intent owner.
     * @param data Self-call payload list executed atomically against this contract.
     * @return results Return payload list for each inner call.
     */
    function multicall(address user, bytes[] calldata data) public onlySettler returns (bytes[] memory results) {
        results = _multicall(user, data);
        emit MulticallExecuted(user, data.length);
        return results;
    }

    function _multicall(address user, bytes[] calldata data) internal returns (bytes[] memory results) {
        if (data.length == 0) revert EmptyBatch();
        if (user == address(0)) revert InvalidAddress();
        if (vaultroSettler == address(0) || user != IVaultroSettler(vaultroSettler).activeIntentUser()) {
            revert Unauthorized();
        }
        results = new bytes[](data.length);
        _activeUser = user;

        for (uint256 i = 0; i < data.length;) {
            bool success;
            bytes memory result;
            (success, result) = address(this).call{value: 0}(data[i]);

            if (!success) {
                if (result.length > 0) {
                    assembly {
                        let returndata_size := mload(result)
                        revert(add(32, result), returndata_size)
                    }
                } else {
                    revert RouterCallFailed();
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
     * @notice Explorer-labeled transfer batch entrypoint.
     * @param user Explicit intent owner.
     * @param data Self-call payload list executed atomically against this contract.
     * @return results Return payload list for each inner call.
     */
    function vaultroTransfer(address user, bytes[] calldata data) external payable onlySettler returns (bytes[] memory results) {
        emit VaultroAction(user, "Transfer", data.length);
        return _multicall(user, data);
    }

    /**
     * @notice Explorer-labeled pay batch entrypoint.
     * @param user Explicit intent owner.
     * @param data Self-call payload list executed atomically against this contract.
     * @return results Return payload list for each inner call.
     */
    function vaultroPay(address user, bytes[] calldata data) external payable onlySettler returns (bytes[] memory results) {
        emit VaultroAction(user, "Pay", data.length);
        return _multicall(user, data);
    }

    /**
     * @notice Explorer-labeled swap batch entrypoint.
     * @param user Explicit intent owner.
     * @param data Self-call payload list executed atomically against this contract.
     * @return results Return payload list for each inner call.
     */
    function vaultroSwap(address user, bytes[] calldata data) external payable onlySettler returns (bytes[] memory results) {
        emit VaultroAction(user, "Swap", data.length);
        return _multicall(user, data);
    }

    /**
     * @notice Explorer-labeled bridge batch entrypoint.
     * @param user Explicit intent owner.
     * @param data Self-call payload list executed atomically against this contract.
     * @return results Return payload list for each inner call.
     */
    function vaultroBridge(address user, bytes[] calldata data) external payable onlySettler returns (bytes[] memory results) {
        emit VaultroAction(user, "Bridge", data.length);
        return _multicall(user, data);
    }

    /**
     * @notice Executes an approved swap and forwards the output to the intent user.
     * @param params Swap parameters including tokens, amounts and aggregator data.
     * @return amountOut Amount of output token received from the swap.
     */
    function swap(SwapParams calldata params)
        public
        payable
        onlySelf
        nonReentrant
        whenNotPaused
        whenSwapNotPaused
        returns (uint256 amountOut)
    {
        IVaultroRegistry registry = vaultroRegistry;
        if (address(registry) == address(0) || !registry.isAllowed(registry.SWAP_AGGREGATOR_ROLE(), params.aggregator)) revert InvalidAggregator();
        if (params.amountIn == 0 || params.minAmountOut == 0) revert InvalidAmount();
        if (block.timestamp > params.deadline) revert Expired();

        address user = _activeUser;
        if (user == address(0)) revert InvalidAddress();
        IVaultroSettler settler = IVaultroSettler(vaultroSettler);
        if (params.tokenIn == NATIVE) {
            if (params.amountIn != settler.activeIntentValue()) revert InvalidAmount();
        } else if (params.tokenIn != settler.activeIntentToken() || params.amountIn != settler.activeIntentAmount()) {
            revert InvalidAmount();
        }
        uint256 swapAmount = params.amountIn;
        address spender = _resolveSpender(params.spender, params.aggregator);
        uint256 inputBalanceBefore = params.tokenIn == NATIVE ? 0 : IERC20(params.tokenIn).balanceOf(address(this));

        if (params.tokenIn != NATIVE) {
            _approveExact(params.tokenIn, spender, swapAmount);
        }

        uint256 balanceBeforeTarget = params.tokenOut == NATIVE
            ? address(this).balance
            : IERC20(params.tokenOut).balanceOf(address(this));

        Address.functionCallWithValue(params.aggregator, params.data, params.tokenIn == NATIVE ? swapAmount : 0);

        amountOut = params.tokenOut == NATIVE
            ? address(this).balance - balanceBeforeTarget
            : IERC20(params.tokenOut).balanceOf(address(this)) - balanceBeforeTarget;

        if (amountOut < params.minAmountOut) revert InsufficientOutput(amountOut, params.minAmountOut);

        if (params.tokenOut == NATIVE) {
            (bool sent, ) = payable(user).call{value: amountOut}("");
            if (!sent) revert SwapFailed();
        } else {
            IERC20(params.tokenOut).safeTransfer(user, amountOut);
        }

        if (params.tokenIn != NATIVE) {
            _clearApproval(params.tokenIn, spender);
            uint256 inputBalanceAfter = IERC20(params.tokenIn).balanceOf(address(this));
            uint256 consumed = inputBalanceBefore > inputBalanceAfter ? inputBalanceBefore - inputBalanceAfter : 0;
            uint256 leftover = params.amountIn > consumed ? params.amountIn - consumed : 0;
            if (leftover > 0) {
                IERC20(params.tokenIn).safeTransfer(user, leftover);
            }
        }

        emit SwapExecuted(user, params.tokenIn, params.tokenOut, params.amountIn, amountOut);
    }

    /**
     * @notice Converts accumulated fee tokens into native for the rebalancer.
     * @param params Fee-swap parameters including token, aggregator and deadline.
     * @return amountOut Native amount received from the swap.
     */
    function swapFeeToNative(FeeSwapParams calldata params)
        external
        payable
        onlyRebalancer
        nonReentrant
        whenNotPaused
        whenSwapNotPaused
        returns (uint256 amountOut)
    {
        if (address(vaultroRegistry) == address(0) || !vaultroRegistry.isAllowed(vaultroRegistry.SWAP_AGGREGATOR_ROLE(), params.aggregator)) revert InvalidAggregator();
        if (params.amountIn == 0 || params.minAmountOut == 0) revert InvalidAmount();
        if (params.tokenIn == NATIVE) revert InvalidAddress();
        if (params.tokenOut != NATIVE) revert InvalidAddress();
        if (block.timestamp > params.deadline) revert Expired();

        address spender = _resolveSpender(params.spender, params.aggregator);
        _approveExact(params.tokenIn, spender, params.amountIn);

        uint256 balanceBefore = IERC20(params.tokenIn).balanceOf(address(this));
        uint256 nativeBefore = address(this).balance;
        Address.functionCallWithValue(params.aggregator, params.data, 0);
        amountOut = address(this).balance - nativeBefore;
        if (amountOut < params.minAmountOut) revert InsufficientOutput(amountOut, params.minAmountOut);

        _clearApproval(params.tokenIn, spender);

        uint256 balanceAfter = IERC20(params.tokenIn).balanceOf(address(this));
        uint256 consumed = balanceBefore > balanceAfter ? balanceBefore - balanceAfter : 0;
        uint256 leftoverIn = params.amountIn > consumed ? params.amountIn - consumed : 0;
        if (leftoverIn > 0) {
            IERC20(params.tokenIn).safeTransfer(msg.sender, leftoverIn);
        }

        (bool sent, ) = payable(msg.sender).call{value: amountOut}("");
        if (!sent) revert SwapFailed();

        emit FeeSwapExecuted(params.tokenIn, params.amountIn, amountOut, params.aggregator);
    }

    /**
     * @notice Executes one transfer action for the active intent user.
     * @param params Transfer parameters including recipient, token and amount.
     */
    function transfer(TransferParams calldata params)
        public
        payable
        onlySelf
        nonReentrant
        whenNotPaused
        whenTransferPayNotPaused
    {
        if (params.to == address(0)) revert InvalidAddress();
        if (params.amount == 0) revert InvalidAmount();
        address user = _activeUser;
        if (user == address(0)) revert InvalidAddress();
        IVaultroSettler settler = IVaultroSettler(vaultroSettler);
        if (params.token == NATIVE) {
            if (params.amount != settler.activeIntentValue()) revert InvalidAmount();
        } else if (params.token != settler.activeIntentToken() || params.amount != settler.activeIntentAmount()) {
            revert InvalidAmount();
        }

        if (params.token == NATIVE) {
            (bool success, bytes memory returndata) = payable(params.to).call{value: params.amount}("");
            if (!success) revert NativeTransferFailed(returndata);
        } else {
            IERC20(params.token).safeTransfer(params.to, params.amount);
        }

        emit VaultroTransferExecuted(user, params.token, params.to, params.amount);
    }

    /**
     * @notice Executes a bridge route on an approved external bridge protocol.
     * @param params Bridge execution parameters, including protocol target and encoded payload.
     */
    function bridge(BridgeParams calldata params) public payable onlySelf nonReentrant whenNotPaused whenBridgeNotPaused {
        if (address(vaultroRegistry) == address(0) || !vaultroRegistry.isAllowed(vaultroRegistry.BRIDGE_ROLE(), params.bridgeAggregator)) revert InvalidAggregator();
        if (params.amount == 0) revert InvalidAmount();
        if (params.deadline != 0 && block.timestamp > params.deadline) revert Expired();
        address user = _activeUser;
        if (user == address(0)) revert InvalidAddress();
        IVaultroSettler settler = IVaultroSettler(vaultroSettler);
        if (params.token == NATIVE) {
            if (params.amount != settler.activeIntentValue()) revert InvalidAmount();
        } else if (params.token != settler.activeIntentToken() || params.amount != settler.activeIntentAmount()) {
            revert InvalidAmount();
        }
        uint256 nativeBefore = address(this).balance;
        uint256 tokenBefore = params.token == NATIVE ? 0 : IERC20(params.token).balanceOf(address(this));

        uint256 bridgeAmount = params.amount;
        if (params.token != NATIVE) {
            _approveExact(params.token, params.bridgeAggregator, bridgeAmount);
        }

        Address.functionCallWithValue(params.bridgeAggregator, params.data, params.token == NATIVE ? bridgeAmount : 0);

        if (params.token != NATIVE) {
            _clearApproval(params.token, params.bridgeAggregator);
            uint256 tokenAfter = IERC20(params.token).balanceOf(address(this));
            uint256 consumed = tokenBefore > tokenAfter ? tokenBefore - tokenAfter : 0;
            uint256 leftover = bridgeAmount > consumed ? bridgeAmount - consumed : 0;
            if (leftover > 0) {
                IERC20(params.token).safeTransfer(user, leftover);
            }
        }

        if (params.token == NATIVE) {
            uint256 nativeAfter = address(this).balance;
            uint256 baseline = nativeBefore - bridgeAmount;
            uint256 leftover = nativeAfter > baseline ? nativeAfter - baseline : 0;
            if (leftover > 0) {
                (bool success, ) = payable(user).call{value: leftover}("");
                if (!success) revert NativeTransferFailed("");
            }
        }

        emit BridgeInitiated(user, params.token, bridgeAmount, params.bridgeAggregator);
    }

    /**
     * @notice Updates the central allowlist vaultroRegistry.
     * @param newRegistry New VaultroRegistry address.
     */
    function setRegistry(address newRegistry) external onlyOwner {
        if (newRegistry == address(0)) revert InvalidAddress();
        emit RegistryUpdated(address(vaultroRegistry), newRegistry);
        vaultroRegistry = IVaultroRegistry(newRegistry);
    }

    /**
     * @notice Updates the rebalancer allowed to convert fee tokens to native.
     * @param newRebalancer New VaultroRebalancer address.
     */
    function setRebalancer(address newRebalancer) external onlyOwner {
        if (newRebalancer == address(0)) revert InvalidAddress();
        emit RebalancerUpdated(vaultroRebalancer, newRebalancer);
        vaultroRebalancer = newRebalancer;
    }

    /**
     * @notice Updates the emergency guardian.
     * @dev The guardian can pause router execution but cannot unpause, change
     * configuration or move funds. Zero address disables the role.
     * @param newGuardian New guardian wallet.
     */
    function setGuardian(address newGuardian) external onlyOwner {
        emit GuardianUpdated(guardian, newGuardian);
        guardian = newGuardian;
    }

    /**
     * @notice Pauses mutable router execution.
     * @dev Callable by the owner or the guardian.
     */
    function pause() external {
        if (msg.sender != owner() && msg.sender != guardian) revert Unauthorized();
        _pause();
    }

    /**
     * @notice Unpauses mutable router execution.
     * @dev Only the owner can unpause, so a compromised guardian cannot lock
     * the router.
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    /**
     * @notice Updates the Settler allowed to invoke router product entrypoints.
     * @param settler_ New Settler proxy address.
     */
    function setSettler(address settler_) external onlyOwner {
        if (settler_ == address(0)) revert InvalidAddress();
        emit SettlerUpdated(vaultroSettler, settler_);
        vaultroSettler = settler_;
    }

    /**
     * @notice Toggles pause state for one product family without pausing the whole router.
     * @param productSelector Product selector label encoded as bytes4 keccak tag.
     */
    function toggleProductPause(bytes4 productSelector) external onlyOwner {
        uint256 flag = 0;
        if (productSelector == bytes4(keccak256("TRANSFER")) || productSelector == bytes4(keccak256("PAY"))) {
            flag = PAUSE_TRANSFER_PAY;
        } else if (productSelector == bytes4(keccak256("SWAP"))) {
            flag = PAUSE_SWAP;
        } else if (productSelector == bytes4(keccak256("BRIDGE"))) {
            flag = PAUSE_BRIDGE;
        } else {
            revert InvalidProductSelector();
        }

        pauseFlags ^= flag;
        emit ProductPausedToggle(productSelector, (pauseFlags & flag) != 0);
    }

    /**
     * @notice Rescues the full balance of one token held by the router.
     * @param token Token address or zero for native coin.
     * @param to Rescue recipient.
     */
    function rescueAll(address token, address to) external onlyOwner nonReentrant {
        _doRescue(token, to);
    }

    /**
     * @notice Rescues the full balance of multiple tokens held by the router.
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

    function _doRescue(address token, address to) internal {
        if (to == address(0)) revert InvalidAddress();
        uint256 balance = token == NATIVE ? address(this).balance : IERC20(token).balanceOf(address(this));
        if (balance > 0) {
            if (token == NATIVE) {
                (bool success, ) = payable(to).call{value: balance}("");
                if (!success) revert TransferFailed();
            } else {
                IERC20(token).safeTransfer(to, balance);
            }
            emit TokensRescued(token, to, balance);
        }
    }

    /**
     * @notice Resolves and validates the spender approved for an aggregator route.
     * @dev A helper spender is accepted only when it is itself an allowlisted swap aggregator.
     * @param requested Spender supplied by the route, or zero to use the aggregator.
     * @param aggregator Aggregator executing the route.
     * @return spender Validated spender address.
     */
    function _resolveSpender(address requested, address aggregator) internal view returns (address spender) {
        spender = requested == address(0) ? aggregator : requested;
        IVaultroRegistry registry = vaultroRegistry;
        if (spender != aggregator && !registry.isAllowed(registry.SWAP_AGGREGATOR_ROLE(), spender)) {
            revert InvalidAggregator();
        }
    }

    /**
     * @notice Sets an exact token allowance for an approved aggregator spender.
     * @param token Token address approved.
     * @param spender Aggregator spender address.
     * @param amount Allowance amount to set.
     */
    function _approveExact(address token, address spender, uint256 amount) internal {
        SafeERC20.forceApprove(IERC20(token), spender, amount);
        emit AggregatorApprovalUpdated(token, spender, amount);
    }

    /**
     * @notice Clears any remaining token allowance for an aggregator spender.
     * @param token Token address approved.
     * @param spender Aggregator spender address.
     */
    function _clearApproval(address token, address spender) internal {
        IERC20 tokenContract = IERC20(token);
        if (tokenContract.allowance(address(this), spender) != 0) {
            SafeERC20.forceApprove(tokenContract, spender, 0);
            emit AggregatorApprovalUpdated(token, spender, 0);
        }
    }

    /**
     * @notice Accepts native coin returned by downstream aggregators and bridges.
     */
    receive() external payable {}
    /**
     * @notice Fallback receiver for arbitrary downstream protocol callbacks.
     */
    fallback() external payable {}

    uint256[43] private __gap;
}

