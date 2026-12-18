import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Button } from '../../components/Button';
import { Pagination } from '../../components/Pagination';
import { StatusPanel } from '../../components/StatusPanel';
import { t } from '../../i18n/en';
import { useStaffSession } from '../auth/session';
import { canSee } from '../nav/items';
import {
  nepalDate,
  PER_PAGE,
  RIDER_STATUSES,
  ridersQueryFrom,
  ridersSearch,
  useRiders,
  type Rider,
  type RiderAction,
  type RidersQuery,
} from './api';
import { ActionDialog, RowActions, type Allowed } from './RiderActions';

// Riders list (S1.3b-P2, master plan §6.2): status filter and page in the URL, every data state of
// DESIGN_SYSTEM §8. Row actions (S1.3b-P3): suspend, reinstate and sign out everywhere, each shown only with
// its permission (the API checks it again); results are announced in the status line (F7). The email column
// appears only for staff holding users.emails.view; the API leaves emails out for everyone else (RK-08), so
// this only decides what to explain.

const cell = 'flex gap-3 py-1 md:table-cell md:px-3 md:py-3 md:align-top';
const cellLabel = 'w-32 shrink-0 font-semibold text-muted md:hidden';

export function RidersList() {
  const [params] = useSearchParams();
  const query = ridersQueryFrom(params);
  const riders = useRiders(query);
  const staff = useStaffSession().data?.staff;
  const showEmail = !!staff && canSee(staff, 'users.emails.view');
  const allowed: Allowed = {
    suspend: !!staff && canSee(staff, 'users.suspend'),
    reinstate: !!staff && canSee(staff, 'users.activate'),
    signOut: !!staff && canSee(staff, 'users.sessions.revoke'),
  };
  const [target, setTarget] = useState<{ rider: Rider; action: RiderAction } | null>(null);
  const [status, setStatus] = useState('');

  return (
    <main id="main" className="max-w-[78rem] px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-[2rem] leading-tight font-semibold">{t.riders.title}</h1>
      <p className="mt-2 max-w-[68ch] text-muted">{t.riders.intro}</p>
      <StatusFilter key={params.toString()} query={query} />
      {!showEmail && <p className="mt-4 max-w-[68ch] text-sm text-muted">{t.riders.emailsHidden}</p>}
      <p role="status" className="mt-4 font-semibold text-success">
        {status}
      </p>
      <div className="mt-2">
        <Results
          query={query}
          riders={riders}
          showEmail={showEmail}
          allowed={allowed}
          onAction={(rider, action) => {
            setStatus('');
            setTarget({ rider, action });
          }}
        />
      </div>
      <ActionDialog
        target={target}
        onClose={() => setTarget(null)}
        onDone={(message) => {
          setTarget(null);
          setStatus(message);
        }}
      />
    </main>
  );
}

function Results({
  query,
  riders,
  showEmail,
  allowed,
  onAction,
}: {
  query: RidersQuery;
  riders: ReturnType<typeof useRiders>;
  showEmail: boolean;
  allowed: Allowed;
  onAction: (rider: Rider, action: RiderAction) => void;
}) {
  const showActions = allowed.suspend || allowed.reinstate || allowed.signOut;
  if (riders.isPending) return <StatusPanel kind="loading" message={t.riders.loading} />;
  if (riders.isError)
    return <StatusPanel kind="error" error={riders.error} onRetry={() => riders.refetch()} />;
  const { data, meta } = riders.data;
  if (!data.length) {
    if (meta.total > 0)
      return (
        <StatusPanel kind="notice" title={t.riders.pastEndTitle}>
          <Link to={ridersSearch({ ...query, page: 1 }) || '?'} className="text-crimson-deep underline">
            {t.riders.firstPage}
          </Link>
        </StatusPanel>
      );
    if (query.status)
      return (
        <StatusPanel kind="notice" title={t.riders.filteredTitle(t.riders.statuses[query.status]!)}>
          <p>{t.riders.filtered}</p>
          <Link to="?" className="mt-2 inline-block font-semibold text-crimson-deep underline">
            {t.riders.clear}
          </Link>
        </StatusPanel>
      );
    return (
      <StatusPanel kind="notice" title={t.riders.emptyTitle}>
        {t.riders.empty}
      </StatusPanel>
    );
  }
  const headers = [
    t.riders.rider,
    ...(showEmail ? [t.riders.email] : []),
    t.riders.confirmed,
    t.riders.status,
    t.riders.joined,
    ...(showActions ? [t.riders.actions] : []),
  ];
  return (
    <>
      <div className="min-w-0 overflow-x-auto">
        <table
          className="w-full border-collapse bg-page text-left"
          aria-busy={riders.isFetching || undefined}
        >
          <caption className="sr-only">{t.riders.title}</caption>
          <thead className="hidden md:table-header-group">
            <tr className="border-b border-line-strong">
              {headers.map((h) => (
                <th key={h} scope="col" className="sticky top-0 bg-page px-3 py-3 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((r) => (
              <Row
                key={r.id}
                rider={r}
                showEmail={showEmail}
                actions={
                  showActions ? (
                    <RowActions rider={r} allowed={allowed} onAction={(action) => onAction(r, action)} />
                  ) : null
                }
              />
            ))}
          </tbody>
        </table>
      </div>
      <Pagination
        page={meta.page}
        perPage={PER_PAGE}
        total={meta.total}
        hrefFor={(page) => ridersSearch({ ...query, page }) || '?'}
      />
    </>
  );
}

