import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';
import { ApiError } from '../../lib/api/client';
import { ConfirmPasswordDialog } from './ConfirmPasswordDialog';
import { SESSION_KEY, type StaffSession } from './session';

// Recent password (SECURITY_ARCHITECTURE §2.5, S1.3a). Privilege changes need the password re-entered within
// 10 minutes; the API answers 403 `password_confirmation_required` otherwise. `run(action)` calls the action;
// on that answer it asks for the password (POST /admin/auth/confirm-password) and then calls the action
// again, exactly once. A second refusal, or any other error, goes to the caller. Cancelling rejects with
// `ConfirmationCancelled`, which callers ignore.

export class ConfirmationCancelled extends Error {
  constructor() {
    super('cancelled');
    this.name = 'ConfirmationCancelled';
  }
}

const needsConfirmation = (e: unknown) =>
  e instanceof ApiError && e.code === 'password_confirmation_required';

/** The CSRF token of the current session, read at call time (it changes when the session rotates). */
export const useCsrf = () => {
  const client = useQueryClient();
  return useCallback(() => client.getQueryData<StaffSession>(SESSION_KEY)?.csrfToken ?? null, [client]);
};

/** `run` wraps a privileged action; render `dialog` once, outside any form. */
export function useRecentPassword() {
  const csrf = useCsrf();
  const [open, setOpen] = useState(false);
  const waiting = useRef<{ resolve: () => void; reject: (e: unknown) => void } | null>(null);

  const run = useCallback(async <T,>(action: () => Promise<T>): Promise<T> => {
    try {
      return await action();
    } catch (e) {
      if (!needsConfirmation(e)) throw e;
      await new Promise<void>((resolve, reject) => {
        waiting.current = { resolve, reject };
        setOpen(true);
      });
      return action(); // the one retry: whatever it answers goes to the caller
    }
  }, []);

  const finish = (outcome: 'confirmed' | 'cancelled') => {
    const w = waiting.current;
    waiting.current = null;
    setOpen(false);
    if (outcome === 'confirmed') w?.resolve();
    else w?.reject(new ConfirmationCancelled());
  };

  const dialog = (
    <ConfirmPasswordDialog
      open={open}
      csrf={csrf}
      onConfirmed={() => finish('confirmed')}
      onCancel={() => finish('cancelled')}
    />
  );
  return { run, dialog };
}
