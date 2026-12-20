import { useId, useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Field } from '../../components/Field';
import { errorText, t } from '../../i18n/en';
import { ApiError, apiSend } from '../../lib/api/client';

// The recent-password dialog (S1.3a), opened by useRecentPassword. The password lives only in this dialog's
// state and is cleared whenever it closes. Esc and Cancel close it unless the confirmation is in progress.
// showModal() puts focus on the first control, the password field (checked in the browser tests).
export function ConfirmPasswordDialog({
  open,
  csrf,
  onConfirmed,
  onCancel,
}: {
  open: boolean;
  csrf: () => string | null;
  onConfirmed: () => void;
  onCancel: () => void;
}) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  // One id per instance: a page can hold several of these dialogs (Staff: invite, status, roles), and a fixed
  // id tied each label to the first input in the document, not its own (found and fixed in S1.3b-P7).
  const fieldId = `confirm-password-${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;

  const close = (then: () => void) => {
    setPassword('');
    setError(undefined);
    then();
  };

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    if (!password) return setError(t.confirmPassword.required);
    setBusy(true);
    try {
      await apiSend('POST', '/admin/auth/confirm-password', { password }, csrf());
      close(onConfirmed);
    } catch (e) {
      setError(
        e instanceof ApiError && e.code === 'invalid_credentials' ? t.confirmPassword.wrong : errorText(e),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} title={t.confirmPassword.title} onCancel={busy ? undefined : () => close(onCancel)}>
      <p>{t.confirmPassword.body}</p>
      <form onSubmit={submit} noValidate className="mt-5 flex flex-col gap-5 text-ink">
        <Field
          id={fieldId}
          type="password"
          label={t.confirmPassword.password}
          error={error}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (e.target.value) setError(undefined);
          }}
          autoComplete="current-password"
          maxLength={1024}
        />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" busy={busy} busyLabel={t.confirmPassword.submitting}>
            {t.confirmPassword.submit}
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => close(onCancel)}>
            {t.confirmPassword.cancel}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
