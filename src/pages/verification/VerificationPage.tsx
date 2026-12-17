import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { StatusPanel } from '../../components/StatusPanel';
import { RequirePermission } from '../../features/nav/nav';
import { canSee } from '../../features/nav/items';
import { useStaffSession } from '../../features/auth/session';
import { useCsrf } from '../../features/auth/RecentPassword';
import { claims as s } from '../../i18n/claims';
import { apiGet, apiSend } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
type Claim = components['schemas']['ReviewQueue']['data'][number];
const path = '/admin/verification-claims';
const field = 'mt-1 block min-h-11 w-full rounded-sm border border-ink p-2';
const options = {
  pending: ['approved', 'rejected'],
  approved: ['suspended', 'revoked'],
  suspended: ['reinstated', 'revoked'],
  rejected: [],
  revoked: [],
} as const;
export function Component() {
  return (
    <RequirePermission permission="verification.view">
      <Queue />
    </RequirePermission>
  );
}
export function Queue() {
  const staff = useStaffSession().data?.staff;
  const [status, filter] = useState('pending');
  const [offset, page] = useState(0);
  const [saved, done] = useState(false);
  const q = useQuery({
    queryKey: ['verification', staff?.id, status, offset],
    queryFn: ({ signal }) =>
      apiGet<{ data: Claim[] }>(path + '?status=' + status + '&offset=' + offset, signal).then((r) => r.data),
    gcTime: 0,
  });
  return (
    <main id="main" className="max-w-4xl px-4 py-10 sm:px-8">
      <h1 className="text-3xl font-semibold">{s.title}</h1>
      <label className="my-5 block max-w-sm">
        {s.filter}
        <select
          className={field}
          value={status}
          onChange={(e) => {
            filter(e.target.value);
            page(0);
            done(false);
          }}
        >
          {Object.keys(options).map((k) => (
            <option key={k} value={k}>
              {s.states[k as Claim['status']]}
            </option>
          ))}
        </select>
      </label>
      <p role="status">{saved ? s.updated : ''}</p>
      {q.isPending && <StatusPanel kind="loading" message={s.loading} />}
      {q.isError && <StatusPanel kind="error" error={q.error} onRetry={() => void q.refetch()} />}
      {q.data?.length === 0 && <p>{s.empty}</p>}
      {q.data?.map((c) => (
        <article key={c.id} className="my-5 rounded-md border border-line p-5 wrap-anywhere">
          <h2 className="text-xl font-semibold">
            {s.kinds[c.kind]} · {s.states[c.status]}
          </h2>
          <time dateTime={c.createdAt}>{new Date(c.createdAt).toLocaleString()}</time>
          <p className="my-4 whitespace-pre-line">{c.evidence}</p>
          {c.history.map((h, i) => (
            <p key={i}>
              {new Date(h.createdAt).toLocaleString()} · {s.states[h.status]} {h.reason}
            </p>
          ))}
          {staff && canSee(staff, 'verification.decide') && options[c.status].length > 0 && (
            <Decision
              claim={c}
              refresh={() => {
                done(true);
                void q.refetch();
              }}
            />
          )}
        </article>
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
    </main>
  );
}
export function Decision({ claim, refresh }: { claim: Claim; refresh: () => void }) {
  const csrf = useCsrf();
  const [choice, setChoice] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState<unknown>();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    fail(undefined);
    try {
      await apiSend(
        'POST',
        path + '/' + claim.id + '/decision',
        Object.fromEntries(new FormData(e.currentTarget)),
        csrf(),
      );
      refresh();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="mt-4 grid max-w-xl gap-4" onSubmit={submit}>
      <label>
        {s.choose}
        <select
          name="status"
          required
          className={field}
          value={choice}
          onChange={(e) => setChoice(e.target.value)}
        >
          <option value="">{s.choose}</option>
          {options[claim.status].map((k) => (
            <option key={k} value={k}>
              {s.actions[k]}
            </option>
          ))}
        </select>
      </label>
      <label>
        {s.reason}
        <textarea
          className={field}
          name="reason"
          maxLength={500}
          required={['rejected', 'suspended', 'revoked'].includes(choice)}
          minLength={10}
        />
      </label>
      {error !== undefined && <StatusPanel kind="error" error={error} />}
      <Button type="submit" busy={busy}>
        {s.save}
      </Button>
    </form>
  );
}
