// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title MockOutboundFeeERC20
 * @notice Exact on incoming user transfers, but burns ten percent when one configured sender pays.
 */
contract MockOutboundFeeERC20 is ERC20 {
    address public feeChargingSender;

    constructor() ERC20("Outbound Fee Token", "OFEE") {}

    /**
     * @notice Sets the sender whose outgoing transfers incur a fee.
     * @param sender Account whose transfers incur the mock fee.
     */
    function setFeeChargingSender(address sender) external {
        feeChargingSender = sender;
    }

    /**
     * @notice Mints tokens for settlement tests.
     * @param recipient Account receiving the minted tokens.
     * @param amount Token units to mint.
     */
    function mint(address recipient, uint256 amount) external {
        _mint(recipient, amount);
    }

    function _update(address from, address to, uint256 amount) internal override {
        if (from != address(0) && to != address(0) && from == feeChargingSender) {
            uint256 fee = amount / 10;
            super._update(from, to, amount - fee);
            if (fee > 0) super._update(from, address(0), fee);
            return;
        }
        super._update(from, to, amount);
    }
}
