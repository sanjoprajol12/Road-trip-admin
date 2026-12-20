import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../components/Button';
import { ErrorSummary } from '../../components/ErrorSummary';
import { Field } from '../../components/Field';
import { pressingButton } from '../../components/press';
import { StatusPanel } from '../../components/StatusPanel';
import { EnrolmentSteps } from '../../features/auth/EnrolmentSteps';
import { hasLinkToken, takeLinkToken } from '../../features/auth/link-token';
import { api, refreshSession } from '../../features/auth/session';
import { errorText, t } from '../../i18n/en';
import { PublicLayout } from '../../layouts/PublicLayout';
import { ApiError } from '../../lib/api/client';

type Errors = { name?: string; password?: string; form?: string };

function validate(name: string, password: string): Errors {
  const e: Errors = {};
  const n = name.trim().length;
  if (!n) e.name = t.form.nameRequired;
  else if (n < 2 || n > 80) e.name = t.form.nameLength;
  if (!password) e.password = t.form.newPasswordRequired;
  else if (password.length < 12 || password.length > 128) e.password = t.form.passwordLength;
  return e;
}

// Blur only adds an error and typing a valid value removes it, so the form never shifts under a click.
const nameError = (name: string) => validate(name, 'x'.repeat(12)).name;
const passwordError = (password: string) => validate('ok', password).password;

// /accept-invitation#token=… (72 hours, single use). The invitation leads straight into enrolment (S1.1).
// The token waits in a ref (component memory, never state or storage) until the invitation is accepted or
// refused as invalid, so a corrected password can be sent again; it is never shown or logged.
export function Component() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const token = useRef<string | null>(null);
  const [view, setView] = useState<'form' | 'no-link' | 'invalid' | { csrf: string }>(() =>
    hasLinkToken('/accept-invitation') ? 'form' : 'no-link',
  );
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  // The summary changes only on submit, so it never shifts the form under a click (blur updates fields only).
  const [summaryErrors, setSummaryErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0); // a failed submit: the error summary takes focus

  useEffect(() => {
    token.current ??= takeLinkToken('/accept-invitation');
  }, []);

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    const found = validate(name, password);
    setErrors(found);
    setSummaryErrors(found);
    if (Object.keys(found).length) return setAttempt((n) => n + 1);
    if (!token.current) return setView('invalid');
    setBusy(true);
    try {
      const s = await api.acceptInvitation(token.current, name.trim(), password);
      token.current = null;
      setPassword('');
      setView({ csrf: s.csrfToken! });
    } catch (e) {
      if (e instanceof ApiError && e.code === 'invalid_token') {
        token.current = null;
        setView('invalid');
      } else {
        const f = e instanceof ApiError ? e.fields : undefined;
        const next = f ? { name: f.name?.[0], password: f.password?.[0] } : { form: errorText(e) };
        setErrors(next);
        setSummaryErrors(next);
        setAttempt((n) => n + 1);
      }
    } finally {
      setBusy(false);
    }
  }

  if (typeof view === 'object')
    return (
      <PublicLayout title={t.enrol.title}>
        <EnrolmentSteps
          csrf={view.csrf}
          onDone={async () => {
            await refreshSession(client);
            navigate('/', { replace: true });
          }}
        />
      </PublicLayout>
    );

  const list = [
    summaryErrors.form && { message: summaryErrors.form },
    summaryErrors.name && { field: 'invite-name', message: summaryErrors.name },
    summaryErrors.password && { field: 'invite-password', message: summaryErrors.password },
  ].filter(Boolean) as { field?: string; message: string }[];

  return (
    <PublicLayout title={t.invitation.title}>
      {view === 'no-link' && (
        <StatusPanel kind="notice" title={t.invitation.noLinkTitle}>
          {t.invitation.noLink}
        </StatusPanel>
      )}
      {view === 'invalid' && (
        <StatusPanel kind="notice" tone="danger" title={t.invitation.invalidTitle}>
          {t.invitation.invalid}
        </StatusPanel>
      )}
      {view === 'form' && (
        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
          <p className="text-muted">{t.invitation.intro}</p>
          <ErrorSummary attempt={attempt} errors={list} />
          <Field
            id="invite-name"
            label={t.invitation.name}
            hint={t.invitation.nameHint}
            error={errors.name}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!nameError(e.target.value)) setErrors((x) => ({ ...x, name: undefined }));
            }}
            onBlur={() =>
              !pressingButton() && // F-1: the submit checks it instead
              name &&
              nameError(name) &&
              setErrors((x) => ({ ...x, name: nameError(name) }))
            }
            autoComplete="name"
            maxLength={80}
          />
          <Field
            id="invite-password"
            type="password"
            label={t.invitation.password}
            hint={t.invitation.passwordHint}
            error={errors.password}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (!passwordError(e.target.value)) setErrors((x) => ({ ...x, password: undefined }));
            }}
            onBlur={() =>
              !pressingButton() && // F-1: the submit checks it instead
              password &&
              passwordError(password) &&
              setErrors((x) => ({ ...x, password: passwordError(password) }))
            }
            autoComplete="new-password"
            maxLength={128}
          />
          <Button type="submit" busy={busy} busyLabel={t.invitation.submitting} className="self-start">
            {t.invitation.submit}
          </Button>
        </form>
      )}
    </PublicLayout>
  );
}
