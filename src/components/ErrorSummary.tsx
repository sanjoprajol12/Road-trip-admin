import { useEffect, useRef } from 'react';
import { t } from '../i18n/en';

// DESIGN_SYSTEM §7 Form: on a failed submit, a summary at the top with links that move focus to each field.
// It takes focus after it renders, each time `attempt` changes, so screen readers read it.
export function ErrorSummary({
  errors,
  attempt,
}: {
  errors: { field?: string; message: string }[];
  attempt: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (attempt) box.current?.focus();
  }, [attempt]);
  if (!errors.length) return null;
  return (
    <div
      ref={box}
      tabIndex={-1}
      aria-labelledby="error-summary-title"
      className="rounded-md border-2 border-danger bg-page p-4"
    >
      <h2 id="error-summary-title" className="font-semibold text-danger">
        {t.form.summary}
      </h2>
      <ul className="mt-2 list-disc pl-5">
        {errors.map((e) => (
          <li key={`${e.field ?? ''}${e.message}`}>
            {e.field ? (
              <a
                href={`#${e.field}`}
                className="text-danger underline underline-offset-4"
                onClick={(ev) => {
                  ev.preventDefault();
                  document.getElementById(e.field!)?.focus();
                }}
              >
                {e.message}
              </a>
            ) : (
              e.message
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
