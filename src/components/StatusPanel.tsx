import { CircleAlert } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { errorText, t } from '../i18n/en';
import { ApiError } from '../lib/api/client';
import { Button } from './Button';

// DESIGN_SYSTEM §7 StatusPanel: one pattern for loading (shown only after 200 ms, so fast answers do not
// flash), errors (what failed, Retry, the request id) and notices (what is missing and what to do).
export function StatusPanel(
  props:
    | { kind: 'loading'; message: string }
    | { kind: 'error'; error: unknown; onRetry?: () => void }
    | { kind: 'notice'; title: string; children: ReactNode; tone?: 'danger' | 'neutral' },
) {
  const [visible, setVisible] = useState(props.kind !== 'loading');
  useEffect(() => {
    if (props.kind !== 'loading') return;
    const id = setTimeout(() => setVisible(true), 200);
    return () => clearTimeout(id);
  }, [props.kind]);

  if (props.kind === 'loading')
    return (
      <div role="status" aria-live="polite" className="py-4">
        {visible && (
          <div className="flex flex-col gap-3" aria-label={props.message}>
            <div className="h-5 w-2/3 rounded-sm bg-surface-sunken" />
            <div className="h-5 w-1/2 rounded-sm bg-surface-sunken" />
            <span className="sr-only">{props.message}</span>
          </div>
        )}
      </div>
    );
  if (props.kind === 'error')
    return (
      <div
        role="alert"
        className="flex flex-col gap-3 rounded-sm border-l-4 border-danger bg-[#fff1ef] p-4 text-ink"
      >
        <p className="flex items-start gap-2">
          <CircleAlert
            aria-hidden="true"
            size={20}
            strokeWidth={1.75}
            className="mt-0.5 shrink-0 text-danger"
          />
          {errorText(props.error)}
        </p>
        {props.onRetry && (
          <Button variant="secondary" onClick={props.onRetry} className="self-start">
            Try again
          </Button>
        )}
        {props.error instanceof ApiError && props.error.requestId && (
          <p className="text-sm text-muted">{t.reference(props.error.requestId)}</p>
        )}
      </div>
    );
  return (
    <div
      role={props.tone === 'danger' ? 'alert' : 'status'}
      className={`rounded-sm border-l-4 p-4 text-ink ${props.tone === 'danger' ? 'border-danger bg-[#fff1ef]' : 'border-crimson bg-crimson-wash'}`}
    >
      <h2 className="text-lg font-semibold">{props.title}</h2>
      <div className="mt-1 text-muted">{props.children}</div>
    </div>
  );
}
