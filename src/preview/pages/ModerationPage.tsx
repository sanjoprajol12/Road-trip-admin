import { daysSince } from '../age';
import { DisabledAction } from '../components/DisabledAction';
import { PreviewPage } from '../components/PreviewPage';
import { Table } from '../components/Table';
import { QUEUE } from '../fixtures';
import { p } from '../text';

const m = p.moderation;

export function Component() {
  return (
    <PreviewPage title={m.title} intro={m.intro}>
      <Table caption={m.title} head={[...Object.values(m.cols), '']}>
        {QUEUE.map((q) => (
          <tr key={q.id}>
            <th scope="row" className="px-4 py-3 font-semibold">
              {q.subject}
              <span className="block text-sm font-normal text-muted">{m.kind[q.kind]}</span>
            </th>
            <td className="px-4 py-3">{q.author}</td>
            <td className="px-4 py-3 text-sm">
              {q.observedOn}
              <span className="block text-muted">
                {m.observedBefore(daysSince(q.observedOn, Date.parse(`${q.submittedOn}T00:00:00Z`)))}
              </span>
            </td>
            <td className="px-4 py-3 text-sm">
              {q.reasons.length ? q.reasons.map((r) => m.reason[r]).join('; ') : m.routine}
            </td>
            <td
              className={`px-4 py-3 font-semibold ${q.trust === 'flagged' ? 'text-danger' : q.trust === 'corroborated' ? 'text-success' : ''}`}
            >
              {m.trust[q.trust]}
            </td>
            <td className="px-4 py-3">
              <div className="flex gap-2">
                <DisabledAction label={m.approve} stage={m.stage} />
                <DisabledAction label={m.reject} stage={m.stage} variant="danger" />
              </div>
            </td>
          </tr>
        ))}
      </Table>
    </PreviewPage>
  );
}
