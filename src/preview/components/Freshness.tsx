import { CircleCheck, Clock3, History } from 'lucide-react';
import { daysSince, freshness } from '../age';
import { p } from '../text';

const ICON = { fresh: CircleCheck, ageing: Clock3, outdated: History } as const;
const TONE = { fresh: 'text-success', ageing: 'text-warning', outdated: 'text-danger' } as const;

/** Age in words plus the date, with a state named in text (never colour alone). */
export function Freshness({ on }: { on: string }) {
  const state = freshness(on);
  const Icon = ICON[state];
  return (
    <span className="flex flex-col">
      <span className={`inline-flex items-center gap-1 font-semibold ${TONE[state]}`}>
        <Icon aria-hidden="true" size={16} strokeWidth={1.75} />
        {p.freshness[state]}
      </span>
      <span className="text-sm text-muted">
        {p.daysAgo(daysSince(on))} · {on}
      </span>
    </span>
  );
}
