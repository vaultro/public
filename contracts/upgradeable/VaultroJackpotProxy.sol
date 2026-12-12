// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "./VaultroERC1967Proxy.sol";

/**
 * @title VaultroJackpotProxy
 * @author Vaultro Labs
 * @notice Stable proxy address for the Vaultro Jackpot product.
 */
contract VaultroJackpotProxy is VaultroERC1967Proxy {
    constructor(address implementation, bytes memory data, address initialAdmin)
        VaultroERC1967Proxy(implementation, data, initialAdmin)
    {}
}
