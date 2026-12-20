import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { destinations as s } from '../../i18n/destinations';

type Point = [number, number];
const cities: [string, Point][] = [
  ['Kathmandu', [27.717, 85.324]],
  ['Pokhara', [28.21, 83.99]],
  ['Dhangadhi', [28.69, 80.61]],
  ['Biratnagar', [26.45, 87.27]],
  ['Nepalgunj', [28.05, 81.62]],
  ['Birendranagar', [28.6, 81.63]],
  ['Janakpur', [26.73, 85.92]],
];
export default function LocationMap({
  latitude,
  longitude,
  onPick,
}: {
  latitude: number;
  longitude: number;
  onPick?: (point: Point) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  useEffect(() => {
    if (!el.current) return;
    const bounds = L.latLngBounds([26.3, 80], [30.5, 88.3]);
    const view = L.map(el.current, {
      minZoom: 5,
      maxZoom: 15,
      maxBounds: bounds.pad(0.25),
      scrollWheelZoom: false,
      attributionControl: false,
    });
    map.current = view;
    view.fitBounds(bounds);
    const line = { color: 'var(--color-line-strong)', weight: 1, opacity: 0.5, interactive: false };
    L.rectangle(bounds, { ...line, fillColor: 'var(--color-crimson-wash)', fillOpacity: 0.8 }).addTo(view);
    for (let i = 80; i <= 88; i++)
      L.polyline(
        [
          [26.3, i],
          [30.5, i],
        ],
        line,
      ).addTo(view);
    for (let i = 27; i <= 30; i++)
      L.polyline(
        [
          [i, 80],
          [i, 88.3],
        ],
        line,
      ).addTo(view);
    for (const [label, point] of cities)
      L.circleMarker(point, { radius: 3, color: 'var(--color-ink)' })
        .bindTooltip(label, { permanent: true, direction: 'top' })
        .addTo(view);
    if (onPick)
      view.on('click', (e) => {
        if (bounds.contains(e.latlng)) onPick([+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)]);
      });
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => view.invalidateSize()) : null;
    observer?.observe(el.current);
    return () => {
      observer?.disconnect();
      view.remove();
      map.current = null;
    };
  }, [onPick]);
  useEffect(() => {
    const view = map.current;
    if (
      !view ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < 26.3 ||
      latitude > 30.5 ||
      longitude < 80 ||
      longitude > 88.3
    )
      return;
    const point: Point = [latitude, longitude];
    const marker = L.circleMarker(point, {
      color: 'var(--color-page)',
      radius: 9,
      fillColor: 'var(--color-danger)',
      fillOpacity: 1,
    }).addTo(view);
    if (!view.getBounds().contains(point)) view.panTo(point);
    return () => {
      marker.remove();
    };
  }, [latitude, longitude]);
  return (
    <figure className="my-4">
      <div
        role="region"
        aria-label={s.map}
        className="offline-map relative z-0 h-72 rounded-md border border-line"
        ref={el}
      />
      <figcaption className="mt-1 text-sm text-muted">{s.offline}</figcaption>
    </figure>
  );
}
