// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title MockERC20
 * @author Vaultro Labs
 * @notice Minimal ERC20 test token with unrestricted minting for test suites.
 */
contract MockERC20 is ERC20 {
    /**
     * @notice Creates an unrestricted-mint test token.
     * @param name ERC20 token name.
     * @param symbol ERC20 token symbol.
     */
    constructor(string memory name, string memory symbol) ERC20(name, symbol) {}

    /**
     * @notice Mints test tokens to the given recipient.
     * @param to Recipient receiving the minted tokens.
     * @param amount Token amount to mint.
     */
    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}
