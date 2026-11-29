import { CircleAlert } from 'lucide-react';
import type { InputHTMLAttributes, Ref } from 'react';

// DESIGN_SYSTEM §7 Field: label above (always visible), 44px input, hint and error below, wired with
// aria-invalid and aria-describedby. 16px text so phones do not zoom.
export function Field({
  id,
  label,
  hint,
  error,
  className = '',
  ref,
  ...input
}: InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  ref?: Ref<HTMLInputElement>;
}) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      <input
        ref={ref}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`min-h-11 rounded-sm border bg-page px-3 text-base ${error ? 'border-danger' : 'border-line-strong'} ${className}`}
        {...input}
      />
      {error && (
        <p id={`${id}-error`} className="flex items-start gap-1 text-sm text-danger">
          <CircleAlert aria-hidden="true" size={16} strokeWidth={1.75} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
