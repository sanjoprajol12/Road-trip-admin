import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { errorText, t } from '../../i18n/en';
import { ApiError } from '../../lib/api/client';
import { ConfirmationCancelled, useCsrf, useRecentPassword } from '../auth/RecentPassword';
import { refreshSession } from '../auth/session';
import { runMoreAction, STAFF_KEY, type MoreAction, type StaffMember } from './api';

// Other staff actions (S1.3b-P8): sign out everywhere (users.sessions.revoke), send a password reset link
// (users.password_reset + users.manage_staff, active accounts only; the sender never sees the password, P6),
// and reset two-step verification (users.manage_staff + a recent password; ends their sessions and emails a
// set-up link if the account is active). Each is confirmed in a dialog naming the person and the consequence.

export function MoreButtons({
  member,
  choices,
  onChoose,
}: {
  member: StaffMember;
  choices: MoreAction[];
  onChoose: (action: MoreAction) => void;
}) {
  return (
    <>
      {choices.map((a) => (
        <Button
          key={a}
          variant={a === 'mfaReset' ? 'danger' : 'secondary'}
          aria-label={t.staff.more.named(t.staff.more[a].label, member.name)}
          onClick={() => onChoose(a)}
        >
          {t.staff.more[a].label}
        </Button>
      ))}
    </>
  );
}

export function MoreDialog({
  target,
  onClose,
  onDone,
}: {
  target: { member: StaffMember; action: MoreAction } | null;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const client = useQueryClient();
  const csrf = useCsrf();
  const { run, dialog } = useRecentPassword();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(target);
  if (target && target !== shown) setShown(target);
  const action = shown?.action ?? 'signOut';
  const text = t.staff.more[action];
  const name = shown?.member.name ?? '';

  const close = () => {
    setError('');
    onClose();
  };

  async function confirm() {
    if (!target) return;
    setBusy(true);
    setError('');
    try {
      await run(() => runMoreAction(action, target.member.id, csrf()));
      await Promise.all([
        refreshSession(client).catch(() => undefined),
        client.invalidateQueries({ queryKey: STAFF_KEY }), // MFA state changes after a reset
      ]);
      onDone(text.done(name));
    } catch (e) {
      if (e instanceof ConfirmationCancelled) return;
      setError(e instanceof ApiError && e.code === 'business_rule' ? t.staff.more.inactive : errorText(e));
      if (e instanceof ApiError && e.code === 'not_found')
        await client.invalidateQueries({ queryKey: STAFF_KEY });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Dialog
        open={!!target}
        title={text.title(name)}
        onCancel={busy ? undefined : close}
        actions={
          <>
            <Button variant="secondary" onClick={close} disabled={busy}>
              {t.staff.more.cancel}
            </Button>
            <Button
              variant={action === 'mfaReset' ? 'dangerFilled' : 'primary'}
              busy={busy}
              busyLabel={t.staff.more.working}
              onClick={confirm}
            >
              {text.confirm}
            </Button>
          </>
        }
      >
        <p>{text.body}</p>
        {error && (
          <p role="alert" className="mt-3 font-semibold text-danger">
            {error}
          </p>
        )}
      </Dialog>
      {dialog}
    </>
  );
}
