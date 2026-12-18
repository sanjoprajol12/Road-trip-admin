import { Ranking } from '../../features/roads/Ranking';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { StatusPanel } from '../../components/StatusPanel';
import { RequirePermission } from '../../features/nav/nav';
import { RouteEditor } from '../../features/roads/RouteEditor';
import { roads as s } from '../../i18n/roads';
import { destinations as d } from '../../i18n/destinations';
import { apiGet } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
export function Component() {
  return (
    <RequirePermission permission="content.routes.manage">
      <Directory />
    </RequirePermission>
  );
}
export function Directory() {
  const [offset, page] = useState(0);
  const [selected, edit] = useState<string>();
  const [saved, done] = useState(false);
  const q = useQuery({
    queryKey: ['roads', offset],
    queryFn: ({ signal }) =>
      apiGet<{ data: components['schemas']['RoadSummary'][] }>('/admin/routes?offset=' + offset, signal).then(
        (r) => r.data,
      ),
  });
  const road = useQuery({
    queryKey: ['road', selected],
    queryFn: ({ signal }) =>
      apiGet<{ data: components['schemas']['RoadDetail'] }>('/admin/routes/' + selected, signal).then(
        (r) => r.data,
      ),
    enabled: !!selected,
    gcTime: 0,
    staleTime: 0,
  });
  function close(saved: boolean) {
    edit(undefined);
    done(saved);
    if (saved) void q.refetch();
  }
  return (
    <main id="main" className="max-w-5xl px-4 py-10 sm:px-8">
      <h1 className="mb-5 text-3xl font-semibold">{s.title}</h1>
      {selected === undefined ? (
        <>
          <Ranking />
          <Button onClick={() => edit('')}>{s.new}</Button>
          <p role="status">{saved ? s.updated : ''}</p>
          {q.isPending && <StatusPanel kind="loading" message={s.loading} />}
          {q.isError && <StatusPanel kind="error" error={q.error} onRetry={() => void q.refetch()} />}
          {q.data?.length === 0 && <p className="mt-4">{s.empty}</p>}
          {q.data?.map((r) => (
            <article
              key={r.id}
              className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line py-4 wrap-anywhere"
            >
              <div>
                <h2 className="text-lg font-semibold">{r.name}</h2>
                <p>
                  {r.km} km · {s.levels[r.difficulty]} · {r.published ? s.published : s.draft}
                </p>
              </div>
              <Button variant="secondary" onClick={() => edit(r.slug)}>
                {d.edit}
              </Button>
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
      ) : selected === '' || road.data ? (
        <RouteEditor road={road.data} close={close} />
      ) : road.isError ? (
        <>
          <StatusPanel kind="error" error={road.error} />
          <Button onClick={() => close(false)}>{d.cancel}</Button>
        </>
      ) : (
        <StatusPanel kind="loading" message={s.loading} />
      )}
    </main>
  );
}
