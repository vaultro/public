// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title MockNativeSwapAggregator
 * @author Vaultro Labs
 * @notice Test aggregator that forwards native payouts and optionally pulls input tokens.
 */
contract MockNativeSwapAggregator {
    /**
     * @notice Sends a native payout back to the caller.
     * @param payout Native amount forwarded to the caller.
     */
    function swapOut(uint256 payout) external payable {
        (bool success, ) = payable(msg.sender).call{value: payout}("");
        require(success, "PAYOUT_FAILED");
    }

    /**
     * @notice Pulls input tokens from the caller and sends a native payout back.
     * @param token ERC20 token pulled from the caller.
     * @param amountIn Token amount to pull.
     * @param payout Native amount forwarded to the caller.
     */
    function swapTokenForNative(address token, uint256 amountIn, uint256 payout) external payable {
        require(IERC20(token).transferFrom(msg.sender, address(this), amountIn), "PULL_FAILED");
        (bool success, ) = payable(msg.sender).call{value: payout}("");
        require(success, "PAYOUT_FAILED");
    }

    /**
     * @notice Pulls a partial token amount and sends a native payout back to the caller.
     * @param token ERC20 token pulled from the caller.
     * @param amountIn Advertised input amount used for validation.
     * @param amountToPull Actual token amount pulled from the caller.
     * @param payout Native amount forwarded to the caller.
     */
    function swapTokenForNativePartial(
        address token,
        uint256 amountIn,
        uint256 amountToPull,
        uint256 payout
    ) external payable {
        require(amountToPull <= amountIn, "INVALID_PULL");
        require(IERC20(token).transferFrom(msg.sender, address(this), amountToPull), "PULL_FAILED");
        (bool success, ) = payable(msg.sender).call{value: payout}("");
        require(success, "PAYOUT_FAILED");
    }

    /**
     * @notice Accepts native coin sent directly to this aggregator mock.
     */
    receive() external payable {}
}
