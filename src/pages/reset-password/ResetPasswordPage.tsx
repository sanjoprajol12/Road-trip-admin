import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/Button';
import { ErrorSummary } from '../../components/ErrorSummary';
import { Field } from '../../components/Field';
import { pressingButton } from '../../components/press';
import { StatusPanel } from '../../components/StatusPanel';
import { hasLinkToken, takeLinkToken } from '../../features/auth/link-token';
import { api } from '../../features/auth/session';
import { errorText, t } from '../../i18n/en';
import { PublicLayout } from '../../layouts/PublicLayout';
import { ApiError } from '../../lib/api/client';

const passwordError = (p: string) =>
  !p ? t.form.newPasswordRequired : p.length < 12 || p.length > 128 ? t.form.passwordLength : undefined;

// /reset-password#token=… (30 minutes, single use; SA-9). B9 rules: the fragment was removed before the
// router started (link-token.ts); the token waits in a ref (never state or storage) until the reset is
// accepted or refused as invalid, so a corrected password can be sent again. It is never shown or logged.
export function Component() {
  const token = useRef<string | null>(null);
  const [view, setView] = useState<'form' | 'no-link' | 'invalid' | 'done'>(() =>
    hasLinkToken('/reset-password') ? 'form' : 'no-link',
  );
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [form, setForm] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    token.current ??= takeLinkToken('/reset-password');
  }, []);

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    const problem = passwordError(password);
    setError(problem);
    setForm(undefined);
    if (problem) return setAttempt((n) => n + 1);
    if (!token.current) return setView('invalid');
    setBusy(true);
    try {
      await api.resetPassword(token.current, password);
      token.current = null;
      setPassword('');
      setView('done');
    } catch (e) {
      if (e instanceof ApiError && e.code === 'invalid_token') {
        token.current = null;
        setView('invalid');
      } else {
        const field = e instanceof ApiError ? e.fields?.password?.[0] : undefined;
        if (field) setError(field);
        else setForm(errorText(e));
        setAttempt((n) => n + 1);
      }
    } finally {
      setBusy(false);
    }
  }

  const list = [form && { message: form }, error && { field: 'reset-password', message: error }].filter(
    Boolean,
  ) as { field?: string; message: string }[];
  const link = (to: string, text: string) => (
    <Link to={to} className="self-start font-semibold text-crimson-deep underline underline-offset-4">
      {text}
    </Link>
  );

  return (
    <PublicLayout title={t.reset.title}>
      {view === 'done' && (
        <>
          <StatusPanel kind="notice" title={t.reset.doneTitle}>
            {t.reset.done}
          </StatusPanel>
          {link('/sign-in', t.reset.signIn)}
        </>
      )}
      {view === 'no-link' && (
        <>
          <StatusPanel kind="notice" title={t.reset.noLinkTitle}>
            {t.reset.noLink}
          </StatusPanel>
          {link('/forgot-password', t.reset.again)}
        </>
      )}
      {view === 'invalid' && (
        <>
          <StatusPanel kind="notice" tone="danger" title={t.reset.invalidTitle}>
            {t.reset.invalid}
          </StatusPanel>
          {link('/forgot-password', t.reset.again)}
        </>
      )}
      {view === 'form' && (
        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
          <p className="text-muted">{t.reset.intro}</p>
          <ErrorSummary attempt={attempt} errors={list} />
          <Field
            id="reset-password"
            type="password"
            label={t.reset.password}
            hint={t.reset.passwordHint}
            error={error}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (!passwordError(e.target.value)) setError(undefined); // typing clears; blur only adds
            }}
            onBlur={() =>
              !pressingButton() && // F-1: the submit checks it instead
              password &&
              passwordError(password) &&
              setError(passwordError(password))
            }
            autoComplete="new-password"
            maxLength={128}
          />
          <Button type="submit" busy={busy} busyLabel={t.reset.submitting} className="self-start">
            {t.reset.submit}
          </Button>
        </form>
      )}
    </PublicLayout>
  );
}
