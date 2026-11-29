import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { captureLinkToken } from '../../features/auth/link-token';
import { err, json, mockApi, renderAt } from '../../test/render';
import { Component as EnrolPage } from './EnrolPage';

const TOKEN = 'enrol-token-0123456789abcdefghijklmnop';
const staff = {
  id: 'f6b4ef1e-1111-4111-8111-111111111111',
  email: 'a@example.test',
  name: 'Asha Staff',
  isAdmin: false,
  permissions: [],
};
const codes = Array.from({ length: 10 }, (_, i) => `code${i}-abcd`);
const setup = () =>
  json(200, {
    data: { secret: 'JBSWY3DPEHPK3PXP', otpauthUri: 'otpauth://totp/X?secret=JBSWY3DPEHPK3PXP' },
  });

function openLink(hash = `#token=${TOKEN}`) {
  window.history.replaceState(null, '', `/enrol${hash}`);
  captureLinkToken();
  return renderAt('/enrol', <EnrolPage />);
}
const noToken = () => expect(document.body.innerHTML).not.toContain(TOKEN);

describe('EnrolPage', () => {
  it('runs the whole enrolment and hands over to the portal with the new session', async () => {
    const calls = mockApi({
      'POST /admin/auth/enrolment/start': () =>
        json(200, { data: { staff, mfa: 'enroll', csrfToken: 'c1' } }),
      'POST /admin/auth/mfa/setup': setup,
      'POST /admin/auth/mfa/enable': [
        () => err(401, 'invalid_code'),
        () => json(200, { data: { recoveryCodes: codes, csrfToken: 'c2' } }),
      ],
      'GET /admin/auth/session': () => json(200, { data: { staff, mfa: 'verified', csrfToken: 'c2' } }),
    });
    openLink();
    expect(window.location.hash).toBe('');
    expect(
      await screen.findByRole('img', { name: 'QR code for your authenticator app' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('mfa-key')).toHaveTextContent('JBSW Y3DP EHPK 3PXP');
    noToken();
    expect(calls[0]).toMatchObject({ key: 'POST /admin/auth/enrolment/start', body: { token: TOKEN } });
    expect((calls[1]!.init.headers as Record<string, string>)['X-CSRF-Token']).toBe('c1');

    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(screen.getByText('Enter the 6 digits from your app.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Code from the app'), '000000');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(
      await screen.findByText('That code is not correct. Check the app and try again.'),
    ).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Code from the app'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    const list = await screen.findByRole('list', { name: 'Recovery codes' });
    expect(list.querySelectorAll('li')).toHaveLength(10);
    await userEvent.click(screen.getByRole('button', { name: 'Continue to the staff portal' }));
    expect(screen.getByText('Confirm that you have stored the recovery codes first.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Continue to the staff portal' }));
    expect(await screen.findByText('at:overview')).toBeInTheDocument();
    expect(document.body.innerHTML).not.toContain('code0-abcd'); // dropped once the person moves on
    noToken();
    expect(calls.filter((c) => c.key === 'POST /admin/auth/enrolment/start')).toHaveLength(1);
    expect(localStorage.length + sessionStorage.length).toBe(0);
  });

  it('explains an expired or used link without showing the token', async () => {
    mockApi({ 'POST /admin/auth/enrolment/start': () => err(400, 'invalid_token') });
    openLink();
    expect(await screen.findByText('This set-up link cannot be used')).toBeInTheDocument();
    expect(
      screen.getByText(/has expired \(links last 15 minutes\) or has already been used/),
    ).toBeInTheDocument();
    noToken();
  });

  it('asks for the link when there is none, without calling the API', async () => {
    const calls = mockApi({});
    openLink('');
    expect(await screen.findByText('Open your set-up link')).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it('tells the person to reopen the link when the request never reached the server', async () => {
    mockApi({ 'POST /admin/auth/enrolment/start': () => Promise.reject(new TypeError('offline')) as never });
    openLink();
    expect(
      await screen.findByText(/could not be reached\. Open the link from your email again/),
    ).toBeInTheDocument();
    noToken();
  });

  it('says the set-up session ended when the API no longer accepts it', async () => {
    mockApi({
      'POST /admin/auth/enrolment/start': () =>
        json(200, { data: { staff, mfa: 'enroll', csrfToken: 'c1' } }),
      'POST /admin/auth/mfa/setup': () => err(401, 'unauthenticated'),
    });
    openLink();
    expect(await screen.findByText(/Your set-up session has ended/)).toBeInTheDocument();
    await waitFor(() => noToken());
  });

  it('sends the link exactly once under React StrictMode (effects run twice in development)', async () => {
    const calls = mockApi({
      'POST /admin/auth/enrolment/start': () =>
        json(200, { data: { staff, mfa: 'enroll', csrfToken: 'c1' } }),
      'POST /admin/auth/mfa/setup': setup,
    });
    window.history.replaceState(null, '', `/enrol#token=${TOKEN}`);
    captureLinkToken();
    const router = createMemoryRouter([{ path: '/enrol', element: <EnrolPage /> }], {
      initialEntries: ['/enrol'],
    });
    render(
      <StrictMode>
        <QueryClientProvider client={new QueryClient()}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </StrictMode>,
    );
    expect(
      await screen.findByRole('img', { name: 'QR code for your authenticator app' }),
    ).toBeInTheDocument();
    expect(calls.filter((c) => c.key === 'POST /admin/auth/enrolment/start')).toHaveLength(1);
    expect(calls.filter((c) => c.key === 'POST /admin/auth/mfa/setup')).toHaveLength(1);
  });
});
