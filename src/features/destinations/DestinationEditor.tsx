import { lazy, Suspense, useCallback, useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { StatusPanel } from '../../components/StatusPanel';
import { destinations as s } from '../../i18n/destinations';
import { apiSend } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
import { useCsrf } from '../auth/RecentPassword';
const MapView = lazy(() => import('./LocationMap'));
type Item = components['schemas']['Destination'];
type Fact = Item['facts'][number];
const input = 'mt-1 block min-h-11 w-full min-w-0 rounded-sm border border-ink bg-page p-2';
export function DestinationEditor({ value, close }: { value: Item | null; close: (saved: boolean) => void }) {
  const csrf = useCsrf();
  const [busy, pending] = useState(false);
  const [error, fail] = useState<unknown>();
  const [lat, latitude] = useState(String(value?.latitude ?? ''));
  const [lng, longitude] = useState(String(value?.longitude ?? ''));
  const pick = useCallback(([a, b]: [number, number]) => {
    latitude(String(a));
    longitude(String(b));
  }, []);
  const [facts, setFacts] = useState(() => value?.facts.map((v, i) => ({ key: String(i), v })) ?? []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    pending(true);
    fail(undefined);
    const form = new FormData(e.currentTarget);
    const get = (key: string) => String(form.get(key) ?? '').trim();
    const data = {
      name: get('name'),
      slug: get('slug'),
      district: get('district'),
      province: get('province'),
      locality: get('locality'),
      description: get('description'),
      latitude: Number(lat),
      longitude: Number(lng),
      imageId: get('imageId') || null,
      published: form.has('published'),
      facts: facts.map(({ key }) => ({
        kind: get(key + 'kind'),
        detail: get(key + 'detail'),
        source: get(key + 'source'),
        confirmed: get(key + 'confirmed') || null,
      })),
    };
    try {
      await apiSend(
        value ? 'PUT' : 'POST',
        '/admin/destinations' + (value ? '/' + value.id : ''),
        data,
        csrf(),
      );
      close(true);
    } catch (e) {
      fail(e);
    } finally {
      pending(false);
    }
  }
  function text(key: 'name' | 'district' | 'locality' | 'slug' | 'imageId') {
    return (
      <label className="min-w-0">
        {s[key]}
        <input
          className={input}
          name={key}
          required={key !== 'imageId'}
          maxLength={key === 'slug' ? 100 : 120}
          defaultValue={value?.[key] ?? ''}
          pattern={key === 'slug' ? '[a-z0-9]+(-[a-z0-9]+)*' : undefined}
        />
        {key === 'slug' && <span className="text-sm text-muted">{s.urlHint}</span>}
      </label>
    );
  }
  return (
    <form className="mt-6 grid max-w-3xl gap-5" onSubmit={submit}>
      <h2 className="text-xl font-semibold">{value?.name ?? s.add}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {text('name')}
        {text('slug')}
        <label>
          {s.province}
          <select className={input} name="province" required defaultValue={value?.province ?? ''}>
            <option value="">—</option>
            {s.provinces.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        {text('district')}
        {text('locality')}
      </div>
      <label>
        {s.description}
        <textarea
          className={input}
          rows={5}
          name="description"
          required
          minLength={10}
          maxLength={3000}
          defaultValue={value?.description}
        />
      </label>
      <div>
        {text('imageId')}
        <p className="text-sm text-muted">{s.imageHint}</p>
      </div>
      <fieldset className="min-w-0">
        <legend className="font-semibold">{s.map}</legend>
        <p>{s.picker}</p>
        <Suspense fallback={<p>{s.loading}</p>}>
          <MapView latitude={Number(lat)} longitude={Number(lng)} onPick={pick} />
        </Suspense>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            {s.latitude}
            <input
              className={input}
              type="number"
              step="any"
              min="26.3"
              max="30.5"
              required
              value={lat}
              onChange={(e) => latitude(e.target.value)}
            />
          </label>
          <label>
            {s.longitude}
            <input
              className={input}
              type="number"
              step="any"
              min="80"
              max="88.3"
              required
              value={lng}
              onChange={(e) => longitude(e.target.value)}
            />
          </label>
        </div>
      </fieldset>
      <h3 className="font-semibold">{s.facts}</h3>
      {facts.map(({ key, v }) => (
        <fieldset className="grid min-w-0 gap-3 rounded-md border border-line p-4" key={key}>
          <label>
            {s.category}
            <select className={input} name={key + 'kind'} defaultValue={v.kind}>
              {Object.entries(s.kind).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            {s.detail}
            <textarea
              className={input}
              maxLength={800}
              name={key + 'detail'}
              required
              defaultValue={v.detail}
            />
          </label>
          <label>
            {s.source}
            <input
              className={input}
              minLength={3}
              maxLength={400}
              name={key + 'source'}
              required
              defaultValue={v.source}
            />
          </label>
          <label>
            {s.confirmed}
            <input
              className={input}
              type="date"
              max={new Date().toISOString().slice(0, 10)}
              name={key + 'confirmed'}
              defaultValue={v.confirmed ?? ''}
            />
          </label>
          <Button variant="quiet" onClick={() => setFacts(facts.filter((f) => f.key !== key))}>
            {s.removeFact}
          </Button>
        </fieldset>
      ))}
      <Button
        variant="secondary"
        disabled={facts.length >= 20}
        onClick={() => {
          const v: Fact = { kind: 'access', source: '', detail: '', confirmed: null };
          setFacts([...facts, { key: crypto.randomUUID(), v }]);
        }}
      >
        {s.addFact}
      </Button>
      <label className="flex min-h-11 items-center gap-2">
        <input className="size-5" type="checkbox" name="published" defaultChecked={value?.published} />
        {s.publish}
      </label>
      {error !== undefined && <StatusPanel kind="error" error={error} />}
      <div className="flex flex-wrap gap-4">
        <Button type="submit" busy={busy}>
          {s.save}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => close(false)}>
          {s.cancel}
        </Button>
      </div>
    </form>
  );
}
