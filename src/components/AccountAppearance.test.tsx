import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it } from 'vitest';
import { initializeColorMode } from '../app/color-mode';
import { AccountAppearance } from './AccountAppearance';

afterEach(() => {
  cleanup();
  localStorage.removeItem('my-ride-nepal-color-mode');
  delete document.documentElement.dataset.colorMode;
});

it('applies the selected appearance and restores it on the next initialization', async () => {
  initializeColorMode();
  render(<AccountAppearance />);
  expect(screen.getByRole('button', { name: 'Light' })).toHaveAttribute('aria-pressed', 'true');
  await userEvent.click(screen.getByRole('button', { name: 'Dark' }));
  expect(document.documentElement).toHaveAttribute('data-color-mode', 'dark');
  expect(screen.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true');

  cleanup();
  delete document.documentElement.dataset.colorMode;
  initializeColorMode();
  render(<AccountAppearance />);
  expect(screen.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true');

  await userEvent.click(screen.getByRole('button', { name: 'Light' }));
  expect(document.documentElement).toHaveAttribute('data-color-mode', 'light');
});
