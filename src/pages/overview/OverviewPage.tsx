import { MetricValue } from './MetricValue';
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
  media: '/settings/media',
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
    <main id="main" className="overview-page px-4 py-10 sm:px-6 lg:px-8">
      <div className="overview-banner">
        <h1 className="text-[2rem] leading-tight font-semibold">{s.title}</h1>
        {staff && <p className="mt-3 font-semibold">{t.signedInAs(staff.name)}</p>}
      </div>
      {allowed && (
        <>
          {q.isPending ? (
            <StatusPanel kind="loading" message={s.loading} />
          ) : q.isError ? (
            <StatusPanel kind="error" error={q.error} onRetry={() => void q.refetch()} />
          ) : (
            <>
              <div className="my-4 flex flex-wrap items-center justify-between gap-3">
                <p>{keys.length ? s.intro : s.empty}</p>
                <Button variant="secondary" disabled={q.isFetching} onClick={() => void q.refetch()}>
                  {s.refresh}
                </Button>
              </div>
              <div
                aria-live="polite"
                className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))]"
              >
                {keys.map((k) =>
                  ['previous', 'received', 'experiences'].includes(k) ? (
                    <div key={k} className="rounded-md border border-line p-3 sm:p-4">
                      <MetricValue metric={k} value={q.data[k]} />
                    </div>
                  ) : (
                    <Link
                      key={k}
                      to={links[k]}
                      className="rounded-md border border-line p-3 sm:p-4 hover:underline"
                    >
                      <MetricValue metric={k} value={q.data[k]} linked />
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
