import { p } from '../text';

const r = p.rules;

/** A titled list of recommendation exclusions, by code. */
export function ExclusionList({
  title,
  intro,
  items,
}: {
  title: string;
  intro: string;
  items: readonly (keyof typeof r.exclusion)[];
}) {
  return (
    <section aria-label={title} className="rounded-md border border-line bg-page p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-muted">{intro}</p>
      <ul className="mt-3 list-disc pl-5">
        {items.map((e) => (
          <li key={e}>{r.exclusion[e]}</li>
        ))}
      </ul>
    </section>
  );
}
