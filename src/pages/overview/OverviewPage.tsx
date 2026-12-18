import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Button } from '../../components/Button';
import { StatusPanel } from '../../components/StatusPanel';
import { useStaffSession } from '../../features/auth/session';
import { canSee } from '../../features/nav/items';
import { apiGet } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
import { t } from '../../i18n/en';

const links = {
  reports: '/road-reports',
  serviceNotes: '/road-reports?review=services',
  flagged: '/road-reports',
  received: '/road-reports',
  previous: '/road-reports',
  experiences: '/road-reports',
  claims: '/verification',
  places: '/places',
  media: '/settings',
  messages: '/contact',
};
type Metric = keyof typeof links;
const s = t.overview;
export function Component() {
  const staff = useStaffSession().data?.staff;
  const allowed = !!staff && canSee(staff, 'overview.view');
  const q = useQuery({
    queryKey: ['overview', staff?.id, staff?.permissions, staff?.isAdmin],
    enabled: allowed,
    gcTime: 0,
    retry: false,
    queryFn: ({ signal }) =>
      apiGet<{ data: components['schemas']['StaffOverview'] }>('/admin/overview', signal).then((r) => r.data),
  });
  const keys = (Object.keys(links) as Metric[]).filter((k) => q.data?.[k] !== undefined);
  return (
    <main id="main" className="max-w-[78rem] px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-[2rem] leading-tight font-semibold">{s.title}</h1>
      {staff && <p className="mt-3 font-semibold">{t.signedInAs(staff.name)}</p>}
      {allowed && (
        <>
          {q.isPending ? (
            <StatusPanel kind="loading" message={s.loading} />
          ) : q.isError ? (
            <StatusPanel kind="error" error={q.error} onRetry={() => void q.refetch()} />
          ) : (
            <>
              <div className="my-6 flex flex-wrap items-center justify-between gap-3">
                <p>{keys.length ? s.intro : s.empty}</p>
                <Button variant="secondary" disabled={q.isFetching} onClick={() => void q.refetch()}>
                  {s.refresh}
                </Button>
              </div>
              <div aria-live="polite" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {keys.map((k) =>
                  ['previous', 'received', 'experiences'].includes(k) ? (
                    <div key={k} className="rounded-md border border-line p-5">
                      <span className="block text-3xl font-bold tabular-nums">{q.data[k]}</span>
                      {s.metrics[k]}
                    </div>
                  ) : (
                    <Link key={k} to={links[k]} className="rounded-md border border-line p-5 hover:underline">
                      <span className="block text-3xl font-bold tabular-nums">{q.data[k]}</span>
                      {s.metrics[k]}
                    </Link>
                  ),
                )}
              </div>
            </>
          )}
        </>
      )}
    </main>
  );
}
