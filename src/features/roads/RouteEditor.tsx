import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { StatusPanel } from '../../components/StatusPanel';
import { useCsrf } from '../auth/RecentPassword';
import { roads as s } from '../../i18n/roads';
import { destinations as d } from '../../i18n/destinations';
import { apiSend } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
import { PlacePicker } from './PlacePicker';
import { parseTrack } from './track';
type Road = components['schemas']['RoadDetail'];
type Track = [number, number][];
type Leg = { key: string; track: Track; initial?: Road['segments'][number]; invalid?: boolean };
const field = 'mt-1 block min-h-11 w-full rounded-sm border border-ink p-2';
const blank = (): Leg => ({ key: crypto.randomUUID(), track: [] });
function Preview({ points }: { points: Track }) {
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const x = Math.min(...xs),
    y = Math.max(...ys);
  const scale = Math.min(
    300 / Math.max(0.00001, Math.max(...xs) - x),
    130 / Math.max(0.00001, y - Math.min(...ys)),
  );
  return (
    <figure>
      <svg viewBox="0 0 320 150" className="max-h-48 w-full rounded-sm bg-surface-subtle" aria-hidden="true">
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="text-crimson-deep"
          points={points.map(([a, b]) => 10 + (a - x) * scale + ',' + (10 + (y - b) * scale)).join(' ')}
        />
      </svg>
      <figcaption>
        {s.points} · {points.length}
      </figcaption>
    </figure>
  );
}
export function RouteEditor({ road, close }: { road?: Road; close: (saved: boolean) => void }) {
  const csrf = useCsrf();
  const [legs, set] = useState<Leg[]>(
    () => road?.segments.map((g) => ({ key: g.id, track: g.track, initial: g })) ?? [blank()],
  );
  const [error, fail] = useState<unknown>();
  const [busy, pending] = useState(false);
  const [imported, changed] = useState(false);
  function replace(key: string, track: Track, invalid = false) {
    set((rows) => rows.map((r) => (r.key === key ? { ...r, track, invalid } : r)));
    changed(true);
  }
  async function load(key: string, file: File) {
    pending(true);
    try {
      if (file.size > 1048576) throw new Error();
      replace(key, parseTrack(await file.text()));
    } catch {
      replace(key, [], true);
    } finally {
      pending(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    fail(undefined);
    pending(true);
    const form = new FormData(e.currentTarget);
    const get = (key: string) => String(form.get(key) ?? '').trim();
    const segments = legs.map((leg, i) => {
      const origin = i === 0 ? get('origin') : get(legs[i - 1]!.key + 'end');
      const end = get(leg.key + 'end');
      const id = leg.initial?.origin === origin && leg.initial.end === end ? leg.initial.id : undefined;
      return {
        id,
        origin,
        end,
        track: leg.track,
        km: leg.track.length ? null : Number(get(leg.key + 'km')),
        minutes: Number(get(leg.key + 'minutes')) || null,
        surface: get(leg.key + 'surface') || null,
      };
    });
    try {
      await apiSend(
        road ? 'PUT' : 'POST',
        '/admin/routes' + (road ? '/' + road.id : ''),
        {
          version: road?.version,
          name: get('name'),
          slug: get('slug'),
          difficulty: get('difficulty'),
          seasons: form.getAll('seasons'),
          interests: form.getAll('interests'),
          restricted: form.has('restricted'),
          season: get('season') || null,
          published: !imported && form.has('published'),
          segments,
        },
        csrf(),
      );
      close(true);
    } catch (e) {
      fail(e);
    } finally {
      pending(false);
    }
  }
  return (
    <form className="mt-5 grid max-w-3xl gap-4" onSubmit={submit}>
      <label>
        {s.name}
        <input name="name" className={field} maxLength={120} required defaultValue={road?.name} />
      </label>
      <label>
        {d.slug}
        <input
          name="slug"
          className={field}
          maxLength={100}
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          required
          defaultValue={road?.slug}
        />
      </label>
      <label>
        {s.difficulty}
        <select name="difficulty" className={field} defaultValue={road?.difficulty ?? ''} required>
          <option value="">—</option>
          {Object.entries(s.levels).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <span className="text-sm text-muted">{s.levelHint}</span>
      </label>
      <label>
        {s.season}
        <input name="season" className={field} maxLength={500} defaultValue={road?.season ?? ''} />
      </label>
      {(['seasons', 'interests'] as const).map((key) => (
        <fieldset key={key}>
          <legend>{key === 'seasons' ? s.seasonal : s.interest}</legend>
          {Object.entries(s[key]).map(([value, label]) => (
            <label className="mr-4 inline-flex min-h-11 items-center gap-2" key={value}>
              <input
                type="checkbox"
                name={key}
                value={value}
                defaultChecked={road?.[key].some((v) => v === value)}
              />
              {label}
            </label>
          ))}
        </fieldset>
      ))}
      <label>
        <input type="checkbox" name="restricted" defaultChecked={road?.restricted} /> {s.restriction}
      </label>
      <PlacePicker label={s.origin} name="origin" initial={road?.segments[0]?.from} />
      {legs.map(({ key, track, initial, invalid }, i) => (
        <fieldset className="grid min-w-0 gap-3 rounded-md border border-line p-4" key={key}>
          <legend className="font-semibold">
            {s.segment} {i + 1}
          </legend>
          <PlacePicker label={s.end} name={key + 'end'} initial={initial?.to} />
          <label>
            {s.import}
            <input
              className={field}
              type="file"
              accept=".gpx,.geojson,.json"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void load(key, file);
                e.target.value = '';
              }}
            />
          </label>
          <p className="text-sm text-muted">{s.trackHint}</p>
          {invalid && <p role="alert">{s.invalid}</p>}
          {track.length > 0 && <Preview points={track} />}
          {(track.length > 0 || invalid) && (
            <Button variant="quiet" onClick={() => replace(key, [])}>
              {s.clear}
            </Button>
          )}
          {!track.length && (
            <label>
              {s.length}
              <input
                className={field}
                type="number"
                step="any"
                min="0.001"
                max="3000"
                name={key + 'km'}
                required
                defaultValue={initial?.km}
              />
            </label>
          )}
          <label>
            {s.minutes}
            <input
              className={field}
              name={key + 'minutes'}
              type="number"
              min="1"
              max="4320"
              defaultValue={initial?.minutes ?? ''}
            />
          </label>
          <label>
            {s.surface}
            <input
              className={field}
              name={key + 'surface'}
              maxLength={120}
              defaultValue={initial?.surface ?? ''}
            />
          </label>
          {legs.length > 1 && (
            <Button variant="quiet" onClick={() => set(legs.filter((row) => row.key !== key))}>
              {s.remove}
            </Button>
          )}
        </fieldset>
      ))}
      <Button variant="secondary" disabled={legs.length >= 40} onClick={() => set([...legs, blank()])}>
        {s.add}
      </Button>
      {!imported && (
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" name="published" className="size-5" defaultChecked={road?.published} />
          {d.publish}
        </label>
      )}
      {error !== undefined && <StatusPanel kind="error" error={error} />}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={legs.some((l) => l.invalid)} busy={busy}>
          {s.save}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => close(false)}>
          {d.cancel}
        </Button>
      </div>
    </form>
  );
}
