import React, { useState, useEffect } from 'react';
import { cn } from './cn';
import { getAddress } from 'viem';

const checksumCache = new Map<string, string>();

interface TokenIconProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  symbol: string;
  address?: string;
  chainId?: string;
  logoURI?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const CHAIN_MAPPING: Record<string, string> = {
  '0x1': 'ethereum',
  '0xaa36a7': 'ethereum',
  '0x38': 'smartchain',
  '0x89': 'polygon',
  '0xa4b1': 'arbitrum',
  '0xa': 'optimism',
  '0xfa': 'fantom',
  '0xa86a': 'avalanchec',
  '0x2105': 'base',
  '0x27af': 'monad',
};

// Local assets for the most common tokens: no CDN request on the hot path.
const KNOWN_TOKEN_LOGOS: Record<string, string> = {
  USDT: '/tokens/USDT.png',
  USDC: '/tokens/USDC.png',
  DAI: '/tokens/DAI.png',
  WETH: '/tokens/WETH.png',
  ETH: '/tokens/ETH.png',
  WBTC: '/tokens/WBTC.png',
  BTCB: '/tokens/BTCB.png',
  AVAX: '/tokens/AVAX.png',
  BNB: '/tokens/BNB.png',
  POL: '/tokens/POL.png',
  cbETH: '/tokens/cbETH.png',
  STETH: '/tokens/STETH.png',
  AUSDC: '/tokens/USDC.png',
  AUSDT: '/tokens/USDT.png',
  ADAI: '/tokens/DAI.png',
  VUSDC: '/tokens/USDC.png',
  VUSDT: '/tokens/USDT.png',
  VDAI: '/tokens/DAI.png',
  VBTC: '/tokens/WBTC.png',
  MUSDC: '/tokens/USDC.png',
  MWETH: '/tokens/WETH.png',
  MCBETH: '/tokens/cbETH.png',
  MATICX: '/tokens/POL.png',
  ANKRBNB: '/tokens/BNB.png',
  SAVAX: '/tokens/AVAX.png',
  OP: '/tokens/OP.png',
  ARB: '/tokens/ARB.png',
};

export function TokenIcon({
  symbol,
  address,
  chainId = '0x1',
  logoURI,
  size = 'md',
  className,
  ...props
}: TokenIconProps) {
  const [sourceIndex, setSourceIndex] = useState(0);
  const [allSourcesFailed, setAllSourcesFailed] = useState(false);

  // Reset source fallback chain when token changes
  useEffect(() => {
    setSourceIndex(0);
    setAllSourcesFailed(false);
  }, [address, symbol, chainId, logoURI]);

  // Size classes
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-8 h-8',
    xl: 'w-10 h-10',
  };

  // Construct TrustWallet CDN URL
  // https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/{chain}/assets/{address}/logo.png
  const getIconUrl = () => {
    // Special case: Native ETH on L2s should use Ethereum icon
    if (symbol === 'ETH') {
      return 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png';
    }

    if (
      !address ||
      address === '0x0000000000000000000000000000000000000000' ||
      address === '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE'
    ) {
      // Native tokens usually handled by symbol or specific case
      return `https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/${CHAIN_MAPPING[chainId] || 'ethereum'}/info/logo.png`;
    }

    const chainName = CHAIN_MAPPING[chainId];
    if (!chainName) return '';

    // Checksum address for TrustWallet repo
    try {
      const cacheKey = address.toLowerCase();
      if (checksumCache.has(cacheKey)) {
        return `https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/${chainName}/assets/${checksumCache.get(cacheKey)}/logo.png`;
      }

      const checksummed = getAddress(address);
      checksumCache.set(cacheKey, checksummed);
      return `https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/${chainName}/assets/${checksummed}/logo.png`;
    } catch (e) {
      // Invalid address, fallback
      return '';
    }
  };

  const symbolFallback = KNOWN_TOKEN_LOGOS[symbol.toUpperCase()];
  // Local first, then optional CDN sources for unknown tokens.
  const iconSources = [symbolFallback, logoURI, getIconUrl()].filter(
    (value): value is string => typeof value === 'string' && value.length > 0,
  );
  const currentSource = iconSources[Math.min(sourceIndex, iconSources.length - 1)] || '';

  // Final fallback is rendered locally: no external request, no broken image.
  if (iconSources.length === 0 || allSourcesFailed) {
    return (
      <span
        className={cn(
          'rounded-full flex items-center justify-center bg-muted text-foreground font-bold uppercase text-xs shrink-0',
          sizeClasses[size],
          className,
        )}
        aria-label={`${symbol} icon fallback`}
      >
        {symbol.slice(0, 2)}
      </span>
    );
  }

  return (
    <img
      src={currentSource}
      alt={`${symbol} icon`}
      className={cn('rounded-full object-cover', sizeClasses[size], className)}
      onError={() => {
        if (sourceIndex >= iconSources.length - 1) setAllSourcesFailed(true);
        else setSourceIndex(sourceIndex + 1);
      }}
      {...props}
    />
  );
}
