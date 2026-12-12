/** Shared empty-list placeholder with optional action slot. */
import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, action, className = '' }: EmptyStateProps) {
  return (
    <div className={`flex flex-col items-center justify-center gap-2 py-10 text-center ${className}`}>
      {Icon ? (
        <div className="w-12 h-12 rounded-2xl bg-muted/40 flex items-center justify-center text-muted-foreground">
          <Icon className="w-6 h-6" />
        </div>
      ) : null}
      <p className="text-sm font-bold text-foreground">{title}</p>
      {description ? <p className="text-xs text-muted-foreground max-w-panel-md">{description}</p> : null}
      {action}
    </div>
  );
}

export default EmptyState;
