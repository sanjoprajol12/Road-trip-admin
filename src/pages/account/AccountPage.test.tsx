import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { err, json, mockApi, renderAt } from '../../test/render';
import { Component as AccountPage } from './AccountPage';

const staff = {
  id: 'f6b4ef1e-1111-4111-8111-111111111111',
  email: 's@example.test',
  name: 'Sita',
  isAdmin: false,
  permissions: [],
};
const session = (csrf: string) => () =>
  json(200, { data: { staff, mfa: 'verified', csrfToken: csrf, expiresAt: null } });

describe('AccountPage', () => {
  it('requires both passwords and shows a wrong current password on its field', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': session('c1'),
      'PUT /admin/auth/password': () =>
        err(400, 'validation_failed', {
          fields: { currentPassword: ['The current password is not correct.'] },
        }),
    });
    renderAt('/account', <AccountPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Change password' }));
    expect(screen.getByRole('link', { name: 'Enter your current password.' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Choose a password.' })).toBeInTheDocument();
    expect(calls.filter((c) => c.key === 'PUT /admin/auth/password')).toHaveLength(0);
    await userEvent.type(screen.getByLabelText('Current password'), 'wrong current one');
    await userEvent.type(screen.getByLabelText('New password'), 'a long enough new passphrase');
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findAllByText('The current password is not correct.')).not.toHaveLength(0);
    expect(screen.getByLabelText('Current password')).toHaveAttribute('aria-invalid', 'true');
  });

  it('sends the CSRF token, then reads the session again so its new token comes from the server', async () => {
    const calls = mockApi({
      'GET /admin/auth/session': [session('c1'), session('c2')],
      'PUT /admin/auth/password': () => json(200, { data: { csrfToken: 'c2' } }),
    });
    renderAt('/account', <AccountPage />);
    await userEvent.type(await screen.findByLabelText('Current password'), 'current passphrase 1');
    await userEvent.type(screen.getByLabelText('New password'), 'a long enough new passphrase');
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('Password changed. Other devices were signed out.')).toBeInTheDocument();
    const put = calls.find((c) => c.key === 'PUT /admin/auth/password')!;
    expect((put.init.headers as Record<string, string>)['X-CSRF-Token']).toBe('c1');
    expect(calls.filter((c) => c.key === 'GET /admin/auth/session')).toHaveLength(2);
    expect(screen.getByLabelText('Current password')).toHaveValue('');
  });
});
