import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/Button';
import { ErrorSummary } from '../../components/ErrorSummary';
import { Field } from '../../components/Field';
import { StatusPanel } from '../../components/StatusPanel';
import { api } from '../../features/auth/session';
import { errorText, t } from '../../i18n/en';
import { PublicLayout } from '../../layouts/PublicLayout';
import { ApiError } from '../../lib/api/client';

const looksLikeEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

// Staff "forgot password" (SA-9). The API answers the same for any address, and so does this page.
export function Component() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();
  const [form, setForm] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    const value = email.trim();
    const problem = !value ? t.form.emailRequired : looksLikeEmail(value) ? undefined : t.form.email;
    setError(problem);
    setForm(undefined);
    if (problem) return setAttempt((n) => n + 1);
    setBusy(true);
    try {
      await api.forgotPassword(value);
      setSent(true);
    } catch (e) {
      if (e instanceof ApiError && e.fields?.email) setError(t.form.email);
      else setForm(errorText(e));
      setAttempt((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  const list = [form && { message: form }, error && { field: 'forgot-email', message: error }].filter(
    Boolean,
  ) as { field?: string; message: string }[];

  return (
    <PublicLayout title={t.forgot.title}>
      {sent ? (
        <StatusPanel kind="notice" title={t.forgot.sentTitle}>
          {t.forgot.sent}
        </StatusPanel>
      ) : (
        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
          <p className="text-muted">{t.forgot.intro}</p>
          <ErrorSummary attempt={attempt} errors={list} />
          <Field
            id="forgot-email"
            type="email"
            label={t.forgot.email}
            error={error}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            maxLength={254}
          />
          <Button type="submit" busy={busy} busyLabel={t.forgot.submitting} className="self-start">
            {t.forgot.submit}
          </Button>
        </form>
      )}
      <Link to="/sign-in" className="self-start font-semibold text-crimson-deep underline underline-offset-4">
        {t.forgot.back}
      </Link>
    </PublicLayout>
  );
}
