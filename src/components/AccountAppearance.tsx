import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { readColorMode, saveColorMode } from '../app/color-mode';

export function AccountAppearance() {
  const [mode, setMode] = useState(readColorMode);
  return (
    <fieldset className="my-1 w-full min-w-0 shrink-0 border-y border-line px-2 py-3">
      <legend className="px-1 text-xs font-semibold tracking-wide text-muted uppercase">Appearance</legend>
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ['light', 'Light', Sun],
            ['dark', 'Dark', Moon],
          ] as const
        ).map(([value, label, Icon]) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            className={
              'flex min-h-11 items-center justify-center gap-2 rounded-sm border px-2 text-sm font-semibold ' +
              (mode === value
                ? 'border-transparent bg-crimson-wash text-crimson-deep'
                : 'border-line bg-page text-ink hover:bg-surface-subtle')
            }
            onClick={() => {
              saveColorMode(value);
              setMode(value);
            }}
          >
            <Icon size={16} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
