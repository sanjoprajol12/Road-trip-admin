import { DisabledAction } from '../components/DisabledAction';
import { ExclusionList } from '../components/ExclusionList';
import { PreviewPage } from '../components/PreviewPage';
import { RULES } from '../fixtures';
import { p } from '../text';

const r = p.rules;
const total = Object.values(RULES.weights).reduce((a, b) => a + b, 0);

export function Component() {
  return (
    <PreviewPage title={r.title} intro={r.intro}>
      <section aria-labelledby="weights-title" className="rounded-md border border-line bg-page p-6">
        <p className="text-sm text-muted">
          {r.version}: <span className="font-semibold text-ink">{RULES.version}</span>
        </p>
        <h2 id="weights-title" className="mt-3 text-lg font-semibold">
          {r.weights}
        </h2>
        <dl className="mt-3 grid max-w-xl grid-cols-[1fr_auto] gap-x-6 gap-y-2">
          {(Object.keys(RULES.weights) as (keyof typeof RULES.weights)[]).map((f) => (
            <div key={f} className="contents">
              <dt>{r.factor[f]}</dt>
              <dd className="font-semibold tabular-nums">
                {RULES.weights[f]} / {total}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 max-w-[68ch] text-sm text-muted">{r.missing(RULES.missingValue)}</p>
      </section>
      <div className="grid gap-6 md:grid-cols-2">
        <ExclusionList title={r.safetyTitle} intro={r.safetyIntro} items={RULES.safety} />
        <ExclusionList title={r.relaxTitle} intro={r.relaxIntro} items={RULES.relaxable} />
      </div>
      <div>
        <DisabledAction label={r.newVersion} stage={r.stage} />
      </div>
    </PreviewPage>
  );
}
