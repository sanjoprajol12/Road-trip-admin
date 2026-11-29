import type { ButtonHTMLAttributes } from 'react';

// DESIGN_SYSTEM §7: 44px high; primary (crimson, one per view), secondary (outlined ink), quiet (text).
// While busy the button is disabled, says what is happening, and keeps its width.
const styles = {
  primary: 'bg-crimson text-white hover:bg-crimson-deep border border-crimson',
  secondary: 'border border-ink text-ink hover:bg-surface-subtle',
  quiet: 'text-crimson-deep underline underline-offset-4 hover:text-ink',
} as const;

export function Button({
  variant = 'primary',
  busy = false,
  busyLabel,
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof styles;
  busy?: boolean;
  busyLabel?: string;
}) {
  return (
    <button
      type="button"
      {...props}
      disabled={busy || props.disabled}
      aria-busy={busy || undefined}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-sm px-4 font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${variant === 'quiet' ? 'px-0' : ''} ${styles[variant]} ${className}`}
    >
      {busy && busyLabel ? busyLabel : children}
    </button>
  );
}
