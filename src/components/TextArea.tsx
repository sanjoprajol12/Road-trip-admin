import { CircleAlert } from 'lucide-react';
import type { Ref, TextareaHTMLAttributes } from 'react';

// DESIGN_SYSTEM §7 Field, for longer text (S1.3b-P3: reasons for rider and staff status changes): label above,
// hint and error below, wired with aria-invalid and aria-describedby. 16px text so phones do not zoom.
export function TextArea({
  id,
  label,
  hint,
  error,
  className = '',
  ref,
  ...input
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  ref?: Ref<HTMLTextAreaElement>;
}) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-semibold text-ink">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      <textarea
        ref={ref}
        id={id}
        rows={3}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`min-h-24 rounded-sm border bg-page px-3 py-2 text-base text-ink ${error ? 'border-danger' : 'border-line-strong'} ${className}`}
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
