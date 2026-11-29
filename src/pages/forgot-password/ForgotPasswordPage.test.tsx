import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { err, json, mockApi, renderAt } from '../../test/render';
import { Component as ForgotPasswordPage } from './ForgotPasswordPage';

describe('ForgotPasswordPage', () => {
  it('validates, then gives the same answer for any address', async () => {
    const calls = mockApi({
      'POST /admin/auth/password/forgot': () => json(202, { data: { status: 'check_email' } }),
    });
    renderAt('/forgot-password', <ForgotPasswordPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Send the link' }));
    expect(screen.getByRole('link', { name: 'Enter your email address.' })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Email address'), 'nobody@example.test');
    await userEvent.click(screen.getByRole('button', { name: 'Send the link' }));
    expect(await screen.findByText('Check your email')).toBeInTheDocument();
    expect(screen.getByText(/If an active staff account uses this address/)).toBeInTheDocument();
    expect(calls).toEqual([expect.objectContaining({ body: { email: 'nobody@example.test' } })]);
  });

  it('explains a rate limit without losing the address', async () => {
    mockApi({ 'POST /admin/auth/password/forgot': () => err(429, 'rate_limited') });
    renderAt('/forgot-password', <ForgotPasswordPage />);
    await userEvent.type(screen.getByLabelText('Email address'), 'a@example.test');
    await userEvent.click(screen.getByRole('button', { name: 'Send the link' }));
    expect(await screen.findByText(/Too many attempts/)).toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toHaveValue('a@example.test');
  });
});
