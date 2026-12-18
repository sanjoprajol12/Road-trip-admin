import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { StatusPanel } from '../../components/StatusPanel';
import { RequirePermission } from '../../features/nav/nav';
import { canSee } from '../../features/nav/items';
import { useStaffSession } from '../../features/auth/session';
import { useCsrf } from '../../features/auth/RecentPassword';
import { content as s } from '../../i18n/content';
import { roads as r } from '../../i18n/roads';
import { apiGet, apiSend } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
export function Component() {
  return (
    <RequirePermission permission="contact.view">
      <Messages />
    </RequirePermission>
  );
}
export function Messages() {
  const staff = useStaffSession().data?.staff;
  const csrf = useCsrf();
  const [offset, page] = useState(0),
    [filter, show] = useState('new');
  const [error, fail] = useState<unknown>();
  const q = useQuery({
    queryKey: ['contact', filter, offset],
    queryFn: ({ signal }) =>
      apiGet<components['schemas']['ContactInbox']>(
        '/admin/contact?status=' + filter + '&offset=' + offset,
        signal,
      ).then((r) => r.data),
    gcTime: 0,
  });
  const options = Object.entries(s.states).map(([k, v]) => (
    <option key={k} value={k}>
      {v}
    </option>
  ));
  return (
    <main id="main" className="max-w-4xl px-4 py-10 wrap-anywhere sm:px-8">
      <h1 className="mb-5 text-3xl font-semibold">{s.inbox}</h1>
      <label>
        {s.status}
        <select
          className="ml-3 min-h-11 rounded-sm border p-2"
          value={filter}
          onChange={(e) => {
            show(e.target.value);
            page(0);
          }}
        >
          {options}
        </select>
      </label>
      {error !== undefined || q.isError ? <StatusPanel kind="error" error={error ?? q.error} /> : null}
      {q.data?.length === 0 && <p className="mt-4">{r.empty}</p>}
      {q.data?.map((v) => (
        <article key={v.id} className="my-5 space-y-3 rounded-md border border-line p-5">
          <h2 className="font-semibold">
            {v.email} · {new Date(v.createdAt).toLocaleString()}
          </h2>
          <p className="whitespace-pre-line">{v.message}</p>
          {staff && canSee(staff, 'contact.manage') && (
            <form
              className="flex flex-wrap gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                fail(undefined);
                void apiSend(
                  'PUT',
                  '/admin/contact/' + v.id,
                  Object.fromEntries(new FormData(e.currentTarget)),
                  csrf(),
                )
                  .then(() => q.refetch())
                  .catch(fail);
              }}
            >
              <label>
                {s.status}
                <select className="ml-3 min-h-11 rounded-sm border p-2" name="status" defaultValue={v.status}>
                  {options}
                </select>
              </label>
              <Button type="submit">{s.saveStatus}</Button>
            </form>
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
    </main>
  );
}
