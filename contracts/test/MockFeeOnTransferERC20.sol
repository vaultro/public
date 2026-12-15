// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title MockFeeOnTransferERC20
 * @notice Test token that burns ten percent of each non-mint, non-burn transfer.
 */
contract MockFeeOnTransferERC20 is ERC20 {
    /**
     * @notice Creates the fee-on-transfer test token.
     */
    constructor() ERC20("Fee Token", "FEE") {}

    /**
     * @notice Mints test tokens to a recipient.
     * @param recipient Account receiving the minted tokens.
     * @param amount Number of token units to mint.
     */
    function mint(address recipient, uint256 amount) external {
        _mint(recipient, amount);
    }

    /**
     * @dev Burns ten percent of ordinary transfers so tests can verify exact-received checks.
     * @param from Account sending tokens.
     * @param to Account receiving tokens.
     * @param value Requested transfer amount.
     */
    function _update(address from, address to, uint256 value) internal override {
        if (from == address(0) || to == address(0)) {
            super._update(from, to, value);
            return;
        }

        uint256 fee = value / 10;
        super._update(from, to, value - fee);
        if (fee > 0) super._update(from, address(0), fee);
    }
}
