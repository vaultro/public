/**
 * FeePreviewPanel
 *
 * Shared quote/fee preview shell used by Bridge, Swap, Transfer, Jackpot,
 * RecoveryCancel and RecoverySetupCard. It owns the countdown progress bar,
 * the "refresh in N s" hint, the total-fee row, the details disclosure and
 * the detail rows; each flow only supplies its own computed values.
 */
import type { ReactNode } from 'react';
import { CountdownProgress } from './countdown-progress';
import { FeeDetailsToggle } from './fee-details-toggle';
import ThreeDots from './three-dots';

export interface FeePreviewLabels {
  refreshIn: (seconds: number) => string;
  hideDetails: string;
  viewDetails: string;
}

export interface FeePreviewRow {
  label: string;
  value: ReactNode;
  valueClassName?: string;
}

interface FeePreviewPanelProps {
  timeLeft: number;
  duration?: number;
  showProgress?: boolean;
  totalLabel: string;
  totalValue: ReactNode;
  detailRows?: FeePreviewRow[];
  showFeeDetails: boolean;
  onToggleFeeDetails: () => void;
  toggleButtonClassName?: string;
  toggleLabelClassName?: string;
  toggleIconClassName?: string;
  className?: string;
  bodyClassName?: string;
  detailPanelClassName?: string;
  detailBodyClassName?: string;
  loading?: boolean;
  headerSlot?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
  labels: FeePreviewLabels;
}

export function FeePreviewPanel({
  timeLeft,
  duration = 30,
  showProgress = true,
  totalLabel,
  totalValue,
  detailRows = [],
  showFeeDetails,
  onToggleFeeDetails,
  toggleButtonClassName,
  toggleLabelClassName,
  toggleIconClassName,
  className = 'vaultro-section-card-strong space-y-4 animate-in fade-in zoom-in-95 duration-300',
  bodyClassName = 'space-y-2.5',
  detailPanelClassName = 'vaultro-muted-panel space-y-2 animate-in fade-in-50 duration-200',
  detailBodyClassName = 'space-y-1.5 text-xs text-muted-foreground',
  loading = false,
  headerSlot,
  footer,
  children,
  labels,
}: FeePreviewPanelProps) {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      {showProgress ? <CountdownProgress timeLeft={timeLeft} duration={duration} /> : null}
      {headerSlot}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-6">
          <ThreeDots />
        </div>
      ) : (
        <div className={bodyClassName}>
          <div className="flex justify-between items-start px-0.5">
            <div className="flex flex-col">
              <span className="text-sm font-bold text-foreground mt-0.5">{totalLabel}</span>
              <span className="text-caption text-muted-foreground font-medium italic mt-0.5">
                {labels.refreshIn(timeLeft)}
              </span>
            </div>
            <div className="flex flex-col items-end gap-0.5 text-right">{totalValue}</div>
          </div>

          <FeeDetailsToggle
            expanded={showFeeDetails}
            onToggle={onToggleFeeDetails}
            expandedLabel={labels.hideDetails}
            collapsedLabel={labels.viewDetails}
            {...(toggleButtonClassName ? { buttonClassName: toggleButtonClassName } : {})}
            {...(toggleLabelClassName ? { labelClassName: toggleLabelClassName } : {})}
            {...(toggleIconClassName ? { iconClassName: toggleIconClassName } : {})}
          />

          {showFeeDetails && detailRows.length > 0 ? (
            <div className={detailPanelClassName}>
              <div className={detailBodyClassName}>
                {detailRows.map((row, index) => (
                  <div key={`${row.label}-${index}`} className="flex justify-between items-center gap-3">
                    <span>{row.label}</span>
                    <span className={`tabular-nums font-medium ${row.valueClassName || ''}`}>{row.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {children}
        </div>
      )}
      {footer}
    </div>
  );
}

export default FeePreviewPanel;
