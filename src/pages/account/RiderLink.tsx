import { useState, type FormEvent } from 'react';
import { claims as s } from '../../i18n/claims';
import { ConfirmationCancelled, useCsrf, useRecentPassword } from '../../features/auth/RecentPassword';
import { Button } from '../../components/Button';
import { StatusPanel } from '../../components/StatusPanel';
import { apiSend } from '../../lib/api/client';

export function RiderLink() {
  const csrf = useCsrf(),
    { run, dialog } = useRecentPassword();
  const [busy, pending] = useState(false);
  const [error, fail] = useState<unknown>();
  const [message, notify] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    const unlink = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'unlink';
    fail(undefined);
    pending(true);
    notify('');
    try {
      await run(() => apiSend(unlink ? 'DELETE' : 'POST', '/admin/auth/rider-link', data, csrf()));
      notify(unlink ? s.unlinked : s.linked);
    } catch (e) {
      if (!(e instanceof ConfirmationCancelled)) fail(e);
    } finally {
      form.reset();
      pending(false);
    }
  }
  return (
    <section className="mt-10 max-w-xl border-t border-line pt-6">
      <h2 className="text-xl font-semibold">{s.link}</h2>
      <p className="mt-2">{s.linkHint}</p>
      <form onSubmit={submit} className="mt-4 grid gap-4">
        <label>
          {s.email}
          <input
            className="block w-full rounded-sm border p-3"
            type="email"
            name="email"
            autoComplete="username"
            required
          />
        </label>
        <label>
          {s.password}
          <input
            className="block w-full rounded-sm border p-3"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        {error !== undefined && <StatusPanel kind="error" error={error} />}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={busy}>
            {s.link}
          </Button>
          <Button type="submit" value="unlink" variant="danger" disabled={busy}>
            {s.unlink}
          </Button>
        </div>
        <p role="status">{message}</p>
      </form>
      {dialog}
    </section>
  );
}
