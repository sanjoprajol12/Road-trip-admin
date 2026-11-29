import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { errorText, t } from '../../i18n/en';
import { api, noteSessionEnd, setSession, signedOut, useStaffSession } from './session';

// Session time limits (S1.2b, WCAG 2.2.1). The times come from the server (`expiresAt`), compared with the
// server's clock (`clockOffsetMs`). Nothing here talks to the API on a timer: only "Stay signed in" makes a
// request, and that request is what extends the idle time on the server. The absolute end cannot be extended.
const WARN_IDLE_MS = 2 * 60_000;
const WARN_ABSOLUTE_MS = 5 * 60_000;
export type EndReason = 'idle' | 'absolute';

/** Time left in words, in 30-second steps, so a screen reader hears it at most every 30 seconds. */
function inWords(ms: number) {
  const s = Math.ceil(ms / 1000);
  if (s < 60) return t.idle.lessThanMinute;
  const steps = Math.ceil(s / 30) * 30;
  return t.idle.minutes(Math.floor(steps / 60), steps % 60 === 30);
}
const clock = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Kathmandu',
});

export function IdleWarning() {
  const session = useStaffSession();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [now, setNow] = useState(() => Date.now());
  const [absoluteSeen, setAbsoluteSeen] = useState(false);
  const [staying, setStaying] = useState(false);
  const [error, setError] = useState<string>();
  const ending = useRef(false);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000); // a local clock tick, never a request
    return () => clearInterval(id);
  }, []);

  const data = session.data;
  const expires = data?.staff ? data.expiresAt : null;
  const serverNow = now + (data?.clockOffsetMs ?? 0);
  const idleLeft = expires ? Date.parse(expires.idle) - serverNow : Infinity;
  const absoluteLeft = expires ? Date.parse(expires.absolute) - serverNow : Infinity;
  const left = Math.min(idleLeft, absoluteLeft);
  const reason: EndReason = absoluteLeft <= idleLeft ? 'absolute' : 'idle';

  useEffect(() => {
    if (!expires || left > 0 || ending.current) return;
    ending.current = true;
    // End the server session too, then explain on the sign-in page.
    void api
      .logout(data?.csrfToken ?? null)
      .catch(() => undefined)
      .then(() => {
        noteSessionEnd(reason);
        setSession(client, signedOut);
        navigate('/sign-in', { replace: true, state: { ended: reason } });
      });
  }, [expires, left, reason, data?.csrfToken, client, navigate]);

  async function stay() {
    setStaying(true);
    setError(undefined);
    try {
      await session.refetch({ throwOnError: true });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setStaying(false);
    }
  }
  async function signOutNow() {
    ending.current = true;
    await api.logout(data?.csrfToken ?? null).catch(() => undefined);
    noteSessionEnd(null);
    setSession(client, signedOut);
    navigate('/sign-in', { replace: true });
  }

  const idleOpen = left > 0 && reason === 'idle' && idleLeft <= WARN_IDLE_MS;
  const absoluteOpen = left > 0 && reason === 'absolute' && absoluteLeft <= WARN_ABSOLUTE_MS && !absoluteSeen;

  return (
    <>
      <Dialog
        open={idleOpen}
        title={t.idle.title}
        actions={
          <>
            <Button onClick={stay} busy={staying} busyLabel={t.idle.staying}>
              {t.idle.stay}
            </Button>
            <Button variant="secondary" onClick={signOutNow}>
              {t.idle.signOut}
            </Button>
          </>
        }
      >
        <p aria-live="polite">{t.idle.body(inWords(idleLeft))}</p>
        {error && <p className="mt-2 text-danger">{error}</p>}
      </Dialog>
      <Dialog
        open={absoluteOpen}
        title={t.idle.absoluteTitle}
        onCancel={() => setAbsoluteSeen(true)}
        actions={
          <>
            <Button onClick={() => setAbsoluteSeen(true)}>{t.idle.ok}</Button>
            <Button variant="secondary" onClick={signOutNow}>
              {t.idle.signOut}
            </Button>
          </>
        }
      >
        <p>
          {t.idle.absoluteBody(expires ? `${clock.format(Date.parse(expires.absolute))} (Nepal time)` : '')}
        </p>
      </Dialog>
    </>
  );
}
