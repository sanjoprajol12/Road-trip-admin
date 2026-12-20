import { it, expect } from 'vitest';
import { parseTrack } from './track';
it('converts GPX and GeoJSON to longitude first and removes extra dimensions', () => {
  const points = [
    [85, 27],
    [86, 28],
  ];
  expect(
    parseTrack('<gpx><trk><trkseg><trkpt lat="27" lon="85"/><trkpt lat="28" lon="86"/></trkseg></trk></gpx>'),
  ).toEqual(points);
  expect(
    parseTrack(
      JSON.stringify({
        type: 'LineString',
        coordinates: [
          [85, 27, 20],
          [86, 28],
        ],
      }),
    ),
  ).toEqual(points);
});
it('rejects swapped coordinates, isolated points, malformed XML and multiple sections', () => {
  for (const text of [
    '{"type":"LineString","coordinates":[[27,85],[28,86]]}',
    '{"type":"LineString","coordinates":[[85,27]]}',
    '<gpx>',
    '<gpx><trkseg/><trkseg/></gpx>',
    '<!DOCTYPE gpx><gpx/>',
  ])
    expect(() => parseTrack(text)).toThrow();
});
