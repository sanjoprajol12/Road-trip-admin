import { RiderLink } from './RiderLink';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { ErrorSummary } from '../../components/ErrorSummary';
import { Field } from '../../components/Field';
import { api, refreshSession, useStaffSession } from '../../features/auth/session';
import { errorText, t } from '../../i18n/en';
import { ApiError } from '../../lib/api/client';

type Errors = { current?: string; next?: string; form?: string };

// Your account (S1.2b): change your own password. The API ends every other session and gives this one a new
// id and CSRF token; the session state is then read again so its token and times come from the server.
export function Component() {
  const session = useStaffSession();
  const client = useQueryClient();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [summary, setSummary] = useState<Errors>({});
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    setDone(false);
    const found: Errors = {};
    if (!current) found.current = t.form.currentPasswordRequired;
    if (!next) found.next = t.form.newPasswordRequired;
    else if (next.length < 12 || next.length > 128) found.next = t.form.passwordLength;
    setErrors(found);
    setSummary(found);
    if (Object.keys(found).length) return setAttempt((n) => n + 1);
    setBusy(true);
    try {
      await api.changePassword(current, next, session.data?.csrfToken ?? null);
      setCurrent('');
      setNext('');
      await refreshSession(client);
      setDone(true);
    } catch (e) {
      const f = e instanceof ApiError ? e.fields : undefined;
      const found2: Errors = f
        ? { current: f.currentPassword?.[0], next: f.newPassword?.[0] }
        : { form: errorText(e) };
      setErrors(found2);
      setSummary(found2);
      setAttempt((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  const list = [
    summary.form && { message: summary.form },
    summary.current && { field: 'account-current', message: summary.current },
    summary.next && { field: 'account-next', message: summary.next },
  ].filter(Boolean) as { field?: string; message: string }[];

  return (
    <main id="main" className="max-w-[78rem] px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-[2rem] leading-tight font-semibold">{t.account.title}</h1>
      <section
        aria-labelledby="password-title"
        className="mt-8 max-w-xl rounded-md border border-line bg-page p-6"
      >
        <h2 id="password-title" className="text-lg font-semibold">
          {t.account.passwordTitle}
        </h2>
        <p className="mt-1 text-muted">{t.account.passwordIntro}</p>
        <form onSubmit={submit} noValidate className="mt-5 flex flex-col gap-5">
          <ErrorSummary attempt={attempt} errors={list} />
          <Field
            id="account-current"
            type="password"
            label={t.account.current}
            error={errors.current}
            value={current}
            onChange={(e) => {
              setCurrent(e.target.value);
              if (e.target.value) setErrors((x) => ({ ...x, current: undefined }));
            }}
            autoComplete="current-password"
            maxLength={1024}
          />
          <Field
            id="account-next"
            type="password"
            label={t.account.next}
            hint={t.account.nextHint}
            error={errors.next}
            value={next}
            onChange={(e) => {
              setNext(e.target.value);
              const v = e.target.value;
              if (v.length >= 12 && v.length <= 128) setErrors((x) => ({ ...x, next: undefined }));
            }}
            autoComplete="new-password"
            maxLength={128}
          />
          <Button type="submit" busy={busy} busyLabel={t.account.submitting} className="self-start">
            {t.account.submit}
          </Button>
          <p role="status" className="font-semibold text-success">
            {done ? t.account.done : ''}
          </p>
        </form>
      </section>
      <RiderLink />
    </main>
  );
}
