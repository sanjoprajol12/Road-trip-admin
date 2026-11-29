import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { StatusPanel } from '../../components/StatusPanel';
import { EnrolmentSteps } from '../../features/auth/EnrolmentSteps';
import { hasLinkToken, takeLinkToken } from '../../features/auth/link-token';
import { api, refreshSession } from '../../features/auth/session';
import { t } from '../../i18n/en';
import { PublicLayout } from '../../layouts/PublicLayout';
import { ApiError } from '../../lib/api/client';

type State =
  | { kind: 'opening' }
  | { kind: 'no-link' }
  | { kind: 'invalid' }
  | { kind: 'unsent' }
  | { kind: 'failed'; error: unknown }
  | { kind: 'enrolling'; csrf: string };

// /enrol#token=… (S1.1 set-up link, 15 minutes, single use). The token was removed from the URL before the
// router started (link-token.ts); here it is taken once and sent straight to the API, never stored.
export function Component() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [state, setState] = useState<State>(() =>
    hasLinkToken('/enrol') ? { kind: 'opening' } : { kind: 'no-link' },
  );
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // once, also under React StrictMode's double effect in development
    started.current = true;
    const token = takeLinkToken('/enrol');
    if (!token) return;
    api.startEnrolment(token).then(
      (s) => setState({ kind: 'enrolling', csrf: s.csrfToken! }),
      (e: unknown) =>
        setState(
          e instanceof ApiError && e.code === 'invalid_token'
            ? { kind: 'invalid' }
            : e instanceof ApiError && e.status === 0
              ? { kind: 'unsent' }
              : { kind: 'failed', error: e },
        ),
    );
  }, []);

  return (
    <PublicLayout title={t.enrol.title}>
      {state.kind === 'opening' && <StatusPanel kind="loading" message={t.enrol.opening} />}
      {state.kind === 'no-link' && (
        <StatusPanel kind="notice" title={t.enrol.noLinkTitle}>
          {t.enrol.noLink}
        </StatusPanel>
      )}
      {state.kind === 'invalid' && (
        <StatusPanel kind="notice" tone="danger" title={t.enrol.linkInvalidTitle}>
          {t.enrol.linkInvalid}
        </StatusPanel>
      )}
      {state.kind === 'unsent' && (
        <StatusPanel kind="notice" tone="danger" title={t.enrol.linkInvalidTitle}>
          {t.enrol.linkUnsent}
        </StatusPanel>
      )}
      {state.kind === 'failed' && <StatusPanel kind="error" error={state.error} />}
      {state.kind === 'enrolling' && (
        <EnrolmentSteps
          csrf={state.csrf}
          onDone={async () => {
            await refreshSession(client);
            navigate('/', { replace: true });
          }}
        />
      )}
    </PublicLayout>
  );
}
