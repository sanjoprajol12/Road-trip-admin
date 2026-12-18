import type { ButtonHTMLAttributes } from 'react';

// DESIGN_SYSTEM §7: 44px high; primary and secondary use site colors, quiet (text),
// danger (outlined danger; `dangerFilled` only for the final confirmation of a destructive action).
// While busy the button is disabled, says what is happening, and keeps its width.
const styles = {
  primary: 'bg-crimson text-white hover:bg-crimson-deep border border-crimson',
  secondary: 'border border-night bg-marigold text-night',
  quiet: 'text-crimson-deep underline underline-offset-4 hover:text-ink',
  danger: 'border border-danger text-danger hover:bg-surface-subtle',
  dangerFilled: 'border border-danger bg-danger text-white hover:bg-crimson-deep',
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
      data-variant={variant}
      disabled={busy || props.disabled}
      aria-busy={busy || undefined}
      className={`action-button inline-flex min-h-11 items-center justify-center gap-2 rounded-sm px-5 font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${variant === 'quiet' ? 'px-0' : ''} ${styles[variant]} ${className}`}
    >
      {busy && busyLabel ? busyLabel : children}
    </button>
  );
}
