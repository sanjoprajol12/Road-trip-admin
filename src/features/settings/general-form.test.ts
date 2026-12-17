import { describe, expect, it } from 'vitest';
import { checkGeneral, toBody, toForm } from './general-form';

const saved = {
  name: 'My Ride Nepal',
  tagline: null,
  description: 'About',
  contactEmail: null,
  contactPhone: null,
  address: null,
  language: 'en' as const,
  timeZone: 'Asia/Kathmandu',
  dateFormat: 'day-month-year' as const,
};

describe('general settings form', () => {
  it('round-trips: empty optional fields go back as null, text is trimmed', () => {
    const f = { ...toForm(saved), name: '  Ride  ', tagline: '   ' };
    expect(toBody(f)).toEqual({ ...saved, name: 'Ride', tagline: null });
  });

  it('checks the same rules as the API', () => {
    const f = {
      ...toForm(saved),
      name: ' ',
      contactEmail: 'nope',
      timeZone: 'Mars/Base',
      tagline: 'x'.repeat(161),
    };
    expect(Object.keys(checkGeneral(f)).sort()).toEqual(['contactEmail', 'name', 'tagline', 'timeZone']);
    expect(checkGeneral(toForm(saved))).toEqual({});
  });
});
