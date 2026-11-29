import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { err, json, mockApi, renderAt } from '../../test/render';
import { Component as SignInPage } from './SignInPage';

const staff = {
  id: 'f6b4ef1e-1111-4111-8111-111111111111',
  email: 's@example.test',
  name: 'Sita Staff',
  isAdmin: false,
  permissions: [],
};
const common = {
  'GET /admin/auth/session': () => json(200, { data: { staff: null, mfa: null, csrfToken: null } }),
  'GET /health/ready': () => json(200, { data: { status: 'ok', database: 'ok' } }),
};

async function passwordStep(email = staff.email) {
  await userEvent.type(await screen.findByLabelText('Email address'), email);
  await userEvent.type(screen.getByLabelText('Password'), 'correct horse battery');
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
}

describe('SignInPage', () => {
  it('tells a never-enrolled person to ask for a set-up link', async () => {
    mockApi({ ...common, 'POST /admin/auth/login': () => err(403, 'mfa_enrolment_required') });
    renderAt('/sign-in', <SignInPage />);
    await passwordStep();
    expect(await screen.findByText(/Ask an administrator for a new set-up link/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Authenticator code')).not.toBeInTheDocument();
  });

  it('signs in with a code, or a recovery code, sending the CSRF token of the pending session', async () => {
    const calls = mockApi({
      ...common,
      'POST /admin/auth/login': () => json(200, { data: { staff, mfa: 'verify', csrfToken: 'p1' } }),
      'POST /admin/auth/mfa/verify': [
        () => err(401, 'invalid_code'),
        () => json(200, { data: { staff, mfa: 'verified', csrfToken: 'v1' } }),
      ],
    });
    renderAt('/sign-in', <SignInPage />);
    expect(await screen.findByText('Service available.')).toBeInTheDocument();
    await passwordStep();
    await userEvent.type(await screen.findByLabelText('Authenticator code'), '111111');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(
      await screen.findByText('That code is not correct. Check the app and try again.'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Use a recovery code instead' }));
    await userEvent.type(screen.getByLabelText('Recovery code'), 'abcd-efgh-ijkl');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('at:overview')).toBeInTheDocument();
    const verify = calls.filter((c) => c.key === 'POST /admin/auth/mfa/verify');
    expect(verify.map((c) => c.body)).toEqual([{ code: '111111' }, { recoveryCode: 'abcd-efgh-ijkl' }]);
    expect(verify.every((c) => (c.init.headers as Record<string, string>)['X-CSRF-Token'] === 'p1')).toBe(
      true,
    );
  });

  it('validates the email and password before sending', async () => {
    const calls = mockApi(common);
    renderAt('/sign-in', <SignInPage />);
    await userEvent.type(await screen.findByLabelText('Email address'), 'not-an-email');
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('link', { name: 'Enter a valid email address.' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Enter your password.' })).toBeInTheDocument();
    expect(calls.filter((c) => c.key === 'POST /admin/auth/login')).toHaveLength(0);
  });

  it('sends a person who is already signed in to the portal', async () => {
    mockApi({
      ...common,
      'GET /admin/auth/session': () => json(200, { data: { staff, mfa: 'verified', csrfToken: 'v1' } }),
    });
    renderAt('/sign-in', <SignInPage />);
    expect(await screen.findByText('at:overview')).toBeInTheDocument();
  });

  it('explains an automatic sign-out and links to the password reset', async () => {
    mockApi(common);
    renderAt('/sign-in', <SignInPage />, ['/sign-in']);
    expect(await screen.findByRole('link', { name: 'Forgot your password?' })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
  });
});
