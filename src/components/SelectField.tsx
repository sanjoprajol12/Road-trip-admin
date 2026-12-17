import type { Ref, SelectHTMLAttributes } from 'react';

// DESIGN_SYSTEM §7 Field, as a native select: label above, 44px, hint below. 16px text so phones do not zoom.
export function SelectField({
  id,
  label,
  hint,
  options,
  className = '',
  ref,
  ...select
}: SelectHTMLAttributes<HTMLSelectElement> & {
  id: string;
  label: string;
  hint?: string;
  options: { value: string; label: string }[];
  ref?: Ref<HTMLSelectElement>;
}) {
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
      <select
        ref={ref}
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={`min-h-11 rounded-sm border border-line-strong bg-page px-3 text-base ${className}`}
        {...select}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
