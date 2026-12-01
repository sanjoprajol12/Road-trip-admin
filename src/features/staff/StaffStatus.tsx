import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { TextArea } from '../../components/TextArea';
import { errorText, t } from '../../i18n/en';
import { ApiError } from '../../lib/api/client';
import { ConfirmationCancelled, useCsrf, useRecentPassword } from '../auth/RecentPassword';
import { refreshSession } from '../auth/session';
import { STAFF_KEY, staffApi, type StaffMember, type StaffStatus } from './api';

// Staff status (S1.3b-P6): suspend, deactivate, reactivate, each confirmed in a dialog that names the person
// and the consequence, with a required reason. A recent password is asked once if the API needs it. The API's
// business rule refusal (the last active administrator; owner decision F4) is shown in the dialog.

const LABEL: Record<StaffStatus, string> = {
  suspended: t.staff.suspend,
  deactivated: t.staff.deactivate,
  active: t.staff.reactivate,
};
const TEXT = {
  suspended: { title: t.staff.suspendTitle, body: t.staff.suspendBody, confirm: t.staff.suspendConfirm },
  deactivated: {
    title: t.staff.deactivateTitle,
    body: t.staff.deactivateBody,
    confirm: t.staff.deactivateConfirm,
  },
  active: {
    title: t.staff.reactivateTitle,
    body: t.staff.reactivateBody,
    confirm: t.staff.reactivateConfirm,
  },
} as const;

export function StatusButtons({
  member,
  choices,
  onChoose,
}: {
  member: StaffMember;
  choices: StaffStatus[];
  onChoose: (status: StaffStatus) => void;
}) {
  return (
    <span className="flex flex-wrap gap-2">
      {choices.map((s) => (
        <Button
          key={s}
          variant={s === 'active' ? 'secondary' : 'danger'}
          aria-label={t.staff.actionNamed(LABEL[s], member.name)}
          onClick={() => onChoose(s)}
        >
          {LABEL[s]}
        </Button>
      ))}
    </span>
  );
}

const reasonError = (v: string) =>
  !v.trim()
    ? t.staff.reasonRequired
    : v.trim().length < 3 || v.trim().length > 500
      ? t.staff.reasonLength
      : undefined;

export function StatusDialog({
  target,
  onClose,
  onDone,
}: {
  target: { member: StaffMember; status: StaffStatus } | null;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const client = useQueryClient();
  const csrf = useCsrf();
  const { run, dialog } = useRecentPassword();
  const [reason, setReason] = useState('');
  const [reasonErr, setReasonErr] = useState<string>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(target);
  if (target && target !== shown) setShown(target);
  const status = shown?.status ?? 'suspended';
  const name = shown?.member.name ?? '';
  const text = TEXT[status];

  const close = () => {
    setReason('');
    setReasonErr(undefined);
    setError('');
    onClose();
  };

  async function confirm() {
    if (!target) return;
    const e = reasonError(reason);
    setReasonErr(e);
    if (e) return document.getElementById('staff-reason')?.focus();
    setBusy(true);
    setError('');
    try {
      await run(() => staffApi.setStatus(target.member.id, status, reason.trim(), csrf()));
      await Promise.all([
        refreshSession(client).catch(() => undefined),
        client.invalidateQueries({ queryKey: STAFF_KEY }),
      ]);
      setReason('');
      onDone(t.staff.done[status](name));
    } catch (err) {
      if (err instanceof ConfirmationCancelled) return;
      const field = err instanceof ApiError ? err.fields?.reason?.[0] : undefined;
      if (field) setReasonErr(field);
      else if (err instanceof ApiError && err.code === 'business_rule') setError(t.staff.lastAdmin);
      else setError(errorText(err));
      if (err instanceof ApiError && err.code === 'not_found')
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
              {t.staff.keep}
            </Button>
            <Button
              variant={status === 'active' ? 'primary' : 'dangerFilled'}
              busy={busy}
              busyLabel={t.staff.working}
              onClick={confirm}
            >
              {text.confirm}
            </Button>
          </>
        }
      >
        <p>{text.body}</p>
        <div className="mt-4">
          <TextArea
            id="staff-reason"
            label={t.staff.reasonLabel}
            hint={t.staff.reasonHint}
            error={reasonErr}
            value={reason}
            maxLength={500}
            onChange={(ev) => {
              setReason(ev.target.value);
              if (!reasonError(ev.target.value)) setReasonErr(undefined);
            }}
          />
        </div>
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
