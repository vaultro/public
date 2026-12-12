// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

/**
 * @title MockCallSink
 * @author Vaultro Labs
 * @notice Test target that records the last received call sender, value and calldata.
 */
contract MockCallSink {
    address public lastSender;
    uint256 public lastValue;
    bytes public lastData;

    /// @notice Emitted for every received call, recording sender, value and calldata.
    /// @param sender Address that sent the call.
    /// @param value Native value attached to the call.
    /// @param data Calldata received by the sink.
    event Called(address indexed sender, uint256 value, bytes data);

    /**
     * @notice Records and emits details of any unmatched call received by the sink.
     */
    fallback() external payable {
        lastSender = msg.sender;
        lastValue = msg.value;
        lastData = msg.data;
        emit Called(msg.sender, msg.value, msg.data);
    }

    /**
     * @notice Records and emits details of a plain native transfer received by the sink.
     */
    receive() external payable {
        lastSender = msg.sender;
        lastValue = msg.value;
        lastData = "";
        emit Called(msg.sender, msg.value, "");
    }
}
