/**
 * CountdownProgress
 *
 * Shared quote-validity progress indicator. Uses a native <progress> element
 * so the width is expressed as value/max instead of an inline style, keeping
 * the design-system strict gate clean.
 */
interface CountdownProgressProps {
  timeLeft: number;
  duration?: number;
  className?: string;
  label?: string;
}

export function CountdownProgress({
  timeLeft,
  duration = 30,
  className = '',
  label,
}: CountdownProgressProps) {
  const safeDuration = duration > 0 ? duration : 30;
  const safeValue = Math.max(0, Math.min(safeDuration, Number.isFinite(timeLeft) ? timeLeft : 0));

  return (
    <div className={`absolute top-0 left-0 w-full ${className}`} aria-hidden={label ? undefined : true}>
      <progress
        className="vaultro-countdown-progress"
        value={safeValue}
        max={safeDuration}
        aria-label={label}
      />
    </div>
  );
}

export default CountdownProgress;
