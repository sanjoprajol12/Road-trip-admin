import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { TextArea } from '../../components/TextArea';
import { errorText, t } from '../../i18n/en';
import { ApiError } from '../../lib/api/client';
import { useCsrf } from '../auth/RecentPassword';
import { refreshSession } from '../auth/session';
import { RIDERS_KEY, ridersApi, type Rider, type RiderAction } from './api';

// Rider actions (S1.3b-P3): suspend (reason), reinstate (reason; the API requires one too) and sign out
// everywhere. A button appears only for staff holding its permission; the API checks it again. Each action is
// confirmed in a dialog that names the rider and the consequence. After a change the list and the session are
// read again (the idle warning stays accurate), and the result is announced in the page's status line.

export interface Allowed {
  suspend: boolean;
  reinstate: boolean;
  signOut: boolean;
}

export function RowActions({
  rider,
  allowed,
  onAction,
}: {
  rider: Rider;
  allowed: Allowed;
  onAction: (action: RiderAction) => void;
}) {
  if (rider.status === 'deactivated')
    return <span className="text-sm text-muted">{t.riders.deactivatedNote}</span>;
  return (
    <span className="flex flex-wrap gap-2">
      {rider.status === 'active' && allowed.suspend && (
        <Button
          variant="danger"
          aria-label={t.riders.suspendNamed(rider.displayName)}
          onClick={() => onAction('suspend')}
        >
          {t.riders.suspend}
        </Button>
      )}
      {rider.status === 'suspended' && allowed.reinstate && (
        <Button
          variant="secondary"
          aria-label={t.riders.reinstateNamed(rider.displayName)}
          onClick={() => onAction('reinstate')}
        >
          {t.riders.reinstate}
        </Button>
      )}
      {allowed.signOut && (
        <Button
          variant="secondary"
          aria-label={t.riders.signOutNamed(rider.displayName)}
          onClick={() => onAction('signOut')}
        >
          {t.riders.signOut}
        </Button>
      )}
    </span>
  );
}

const TEXT = {
  suspend: {
    title: t.riders.suspendTitle,
    body: t.riders.suspendBody,
    confirm: t.riders.suspendConfirm,
    keep: t.riders.suspendKeep,
    hint: t.riders.suspendReasonHint,
    done: t.riders.suspended,
  },
  reinstate: {
    title: t.riders.reinstateTitle,
    body: t.riders.reinstateBody,
    confirm: t.riders.reinstateConfirm,
    keep: t.riders.cancel,
    hint: t.riders.reinstateReasonHint,
    done: t.riders.reinstated,
  },
  signOut: {
    title: t.riders.signOutTitle,
    body: t.riders.signOutBody,
    confirm: t.riders.signOutConfirm,
    keep: t.riders.cancel,
    hint: undefined,
    done: t.riders.signedOut,
  },
} as const;

const reasonError = (v: string) =>
  !v.trim()
    ? t.riders.reasonRequired
    : v.trim().length < 3 || v.trim().length > 500
      ? t.riders.reasonLength
      : undefined;

/** The confirmation for one action on one rider. Closed when `target` is null. */
export function ActionDialog({
  target,
  onClose,
  onDone,
}: {
  target: { rider: Rider; action: RiderAction } | null;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const client = useQueryClient();
  const csrf = useCsrf();
  const [reason, setReason] = useState('');
  const [reasonErr, setReasonErr] = useState<string>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // Keeps the text while the dialog closes.
  const [shown, setShown] = useState(target);
  if (target && target !== shown) setShown(target);
  const action = shown?.action ?? 'signOut';
  const text = TEXT[action];
  const name = shown?.rider.displayName ?? '';

  const close = () => {
    setReason('');
    setReasonErr(undefined);
    setError('');
    onClose();
  };

  async function confirm() {
    if (!target) return;
    if (action !== 'signOut') {
      const e = reasonError(reason);
      setReasonErr(e);
      if (e) return document.getElementById('rider-reason')?.focus();
    }
    setBusy(true);
    setError('');
    try {
      await ridersApi.run(action, target.rider.id, reason.trim(), csrf());
      await Promise.all([
        refreshSession(client).catch(() => undefined),
        client.invalidateQueries({ queryKey: RIDERS_KEY }),
      ]);
      setReason('');
      onDone(text.done(name));
    } catch (e) {
      const field = e instanceof ApiError ? e.fields?.reason?.[0] : undefined;
      if (field) setReasonErr(field);
      else setError(errorText(e));
      // The status changed elsewhere: show the current list behind the dialog.
      if (e instanceof ApiError && (e.code === 'invalid_transition' || e.code === 'not_found'))
        await client.invalidateQueries({ queryKey: RIDERS_KEY });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={!!target}
      title={text.title(name)}
      onCancel={busy ? undefined : close}
      actions={
        <>
          <Button variant="secondary" onClick={close} disabled={busy}>
            {text.keep}
          </Button>
          <Button
            variant={action === 'reinstate' ? 'primary' : 'dangerFilled'}
            busy={busy}
            busyLabel={t.riders.working}
            onClick={confirm}
          >
            {text.confirm}
          </Button>
        </>
      }
    >
      <p>{text.body}</p>
      {action !== 'signOut' && (
        <div className="mt-4">
          <TextArea
            id="rider-reason"
            label={t.riders.reasonLabel}
            hint={text.hint}
            error={reasonErr}
            value={reason}
            maxLength={500}
            onChange={(e) => {
              setReason(e.target.value);
              if (!reasonError(e.target.value)) setReasonErr(undefined);
            }}
          />
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 font-semibold text-danger">
          {error}
        </p>
      )}
    </Dialog>
  );
}
