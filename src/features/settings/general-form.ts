import { t } from '../../i18n/en';
import type { GeneralSettings } from './api';

// The general settings form works on strings; empty optional fields become null for the API. Checks mirror
// the API's rules so the person hears about a problem before saving; the API still decides.
export type GeneralForm = Record<
  'name' | 'tagline' | 'description' | 'contactEmail' | 'contactPhone' | 'address' | 'timeZone',
  string
> & { dateFormat: GeneralSettings['dateFormat'] };
export type GeneralField = keyof GeneralForm;
export type GeneralErrors = Partial<Record<GeneralField, string>>;

export const LIMITS = { name: 80, tagline: 160, description: 1000, contactPhone: 40, address: 240 } as const;

export const toForm = (s: GeneralSettings): GeneralForm => ({
  name: s.name,
  tagline: s.tagline ?? '',
  description: s.description ?? '',
  contactEmail: s.contactEmail ?? '',
  contactPhone: s.contactPhone ?? '',
  address: s.address ?? '',
  timeZone: s.timeZone,
  dateFormat: s.dateFormat,
});

const orNull = (v: string) => v.trim() || null;
export const toBody = (f: GeneralForm): GeneralSettings => ({
  name: f.name.trim(),
  tagline: orNull(f.tagline),
  description: orNull(f.description),
  contactEmail: orNull(f.contactEmail),
  contactPhone: orNull(f.contactPhone),
  address: orNull(f.address),
  language: 'en',
  timeZone: f.timeZone.trim(),
  dateFormat: f.dateFormat,
});

function isTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function checkGeneral(f: GeneralForm): GeneralErrors {
  const e: GeneralErrors = {};
  const s = t.settings.errors;
  if (!f.name.trim()) e.name = s.nameRequired;
  for (const key of Object.keys(LIMITS) as (keyof typeof LIMITS)[])
    if (f[key].trim().length > LIMITS[key]) e[key] = s.tooLong(LIMITS[key]);
  const email = f.contactEmail.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.contactEmail = s.email;
  if (!f.timeZone.trim() || !isTimeZone(f.timeZone.trim())) e.timeZone = s.timeZone;
  return e;
}
