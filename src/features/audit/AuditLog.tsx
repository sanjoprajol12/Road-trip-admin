import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Button } from '../../components/Button';
import { ErrorSummary } from '../../components/ErrorSummary';
import { Field } from '../../components/Field';
import { Pagination } from '../../components/Pagination';
import { StatusPanel } from '../../components/StatusPanel';
import { t } from '../../i18n/en';
import {
  AUDIT_FILTERS,
  auditQueryFrom,
  auditSearch,
  detailLines,
  hasFilters,
  nepalTime,
  PER_PAGE,
  useAuditLog,
  type AuditEntry,
  type AuditFilter,
  type AuditQuery,
} from './api';

// Audit log screen (S1.3b-P1, master plan §6.2): filters and page in the URL, Nepal time in <time>, entry
// data as plain text, every data state of DESIGN_SYSTEM §8. Read-only: the log cannot be changed here or in
// the API. The actor is shown by id (owner decision, 2026-11-30); the id links to that actor's entries.

const cell = 'flex gap-3 py-1 md:table-cell md:px-3 md:py-3 md:align-top';
const cellLabel = 'w-24 shrink-0 font-semibold text-muted md:hidden';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function AuditLog() {
  const [params] = useSearchParams();
  const query = auditQueryFrom(params);
  const log = useAuditLog(query);

  return (
    <main id="main" className="max-w-[78rem] px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-[2rem] leading-tight font-semibold">{t.audit.title}</h1>
      <p className="mt-2 max-w-[68ch] text-muted">{t.audit.intro}</p>
      {/* Keyed by the URL, so the fields follow it (back button, actor links, Clear filters). */}
      <Filters key={params.toString()} query={query} />
      <div className="mt-6">
        <Results query={query} log={log} />
      </div>
    </main>
  );
}

function Results({ query, log }: { query: AuditQuery; log: ReturnType<typeof useAuditLog> }) {
  if (log.isPending) return <StatusPanel kind="loading" message={t.audit.loading} />;
  if (log.isError) return <StatusPanel kind="error" error={log.error} onRetry={() => log.refetch()} />;
  const { data, meta } = log.data;
  if (!data.length) {
    if (meta.total > 0)
      return (
        <StatusPanel kind="notice" title={t.audit.pastEndTitle}>
          <Link to={auditSearch({ ...query, page: 1 }) || '?'} className="text-crimson-deep underline">
            {t.audit.firstPage}
          </Link>
        </StatusPanel>
      );
    if (hasFilters(query))
      return (
        <StatusPanel kind="notice" title={t.audit.filteredTitle}>
          <p>{t.audit.filtered}</p>
          <Link to="?" className="mt-2 inline-block font-semibold text-crimson-deep underline">
            {t.audit.clear}
          </Link>
        </StatusPanel>
      );
    return (
      <StatusPanel kind="notice" title={t.audit.emptyTitle}>
        {t.audit.empty}
      </StatusPanel>
    );
  }
  return (
    <>
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full border-collapse bg-page text-left" aria-busy={log.isFetching || undefined}>
          <caption className="sr-only">{t.audit.title}</caption>
          <thead className="hidden md:table-header-group">
            <tr className="border-b border-line-strong">
              {[t.audit.time, t.audit.action, t.audit.subject, t.audit.actor, t.audit.details].map((h) => (
                <th key={h} scope="col" className="sticky top-0 bg-page px-3 py-3 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((e) => (
              <Row key={e.id} entry={e} query={query} />
            ))}
          </tbody>
        </table>
      </div>
      <Pagination
        page={meta.page}
        perPage={PER_PAGE}
        total={meta.total}
        hrefFor={(page) => auditSearch({ ...query, page }) || '?'}
      />
    </>
  );
}