function Row({ rider: r, showEmail, actions }: { rider: Rider; showEmail: boolean; actions: ReactNode }) {
  return (
    <tr className="block border-b border-line px-4 py-3 md:table-row md:px-0 md:py-0">
      <th scope="row" className={`${cell} text-left font-normal`}>
        <span className={cellLabel}>{t.riders.rider}</span>
        <span className="min-w-0">
          <span className="block font-semibold break-words">{r.displayName}</span>
          <span className="block text-sm text-muted">
            {r.username ? t.riders.username(r.username) : t.riders.noUsername}
          </span>
        </span>
      </th>
      {showEmail && (
        <td className={cell}>
          <span className={cellLabel}>{t.riders.email}</span>
          <span className="break-all">{r.email ?? '—'}</span>
        </td>
      )}
      <td className={cell}>
        <span className={cellLabel}>{t.riders.confirmed}</span>
        {r.emailVerified ? t.riders.yes : t.riders.no}
      </td>
      <td className={cell}>
        <span className={cellLabel}>{t.riders.status}</span>
        <span className="min-w-0">
          <span
            className={`inline-block rounded-full border px-2 text-sm font-semibold ${
              r.status === 'active' ? 'border-success text-success' : 'border-danger text-danger'
            }`}
          >
            {t.riders.statuses[r.status]}
          </span>
          {r.statusReason && (
            <span className="mt-1 block text-sm break-words text-muted">
              {t.riders.reason(r.statusReason)}
            </span>
          )}
        </span>
      </td>
      <td className={cell}>
        <span className={cellLabel}>{t.riders.joined}</span>
        <time dateTime={r.createdAt} className="whitespace-nowrap">
          {nepalDate(r.createdAt)}
        </time>
      </td>
      {actions && (
        <td className={cell}>
          <span className={cellLabel}>{t.riders.actions}</span>
          {actions}
        </td>
      )}
    </tr>
  );
}

function StatusFilter({ query }: { query: RidersQuery }) {
  const navigate = useNavigate();
  const [status, setStatus] = useState<string>(query.status ?? '');

  function apply(ev: FormEvent) {
    ev.preventDefault();
    navigate(ridersSearch({ page: 1, ...(status && { status: status as RidersQuery['status'] }) }) || '?');
  }

  return (
    <form
      onSubmit={apply}
      aria-label={t.riders.filters}
      className="mt-6 flex flex-wrap items-end gap-3 rounded-md border border-line bg-page p-4"
    >
      <div className="flex flex-col gap-1">
        <label htmlFor="riders-status" className="font-semibold">
          {t.riders.status}
        </label>
        <select
          id="riders-status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="min-h-11 rounded-sm border border-line-strong bg-page px-3 text-base"
        >
          <option value="">{t.riders.allStatuses}</option>
          {RIDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t.riders.statuses[s]}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit">{t.riders.show}</Button>
      {query.status && (
        <Link
          to="?"
          className="inline-flex min-h-11 items-center justify-center rounded-sm border border-ink px-4 font-semibold text-ink hover:bg-surface-subtle"
        >
          {t.riders.clear}
        </Link>
      )}
    </form>
  );
}
