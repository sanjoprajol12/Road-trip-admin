import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { StatusPanel } from '../../components/StatusPanel';
import { t } from '../../i18n/en';
import { apiGet, apiSend, apiUpload } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
import { ConfirmationCancelled, useCsrf, useRecentPassword } from '../auth/RecentPassword';
const s = t.settings.media;
const frame = 'min-w-0 rounded-md border border-line bg-page p-6';
const field = 'mt-1 block min-h-11 w-full rounded-sm border border-ink p-2';
export function Storage() {
  const q = useQuery({
    queryKey: ['storage'],
    queryFn: ({ signal }) =>
      apiGet<components['schemas']['StorageStatus']>('/admin/settings/storage', signal).then((r) => r.data),
  });
  return (
    <section className={frame} aria-labelledby="storage-title">
      <h2 id="storage-title" className="text-lg font-semibold">
        {s.storage}
      </h2>
      {q.isError && <StatusPanel kind="error" error={q.error} />}
      {q.data && (
        <div className="my-4">
          <p role="status">{q.data.available ? s.ready : s.offline}</p>
          <p>
            {s.usage} · {q.data.files} · {(q.data.bytes / 1048576).toFixed(2)} MiB
          </p>
          <p>
            {s.limit} · {q.data.limit / 1048576} MiB · {q.data.formats.join(', ')}
          </p>
        </div>
      )}
      <Button variant="secondary" busy={q.isFetching} onClick={() => void q.refetch()}>
        {s.check}
      </Button>
    </section>
  );
}
type Image = components['schemas']['MediaLibrary']['data'][number];
export function MediaLibrary() {
  const csrf = useCsrf();
  const { run, dialog } = useRecentPassword();
  const client = useQueryClient();
  const [offset, page] = useState(0);
  const [selected, select] = useState<Image>();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<unknown>();
  const q = useQuery({
    queryKey: ['media', offset],
    queryFn: ({ signal }) =>
      apiGet<{ data: Image[] }>('/admin/media?offset=' + offset, signal).then((r) => r.data),
  });
  async function update(action: () => Promise<unknown>) {
    setError(undefined);
    setBusy(true);
    setDone(false);
    try {
      await action();
      await Promise.all(['media', 'storage'].map((k) => client.invalidateQueries({ queryKey: [k] })));
      setDone(true);
    } catch (e) {
      if (!(e instanceof ConfirmationCancelled)) setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-labelledby="media-title" className={frame}>
      <h2 id="media-title" className="text-lg font-semibold">
        {s.title}
      </h2>
      <p className="mt-2 max-w-prose text-muted">{s.hint}</p>
      <form
        className="my-5 grid max-w-xl gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          void update(async () => {
            await apiUpload('/admin/media', new FormData(form), csrf());
            form.reset();
            page(0);
          });
        }}
      >
        <label>
          {s.image}
          <input
            type="file"
            name="image"
            className={field}
            accept="image/png,image/jpeg,image/webp"
            required
          />
        </label>
        <label>
          {s.alt}
          <input className={field} name="alt" maxLength={240} required />
        </label>
        <label>
          {s.credit}
          <input className={field} name="credit" maxLength={150} />
        </label>
        <Button type="submit" busy={busy}>
          {s.upload}
        </Button>
      </form>
      {q.isPending && <StatusPanel kind="loading" message={t.settings.loading} />}
      {error || q.error ? <StatusPanel kind="error" error={error ?? q.error} /> : null}
      <p role="status">{done ? s.done : ''}</p>
      {q.data?.length === 0 && <p>{s.empty}</p>}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {q.data?.map((image) => (
          <li className="min-w-0 rounded-md border border-line p-3 wrap-anywhere" key={image.id}>
            <img
              className="aspect-video w-full rounded-sm object-contain"
              src={'/api/v1/admin/media/' + image.id + '/image'}
              alt={image.alt}
              loading="lazy"
            />
            <p className="mt-2 font-semibold">{image.alt}</p>
            <p>{image.credit}</p>
            <p>
              {image.width} × {image.height} · {Math.ceil(image.bytes / 1024)} KiB
            </p>
            <p className="text-sm text-muted">
              {s.id} · {image.id}
            </p>
            <p>
              {s.uses} · {image.uses}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {image.approved ? (
                <span>{s.approved}</span>
              ) : (
                <Button
                  disabled={busy}
                  variant="secondary"
                  onClick={() =>
                    void update(() =>
                      apiSend('POST', '/admin/media/' + image.id + '/approve', undefined, csrf()),
                    )
                  }
                >
                  {s.approve}
                </Button>
              )}
              <Button disabled={busy || image.uses > 0} variant="danger" onClick={() => select(image)}>
                {s.remove}
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex gap-3">
        {offset > 0 && (
          <Button variant="secondary" onClick={() => page(offset - 30)}>
            {s.previous}
          </Button>
        )}
        {q.data?.length === 30 && (
          <Button variant="secondary" onClick={() => page(offset + 30)}>
            {s.next}
          </Button>
        )}
      </div>
      <Dialog
        open={!!selected}
        title={s.confirm}
        onCancel={() => select(undefined)}
        actions={
          <>
            <Button variant="secondary" onClick={() => select(undefined)}>
              {s.cancel}
            </Button>
            <Button
              variant="dangerFilled"
              onClick={() => {
                if (!selected) return;
                select(undefined);
                void update(() =>
                  run(() => apiSend('DELETE', '/admin/media/' + selected.id, undefined, csrf())),
                );
              }}
            >
              {s.remove}
            </Button>
          </>
        }
      >
        {selected?.alt}
      </Dialog>
      {dialog}
    </section>
  );
}
