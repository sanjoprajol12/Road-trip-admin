import type { components } from '../../lib/api/schema';
import { roads as s } from '../../i18n/roads';
export function Experience({ report }: { report: components['schemas']['RoadReport'] }) {
  const x = report.experience;
  return (
    <>
      {!!report.journey.length && (
        <div>
          <p className="font-semibold">{s.journey}</p>
          <ol>
            {report.journey.map((l) => (
              <li key={l.id}>
                {l.route && <strong>{l.route} · </strong>}
                {l.from} → {l.to}
              </li>
            ))}
          </ol>
        </div>
      )}
      {report.photos.map((p) => (
        <figure className="my-3 max-w-lg" key={p.id}>
          <img
            loading="lazy"
            className="w-full rounded-md"
            alt={p.alt}
            src={'/api/v1/admin/ride-photos/' + p.id}
          />
          <figcaption>{p.credit}</figcaption>
        </figure>
      ))}
      {x && (
        <details className="my-3 rounded-md border border-line p-3">
          <summary className="cursor-pointer font-semibold">{s.story}</summary>
          <p>
            {x.bike} {x.cc !== null && x.cc + ' cc'}
          </p>
          <p>
            {s.duration} · {x.days} · {s.expenses} · {x.expenses.toFixed(2)}
          </p>
          <p className="my-3 whitespace-pre-line">{x.story}</p>
          {x.problems && (
            <p>
              {s.problems} · {x.problems}
            </p>
          )}
          <p>
            {s.lessons} · {x.lessons}
          </p>
          {x.observations && Object.keys(x.observations).length > 0 && (
            <div className="my-3">
              <p className="font-semibold">{s.riderNotes}</p>
              <dl className="grid gap-2">
                {(Object.keys(s.noteLabels) as (keyof typeof s.noteLabels)[]).map(
                  (key) =>
                    x.observations?.[key] && (
                      <div key={key}>
                        <dt className="font-semibold">{s.noteLabels[key]}</dt>
                        <dd className="whitespace-pre-line wrap-anywhere">{x.observations[key]}</dd>
                      </div>
                    ),
                )}
              </dl>
            </div>
          )}
        </details>
      )}
      {(report.supportingRiders > 0 || report.conflictingRiders > 0) && (
        <div className="my-3 text-sm">
          <p>
            {s.same} · {report.supportingRiders}
          </p>
          <p>
            {s.different} · {report.conflictingRiders}
          </p>
          <p>{s.window}</p>
        </div>
      )}
    </>
  );
}
