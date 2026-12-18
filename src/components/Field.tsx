import { useState } from 'react';
import { t } from '../i18n/en';
import { CircleAlert, Eye, EyeOff, LockKeyhole, Mail, Search } from 'lucide-react';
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
  const [visible, reveal] = useState(false);
  const password = input.type === 'password';
  const Icon = password
    ? LockKeyhole
    : input.type === 'email'
      ? Mail
      : input.type === 'search'
        ? Search
        : null;
  const ToggleIcon = visible ? EyeOff : Eye;
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      <div className={`field-control ${Icon ? 'has-icon' : ''} ${password ? 'has-toggle' : ''}`}>
        {Icon && <Icon size={18} aria-hidden="true" />}
        <input
          ref={ref}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`min-h-11 rounded-sm border bg-page px-3 text-base ${error ? 'border-danger' : 'border-line-strong'} ${className}`}
          {...input}
          type={password && visible ? 'text' : input.type}
        />
        {password && (
          <button
            className="field-toggle"
            type="button"
            aria-controls={id}
            disabled={input.disabled}
            onClick={() => reveal(!visible)}
          >
            <ToggleIcon aria-hidden="true" size={19} />
            <span className="sr-only">{visible ? t.conceal : t.reveal}</span>
          </button>
        )}
      </div>
      {error && (
        <p id={`${id}-error`} className="flex items-start gap-1 text-sm text-danger">
          <CircleAlert aria-hidden="true" size={16} strokeWidth={1.75} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
