import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { StatusPanel } from '../../components/StatusPanel';
import { Dialog } from '../../components/Dialog';
import { RequirePermission } from '../../features/nav/nav';
import { useCsrf } from '../../features/auth/RecentPassword';
import { PlacePicker } from '../../features/roads/PlacePicker';
import { roads as s } from '../../i18n/roads';
import { destinations as d } from '../../i18n/destinations';
import { apiGet, apiSend } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
type Point = components['schemas']['ServicePoint'];
const field = 'mt-1 block min-h-11 w-full rounded-sm border border-ink p-2';
export function Component() {
  return (
    <RequirePermission permission="content.services.manage">
      <Services />
    </RequirePermission>
  );
}
export function Services() {
  const csrf = useCsrf();
  const [id, pick] = useState('');
  const [selected, select] = useState<Point>();
  const [error, fail] = useState<unknown>();
  const [busy, pending] = useState(false);
  const q = useQuery({
    queryKey: ['services', id],
    queryFn: ({ signal }) =>
      apiGet<{ data: Point[] }>('/destinations/' + id + '/services', signal).then((r) => r.data),
    enabled: !!id,
  });
  async function update(e?: FormEvent<HTMLFormElement>) {
    e?.preventDefault();
    fail(undefined);
    pending(true);
    const form = e?.currentTarget;
    try {
      if (form) {
        const data = Object.fromEntries(new FormData(form));
        await apiSend(
          'POST',
          '/admin/services',
          { ...data, destinationId: id, latitude: Number(data.latitude), longitude: Number(data.longitude) },
          csrf(),
        );
        form.reset();
      } else if (selected) {
        select(undefined);
        await apiSend('DELETE', '/admin/services/' + selected.id, undefined, csrf());
      }
      await q.refetch();
    } catch (e) {
      fail(e);
    } finally {
      pending(false);
    }
  }
  return (
    <main id="main" className="grid max-w-3xl gap-5 px-4 py-10 sm:px-8">
      <h1 className="text-3xl font-semibold">{s.services}</h1>
      <PlacePicker label={d.title} name="destinationId" onChange={pick} />
      {error !== undefined || q.isError ? <StatusPanel kind="error" error={error ?? q.error} /> : null}
      {id && (
        <>
          {q.data?.map((p) => (
            <article
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3"
            >
              <h2 className="font-semibold">
                {p.name} · {s.serviceKinds[p.kind]}
              </h2>
              <Button variant="danger" onClick={() => select(p)}>
                {s.deleteService}
              </Button>
            </article>
          ))}
          <form key={id} className="grid gap-4" onSubmit={(e) => void update(e)}>
            <label>
              {s.name}
              <input className={field} name="name" required maxLength={120} />
            </label>
            <label>
              {s.service}
              <select name="kind" className={field}>
                {Object.entries(s.serviceKinds).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {d.latitude}
              <input
                name="latitude"
                className={field}
                type="number"
                min="26.3"
                max="30.5"
                step="any"
                required
              />
            </label>
            <label>
              {d.longitude}
              <input
                name="longitude"
                className={field}
                type="number"
                min="80"
                max="88.3"
                step="any"
                required
              />
            </label>
            <label>
              {d.source}
              <input name="source" className={field} required minLength={3} maxLength={400} />
            </label>
            <label>
              {d.confirmed}
              <input
                name="confirmed"
                className={field}
                type="date"
                required
                max={new Date().toISOString().slice(0, 10)}
              />
            </label>
            <Button type="submit" busy={busy}>
              {s.saveService}
            </Button>
          </form>
        </>
      )}
      <Dialog
        title={s.deleteService}
        open={!!selected}
        onCancel={() => select(undefined)}
        actions={
          <>
            <Button variant="secondary" onClick={() => select(undefined)}>
              {d.cancel}
            </Button>
            <Button variant="dangerFilled" onClick={() => void update()}>
              {s.deleteService}
            </Button>
          </>
        }
      >
        {selected?.name}
      </Dialog>
    </main>
  );
}
