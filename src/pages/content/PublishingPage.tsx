import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { StatusPanel } from '../../components/StatusPanel';
import { RequirePermission } from '../../features/nav/nav';
import { canSee } from '../../features/nav/items';
import { useStaffSession } from '../../features/auth/session';
import { useCsrf } from '../../features/auth/RecentPassword';
import { content as s } from '../../i18n/content';
import { roads as r } from '../../i18n/roads';
import { destinations as d } from '../../i18n/destinations';
import { apiGet, apiSend } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
type Article = components['schemas']['Article'];
type Kind = Article['kind'];
const permission = {
  home: 'cms.home.edit',
  notice: 'cms.notices.manage',
  page: 'cms.pages.manage',
  faq: 'cms.faqs.manage',
  blog: 'cms.blog.manage',
  team: 'cms.team.manage',
  guide: 'guides.manage',
  checklist: 'guides.manage',
} as const;
const field = 'mt-1 block min-h-11 w-full rounded-sm border border-ink p-2';
function local(value?: string | null) {
  if (!value) return '';
  const t = new Date(value);
  return new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
export function Component() {
  const staff = useStaffSession().data?.staff;
  const kinds = (Object.keys(permission) as Kind[]).filter((k) => staff && canSee(staff, permission[k]));
  return (
    <RequirePermission permission={Object.values(permission)}>
      {kinds.length > 0 && <Editor kinds={kinds} />}
    </RequirePermission>
  );
}
export function Editor({ kinds }: { kinds: Kind[] }) {
  const staff = useStaffSession().data?.staff;
  const csrf = useCsrf();
  const [active, choose] = useState(kinds[0]!);
  const kind = kinds.includes(active) ? active : kinds[0]!;
  const [offset, page] = useState(0),
    [term, search] = useState('');
  const [edit, select] = useState<Article | null>();
  const [busy, pending] = useState(false),
    [error, fail] = useState<unknown>();
  const path = '/admin/content/' + kind;
  const safety = kind === 'guide' || kind === 'checklist';
  const publish =
    staff &&
    canSee(staff, safety ? 'guides.publish' : kind === 'home' ? 'cms.home.publish' : 'cms.content.publish');
  const q = useQuery({
    queryKey: ['cms', kind, term, offset],
    queryFn: ({ signal }) =>
      apiGet<{ data: Article[] }>(path + '?offset=' + offset + '&q=' + encodeURIComponent(term), signal).then(
        (r) => r.data,
      ),
  });
  async function send(url: string, data: unknown) {
    pending(true);
    fail(undefined);
    try {
      await apiSend('POST', url, data, csrf());
      select(undefined);
      await q.refetch();
    } catch (e) {
      fail(e);
    } finally {
      pending(false);
    }
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.currentTarget));
    const date = (v: FormDataEntryValue | undefined) => (v ? new Date(String(v)).toISOString() : null);
    void send(path, {
      ...v,
      id: edit?.id,
      version: edit?.version,
      source: v.source || null,
      field: v.field || null,
      position: Number(v.position),
      starts: date(v.starts),
      expires: date(v.expires),
    });
  }
  return (
    <main id="main" className="max-w-4xl px-4 py-10 wrap-anywhere sm:px-8">
      <h1 className="mb-6 text-3xl font-semibold">{s.title}</h1>
      {error !== undefined && <StatusPanel kind="error" error={error} />}
      {edit === undefined ? (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <label>
              {s.kind}
              <select
                className={field}
                value={kind}
                onChange={(e) => {
                  choose(e.target.value as Kind);
                  page(0);
                  search('');
                  fail(undefined);
                }}
              >
                {kinds.map((k) => (
                  <option key={k} value={k}>
                    {s.kinds[k]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {d.search}
              <input
                className={field}
                type="search"
                maxLength={120}
                value={term}
                onChange={(e) => {
                  page(0);
                  search(e.target.value);
                }}
              />
            </label>
            <Button onClick={() => select(null)}>{s.new}</Button>
          </div>
          {q.isError && <StatusPanel kind="error" error={q.error} onRetry={() => void q.refetch()} />}
          {q.isPending && <StatusPanel kind="loading" message={r.loading} />}
          {q.data?.length === 0 && <p className="mt-5">{r.empty}</p>}
          {q.data?.map((a) => (
            <article className="my-5 space-y-3 rounded-md border border-line p-5" key={a.id}>
              <h2 className="text-xl font-semibold">
                {a.title} · {s[a.status]}
              </h2>
              <p className="whitespace-pre-line">{a.body}</p>
              <p>{a.source}</p>
              {safety && <p>{a.reviewed ? s.reviewed + ' ' + a.reviewed.slice(0, 10) : s.pending}</p>}
              <div className="flex flex-wrap gap-3">
                <Button variant="secondary" disabled={busy} onClick={() => select(a)}>
                  {d.edit}
                </Button>
                {publish && a.status !== 'published' && (
                  <Button
                    disabled={busy || (safety && !a.reviewed)}
                    onClick={() =>
                      void send(path + '/' + a.id + '/status', { status: 'published', version: a.version })
                    }
                  >
                    {s.publish}
                  </Button>
                )}
                {publish && a.status !== 'archived' && (
                  <Button
                    variant="danger"
                    disabled={busy}
                    onClick={() =>
                      void send(path + '/' + a.id + '/status', { status: 'archived', version: a.version })
                    }
                  >
                    {s.archive}
                  </Button>
                )}
              </div>
            </article>
          ))}
          {offset > 0 && (
            <Button variant="secondary" onClick={() => page(offset - 20)}>
              {r.previous}
            </Button>
          )}
          {q.data?.length === 20 && (
            <Button variant="secondary" onClick={() => page(offset + 20)}>
              {r.next}
            </Button>
          )}
        </>
      ) : (
        <form className="grid gap-4" onSubmit={save}>
          <h2 className="text-xl font-semibold">{s.kinds[kind]}</h2>
          {edit && <p>{s.hint}</p>}
          <label>
            {s.heading}
            <input name="title" required className={field} maxLength={160} defaultValue={edit?.title} />
          </label>
          <label>
            {d.slug}
            <input
              name="slug"
              required
              className={field}
              maxLength={120}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              defaultValue={edit?.slug}
            />
          </label>
          {kind === 'checklist' && <p>{s.check}</p>}
          <label>
            {s.body}
            <textarea
              name="body"
              required
              className={field}
              rows={9}
              minLength={2}
              maxLength={16000}
              defaultValue={edit?.body}
            />
          </label>
          {safety && (
            <label>
              {s.field}
              <select name="field" required className={field} defaultValue={edit?.field ?? ''}>
                <option value="">—</option>
                {Object.entries(s.areas).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            {s.source}
            <input
              name="source"
              required={safety}
              className={field}
              minLength={3}
              maxLength={500}
              defaultValue={edit?.source ?? ''}
            />
          </label>
          <label>
            {s.position}
            <input
              name="position"
              type="number"
              className={field}
              min="0"
              max="9999"
              defaultValue={edit?.position ?? 0}
            />
          </label>
          <label>
            {s.starts}
            <input name="starts" type="datetime-local" className={field} defaultValue={local(edit?.starts)} />
          </label>
          <label>
            {s.expires}
            <input
              name="expires"
              type="datetime-local"
              className={field}
              defaultValue={local(edit?.expires)}
            />
          </label>
          <div className="flex flex-wrap gap-4">
            <Button type="submit" busy={busy}>
              {s.save}
            </Button>
            <Button disabled={busy} variant="secondary" onClick={() => select(undefined)}>
              {d.cancel}
            </Button>
          </div>
        </form>
      )}
    </main>
  );
}
