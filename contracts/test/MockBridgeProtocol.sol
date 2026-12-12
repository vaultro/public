// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

/**
 * @title MockBridgeProtocol
 * @author Vaultro Labs
 * @notice Test bridge that optionally refunds native value to the caller.
 */
contract MockBridgeProtocol {
    uint256 public refundAmount;

    /**
     * @notice Configures the native amount refunded by the next bridge call.
     * @param amount Native refund amount in wei.
     */
    function setRefundAmount(uint256 amount) external {
        refundAmount = amount;
    }

    /**
     * @notice Simulates a bridge call and refunds the configured native amount when set.
     */
    function bridge() external payable {
        if (refundAmount > 0) {
            (bool success, ) = payable(msg.sender).call{value: refundAmount}("");
            require(success, "REFUND_FAILED");
        }
    }

    /**
     * @notice Accepts native coin sent directly to this bridge mock.
     */
    receive() external payable {}
}
