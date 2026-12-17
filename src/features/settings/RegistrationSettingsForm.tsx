import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { StatusPanel } from '../../components/StatusPanel';
import { t } from '../../i18n/en';
import { ConfirmationCancelled, useCsrf, useRecentPassword } from '../auth/RecentPassword';
import { REGISTRATION_KEY, settingsApi, type RegistrationSettings } from './api';

// Closing registration stops new rider accounts only; existing riders keep signing in (API rule).
export function RegistrationSettingsForm({ saved }: { saved: RegistrationSettings }) {
  const client = useQueryClient();
  const csrf = useCsrf();
  const { run, dialog } = useRecentPassword();
  const [open, setOpen] = useState(saved.open);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [done, setDone] = useState(false);
  const s = t.settings.registration;

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const value = await run(() => settingsApi.saveRegistration({ open }, csrf()));
      client.setQueryData(REGISTRATION_KEY, value);
      setDone(true);
    } catch (e) {
      if (!(e instanceof ConfirmationCancelled)) setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="registration-title" className="rounded-md border border-line bg-page p-6">
      <h2 id="registration-title" className="text-lg font-semibold">
        {s.title}
      </h2>
      <form onSubmit={submit} className="mt-4 flex max-w-xl flex-col gap-4">
        <fieldset>
          <legend className="font-semibold">{s.legend}</legend>
          {([true, false] as const).map((value) => (
            <label key={String(value)} className="flex min-h-11 items-start gap-3 py-2">
              <input
                type="radio"
                name="registration-open"
                className="mt-1 size-5 shrink-0 accent-crimson"
                checked={open === value}
                onChange={() => {
                  setOpen(value);
                  setDone(false);
                }}
              />
              <span>
                {value ? s.open : s.closed}
                <span className="block text-sm text-muted">{value ? s.openHint : s.closedHint}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {error !== undefined && <StatusPanel kind="error" error={error} />}
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" variant="secondary" busy={busy} busyLabel={t.settings.saving}>
            {t.settings.save}
          </Button>
          <p role="status" className="font-semibold text-success">
            {done ? t.settings.saved : ''}
          </p>
        </div>
      </form>
      {dialog}
    </section>
  );
}
