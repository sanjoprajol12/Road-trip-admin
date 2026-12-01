import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { ErrorSummary } from '../../components/ErrorSummary';
import { Field } from '../../components/Field';
import { StatusPanel } from '../../components/StatusPanel';
import { errorText, t } from '../../i18n/en';
import { ApiError, apiGet, apiSend } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
import { ConfirmationCancelled, useCsrf, useRecentPassword } from '../auth/RecentPassword';
import { refreshSession, useStaffSession } from '../auth/session';
import { canSee } from '../nav/items';
import { ROLES_KEY } from '../roles/api';
import { grantBlock } from './api';

// Invite staff (S1.3b-P5): POST /admin/staff/invitations (users.invite + a recent password, through
// useRecentPassword: asked once, the request repeated once). Role choices only for staff who also hold
// roles.manage, the permission that reads roles (owner decision 1); others invite without roles and are told
// why. Roles the person cannot grant are shown disabled with the reason; the API applies the grant rule anyway.

type Errors = { email?: string; name?: string; roles?: string; form?: string };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function InviteDialog({
  open,
  onClose,
  onSent,
}: {
  open: boolean;
  onClose: () => void;
  onSent: (email: string) => void;
}) {
  const client = useQueryClient();
  const csrf = useCsrf();
  const { run, dialog } = useRecentPassword();
  const staff = useStaffSession().data?.staff;
  const canChooseRoles = !!staff && canSee(staff, 'roles.manage');
  const roles = useQuery({
    queryKey: ROLES_KEY,
    queryFn: ({ signal }) =>
      apiGet<components['schemas']['RoleList']>('/admin/roles', signal).then((r) => r.data),
    enabled: open && canChooseRoles,
  });
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [roleIds, setRoleIds] = useState<Set<string>>(new Set());
  const [errors, setErrors] = useState<Errors>({});
  const [summary, setSummary] = useState<Errors>({});
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setEmail('');
    setName('');
    setRoleIds(new Set());
    setErrors({});
    setSummary({});
  };
  const close = () => {
    reset();
    onClose();
  };
  const emailError = (v: string) =>
    !v.trim() ? t.staff.emailRequired : EMAIL.test(v.trim()) ? undefined : t.staff.emailInvalid;
  const nameError = (v: string) =>
    !v.trim()
      ? t.staff.nameRequired
      : v.trim().length < 2 || v.trim().length > 80
        ? t.staff.nameLength
        : undefined;

  const show = (found: Errors) => {
    setErrors(found);
    setSummary(found);
    setAttempt((n) => n + 1);
  };

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    const found: Errors = {};
    const e1 = emailError(email);
    const e2 = nameError(name);
    if (e1) found.email = e1;
    if (e2) found.name = e2;
    if (Object.keys(found).length) return show(found);
    setErrors({});
    setSummary({});
    setBusy(true);
    const body = { email: email.trim(), name: name.trim(), roleIds: [...roleIds] };
    try {
      await run(() => apiSend<unknown>('POST', '/admin/staff/invitations', body, csrf()));
      await refreshSession(client).catch(() => undefined);
      reset();
      onSent(body.email.toLowerCase());
    } catch (e) {
      if (e instanceof ConfirmationCancelled) return;
      const f = e instanceof ApiError ? e.fields : undefined;
      if (e instanceof ApiError && e.code === 'conflict') show({ email: t.staff.emailTaken });
      else if (f && (f.email || f.name || f.roleIds))
        show({ email: f.email?.[0], name: f.name?.[0], roles: f.roleIds?.[0] });
      else show({ form: errorText(e) });
    } finally {
      setBusy(false);
    }
  }

  const list = [
    summary.form && { message: summary.form },
    summary.email && { field: 'invite-email', message: summary.email },
    summary.name && { field: 'invite-name', message: summary.name },
    summary.roles && { message: summary.roles },
  ].filter(Boolean) as { field?: string; message: string }[];

  return (
    <>
      <Dialog open={open} title={t.staff.inviteTitle} onCancel={busy ? undefined : close}>
        <p>{t.staff.inviteIntro}</p>
        <form onSubmit={submit} noValidate className="mt-5 flex flex-col gap-5 text-ink">
          <ErrorSummary attempt={attempt} errors={list} />
          <Field
            id="invite-email"
            type="email"
            label={t.staff.inviteEmail}
            error={errors.email}
            value={email}
            maxLength={254}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => {
              setEmail(e.target.value);
              if (!emailError(e.target.value)) setErrors((x) => ({ ...x, email: undefined }));
            }}
          />
          <Field
            id="invite-name"
            label={t.staff.inviteName}
            hint={t.staff.inviteNameHint}
            error={errors.name}
            value={name}
            maxLength={80}
            autoComplete="off"
            onChange={(e) => {
              setName(e.target.value);
              if (!nameError(e.target.value)) setErrors((x) => ({ ...x, name: undefined }));
            }}
          />
          {canChooseRoles ? (
            <fieldset>
              <legend className="font-semibold">{t.staff.inviteRoles}</legend>
              <p className="text-sm text-muted">{t.staff.inviteRolesHint}</p>
              {roles.isPending ? (
                <StatusPanel kind="loading" message={t.staff.inviteRolesLoading} />
              ) : roles.isError ? (
                <StatusPanel kind="error" error={roles.error} onRetry={() => roles.refetch()} />
              ) : (
                <ul className="mt-2">
                  {roles.data.map((r) => {
                    const blocked = staff ? grantBlock(staff, r) : null;
                    const id = `invite-role-${r.id}`;
                    return (
                      <li key={r.id}>
                        <label htmlFor={id} className="flex min-h-11 items-start gap-3 py-2">
                          <input
                            id={id}
                            type="checkbox"
                            className="mt-1 size-5 shrink-0 accent-crimson disabled:opacity-60"
                            checked={roleIds.has(r.id)}
                            disabled={!!blocked}
                            onChange={(e) =>
                              setRoleIds((s) => {
                                const next = new Set(s);
                                if (e.target.checked) next.add(r.id);
                                else next.delete(r.id);
                                return next;
                              })
                            }
                          />
                          <span className={blocked ? 'text-muted' : ''}>
                            {r.name}
                            <span className="block text-sm text-muted">
                              {r.slug}
                              {blocked && ` · ${blocked}`}
                            </span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </fieldset>
          ) : (
            <p className="text-sm text-muted">{t.staff.inviteNoRoleAccess}</p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" busy={busy} busyLabel={t.staff.inviteSending}>
              {t.staff.inviteSend}
            </Button>
            <Button variant="secondary" disabled={busy} onClick={close}>
              {t.staff.inviteCancel}
            </Button>
          </div>
        </form>
      </Dialog>
      {/* Outside the invite dialog's form: the password dialog holds its own form. */}
      {dialog}
    </>
  );
}
