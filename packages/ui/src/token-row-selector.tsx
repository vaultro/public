/**
 * TokenRowSelector
 *
 * Generic token row shared by Jackpot / Recovery / Stablecoin selectors.
 * The 3 selectors were ~95% identical; only icons, chain id and trailing
 * metadata varied, so those are exposed as props.
 */
import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { TokenIcon } from './token-icon';

type SelectableToken = {
  address: string;
  symbol: string;
  name?: string;
  chainId?: number | string;
};

interface TokenRowSelectorProps {
  token: SelectableToken;
  chainId: string;
  selected: boolean;
  onSelect: (token: SelectableToken) => void;
  trailing?: ReactNode;
  nameClassName?: string;
  animateCheck?: boolean;
  className?: string;
}

export function TokenRowSelector({
  token,
  chainId,
  selected,
  onSelect,
  trailing,
  nameClassName = 'text-caption text-muted-foreground font-bold opacity-60',
  animateCheck = false,
  className = '',
}: TokenRowSelectorProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(token)}
      className={`surface-press flex items-center justify-between w-full px-4 py-3 rounded-xl transition-all ${
        selected ? 'surface-card text-primary ring-1 ring-primary/30' : 'vaultro-dropdown-item text-foreground'
      } ${className}`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <TokenIcon symbol={token.symbol} address={token.address} chainId={chainId} size="sm" />
        <div className="flex flex-col items-start leading-tight min-w-0">
          <span className={`text-sm font-black tracking-tight ${selected ? 'text-primary' : 'text-foreground'}`}>
            {token.symbol}
          </span>
          {token.name ? <span className={`uppercase tracking-tight truncate max-w-token-name ${nameClassName}`}>{token.name}</span> : null}
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {trailing}
        {selected ? (
          <Check className={`w-4 h-4 text-primary ${animateCheck ? 'animate-in zoom-in duration-300' : ''}`} />
        ) : null}
      </div>
    </button>
  );
}

export default TokenRowSelector;
