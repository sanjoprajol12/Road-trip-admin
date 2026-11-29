import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { QrCode } from '../../components/QrCode';
import { StatusPanel } from '../../components/StatusPanel';
import { errorText, t } from '../../i18n/en';
import { ApiError } from '../../lib/api/client';
import { api } from './session';

type Step =
  | { kind: 'preparing' }
  | { kind: 'setup'; secret: string; uri: string }
  | { kind: 'codes'; codes: string[]; csrf: string }
  | { kind: 'ended' }
  | { kind: 'failed'; error: unknown };

// A failure that means the 15-minute enrolment session is gone (expired, reset by an administrator, or
// replaced by a newer link).
const sessionGone = (e: unknown) =>
  e instanceof ApiError &&
  ((e.status === 401 && e.code !== 'invalid_code') || e.code === 'enrolment_session_required');

/**
 * Steps 1–3 of first enrolment, inside an enrolment session (S1.1): authenticator key, confirmation code,
 * recovery codes. The key and the codes live only in this component's state and are dropped on continue.
 */
export function EnrolmentSteps({ csrf, onDone }: { csrf: string; onDone: (csrf: string) => Promise<void> }) {
  const [step, setStep] = useState<Step>({ kind: 'preparing' });
  const asked = useRef(false);

  useEffect(() => {
    if (asked.current) return; // once, also under React StrictMode's double effect in development
    asked.current = true;
    api.setupMfa(csrf).then(
      (s) => setStep({ kind: 'setup', secret: s.secret, uri: s.otpauthUri }),
      (e: unknown) => setStep(sessionGone(e) ? { kind: 'ended' } : { kind: 'failed', error: e }),
    );
  }, [csrf]);

  if (step.kind === 'preparing') return <StatusPanel kind="loading" message={t.enrol.preparing} />;
  if (step.kind === 'ended')
    return (
      <StatusPanel kind="notice" tone="danger" title={t.enrol.linkInvalidTitle}>
        {t.enrol.sessionEnded}
      </StatusPanel>
    );
  if (step.kind === 'failed') return <StatusPanel kind="error" error={step.error} />;
  if (step.kind === 'setup')
    return (
      <SetupStep
        secret={step.secret}
        uri={step.uri}
        csrf={csrf}
        onEnabled={(codes, next) => setStep({ kind: 'codes', codes, csrf: next })}
        onEnded={() => setStep({ kind: 'ended' })}
      />
    );
  return <RecoveryCodes codes={step.codes} onContinue={() => onDone(step.csrf)} />;
}

function SetupStep({
  secret,
  uri,
  csrf,
  onEnabled,
  onEnded,
}: {
  secret: string;
  uri: string;
  csrf: string;
  onEnabled: (codes: string[], csrf: string) => void;
  onEnded: () => void;
}) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const codeRef = useRef<HTMLInputElement>(null);

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    const digits = code.replace(/\s/g, '');
    if (!/^\d{6}$/.test(digits)) {
      setError(t.form.code);
      codeRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      const r = await api.enableMfa(digits, csrf);
      onEnabled(r.recoveryCodes, r.csrfToken);
    } catch (e) {
      if (sessionGone(e)) return onEnded();
      setError(errorText(e));
      setCode('');
      codeRef.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section aria-labelledby="step1" className="flex flex-col gap-4">
        <h2 id="step1" className="text-lg font-semibold">
          {t.enrol.step1}
        </h2>
        <p className="text-muted">{t.enrol.step1Intro}</p>
        <QrCode value={uri} label={t.enrol.qrLabel} />
        <div className="flex flex-col gap-2">
          <p className="font-semibold" id="key-label">
            {t.enrol.keyLabel}
          </p>
          <p
            aria-labelledby="key-label"
            className="font-mono text-lg tracking-wider break-all"
            data-testid="mfa-key"
          >
            {secret.match(/.{1,4}/g)!.join(' ')}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Button
              variant="secondary"
              onClick={() =>
                navigator.clipboard?.writeText(secret).then(
                  () => setCopied(true),
                  () => undefined,
                )
              }
            >
              {t.enrol.copyKey}
            </Button>
            <span role="status" className="text-sm text-success">
              {copied ? t.enrol.copied : ''}
            </span>
          </div>
          <a href={uri} className="self-start font-semibold text-crimson-deep underline underline-offset-4">
            {t.enrol.openApp}
          </a>
        </div>
      </section>
      <form onSubmit={submit} noValidate aria-labelledby="step2" className="flex flex-col gap-4">
        <h2 id="step2" className="text-lg font-semibold">
          {t.enrol.step2}
        </h2>
        <Field
          ref={codeRef}
          id="mfa-code"
          label={t.enrol.code}
          hint={t.enrol.codeHint}
          error={error}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={7}
          className="w-40 font-mono tracking-widest"
        />
        <Button type="submit" busy={busy} busyLabel={t.enrol.confirming} className="self-start">
          {t.enrol.confirm}
        </Button>
      </form>
    </>
  );
}

function RecoveryCodes({ codes, onContinue }: { codes: string[]; onContinue: () => Promise<void> }) {
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = `${t.enrol.downloadHeading}\n\n${codes.join('\n')}\n`;

  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = t.enrol.downloadName;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function next() {
    if (!saved) return setError(t.enrol.savedRequired);
    setBusy(true);
    try {
      await onContinue();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="step3" className="flex flex-col gap-4">
      <h2 id="step3" className="text-lg font-semibold">
        {t.enrol.step3}
      </h2>
      <p className="text-muted">{t.enrol.codesIntro}</p>
      <ul
        aria-label={t.enrol.codesLabel}
        className="grid grid-cols-1 gap-2 rounded-md border border-line bg-page p-4 font-mono text-lg sm:grid-cols-2"
      >
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-4">
        <Button
          variant="secondary"
          onClick={() =>
            navigator.clipboard?.writeText(text).then(
              () => setCopied(true),
              () => undefined,
            )
          }
        >
          {t.enrol.copyCodes}
        </Button>
        <Button variant="secondary" onClick={download}>
          {t.enrol.downloadCodes}
        </Button>
        <span role="status" className="text-sm text-success">
          {copied ? t.enrol.copied : ''}
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={saved}
            onChange={(e) => {
              setSaved(e.target.checked);
              setError(undefined);
            }}
            aria-describedby={error ? 'saved-error' : undefined}
            aria-invalid={error ? true : undefined}
            className="mt-1 h-5 w-5 accent-crimson"
          />
          <span>{t.enrol.saved}</span>
        </label>
        {error && (
          <p id="saved-error" className="text-sm text-danger">
            {error}
          </p>
        )}
      </div>
      <Button onClick={next} busy={busy} busyLabel={t.loading} className="self-start">
        {t.enrol.continue}
      </Button>
    </section>
  );
}
