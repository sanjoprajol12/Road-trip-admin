import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { StatusPanel } from '../../components/StatusPanel';
import { t } from '../../i18n/en';
import { ConfirmationCancelled, useCsrf, useRecentPassword } from '../auth/RecentPassword';
import { issuePreview, MAINTENANCE_KEY, saveMaintenance, useMaintenance } from './api';

export function Maintenance() {
  const q = useMaintenance();
  if (q.isPending) return <StatusPanel kind="loading" message={t.settings.loading} />;
  if (q.isError) return <StatusPanel kind="error" error={q.error} onRetry={() => void q.refetch()} />;
  return <Controls key={String(q.data.enabled)} enabled={q.data.enabled} />;
}

function Controls({ enabled }: { enabled: boolean }) {
  const s = t.settings.maintenance;
  const client = useQueryClient();
  const csrf = useCsrf();
  const { run, dialog } = useRecentPassword();
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [url, setUrl] = useState<string | null>();
  useEffect(() => {
    if (!url) return;
    const timer = setTimeout(() => setUrl(null), 600000);
    return () => clearTimeout(timer);
  }, [url]);
  async function act(preview: boolean) {
    setBusy(true);
    setError(undefined);
    try {
      if (preview) setUrl(await run(() => issuePreview(csrf())));
      else {
        const saved = await run(() => saveMaintenance(!enabled, csrf()));
        client.setQueryData(MAINTENANCE_KEY, saved);
      }
    } catch (e) {
      if (!(e instanceof ConfirmationCancelled)) setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-labelledby="maintenance-title" className="rounded-md border border-line bg-page p-6">
      <h2 id="maintenance-title" className="text-lg font-semibold">
        {s.title}
      </h2>
      <p role="status" className="my-4">
        {enabled ? s.on : s.off}
      </p>
      {!enabled && (
        <label className="flex min-h-11 items-start gap-3 py-2">
          <input
            type="checkbox"
            className="size-5 shrink-0 accent-crimson"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
          />
          {s.confirm}
        </label>
      )}
      <div className="flex flex-wrap gap-4">
        <Button
          variant={enabled ? 'secondary' : 'danger'}
          disabled={busy || (!enabled && !confirmed)}
          onClick={() => void act(false)}
        >
          {enabled ? s.reopen : s.close}
        </Button>
        {enabled && (
          <Button variant="secondary" disabled={busy} onClick={() => void act(true)}>
            {s.issue}
          </Button>
        )}
      </div>
      {enabled && <p className="mt-4 max-w-xl text-sm text-muted">{s.hint}</p>}
      <div aria-live="polite" className="mt-2">
        {url ? (
          <a
            className="font-semibold text-crimson-deep underline"
            href={url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {s.preview}
          </a>
        ) : url === null ? (
          s.expired
        ) : null}
      </div>
      {error !== undefined && <StatusPanel kind="error" error={error} />}
      {dialog}
    </section>
  );
}
