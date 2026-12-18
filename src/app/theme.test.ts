import { expect, it } from 'vitest';
import { defaults, palette } from './theme';

it('retains readable custom colors across navigation, buttons and footer', () => {
  expect(
    palette({ primary: '#582680', secondary: '#ffca87', navigation: '#301642', footer: '#15152c' }),
  ).toMatchObject({
    '--color-crimson': '#582680',
    '--color-marigold': '#ffca87',
    '--color-night': '#301642',
    '--footer-bg': '#15152c',
  });
});

it('adjusts extremes that would hide text', () => {
  const colors = palette({ ...defaults, primary: '#ffffff', secondary: '#000000', footer: '#ffffff' });
  expect(colors['--color-crimson']).not.toBe('#ffffff');
  expect(colors['--color-marigold']).not.toBe('#000000');
  expect(colors['--footer-bg']).not.toBe('#ffffff');
});

it('inherits brand colors unless a component has a custom shade', () => {
  const inherited = palette(defaults);
  expect(inherited['--button-bg']).toBe(inherited['--color-crimson']);
  expect(inherited['--alternate-bg']).toBe(inherited['--color-marigold']);
  expect(inherited['--hero-bg']).toBe(inherited['--color-night']);
  expect(
    palette({
      ...defaults,
      hero: '#151623',
      button: '#462172',
      alternate: '#ffe395',
      background: '#fffbff',
      surface: '#fffef9',
      field: '#f8fffa',
      focus: '#303d66',
      text: '#202639',
    }),
  ).toMatchObject({
    '--hero-bg': '#151623',
    '--button-bg': '#462172',
    '--alternate-bg': '#ffe395',
    '--color-surface-subtle': '#fffbff',
    '--color-page': '#fffef9',
    '--field-bg': '#f8fffa',
    '--field-focus': '#303d66',
    '--color-ink': '#202639',
  });
});

it('keeps custom dark surfaces and text while giving bright and dark choices readable alternatives', () => {
  const custom = palette({
    ...defaults,
    surface: '#24203c',
    background: '#16132b',
    field: '#231b32',
    text: '#fff2bc',
  });
  expect(custom).toMatchObject({
    '--dark-page': '#24203c',
    '--dark-background': '#16132b',
    '--dark-field': '#231b32',
    '--dark-text': '#fff2bc',
  });
  const extremes = palette({ ...defaults, surface: '#ffffff', text: '#000000', focus: '#000000' });
  expect(extremes['--dark-page']).not.toBe('#ffffff');
  expect(extremes['--dark-text']).not.toBe('#000000');
  expect(extremes['--dark-focus']).not.toBe('#000000');
});
