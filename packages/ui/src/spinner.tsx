import { Loader2 } from 'lucide-react';

export interface SpinnerProps {
  className?: string;
}

/** Spinner único do sistema — substitui os JSX repetidos de Loader2 animate-spin. */
export function Spinner({ className = '' }: SpinnerProps) {
  const classes = className.replace(/\banimate-spin\b/g, '').trim();
  return <Loader2 className={`${classes} animate-spin`.trim()} role="status" aria-label="Loading" />;
}

export default Spinner;
