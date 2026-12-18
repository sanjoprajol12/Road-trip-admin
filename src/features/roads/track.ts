// Parse the local file before submission. Send only coordinates. The API validates them again.
export function parseTrack(raw: string): [number, number][] {
  if (raw.length > 1048576) throw new Error();
  let points: unknown;
  if (raw.trimStart().startsWith('<')) {
    if (/<!DOCTYPE|<!ENTITY/i.test(raw)) throw new Error();
    const xml = new DOMParser().parseFromString(raw, 'application/xml');
    if (xml.documentElement.localName !== 'gpx' || xml.querySelector('parsererror')) throw new Error();
    const sections = xml.getElementsByTagNameNS('*', 'trkseg');
    if (sections.length !== 1) throw new Error();
    points = Array.from(sections[0]!.getElementsByTagNameNS('*', 'trkpt'), (p) => [
      Number(p.getAttribute('lon')),
      Number(p.getAttribute('lat')),
    ]);
  } else {
    const data = JSON.parse(raw);
    const shape = data?.type === 'Feature' ? data.geometry : data;
    if (shape?.type !== 'LineString') throw new Error();
    points = shape.coordinates;
  }
  if (!Array.isArray(points) || points.length < 2 || points.length > 2000) throw new Error();
  return points.map((p) => {
    if (
      !Array.isArray(p) ||
      p.length < 2 ||
      p.length > 3 ||
      !p.every(Number.isFinite) ||
      p[0] < 80 ||
      p[0] > 88.3 ||
      p[1] < 26.3 ||
      p[1] > 30.5
    )
      throw new Error();
    return [+p[0].toFixed(6), +p[1].toFixed(6)];
  });
}
