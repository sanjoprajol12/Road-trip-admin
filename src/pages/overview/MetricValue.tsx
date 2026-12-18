import {
  Route,
  Flag,
  MapPin,
  MessageSquare,
  Image,
  ChartColumn,
  CalendarRange,
  NotebookText,
  BadgeCheck,
  Store,
  ArrowUpRight,
} from 'lucide-react';
import { t } from '../../i18n/en';
const icons = {
  reports: Route,
  serviceNotes: Store,
  flagged: Flag,
  received: ChartColumn,
  previous: CalendarRange,
  experiences: NotebookText,
  claims: BadgeCheck,
  places: MapPin,
  media: Image,
  messages: MessageSquare,
};
export function MetricValue({
  metric,
  value,
  linked = false,
}: {
  metric: keyof typeof icons;
  value?: number;
  linked?: boolean;
}) {
  const Icon = icons[metric];
  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <span
          className={
            'grid size-10 place-items-center rounded-sm ' +
            (metric === 'flagged' && value ? 'bg-[#fff1ef] text-danger' : 'bg-crimson-wash text-crimson-deep')
          }
        >
          <Icon aria-hidden="true" size={21} />
        </span>
        {linked && <ArrowUpRight aria-hidden="true" size={18} className="text-muted" />}
      </div>
      <span className="block text-3xl font-bold tabular-nums">{value}</span>
      <span className="font-semibold text-muted">{t.overview.metrics[metric]}</span>
    </>
  );
}
