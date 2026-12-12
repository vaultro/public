// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import "./VaultroERC1967Proxy.sol";

/**
 * @title VaultroFeeProxy
 * @author Vaultro Labs
 * @notice Stable proxy address for the Vaultro Fee product.
 */
contract VaultroFeeProxy is VaultroERC1967Proxy {
    constructor(address implementation, bytes memory data, address initialAdmin)
        VaultroERC1967Proxy(implementation, data, initialAdmin)
    {}
}
