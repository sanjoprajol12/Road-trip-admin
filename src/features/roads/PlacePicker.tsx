import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
import { destinations as d } from '../../i18n/destinations';
import { StatusPanel } from '../../components/StatusPanel';
type Place = Pick<components['schemas']['Destination'], 'id' | 'name'>;
export function PlacePicker({
  label,
  name,
  initial,
  onChange,
}: {
  label: string;
  name: string;
  initial?: Place;
  onChange?: (id: string) => void;
}) {
  const [search, set] = useState('');
  const [place, pick] = useState(initial);
  const q = useQuery({
    queryKey: ['road-places', search],
    queryFn: ({ signal }) =>
      apiGet<{ data: Place[] }>('/destinations?q=' + encodeURIComponent(search), signal).then((r) => r.data),
  });
  return (
    <fieldset className="grid min-w-0 gap-2 rounded-md border border-line p-3">
      <legend className="font-semibold">{label}</legend>
      <label>
        {d.search}
        <input
          type="search"
          maxLength={100}
          value={search}
          className="block min-h-11 w-full rounded-sm border px-2"
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <label>
        {d.title}
        <select
          className="block min-h-11 w-full rounded-sm border px-2"
          name={name}
          required
          value={place?.id ?? ''}
          onChange={(e) => {
            pick(q.data?.find((p) => p.id === e.target.value));
            onChange?.(e.target.value);
          }}
        >
          <option value="">—</option>
          {place && !q.data?.some((p) => p.id === place.id) && <option value={place.id}>{place.name}</option>}
          {q.data?.map((p) => (
            <option value={p.id} key={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      {q.isError && <StatusPanel kind="error" error={q.error} />}
    </fieldset>
  );
}
