/**
 * GaslessToggle
 *
 * Shared gasless-mode switch used by every transaction flow. Callers own the
 * translated copy (title/description) so the wording stays consistent with
 * their flow, while layout and interaction live here.
 */
import { Zap } from 'lucide-react';
import { Switch } from './switch';

interface GaslessToggleProps {
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  disabled?: boolean;
  isLoading?: boolean;
  unavailableMessage?: string | null;
  title: string;
  description: string;
  dimmed?: boolean;
  className?: string;
}

export function GaslessToggle({
  enabled,
  onToggle,
  disabled = false,
  isLoading = false,
  unavailableMessage,
  title,
  description,
  dimmed = false,
  className = '',
}: GaslessToggleProps) {
  return (
    <div className={`vaultro-section-card-strong transition-all ${dimmed ? 'opacity-70' : ''} ${className}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
              enabled ? 'bg-primary/10' : 'bg-muted/50'
            }`}
          >
            <Zap className={`w-5 h-5 ${enabled ? 'text-primary' : 'text-muted-foreground'}`} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-foreground/90">{title}</span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5 font-medium">
              {unavailableMessage || description}
            </p>
          </div>
        </div>
        <Switch
          checked={enabled}
          onCheckedChange={onToggle}
          disabled={disabled || isLoading}
          className="vaultro-gasless-switch"
        />
      </div>
    </div>
  );
}

export default GaslessToggle;
