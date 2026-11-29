import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { captureLinkToken } from '../../features/auth/link-token';
import { err, json, mockApi, renderAt } from '../../test/render';
import { Component as ResetPasswordPage } from './ResetPasswordPage';

const TOKEN = 'reset-token-0123456789abcdefghijklmnopq';
const PASSWORD = 'a long enough new passphrase';
function openLink(hash = `#token=${TOKEN}`) {
  window.history.replaceState(null, '', `/reset-password${hash}`);
  captureLinkToken();
  expect(window.location.hash).toBe('');
}
const noToken = () => expect(document.body.innerHTML).not.toContain(TOKEN);

describe('ResetPasswordPage', () => {
  it('asks for the link when there is none, without calling the API', async () => {
    const calls = mockApi({});
    openLink('');
    renderAt('/reset-password', <ResetPasswordPage />);
    expect(screen.getByText('Open your reset link')).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it('shows a server field error, keeps the token for a corrected retry, then confirms', async () => {
    const calls = mockApi({
      'POST /admin/auth/password/reset': [
        () =>
          err(400, 'validation_failed', {
            fields: { password: ['This password has appeared in a known data breach.'] },
          }),
        () => json(200, { data: { status: 'ok' } }),
      ],
    });
    openLink();
    renderAt('/reset-password', <ResetPasswordPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Save the new password' }));
    expect(screen.getByRole('link', { name: 'Choose a password.' })).toBeInTheDocument();
    expect(calls).toHaveLength(0);
    await userEvent.type(screen.getByLabelText('New password'), 'password password');
    await userEvent.click(screen.getByRole('button', { name: 'Save the new password' }));
    expect((await screen.findAllByText(/known data breach/)).length).toBeGreaterThan(0);
    await userEvent.clear(screen.getByLabelText('New password'));
    await userEvent.type(screen.getByLabelText('New password'), PASSWORD);
    await userEvent.click(screen.getByRole('button', { name: 'Save the new password' }));
    expect(await screen.findByText('Password changed')).toBeInTheDocument();
    expect(calls.map((c) => (c.body as { token: string }).token)).toEqual([TOKEN, TOKEN]);
    noToken();
    expect(document.body.innerHTML).not.toContain(PASSWORD);
    expect(localStorage.length + sessionStorage.length).toBe(0);
  });

  it('explains an expired or used link and offers a new one', async () => {
    mockApi({ 'POST /admin/auth/password/reset': () => err(400, 'invalid_token') });
    openLink();
    renderAt('/reset-password', <ResetPasswordPage />);
    await userEvent.type(screen.getByLabelText('New password'), PASSWORD);
    await userEvent.click(screen.getByRole('button', { name: 'Save the new password' }));
    expect(await screen.findByText('This reset link cannot be used')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ask for a new link' })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
    noToken();
  });

  it('takes the token once under React StrictMode', async () => {
    const calls = mockApi({ 'POST /admin/auth/password/reset': () => json(200, { data: { status: 'ok' } }) });
    openLink();
    const router = createMemoryRouter([{ path: '/reset-password', element: <ResetPasswordPage /> }], {
      initialEntries: ['/reset-password'],
    });
    render(
      <StrictMode>
        <QueryClientProvider client={new QueryClient()}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </StrictMode>,
    );
    await userEvent.type(screen.getByLabelText('New password'), PASSWORD);
    await userEvent.click(screen.getByRole('button', { name: 'Save the new password' }));
    expect(await screen.findByText('Password changed')).toBeInTheDocument();
    expect(calls).toHaveLength(1);
    expect((calls[0]!.body as { token: string }).token).toBe(TOKEN);
  });
});
