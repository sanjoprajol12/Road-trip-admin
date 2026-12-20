import { DisabledAction } from '../components/DisabledAction';
import { Freshness } from '../components/Freshness';
import { PreviewPage } from '../components/PreviewPage';
import { Table } from '../components/Table';
import { DESTINATIONS, IMPORT_SAMPLE } from '../fixtures';
import { p } from '../text';

const c = p.content;

export function Component() {
  return (
    <PreviewPage title={c.title} intro={c.intro}>
      <div>
        <DisabledAction label={c.newDestination} stage={c.stage} variant="primary" />
      </div>
      <Table caption={c.title} head={Object.values(c.cols)}>
        {DESTINATIONS.map((d) => (
          <tr key={d.name}>
            <th scope="row" className="px-4 py-3 font-semibold">
              {d.name}
              <span className="block text-sm font-normal text-muted">{d.district}</span>
            </th>
            <td className="px-4 py-3">{c.state[d.state]}</td>
            <td className="px-4 py-3">{d.routes}</td>
            <td className="px-4 py-3">
              <Freshness on={d.reviewedOn} />
            </td>
            <td className="px-4 py-3">{d.missing.length ? d.missing.join(', ') : c.nothingMissing}</td>
          </tr>
        ))}
      </Table>
      <section aria-labelledby="import-title" className="rounded-md border border-line bg-page p-6">
        <h2 id="import-title" className="text-lg font-semibold">
          {c.importTitle}
        </h2>
        <p className="mt-1 max-w-[68ch] text-muted">{c.importIntro}</p>
        <p className="mt-3 font-semibold">
          {c.importSummary(IMPORT_SAMPLE.file, IMPORT_SAMPLE.points, IMPORT_SAMPLE.segments)}
        </p>
        <ul className="mt-2 flex flex-col gap-1">
          {IMPORT_SAMPLE.issues.map((i) => (
            <li key={i.line} className="border-l-2 border-warning pl-3">
              <span className="font-semibold">{c.line(i.line)}</span>: {c.issue[i.problem]}
            </li>
          ))}
        </ul>
        <div className="mt-4">
          <DisabledAction label={c.publish} stage={c.stage} />
        </div>
      </section>
    </PreviewPage>
  );
}
