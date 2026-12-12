import * as React from 'react';

import { cn } from './cn';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, type, ...props }, ref) => {
  const isNumeric = type === 'number' || props.inputMode === 'numeric' || props.inputMode === 'decimal';

  return (
    <input
      type={type}
      className={cn(
        'surface-input vaultro-field-input flex h-11 w-full px-4 py-2 text-sm text-foreground file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground/45 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
        isNumeric && 'tabular-nums',
        className,
      )}
      ref={ref}
      onKeyDown={(e) => {
        props.onKeyDown?.(e);
      }}
      {...props}
    />
  );
});
Input.displayName = 'Input';

export { Input };