function Row({ entry: e, query }: { entry: AuditEntry; query: AuditQuery }) {
  const lines = detailLines(e.data);
  return (
    <tr className="block border-b border-line px-4 py-3 md:table-row md:px-0 md:py-0">
      <td className={cell}>
        <span className={cellLabel}>{t.audit.time}</span>
        <time dateTime={e.occurredAt} className="whitespace-nowrap">
          {nepalTime(e.occurredAt)}
        </time>
      </td>
      <th scope="row" className={`${cell} text-left font-semibold`}>
        <span className={`${cellLabel} font-semibold`}>{t.audit.action}</span>
        <span className="break-all">{e.action}</span>
      </th>
      <td className={cell}>
        <span className={cellLabel}>{t.audit.subject}</span>
        {e.subjectType ? (
          <span className="min-w-0">
            <span className="block">{e.subjectType}</span>
            {e.subjectId && <span className="block text-sm break-all text-muted">{e.subjectId}</span>}
          </span>
        ) : (
          t.audit.none
        )}
      </td>
      <td className={cell}>
        <span className={cellLabel}>{t.audit.actor}</span>
        <span className="min-w-0">
          <span className="block">{t.audit.actorType(e.actorType)}</span>
          {e.actorId && (
            <Link
              to={auditSearch({ actorId: e.actorId, page: 1 }) || '?'}
              aria-label={t.audit.filterActor(e.actorId)}
              aria-current={query.actorId === e.actorId ? 'true' : undefined}
              className="block text-sm break-all text-crimson-deep underline underline-offset-4 hover:text-ink"
            >
              {e.actorId}
            </Link>
          )}
        </span>
      </td>
      <td className={cell}>
        <span className={cellLabel}>{t.audit.details}</span>
        {lines.length ? (
          <ul className="min-w-0 text-sm">
            {lines.map((l, i) => (
              <li key={i} className="break-words">
                {l}
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-sm text-muted">{t.audit.noDetails}</span>
        )}
      </td>
    </tr>
  );
}

const FIELDS: { name: AuditFilter; label: string; hint?: string }[] = [
  { name: 'action', label: t.audit.action, hint: t.audit.actionHint },
  { name: 'subjectType', label: t.audit.subjectType, hint: t.audit.subjectTypeHint },
  { name: 'subjectId', label: t.audit.subjectId },
  { name: 'actorId', label: t.audit.actorId, hint: t.audit.actorIdHint },
];

function Filters({ query }: { query: AuditQuery }) {
  const navigate = useNavigate();
  const [values, setValues] = useState<Partial<Record<AuditFilter, string>>>(() =>
    Object.fromEntries(AUDIT_FILTERS.map((f) => [f, query[f] ?? ''])),
  );
  const [error, setError] = useState<string>();
  const [attempt, setAttempt] = useState(0);

  function apply(ev: FormEvent) {
    ev.preventDefault();
    const actor = values.actorId?.trim();
    if (actor && !UUID.test(actor)) {
      setError(t.audit.actorIdInvalid);
      return setAttempt((n) => n + 1);
    }
    setError(undefined);
    const next: AuditQuery = { page: 1 };
    for (const f of AUDIT_FILTERS) if (values[f]?.trim()) next[f] = values[f]!.trim();
    navigate(auditSearch(next) || '?');
  }

  return (
    <form
      onSubmit={apply}
      noValidate
      aria-label={t.audit.filters}
      className="mt-6 flex flex-col gap-4 rounded-md border border-line bg-page p-4"
    >
      <ErrorSummary attempt={attempt} errors={error ? [{ field: 'audit-actorId', message: error }] : []} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FIELDS.map(({ name, label, hint }) => (
          <Field
            key={name}
            id={`audit-${name}`}
            label={label}
            hint={hint}
            error={name === 'actorId' ? error : undefined}
            value={values[name] ?? ''}
            onChange={(e) => {
              setValues((v) => ({ ...v, [name]: e.target.value }));
              if (name === 'actorId' && (!e.target.value.trim() || UUID.test(e.target.value.trim())))
                setError(undefined);
            }}
            maxLength={name === 'action' ? 80 : name === 'subjectType' ? 40 : 80}
            autoComplete="off"
            spellCheck={false}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit">{t.audit.apply}</Button>
        {hasFilters(query) && (
          <Link
            to="?"
            className="inline-flex min-h-11 items-center justify-center rounded-sm border border-ink px-4 font-semibold text-ink hover:bg-surface-subtle"
          >
            {t.audit.clear}
          </Link>
        )}
      </div>
    </form>
  );
}
