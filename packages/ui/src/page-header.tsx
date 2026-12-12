import { ArrowLeft, LucideIcon } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  icon: LucideIcon;
  subtitle?: string;
  onBack?: () => void;
  actionIcon?: LucideIcon;
  onAction?: () => void;
  extraActions?: React.ReactNode;
  backLabel?: string;
}

/**
 * Standard Page Header used across main wallet functions (Swap, Transfer, etc.)
 * Matches the design seen in settings with back arrow, icon, and top divider.
 */
export function PageHeader({
  title,
  icon: Icon,
  subtitle,
  onBack,
  actionIcon: ActionIcon,
  onAction,
  extraActions,
  backLabel = 'Back',
}: PageHeaderProps) {
  return (
    <div className="shrink-0">
      <header className="px-6 pt-6 pb-4 flex items-center justify-between bg-transparent z-20">
        <div className="flex items-center gap-4">
          {onBack && (
            <button
              onClick={onBack}
              className="surface-chip-flat w-10 h-10 rounded-xl text-foreground flex items-center justify-center surface-press"
              aria-label={backLabel}
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}

          <div className="flex flex-col justify-center gap-1">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Icon className="w-7 h-7 text-primary relative z-10" />
              </div>
              <h1 className="text-xl font-black uppercase tracking-tight text-foreground leading-none">{title}</h1>
            </div>

            {subtitle ? (
              <p className="text-orange-500/60 text-micro font-bold uppercase tracking-widest ml-10 leading-none">
                {subtitle}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {extraActions}
          {ActionIcon && onAction && (
            <button
              onClick={onAction}
              className="p-2 rounded-xl surface-input text-muted-foreground transition-all active:scale-90"
            >
              <ActionIcon className="w-5 h-5" />
            </button>
          )}
        </div>
      </header>
      <div className="vaultro-divider mx-6" />
    </div>
  );
}
