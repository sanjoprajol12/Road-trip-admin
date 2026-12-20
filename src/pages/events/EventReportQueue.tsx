import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { StatusPanel } from '../../components/StatusPanel';
import { useCsrf } from '../../features/auth/RecentPassword';
import { apiGet, apiSend } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
import { travel as s } from '../../i18n/travel';
import { roads as r } from '../../i18n/roads';

type Report = components['schemas']['EventReviewReport'];
const path = '/admin/event-reports';

export function EventReportQueue() {
  const [offset, setOffset] = useState(0);
  const [saved, setSaved] = useState(false);
  const confirmation = useRef<HTMLParagraphElement>(null);
  const q = useQuery({
    queryKey: ['event-report-queue', offset],
    queryFn: ({ signal }) =>
      apiGet<{ data: Report[] }>(path + '?offset=' + offset, signal).then((result) => result.data),
    gcTime: 0,
  });
  return (
    <section className="mt-5 space-y-4" aria-label={s.reportTitle}>
      <p role="status" tabIndex={-1} ref={confirmation}>
        {saved ? s.reportSaved : ''}
      </p>
      {q.isPending && <StatusPanel kind="loading" message={r.loading} />}
      {q.isError && <StatusPanel kind="error" error={q.error} onRetry={() => void q.refetch()} />}
      {q.data?.length === 0 && <p>{s.reportEmpty}</p>}
      {q.data?.map((report) => (
        <Decision
          key={report.id}
          report={report}
          reload={async () => {
            setSaved(true);
            await q.refetch();
            confirmation.current?.focus();
          }}
        />
      ))}
      {offset > 0 && (
        <Button variant="secondary" onClick={() => setOffset(offset - 25)}>
          {r.previous}
        </Button>
      )}
      {q.data?.length === 25 && (
        <Button variant="secondary" onClick={() => setOffset(offset + 25)}>
          {r.next}
        </Button>
      )}
    </section>
  );
}

function Decision({ report, reload }: { report: Report; reload: () => Promise<void> }) {
  const csrf = useCsrf();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  return (
    <article className="space-y-3 rounded-md border border-line p-4 wrap-anywhere">
      <h2 className="text-xl font-semibold">{report.event}</h2>
      <p>
        {report.author} · {new Date(report.updatedAt).toLocaleString()} {report.private && ' · ' + s.private}
      </p>
      <p className="whitespace-pre-line">{report.note}</p>
      <form
        className="grid max-w-xl gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const reason = String(new FormData(event.currentTarget).get('reason'));
          setBusy(true);
          setError(undefined);
          try {
            await apiSend(
              'POST',
              path + '/' + report.id + '/decision',
              { status, reason, revision: report.revision },
              csrf(),
            );
            await reload();
          } catch (failure) {
            setError(failure);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          {s.reportDecision}
          <select
            className="mt-1 block w-full rounded-sm border border-line p-2"
            required
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">{s.reportChoose}</option>
            <option value="published">{r.approve}</option>
            <option value="rejected">{s.reportReject}</option>
          </select>
        </label>
        <label>
          {s.reportReason}
          <textarea
            name="reason"
            className="mt-1 block w-full rounded-sm border border-line p-2"
            maxLength={500}
            required={status === 'rejected'}
            minLength={status === 'rejected' ? 10 : 0}
          />
        </label>
        {error !== undefined && <StatusPanel kind="error" error={error} />}
        <Button type="submit" busy={busy}>
          {s.reportSubmit}
        </Button>
      </form>
    </article>
  );
}
