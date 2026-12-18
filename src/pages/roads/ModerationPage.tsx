import { useSearchParams } from 'react-router';
import { Experience } from '../../features/roads/Experience';
import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { StatusPanel } from '../../components/StatusPanel';
import { RequirePermission } from '../../features/nav/nav';
import { useCsrf } from '../../features/auth/RecentPassword';
import { roads as s } from '../../i18n/roads';
import { apiGet, apiSend } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
type Report = components['schemas']['RoadReport'];
type Note = components['schemas']['ServiceObservation'];
const notesPath = '/admin/service-observations';
const path = '/admin/road-reports';
export function Component() {
  return (
    <RequirePermission permission="contributions.moderate">
      <Queue />
    </RequirePermission>
  );
}
export function Queue() {
  const [params] = useSearchParams();
  const servicesFirst = params.get('review') === 'services';
  const [offset, page] = useState(0);
  const q = useQuery({
    queryKey: ['moderation', offset],
    queryFn: ({ signal }) =>
      apiGet<{ data: Report[] }>(path + '?offset=' + offset, signal).then((r) => r.data),
    gcTime: 0,
  });
  return (
    <main id="main" className="max-w-4xl px-4 py-10 sm:px-8">
      <h1 className="text-3xl font-semibold">{s.review}</h1>
      {servicesFirst && <ServiceQueue />}
      {q.isPending && <StatusPanel kind="loading" message={s.loading} />}
      {q.isError && <StatusPanel kind="error" error={q.error} onRetry={() => void q.refetch()} />}
      {q.data?.length === 0 && <p className="mt-4">{s.empty}</p>}
      {q.data?.map((r) => (
        <Decision key={r.id + r.updatedAt} report={r} refresh={() => void q.refetch()} />
      ))}
      {offset > 0 && (
        <Button variant="secondary" onClick={() => page(offset - 25)}>
          {s.previous}
        </Button>
      )}
      {q.data?.length === 25 && (
        <Button variant="secondary" onClick={() => page(offset + 25)}>
          {s.next}
        </Button>
      )}
      {!servicesFirst && <ServiceQueue />}
    </main>
  );
}
export function Decision({ report, refresh }: { report: Report; refresh: () => void }) {
  return (
    <article className="my-5 rounded-md border border-line p-5 wrap-anywhere">
      <h2 className="text-xl font-semibold">
        {report.route} · {s.conditions[report.condition]}
      </h2>
      <p>
        {!!report.openFlags && (
          <strong className="block">
            {s.flags} {report.openFlags} · {s.dangerFlags} {report.dangerFlags}{' '}
            {(report.openFlags >= 3 || !!report.dangerFlags) && s.priority}
          </strong>
        )}
        {report.author} · {s.observed} {report.observed}
      </p>
      <p className="my-3 whitespace-pre-line">{report.note}</p>
      <Experience report={report} />
      <DecisionForm report={report} refresh={refresh} />
    </article>
  );
}
function ServiceQueue() {
  const [offset, page] = useState(0);
  const q = useQuery({
    queryKey: ['service-review', offset],
    gcTime: 0,
    queryFn: ({ signal }) =>
      apiGet<{ data: Note[] }>(notesPath + '?offset=' + offset, signal).then((r) => r.data),
  });
  return (
    <section className="mt-8 border-t border-line pt-5">
      <h2 className="text-2xl font-semibold">{s.serviceReview}</h2>
      {q.isLoading && <p role="status">{s.loading}</p>}
      {q.isError && <StatusPanel kind="error" error={q.error} onRetry={() => void q.refetch()} />}
      {q.data?.length === 0 && <p>{s.empty}</p>}
      {q.data?.map((n) => (
        <article key={n.id + n.updatedAt} className="my-5 rounded-md border border-line p-5 wrap-anywhere">
          <h3 className="text-xl font-semibold">{n.serviceName}</h3>
          <p>
            {s.observed} · {n.observed}
          </p>
          {!!n.openFlags && (
            <strong className="block">
              {s.flags} {n.openFlags} · {s.dangerFlags} {n.dangerFlags}{' '}
              {(n.openFlags >= 3 || !!n.dangerFlags) && s.priority}
            </strong>
          )}
          {!n.serviceId && <p>{s.removedService}</p>}
          <p className="my-3 whitespace-pre-line">{n.note}</p>
          <DecisionForm report={n} refresh={() => void q.refetch()} />
        </article>
      ))}
      {offset > 0 && (
        <Button variant="secondary" onClick={() => page(offset - 10)}>
          {s.previous}
        </Button>
      )}
      {q.data?.length === 10 && (
        <Button variant="secondary" onClick={() => page(offset + 10)}>
          {s.next}
        </Button>
      )}
    </section>
  );
}
function DecisionForm({ report, refresh }: { report: Report | Note; refresh: () => void }) {
  const removed = 'serviceId' in report && !report.serviceId;
  const csrf = useCsrf();
  const [choice, set] = useState('');
  const [error, fail] = useState<unknown>();
  const [busy, pending] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    pending(true);
    fail(undefined);
    try {
      const form = new FormData(e.currentTarget);
      await apiSend(
        'POST',
        ('serviceId' in report ? notesPath : path) + '/' + report.id + '/decision',
        {
          ...Object.fromEntries(form),
          ...(form.has('photosReviewed') ? { photosReviewed: true } : {}),
          updatedAt: report.updatedAt,
        },
        csrf(),
      );
      refresh();
    } catch (e) {
      fail(e);
    } finally {
      pending(false);
    }
  }
  return (
    <form className="grid max-w-xl gap-3" onSubmit={submit}>
      <label>
        {s.choose}
        <select
          className="block min-h-11 w-full rounded-sm border p-2"
          required
          name="status"
          value={choice}
          onChange={(e) => set(e.target.value)}
        >
          <option value="">—</option>
          <option disabled={removed} value="published">
            {'serviceId' in report && report.status === 'published' ? s.keepPublished : s.approve}
          </option>
          <option disabled={removed} value="correction">
            {s.correction}
          </option>
          <option value="rejected">{s.reject}</option>
        </select>
      </label>
      {choice === 'published' && 'photos' in report && report.photos?.length > 0 && (
        <label className="flex items-center gap-2">
          <input type="checkbox" required name="photosReviewed" />
          {s.photosReviewed}
        </label>
      )}
      {choice && choice !== 'published' && (
        <label>
          {s.reason}
          <textarea
            className="block w-full rounded-sm border p-2"
            required
            minLength={10}
            maxLength={500}
            name="reason"
          />
        </label>
      )}
      {error !== undefined && <StatusPanel kind="error" error={error} onRetry={refresh} />}
      <Button type="submit" busy={busy}>
        {s.record}
      </Button>
    </form>
  );
}
