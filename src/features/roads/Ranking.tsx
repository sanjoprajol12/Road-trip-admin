import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '../../components/Button';
import { StatusPanel } from '../../components/StatusPanel';
import { useCsrf } from '../auth/RecentPassword';
import { roads as s } from '../../i18n/roads';
import { apiGet, apiSend } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';

type Rules = components['schemas']['RankingRules'];
const path = '/admin/route-ranking';
export function Ranking() {
  const q = useQuery({
    queryKey: ['route-ranking'],
    queryFn: ({ signal }) => apiGet<{ data: Rules }>(path, signal).then((r) => r.data),
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  return (
    <details className="mb-6 rounded-md border border-line p-4">
      <summary className="cursor-pointer font-semibold">{s.ranking}</summary>
      {q.isPending ? (
        <StatusPanel kind="loading" message={s.loading} />
      ) : q.isError ? (
        <StatusPanel kind="error" error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <Weights key={q.data.version} rules={q.data} refresh={() => void q.refetch()} />
      )}
    </details>
  );
}
function Weights({ rules, refresh }: { rules: Rules; refresh: () => void }) {
  const csrf = useCsrf();
  const [weights, set] = useState(rules.weights);
  const [busy, pending] = useState(false);
  const [error, fail] = useState<unknown>();
  const total = Object.values(weights).reduce((n, v) => n + v, 0);
  return (
    <form
      className="mt-4 grid max-w-2xl gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        pending(true);
        fail(undefined);
        try {
          await apiSend('PUT', path, { version: rules.version, weights }, csrf());
          refresh();
        } catch (err) {
          fail(err);
        } finally {
          pending(false);
        }
      }}
    >
      <p role="status">
        {s.current} {rules.version}
      </p>
      <p>{s.hint}</p>
      <fieldset disabled={busy} className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3">
        {(Object.keys(weights) as (keyof Rules['weights'])[]).map((k) => (
          <label key={k}>
            {s.weights[k]} (%)
            <input
              required
              type="number"
              min={0}
              max={100}
              value={Number.isFinite(weights[k]) ? weights[k] : ''}
              onChange={(e) => set({ ...weights, [k]: e.target.valueAsNumber })}
              className="block min-h-11 w-full rounded-sm border p-2"
            />
          </label>
        ))}
      </fieldset>
      <p aria-live="polite">
        {s.weightTotal} · {Number.isFinite(total) ? total + '%' : '—'}
      </p>
      {error !== undefined && <StatusPanel kind="error" error={error} onRetry={refresh} />}
      <Button
        type="submit"
        disabled={
          busy ||
          total !== 100 ||
          Object.keys(weights).every(
            (k) => weights[k as keyof typeof weights] === rules.weights[k as keyof typeof weights],
          )
        }
      >
        {s.publishRules}
      </Button>
    </form>
  );
}
