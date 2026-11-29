import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { captureLinkToken } from '../../features/auth/link-token';
import { err, json, mockApi, renderAt } from '../../test/render';
import { Component as AcceptInvitationPage } from './AcceptInvitationPage';

const TOKEN = 'invite-token-0123456789abcdefghijklmn';
const staff = {
  id: 'f6b4ef1e-1111-4111-8111-111111111111',
  email: 'n@example.test',
  name: 'New Staff',
  isAdmin: false,
  permissions: [],
};
const PASSWORD = 'a long enough passphrase';

function openInvitation() {
  window.history.replaceState(null, '', `/accept-invitation#token=${TOKEN}`);
  captureLinkToken();
  return renderAt('/accept-invitation', <AcceptInvitationPage />);
}

describe('AcceptInvitationPage', () => {
  it('validates before sending, with an error summary that links to each field', async () => {
    const calls = mockApi({});
    openInvitation();
    await userEvent.click(await screen.findByRole('button', { name: 'Accept and continue' }));
    expect(screen.getByRole('heading', { name: 'Please correct the following:' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Enter your name.' })).toBeInTheDocument();
    expect(screen.getByLabelText('Choose a password')).toHaveAttribute('aria-invalid', 'true');
    await userEvent.type(screen.getByLabelText('Your name'), 'N');
    await userEvent.type(screen.getByLabelText('Choose a password'), 'short');
    await userEvent.click(screen.getByRole('button', { name: 'Accept and continue' }));
    expect(screen.getAllByText('Use 2 to 80 characters.').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Use 12 to 128 characters.').length).toBeGreaterThan(0);
    expect(calls).toHaveLength(0);
  });

  it('shows server field errors, keeps the token for a corrected retry, then starts enrolment', async () => {
    const calls = mockApi({
      'POST /admin/auth/invitations/accept': [
        () =>
          err(400, 'validation_failed', {
            fields: { password: ['This password has appeared in a known data breach.'] },
          }),
        () => json(201, { data: { staff, mfa: 'enroll', csrfToken: 'c1' } }),
      ],
      'POST /admin/auth/mfa/setup': () =>
        json(200, {
          data: { secret: 'JBSWY3DPEHPK3PXP', otpauthUri: 'otpauth://totp/X?secret=JBSWY3DPEHPK3PXP' },
        }),
    });
    openInvitation();
    await userEvent.type(await screen.findByLabelText('Your name'), 'New Staff');
    await userEvent.type(screen.getByLabelText('Choose a password'), 'password password');
    await userEvent.click(screen.getByRole('button', { name: 'Accept and continue' }));
    expect((await screen.findAllByText(/known data breach/)).length).toBeGreaterThan(0);
    await userEvent.clear(screen.getByLabelText('Choose a password'));
    await userEvent.type(screen.getByLabelText('Choose a password'), PASSWORD);
    await userEvent.click(screen.getByRole('button', { name: 'Accept and continue' }));
    expect(
      await screen.findByRole('img', { name: 'QR code for your authenticator app' }),
    ).toBeInTheDocument();
    const accepts = calls.filter((c) => c.key === 'POST /admin/auth/invitations/accept');
    expect(accepts.map((c) => (c.body as { token: string }).token)).toEqual([TOKEN, TOKEN]);
    expect(document.body.innerHTML).not.toContain(TOKEN);
    expect(document.body.innerHTML).not.toContain(PASSWORD);
  });

  it('explains an invitation that cannot be used', async () => {
    mockApi({ 'POST /admin/auth/invitations/accept': () => err(400, 'invalid_token') });
    openInvitation();
    await userEvent.type(await screen.findByLabelText('Your name'), 'New Staff');
    await userEvent.type(screen.getByLabelText('Choose a password'), PASSWORD);
    await userEvent.click(screen.getByRole('button', { name: 'Accept and continue' }));
    expect(await screen.findByText('This invitation cannot be used')).toBeInTheDocument();
    expect(document.body.innerHTML).not.toContain(TOKEN);
  });
});
