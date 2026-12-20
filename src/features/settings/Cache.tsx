import { useState } from 'react';
import { Button } from '../../components/Button';
import { StatusPanel } from '../../components/StatusPanel';
import { t } from '../../i18n/en';
import { ConfirmationCancelled, useCsrf, useRecentPassword } from '../auth/RecentPassword';
import { clearSettingsCache } from './api';

export function Cache() {
  const s = t.settings.cache;
  const csrf = useCsrf();
  const { run, dialog } = useRecentPassword();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<unknown>();
  async function clear() {
    setBusy(true);
    setDone(false);
    setError(undefined);
    try {
      await run(() => clearSettingsCache(csrf()));
      setDone(true);
    } catch (e) {
      if (!(e instanceof ConfirmationCancelled)) setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-labelledby="cache-title" className="rounded-md border border-line bg-page p-6">
      <h2 id="cache-title" className="text-lg font-semibold">
        {s.title}
      </h2>
      <p className="my-4">{s.hint}</p>
      <Button variant="secondary" busy={busy} onClick={() => void clear()}>
        {s.clear}
      </Button>
      <p role="status">{done ? s.done : ''}</p>
      {error !== undefined && <StatusPanel kind="error" error={error} />}
      {dialog}
    </section>
  );
}
