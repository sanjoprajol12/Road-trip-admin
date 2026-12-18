import type { components } from '../lib/api/schema';

export type Appearance = NonNullable<components['schemas']['SiteSettings']['data']['appearance']>;
export const defaults: Appearance = {
  primary: '#00726b',
  secondary: '#ffc565',
  navigation: '#0c2536',
  footer: '#0c2536',
};

// Keep white button labels and pale navigation text readable regardless of the chosen hue.
function tone(hex: string, light: boolean, limit: number) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  for (let step = 0; step <= 100; step++) {
    const values = rgb.map((channel) => Math.round(channel + (((light ? 255 : 0) - channel) * step) / 100));
    const luminance = values.reduce((sum, v, i) => {
      const c = v / 255;
      return sum + [0.2126, 0.7152, 0.0722][i]! * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    }, 0);
    if (light ? luminance >= limit : luminance <= limit)
      return '#' + values.map((c) => c.toString(16).padStart(2, '0')).join('');
  }
  return hex;
}

export function palette(colors: Appearance) {
  const primary = tone(colors.primary, false, 0.14);
  const page = tone(colors.surface ?? '#ffffff', true, 0.9);
  return {
    '--dark-page': colors.surface ? tone(colors.surface, false, 0.05) : '#162733',
    '--dark-background': colors.background ? tone(colors.background, false, 0.025) : '#101d27',
    '--dark-field': colors.field ? tone(colors.field, false, 0.04) : '#14242f',
    '--dark-text': colors.text ? tone(colors.text, true, 0.65) : '#eef6fc',
    '--dark-focus': tone(colors.focus ?? colors.primary, true, 0.49),
    '--dark-accent': tone(colors.primary, true, 0.62),
    '--color-page': page,
    '--color-ink': tone(colors.text ?? '#183346', false, 0.1),
    '--hero-bg': tone(colors.hero ?? colors.navigation, false, 0.045),
    '--button-bg': tone(colors.button ?? colors.primary, false, 0.14),
    '--alternate-bg': tone(colors.alternate ?? colors.secondary, true, 0.5),
    '--field-bg': tone(colors.field ?? page, true, 0.9),
    '--field-focus': tone(colors.focus ?? colors.primary, false, 0.14),
    '--color-crimson': primary,
    '--color-crimson-deep': 'color-mix(in srgb, ' + primary + ' 78%, black)',
    '--color-crimson-wash': 'color-mix(in srgb, ' + primary + ' 10%, white)',
    '--color-surface-subtle': colors.background
      ? tone(colors.background, true, 0.89)
      : 'color-mix(in srgb, ' + primary + ' 4%, white)',
    '--color-surface-sunken': 'color-mix(in srgb, ' + primary + ' 8%, white)',
    '--color-line': 'color-mix(in srgb, ' + primary + ' 19%, white)',
    '--color-night': tone(colors.navigation, false, 0.045),
    '--color-marigold': tone(colors.secondary, true, 0.5),
    '--footer-bg': tone(colors.footer, false, 0.045),
  };
}
