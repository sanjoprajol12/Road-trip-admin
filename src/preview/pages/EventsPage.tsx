import { BadgeCheck, CircleDashed } from 'lucide-react';
import { DisabledAction } from '../components/DisabledAction';
import { PreviewPage } from '../components/PreviewPage';
import { Table } from '../components/Table';
import { EVENTS } from '../fixtures';
import { p } from '../text';

const e = p.events;

export function Component() {
  return (
    <PreviewPage title={e.title} intro={e.intro}>
      <Table caption={e.title} head={[...Object.values(e.cols), '']}>
        {EVENTS.map((ev) => (
          <tr key={ev.title}>
            <th scope="row" className="px-4 py-3 font-semibold">
              {ev.title}
            </th>
            <td className="px-4 py-3">
              {ev.organiser}
              <span
                className={`flex items-center gap-1 text-sm ${ev.organiserVerified ? 'text-success' : 'text-muted'}`}
              >
                {ev.organiserVerified ? (
                  <BadgeCheck aria-hidden="true" size={16} strokeWidth={1.75} />
                ) : (
                  <CircleDashed aria-hidden="true" size={16} strokeWidth={1.75} />
                )}
                {ev.organiserVerified ? e.verified : e.unverified}
              </span>
            </td>
            <td className="px-4 py-3">{ev.date}</td>
            <td className="px-4 py-3 tabular-nums">{e.places(ev.joined, ev.capacity)}</td>
            <td className="px-4 py-3">{e.state[ev.state]}</td>
            <td className="px-4 py-3">
              <DisabledAction label={e.cancel} stage={e.stage} variant="danger" />
            </td>
          </tr>
        ))}
      </Table>
    </PreviewPage>
  );
}
