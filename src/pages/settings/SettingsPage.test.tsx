import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { Permission } from '../../features/nav/items';
import { err, json, mockApi, renderAt } from '../../test/render';
import { Component as SettingsPage } from './SettingsPage';

const session =
  (permissions: Permission[], isAdmin = false) =>
  () =>
    json(200, {
      data: {
        staff: {
          id: 'f6b4ef1e-1111-4111-8111-111111111111',
          email: 's@example.test',
          name: 'Sita',
          isAdmin,
          permissions,
        },
        mfa: 'verified',
        csrfToken: 'c1',
        expiresAt: null,
      },
    });
const GENERAL = {
  name: 'My Ride Nepal',
  tagline: 'Plan better. Ride prepared.',
  description: null,
  contactEmail: null,
  contactPhone: null,
  address: null,
  language: 'en',
  timeZone: 'Asia/Kathmandu',
  dateFormat: 'day-month-year',
};

describe('SettingsPage (S2 settings)', () => {
  it('saves colors on their own page and keeps the latest stored details', async () => {
    let current = GENERAL;
    const calls = mockApi({
      'GET /admin/auth/session': session(['settings.general.manage']),
      'GET /admin/settings/general': () => json(200, { data: current }),
      'PUT /admin/settings/general': (body) => json(200, { data: body }),
    });
    renderAt('/settings/:section?', <SettingsPage />, ['/settings']);
    await screen.findByRole('region', { name: 'General' });
    expect(screen.queryByRole('region', { name: 'Public website' })).toBeNull();
    const appearanceTab = screen.getByRole('link', { name: 'Site appearance' });
    expect(appearanceTab).toHaveAttribute('href', '/settings/appearance');
    await userEvent.click(appearanceTab);
    await screen.findByRole('region', { name: 'Site appearance' });
    expect(appearanceTab).toHaveAttribute('aria-current', 'page');
    current = { ...GENERAL, name: 'Updated elsewhere' };
    const primary = screen.getByLabelText('Primary');
    fireEvent.change(primary, { target: { value: '#432163' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save colors' }));
    expect(await screen.findByText('Saved.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Site name')).toBeNull();
    expect(calls.find((c) => c.key === 'PUT /admin/settings/general')?.body).toMatchObject({
      ...current,
      appearance: { primary: '#432163' },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Restore default colors' }));
    expect(primary).toHaveValue('#00726b');
    expect(calls.filter((c) => c.key.startsWith('PUT'))).toHaveLength(1);
  });

  it('saves general settings with empty optional fields as null, sending the CSRF token', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session([], true),
      'GET /admin/settings/general': () => json(200, { data: GENERAL }),
      'GET /admin/settings/registration': () => json(200, { data: { open: true } }),
      'PUT /admin/settings/general': (body) => json(200, { data: body }),
    });
    renderAt('/settings', <SettingsPage />);
    const name = await screen.findByLabelText('Site name');
    expect(name).toHaveValue('My Ride Nepal');
    await userEvent.clear(name);
    await userEvent.type(name, 'Ride Nepal');
    const general = screen.getByRole('region', { name: 'General' });
    await userEvent.click(within(general).getByRole('button', { name: 'Save changes' }));
    expect(await within(general).findByText('Saved.')).toBeInTheDocument();
    const put = calls.find((c) => c.key === 'PUT /admin/settings/general')!;
    expect(put.body).toEqual({ ...GENERAL, name: 'Ride Nepal' });
    expect(new Headers(put.init.headers).get('X-CSRF-Token')).toBe('c1');
  });

  it('checks fields before saving and sends nothing when they are wrong', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(['settings.general.manage']),
      'GET /admin/settings/general': () => json(200, { data: GENERAL }),
    });
    renderAt('/settings', <SettingsPage />);
    await userEvent.clear(await screen.findByLabelText('Site name'));
    await userEvent.type(screen.getByLabelText('Contact email', { exact: false }), 'nope');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Please correct the following:')).toBeInTheDocument();
    expect(screen.getAllByText('Enter the site name.')).toHaveLength(2);
    expect(calls.some((c) => c.key.startsWith('PUT'))).toBe(false);
  });

  it('puts the API field errors next to their fields', async () => {
    mockApi({
      'GET /admin/auth/session': session(['settings.general.manage']),
      'GET /admin/settings/general': () => json(200, { data: GENERAL }),
      'PUT /admin/settings/general': () =>
        err(400, 'validation_failed', { fields: { timeZone: ['Choose a valid time zone.'] } }),
    });
    renderAt('/settings', <SettingsPage />);
    await screen.findByLabelText('Site name');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findAllByText('Choose a valid time zone.')).toHaveLength(2);
  });

  it('shows only the sections the person may manage, and never reads the others', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session(['settings.registration.manage']),
      'GET /admin/settings/registration': () => json(200, { data: { open: true } }),
      'PUT /admin/settings/registration': (body) => json(200, { data: body }),
    });
    renderAt('/settings', <SettingsPage />);
    await userEvent.click(await screen.findByRole('radio', { name: /Closed/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Saved.')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'General' })).not.toBeInTheDocument();
    expect(calls.find((c) => c.key === 'PUT /admin/settings/registration')!.body).toEqual({ open: false });
    expect(calls.some((c) => c.key.includes('/general'))).toBe(false);
  });

  it('explains the missing permission instead of showing an empty page', async () => {
    const calls = mockApi({ 'GET /admin/auth/session': session(['users.view']) });
    renderAt('/settings', <SettingsPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('settings.general.manage');
    expect(calls.map((c) => c.key)).toEqual(['GET /admin/auth/session']);
  });
});

it('requires confirmation, creates a preview and reopens with maintenance permission alone', async () => {
  const url = 'https://example.test/#preview=sample';
  const calls = mockApi({
    'GET /admin/auth/session': session(['settings.maintenance.manage']),
    'GET /admin/settings/maintenance': () => json(200, { data: { enabled: false } }),
    'PUT /admin/settings/maintenance': (body) => json(200, { data: body }),
    'POST /admin/settings/maintenance/preview': () => json(200, { data: { url } }),
  });
  renderAt('/settings', <SettingsPage />);
  const close = await screen.findByRole('button', { name: 'Close site for maintenance' });
  expect(close).toBeDisabled();
  await userEvent.click(screen.getByRole('checkbox'));
  await userEvent.click(close);
  await userEvent.click(await screen.findByRole('button', { name: 'Create preview link' }));
  expect(await screen.findByRole('link', { name: 'Open read-only preview' })).toHaveAttribute('href', url);
  await userEvent.click(screen.getByRole('button', { name: 'Reopen site' }));
  expect(await screen.findByRole('checkbox')).not.toBeChecked();
  expect(screen.queryByRole('link', { name: 'Open read-only preview' })).toBeNull();
  expect(calls.filter((c) => c.key.startsWith('PUT')).map((c) => c.body)).toEqual([
    { enabled: true },
    { enabled: false },
  ]);
});
