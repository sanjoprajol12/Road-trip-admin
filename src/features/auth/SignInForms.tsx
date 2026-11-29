import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../components/Button';
import { ErrorSummary } from '../../components/ErrorSummary';
import { Field } from '../../components/Field';
import { errorText, t } from '../../i18n/en';
import { ApiError } from '../../lib/api/client';
import { api, noteSessionEnd, setSession } from './session';

// Staff sign-in (SA-1): password, then an authenticator code or a one-time recovery code (Q-27).
// Passwords and codes stay in this component's state only, and the password is cleared after step 1.
export function SignInForms({ from }: { from: string }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [step, setStep] = useState<'password' | 'code'>('password');
  const [csrf, setCsrf] = useState<string | null>(null);
  const [useRecovery, setUseRecovery] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; code?: string; form?: string }>(
    {},
  );
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0); // a failed submit: the error summary takes focus
  const codeRef = useRef<HTMLInputElement>(null);
  const focusSummary = () => setAttempt((n) => n + 1);
  // Move focus to the code field once the second step is on screen (and when switching code type).
  useEffect(() => {
    if (step === 'code') codeRef.current?.focus();
  }, [step, useRecovery]);

  async function submitPassword(ev: FormEvent) {
    ev.preventDefault();
    const found: typeof errors = {};
    if (!email.trim()) found.email = t.form.emailRequired;
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) found.email = t.form.email;
    if (!password) found.password = t.form.passwordRequired;
    setErrors(found);
    if (Object.keys(found).length) return focusSummary();
    setBusy(true);
    try {
      const s = await api.login(email.trim(), password);
      setPassword('');
      setCsrf(s.csrfToken);
      setStep('code');
    } catch (e) {
      setErrors({ form: errorText(e) });
      focusSummary();
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(ev: FormEvent) {
    ev.preventDefault();
    const value = code.trim();
    if (useRecovery ? value.length < 6 : !/^\d{6}$/.test(value.replace(/\s/g, ''))) {
      setErrors({ code: useRecovery ? t.form.recoveryRequired : t.form.code });
      return codeRef.current?.focus();
    }
    setBusy(true);
    try {
      const body = useRecovery ? { recoveryCode: value } : { code: value.replace(/\s/g, '') };
      const s = await api.verify(body, csrf);
      noteSessionEnd(null);
      setSession(client, s);
      navigate(from, { replace: true });
    } catch (e) {
      // The password step's session lasts 10 minutes; after that, start again.
      if (e instanceof ApiError && e.status === 401 && e.code !== 'invalid_code') {
        setStep('password');
        setErrors({ form: errorText(e) });
        return focusSummary();
      }
      setErrors({ code: errorText(e) });
      setCode('');
      codeRef.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  const list = [
    errors.form && { message: errors.form },
    errors.email && { field: 'signin-email', message: errors.email },
    errors.password && { field: 'signin-password', message: errors.password },
  ].filter(Boolean) as { field?: string; message: string }[];

  if (step === 'password')
    return (
      <form onSubmit={submitPassword} noValidate className="flex flex-col gap-5">
        <p className="text-muted">{t.signIn.intro}</p>
        <ErrorSummary attempt={attempt} errors={list} />
        <Field
          id="signin-email"
          type="email"
          label={t.signIn.email}
          error={errors.email}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="username"
          maxLength={254}
        />
        <Field
          id="signin-password"
          type="password"
          label={t.signIn.password}
          error={errors.password}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          maxLength={1024}
        />
        <Button type="submit" busy={busy} busyLabel={t.signIn.submitting} className="self-start">
          {t.signIn.submit}
        </Button>
      </form>
    );

  return (
    <form onSubmit={submitCode} noValidate aria-labelledby="code-title" className="flex flex-col gap-5">
      <h2 id="code-title" className="text-lg font-semibold">
        {t.signIn.codeTitle}
      </h2>
      <p className="text-muted">{useRecovery ? t.signIn.recoveryHint : t.signIn.codeIntro}</p>
      <Field
        ref={codeRef}
        key={useRecovery ? 'recovery' : 'code'}
        id="signin-code"
        label={useRecovery ? t.signIn.recoveryCode : t.signIn.code}
        hint={useRecovery ? undefined : t.signIn.codeHint}
        error={errors.code}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        inputMode={useRecovery ? 'text' : 'numeric'}
        autoComplete="one-time-code"
        maxLength={useRecovery ? 20 : 7}
        className="w-56 font-mono tracking-widest"
      />
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button type="submit" busy={busy} busyLabel={t.signIn.verifying}>
          {t.signIn.verify}
        </Button>
        <Button
          variant="quiet"
          onClick={() => {
            setUseRecovery((r) => !r);
            setCode('');
            setErrors({});
          }}
        >
          {useRecovery ? t.signIn.useCode : t.signIn.useRecovery}
        </Button>
        <Button
          variant="quiet"
          onClick={() => {
            setStep('password');
            setCode('');
            setErrors({});
          }}
        >
          {t.signIn.startOver}
        </Button>
      </div>
    </form>
  );
}
