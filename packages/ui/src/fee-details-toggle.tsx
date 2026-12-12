/**
 * Fee Details Toggle
 *
 * Reusable disclosure button for fee breakdown sections across transaction flows.
 *
 * @author Bruno Lozendi (Vaultro Labs)
 * @version 1.0.0 (beta)
 */
import { ChevronDown } from 'lucide-react';

interface FeeDetailsToggleProps {
  expanded: boolean;
  onToggle: () => void;
  buttonClassName?: string;
  labelClassName?: string;
  iconClassName?: string;
  expandedLabel?: string;
  collapsedLabel?: string;
}

export function FeeDetailsToggle({
  expanded,
  onToggle,
  buttonClassName = 'flex items-center justify-between w-full px-0.5 py-2 hover:bg-muted/30 rounded-lg transition-colors group',
  labelClassName = 'text-xs font-medium text-muted-foreground group-hover:text-foreground',
  iconClassName = 'w-4 h-4 text-muted-foreground transition-transform duration-200',
  expandedLabel = 'Hide details',
  collapsedLabel = 'View details',
}: FeeDetailsToggleProps) {
  return (
    <button type="button" onClick={onToggle} className={buttonClassName}>
      <span className={labelClassName}>{expanded ? expandedLabel : collapsedLabel}</span>
      <ChevronDown className={`${iconClassName} ${expanded ? 'rotate-180' : ''}`} />
    </button>
  );
}
