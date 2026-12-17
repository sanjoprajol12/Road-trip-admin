import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { StatusPanel } from '../../components/StatusPanel';
import { ConfirmationCancelled, useCsrf, useRecentPassword } from '../../features/auth/RecentPassword';
import { RequirePermission } from '../../features/nav/nav';
import { DestinationEditor } from '../../features/destinations/DestinationEditor';
import { destinations as s } from '../../i18n/destinations';
import { apiGet, apiSend } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
type Item = components['schemas']['Destination'];
export function Component() {
  return (
    <RequirePermission permission="content.destinations.manage">
      <Directory />
    </RequirePermission>
  );
}
export function Directory() {
  const [edit, select] = useState<Item | null>();
  const [remove, confirm] = useState<Item>();
  const [error, fail] = useState<unknown>();
  const [message, notify] = useState('');
  const [offset, page] = useState(0);
  const [term, search] = useState('');
  const csrf = useCsrf();
  const { run, dialog } = useRecentPassword();
  const q = useQuery({
    queryKey: ['destinations', offset, term],
    queryFn: ({ signal }) =>
      apiGet<{ data: Item[] }>(
        '/admin/destinations?offset=' + offset + '&q=' + encodeURIComponent(term),
        signal,
      ).then((r) => r.data),
  });
  async function erase() {
    if (!remove) return;
    confirm(undefined);
    fail(undefined);
    notify('');
    try {
      await run(() => apiSend('DELETE', '/admin/destinations/' + remove.id, undefined, csrf()));
      notify(s.deleted);
      await q.refetch();
    } catch (e) {
      if (!(e instanceof ConfirmationCancelled)) fail(e);
    }
  }
  return (
    <main id="main" className="max-w-5xl px-4 py-10 sm:px-8">
      <h1 className="text-3xl font-semibold">{s.title}</h1>
      {edit !== undefined ? (
        <DestinationEditor
          value={edit}
          close={(saved) => {
            select(undefined);
            notify(saved ? s.saved : '');
            if (saved) void q.refetch();
          }}
        />
      ) : (
        <>
          <form
            className="my-6 flex flex-wrap items-end gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              page(0);
              search(String(new FormData(e.currentTarget).get('q') ?? ''));
            }}
          >
            <label className="min-w-0 flex-auto">
              {s.search}
              <input
                className="mt-1 block min-h-11 w-full rounded-sm border px-3"
                type="search"
                name="q"
                maxLength={100}
                defaultValue={term}
              />
            </label>
            <Button type="submit" variant="secondary">
              {s.search}
            </Button>
            <Button onClick={() => select(null)}>{s.add}</Button>
          </form>
          <p role="status">{message}</p>
          {q.isPending && <StatusPanel kind="loading" message={s.loading} />}
          {error !== undefined || q.isError ? (
            <StatusPanel
              kind="error"
              error={error ?? q.error}
              onRetry={() => {
                fail(undefined);
                void q.refetch();
              }}
            />
          ) : null}
          {q.data?.length === 0 && <p>{s.empty}</p>}
          {q.data?.map((d) => (
            <article
              key={d.id}
              className="flex flex-wrap items-center justify-between gap-4 border-t border-line py-4"
            >
              <div className="min-w-0 wrap-anywhere">
                <h2 className="text-lg font-semibold">{d.name}</h2>
                <p>
                  {d.district} · {d.province} · {d.published ? s.published : s.draft}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => select(d)}>
                  {s.edit}
                </Button>
                {!d.published && (
                  <Button variant="danger" onClick={() => confirm(d)}>
                    {s.remove}
                  </Button>
                )}
              </div>
            </article>
          ))}
          {offset > 0 && (
            <Button variant="secondary" onClick={() => page(offset - 20)}>
              {s.previous}
            </Button>
          )}
          {q.data?.length === 20 && (
            <Button variant="secondary" onClick={() => page(offset + 20)}>
              {s.next}
            </Button>
          )}
        </>
      )}
      <Dialog
        open={!!remove}
        title={s.confirm}
        onCancel={() => confirm(undefined)}
        actions={
          <>
            <Button variant="secondary" onClick={() => confirm(undefined)}>
              {s.cancel}
            </Button>
            <Button variant="dangerFilled" onClick={() => void erase()}>
              {s.remove}
            </Button>
          </>
        }
      >
        {remove?.name}
      </Dialog>
      {dialog}
    </main>
  );
}
