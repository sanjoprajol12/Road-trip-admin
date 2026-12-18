import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { StatusPanel } from '../../components/StatusPanel';
import { RequirePermission } from '../../features/nav/nav';
import { canSee } from '../../features/nav/items';
import { useStaffSession } from '../../features/auth/session';
import { useCsrf } from '../../features/auth/RecentPassword';
import { travel as s } from '../../i18n/travel';
import { roads as r } from '../../i18n/roads';
import { apiGet, apiSend } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
export function Component() {
  return (
    <RequirePermission permission="places.review">
      <Places />
    </RequirePermission>
  );
}
export function Places() {
  const staff = useStaffSession().data?.staff;
  const csrf = useCsrf();
  const [offset, page] = useState(0);
  const [error, fail] = useState<unknown>(),
    [busy, pending] = useState(false);
  const q = useQuery({
    queryKey: ['places', offset],
    queryFn: ({ signal }) =>
      apiGet<{ data: components['schemas']['Place'][] }>('/admin/places?offset=' + offset, signal).then(
        (r) => r.data,
      ),
  });
  async function decide(id: string, action: string) {
    pending(true);
    fail(undefined);
    try {
      await apiSend('POST', '/admin/places/' + id + '/' + action, undefined, csrf());
      await q.refetch();
    } catch (e) {
      fail(e);
    } finally {
      pending(false);
    }
  }
  return (
    <main id="main" className="max-w-4xl px-4 py-10 sm:px-8">
      <h1 className="text-3xl font-semibold">{s.review}</h1>
      {q.isPending && <StatusPanel kind="loading" message={r.loading} />}
      {error !== undefined || q.isError ? <StatusPanel kind="error" error={error ?? q.error} /> : null}
      {!q.data?.length && q.isSuccess && <p className="mt-4">{r.empty}</p>}
      {q.data?.map((v) => (
        <article className="mt-5 space-y-3 rounded-md border border-line p-5 wrap-anywhere" key={v.id}>
          <h2 className="text-xl font-semibold">{v.name}</h2>
          <p>
            {s.categories[v.category]} · {v.latitude}° N · {v.longitude}° E
          </p>
          <p>{v.description}</p>
          <p>
            {r.source} · {v.source} · {v.confirmed}
          </p>
          <div className="flex flex-wrap gap-3">
            {staff && canSee(staff, 'places.publish') && (
              <Button disabled={busy} onClick={() => void decide(v.id, 'publish')}>
                {r.approve}
              </Button>
            )}
            <Button variant="danger" disabled={busy} onClick={() => void decide(v.id, 'reject')}>
              {r.reject}
            </Button>
          </div>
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
    </main>
  );
}
