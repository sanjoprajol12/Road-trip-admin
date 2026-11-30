import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../lib/api/client';
import { err, json, mockApi, renderAt } from '../../test/render';
import { ConfirmationCancelled, useRecentPassword } from './RecentPassword';

const refused = () =>
  new ApiError(403, 'password_confirmation_required', 'Please confirm your password first.', 'req-1');

/** Runs `action` through useRecentPassword and shows how it ended. */
function Harness({ action }: { action: () => Promise<string> }) {
  const { run, dialog } = useRecentPassword();
  const [outcome, setOutcome] = useState('');
  return (
    <>
      <button
        type="button"
        onClick={() =>
          run(action).then(
            (v) => setOutcome(`done:${v}`),
            (e) =>
              setOutcome(e instanceof ConfirmationCancelled ? 'cancelled' : `failed:${(e as ApiError).code}`),
          )
        }
      >
        Act
      </button>
      <p>outcome:{outcome}</p>
      {dialog}
    </>
  );
}

const confirmCalls = (calls: ReturnType<typeof mockApi>) =>
  calls.filter((c) => c.key === 'POST /admin/auth/confirm-password');

describe('recent password (S1.3a)', () => {
  it('asks for the password on password_confirmation_required, then repeats the action once', async () => {
    const calls = mockApi({
      'POST /admin/auth/confirm-password': () => json(200, { data: { status: 'ok' } }),
    });
    const action = vi.fn().mockRejectedValueOnce(refused()).mockResolvedValueOnce('saved');
    renderAt('/', <Harness action={action} />);
    await userEvent.click(screen.getByRole('button', { name: 'Act' }));
    // Focus on the password field is a browser behaviour of showModal(): checked in e2e/roles.spec.ts.
    const dialog = await screen.findByRole('dialog', { name: 'Confirm your password' });
    expect(dialog).toHaveTextContent('You will not be asked again for 10 minutes.');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm and continue' }));
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(confirmCalls(calls)).toHaveLength(0);
    await userEvent.type(screen.getByLabelText('Your password'), 'my passphrase');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm and continue' }));
    expect(await screen.findByText('outcome:done:saved')).toBeInTheDocument();
    expect(action).toHaveBeenCalledTimes(2);
    expect(confirmCalls(calls)).toHaveLength(1);
    expect(confirmCalls(calls)[0]!.body).toEqual({ password: 'my passphrase' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('retries at most once: a second refusal goes to the caller without asking again', async () => {
    const calls = mockApi({
      'POST /admin/auth/confirm-password': () => json(200, { data: { status: 'ok' } }),
    });
    const action = vi.fn().mockRejectedValue(refused());
    renderAt('/', <Harness action={action} />);
    await userEvent.click(screen.getByRole('button', { name: 'Act' }));
    await userEvent.type(await screen.findByLabelText('Your password'), 'my passphrase');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm and continue' }));
    expect(await screen.findByText('outcome:failed:password_confirmation_required')).toBeInTheDocument();
    expect(action).toHaveBeenCalledTimes(2);
    expect(confirmCalls(calls)).toHaveLength(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps the dialog open on a wrong password and repeats nothing until it is right', async () => {
    const calls = mockApi({
      'POST /admin/auth/confirm-password': [
        () => err(401, 'invalid_credentials'),
        () => json(200, { data: { status: 'ok' } }),
      ],
    });
    const action = vi.fn().mockRejectedValueOnce(refused()).mockResolvedValueOnce('saved');
    renderAt('/', <Harness action={action} />);
    await userEvent.click(screen.getByRole('button', { name: 'Act' }));
    await userEvent.type(await screen.findByLabelText('Your password'), 'wrong one');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm and continue' }));
    expect(await screen.findByText('The password is not correct.')).toBeInTheDocument();
    expect(screen.getByLabelText('Your password')).toHaveAttribute('aria-invalid', 'true');
    expect(action).toHaveBeenCalledTimes(1);
    await userEvent.clear(screen.getByLabelText('Your password'));
    await userEvent.type(screen.getByLabelText('Your password'), 'right one');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm and continue' }));
    expect(await screen.findByText('outcome:done:saved')).toBeInTheDocument();
    expect(action).toHaveBeenCalledTimes(2);
    expect(confirmCalls(calls)).toHaveLength(2);
  });

  it('cancels without repeating the action, and clears the password', async () => {
    mockApi({});
    const action = vi.fn().mockRejectedValue(refused());
    renderAt('/', <Harness action={action} />);
    await userEvent.click(screen.getByRole('button', { name: 'Act' }));
    await userEvent.type(await screen.findByLabelText('Your password'), 'typed then cancelled');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('outcome:cancelled')).toBeInTheDocument();
    expect(action).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Act' }));
    expect(await screen.findByLabelText('Your password')).toHaveValue('');
  });

  it('passes any other error straight to the caller, without the dialog', async () => {
    mockApi({});
    const action = vi.fn().mockRejectedValue(new ApiError(403, 'forbidden', 'No.'));
    renderAt('/', <Harness action={action} />);
    await userEvent.click(screen.getByRole('button', { name: 'Act' }));
    expect(await screen.findByText('outcome:failed:forbidden')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(action).toHaveBeenCalledTimes(1);
  });
});
