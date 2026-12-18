import type { CSSProperties } from 'react';
import { defaults, palette, type Appearance } from '../../app/theme';
import { t } from '../../i18n/en';

export function AppearanceEditor({
  value,
  onChange,
}: {
  value: Appearance;
  onChange: (colors: Appearance) => void;
}) {
  const labels = t.settings.general.appearance;
  const tokens = palette(value);
  const overrides = {
    hero: value.navigation,
    button: value.primary,
    alternate: value.secondary,
    background: '#f3f6f8',
    surface: '#ffffff',
    field: value.surface ?? '#ffffff',
    focus: value.primary,
    text: '#183346',
  };
  return (
    <fieldset className="min-w-0 rounded-md border border-line p-4">
      <legend className="px-2 text-lg font-semibold">{labels.title}</legend>
      <p className="text-sm text-muted">{labels.help}</p>
      <div className="my-4 grid gap-3 sm:grid-cols-2">
        {(['primary', 'secondary', 'navigation', 'footer'] as const).map((key) => (
          <label
            key={key}
            className="flex cursor-pointer items-center gap-3 rounded-sm border border-line p-2"
          >
            <input
              className="size-12 shrink-0 cursor-pointer rounded-sm"
              type="color"
              aria-label={labels[key]}
              value={value[key]}
              onChange={(e) => onChange({ ...value, [key]: e.target.value })}
            />
            <span className="font-semibold">
              {labels[key]}
              <span className="block font-mono text-sm font-normal text-muted">{value[key]}</span>
            </span>
          </label>
        ))}
      </div>
      <details className="my-4">
        <summary className="cursor-pointer py-3 font-semibold text-crimson-deep">{labels.advanced}</summary>
        <div className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(overrides) as (keyof typeof overrides)[]).map((key) => (
            <div key={key} className="rounded-sm border border-line p-2">
              <label className="flex cursor-pointer items-center gap-3">
                <input
                  className="size-12 shrink-0 cursor-pointer rounded-sm"
                  type="color"
                  aria-label={labels[key]}
                  value={value[key] ?? overrides[key]}
                  onChange={(e) => onChange({ ...value, [key]: e.target.value })}
                />
                <span className="font-semibold">
                  {labels[key]}
                  <span className="block font-mono text-sm font-normal text-muted">
                    {value[key] ?? labels.automatic}
                  </span>
                </span>
              </label>
              {value[key] && (
                <button
                  className="min-h-11 text-sm font-semibold text-crimson-deep underline"
                  type="button"
                  aria-label={labels.inherit + ' · ' + labels[key]}
                  onClick={() => {
                    const next = { ...value };
                    delete next[key];
                    onChange(next);
                  }}
                >
                  {labels.inherit}
                </button>
              )}
            </div>
          ))}
        </div>
      </details>
      <div
        style={tokens as CSSProperties}
        className="theme-preview overflow-hidden rounded-md border border-line"
      >
        <div className="flex items-center gap-2 bg-night p-3 font-semibold text-night-text">
          <span className="size-3 rounded-full bg-marigold" />
          {labels.preview}
        </div>
        <div className="bg-surface-subtle p-3 text-ink">
          <div
            className="rounded-sm p-4 font-semibold text-night-text"
            style={{ background: 'var(--hero-bg)' }}
          >
            {labels.hero}
          </div>
          <div className="mt-3 rounded-sm bg-page p-3">
            <p className="font-semibold">{labels.sample}</p>
            <div
              className="my-3 rounded-sm border-2 p-2"
              style={{ background: 'var(--field-bg)', borderColor: 'var(--field-focus)' }}
            >
              {labels.field}
            </div>
            <div className="flex flex-wrap gap-2 font-semibold">
              <span className="rounded-sm px-3 py-2 text-white" style={{ background: 'var(--button-bg)' }}>
                {labels.primary}
              </span>
              <span className="rounded-sm px-3 py-2 text-night" style={{ background: 'var(--alternate-bg)' }}>
                {labels.secondary}
              </span>
            </div>
          </div>
        </div>
        <div className="site-footer">{labels.footer}</div>
      </div>
      <button
        type="button"
        onClick={() => onChange(defaults)}
        className="mt-2 min-h-11 font-semibold text-crimson-deep underline"
      >
        {labels.reset}
      </button>
    </fieldset>
  );
}
