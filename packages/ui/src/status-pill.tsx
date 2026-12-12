/** Shared status badge used by status/activity/settings surfaces. */
type Tone = 'success' | 'danger' | 'warning' | 'neutral' | 'info';

const TONE_CLASSES: Record<Tone, string> = {
  success: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  danger: 'bg-red-500/10 text-red-400 border-red-500/20',
  warning: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
  neutral: 'bg-muted/20 text-muted-foreground border-border/30',
  info: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
};

interface StatusPillProps {
  tone?: Tone;
  label: string;
  pulse?: boolean;
  className?: string;
}

export function StatusPill({ tone = 'neutral', label, pulse = false, className = '' }: StatusPillProps) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-caption font-bold uppercase tracking-widest ${TONE_CLASSES[tone]} ${className}`}
    >
      <span className={`w-2 h-2 rounded-full bg-current ${pulse ? 'animate-pulse' : ''}`} aria-hidden="true" />
      {label}
    </span>
  );
}

export default StatusPill;
