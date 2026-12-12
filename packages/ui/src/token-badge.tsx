import { TokenIcon } from './token-icon';
import { cn } from './cn';

interface TokenBadgeProps {
  symbol: string;
  address?: string;
  chainId?: string;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
  className?: string;
}

export function TokenBadge({ symbol, address, chainId, size = 'md', showIcon = true, className }: TokenBadgeProps) {
  const sizeStyles = {
    sm: 'px-2 py-1 text-xs gap-1',
    md: 'px-3 py-1.5 text-sm gap-1.5',
    lg: 'px-4 py-2 text-base gap-2',
  };

  const iconSizes: Record<string, 'sm' | 'md' | 'lg' | 'xl' | undefined> = {
    sm: 'sm',
    md: 'md',
    lg: 'lg',
  };

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-full',
        'bg-white/10 backdrop-blur-xl border border-white/20',
        'font-semibold text-white',
        sizeStyles[size],
        className,
      )}
    >
      {showIcon && address && chainId && (
        <TokenIcon symbol={symbol} address={address} chainId={chainId} size={iconSizes[size]} />
      )}
      <span>{symbol}</span>
    </div>
  );
}
