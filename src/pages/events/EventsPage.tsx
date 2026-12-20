import { EventReportQueue } from './EventReportQueue';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { StatusPanel } from '../../components/StatusPanel';
import { RequirePermission } from '../../features/nav/nav';
import { canSee } from '../../features/nav/items';
import { useStaffSession } from '../../features/auth/session';
import { ConfirmationCancelled, useCsrf, useRecentPassword } from '../../features/auth/RecentPassword';
import { travel as s } from '../../i18n/travel';
import { roads as r } from '../../i18n/roads';
import { apiGet, apiSend } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
export function Component() {
  return (
    <RequirePermission permission="events.view">
      <Events />
    </RequirePermission>
  );
}
export function Events() {
  const staff = useStaffSession().data?.staff;
  const csrf = useCsrf();
  const { run, dialog } = useRecentPassword();
  const [offset, page] = useState(0);
  const [showReports, setShowReports] = useState(false);
  const [error, fail] = useState<unknown>(),
    [busy, pending] = useState(false);
  const q = useQuery({
    queryKey: ['events', offset],
    queryFn: ({ signal }) =>
      apiGet<{ data: components['schemas']['RideEvent'][] }>('/admin/events?offset=' + offset, signal).then(
        (r) => r.data,
      ),
    enabled: !showReports,
    gcTime: 0,
  });
  async function cancel(id: string, reason: string) {
    pending(true);
    fail(undefined);
    try {
      await run(() => apiSend('POST', '/admin/events/' + id + '/cancel', { reason }, csrf()));
      await q.refetch();
    } catch (e) {
      if (!(e instanceof ConfirmationCancelled)) fail(e);
    } finally {
      pending(false);
    }
  }
  return (
    <main id="main" className="max-w-4xl px-4 py-10 sm:px-8">
      <h1 className="text-3xl font-semibold">{s.events}</h1>
      {staff && canSee(staff, 'contributions.moderate') && (
        <Button variant="secondary" className="mt-4" onClick={() => setShowReports(!showReports)}>
          {showReports ? s.events : s.reportTitle}
        </Button>
      )}
      {showReports ? (
        <EventReportQueue />
      ) : (
        <>
          {q.isPending && <StatusPanel kind="loading" message={r.loading} />}
          {error !== undefined || q.isError ? <StatusPanel kind="error" error={error ?? q.error} /> : null}
          {q.data?.length === 0 && <p className="mt-4">{r.empty}</p>}
          {q.data?.map((v) => (
            <article className="mt-5 space-y-3 rounded-md border border-line p-5 wrap-anywhere" key={v.id}>
              <h2 className="text-xl font-semibold">{v.name}</h2>
              <p>
                {new Date(v.starts).toLocaleString()} · {s.states[v.status]} · {v.approved}/{v.capacity}{' '}
                {v.private && s.private}
              </p>
              <p>{v.description}</p>
              {v.route && (
                <p>
                  {s.eventRoute} · {v.route.name}
                </p>
              )}
              <p>{v.announcement}</p>
              {staff && canSee(staff, 'events.cancel') && !['completed', 'cancelled'].includes(v.status) && (
                <details>
                  <summary className="cursor-pointer text-danger">{s.cancelEvent}</summary>
                  <form
                    className="mt-3 grid gap-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void cancel(v.id, String(new FormData(e.currentTarget).get('reason')));
                    }}
                  >
                    <label>
                      {s.reason}
                      <textarea
                        required
                        minLength={10}
                        maxLength={500}
                        name="reason"
                        className="block w-full rounded-sm border p-2"
                      />
                    </label>
                    <Button type="submit" busy={busy} variant="danger">
                      {s.cancelEvent}
                    </Button>
                  </form>
                </details>
              )}
            </article>
          ))}
          {offset > 0 && (
            <Button variant="secondary" onClick={() => page(offset - 25)}>
              {r.previous}
            </Button>
          )}
          {q.data?.length === 25 && (
            <Button variant="secondary" onClick={() => page(offset + 25)}>
              {r.next}
            </Button>
          )}
        </>
      )}
      {dialog}
    </main>
  );
}
