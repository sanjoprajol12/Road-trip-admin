import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { StatusPanel } from '../../components/StatusPanel';
import { errorText, t } from '../../i18n/en';
import { ApiError, apiGet } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
import { ConfirmationCancelled, useCsrf, useRecentPassword } from '../auth/RecentPassword';
import { refreshSession, useStaffSession } from '../auth/session';
import { ROLES_KEY } from '../roles/api';
import { grantBlock, STAFF_KEY, staffApi, type StaffMember } from './api';

// Change a staff member's roles (S1.3b-P7): PUT /admin/staff/:id/roles (users.roles.manage + users.manage_staff
// + a recent password; the role list needs roles.manage, owner decision 1). The API applies the grant rule to
// the whole new set, so the screen explains beforehand: roles you cannot give are disabled; roles they hold
// that you cannot give can only be removed; only administrators change an administrator's roles. Saving ends
// their sessions so the change applies at once (G20).

type Role = components['schemas']['Role'];

export function RolesDialog({
  member,
  onClose,
  onDone,
}: {
  member: StaffMember | null;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [shown, setShown] = useState(member);
  if (member && member !== shown) setShown(member);
  // The password dialog renders beside this one, never inside it (as in the invite and status dialogs).
  const { run, dialog } = useRecentPassword();
  return (
    <>
      <Dialog open={!!member} title={t.staff.rolesTitle(shown?.name ?? '')} onCancel={onClose}>
        <p>{t.staff.rolesBody}</p>
        {/* Keyed by the person, so each opening starts from their current roles. */}
        {shown && (
          <RolesForm
            key={shown.id + (member ? 'open' : 'closed')}
            member={shown}
            run={run}
            onClose={onClose}
            onDone={onDone}
          />
        )}
      </Dialog>
      {dialog}
    </>
  );
}

function RolesForm({
  member,
  run,
  onClose,
  onDone,
}: {
  member: StaffMember;
  run: ReturnType<typeof useRecentPassword>['run'];
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const client = useQueryClient();
  const csrf = useCsrf();
  const staff = useStaffSession().data?.staff;
  const roles = useQuery({
    queryKey: ROLES_KEY,
    queryFn: ({ signal }) =>
      apiGet<components['schemas']['RoleList']>('/admin/roles', signal).then((r) => r.data),
  });
  const [chosen, setChosen] = useState<Set<string> | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!staff) return null;
  if (member.roles.includes('admin') && !staff.isAdmin)
    return (
      <div className="mt-4 text-ink">
        <StatusPanel kind="notice" title={t.staff.rolesAdminOnly}>
          {t.staff.rolesBody}
        </StatusPanel>
        <Button variant="secondary" className="mt-4" onClick={onClose}>
          {t.staff.rolesCancel}
        </Button>
      </div>
    );
  if (roles.isPending) return <StatusPanel kind="loading" message={t.staff.rolesLoading} />;
  if (roles.isError) return <StatusPanel kind="error" error={roles.error} onRetry={() => roles.refetch()} />;

  const all = roles.data;
  const initial = new Set(all.filter((r) => member.roles.includes(r.slug)).map((r) => r.id));
  const selected = chosen ?? initial;
  const heldBlocked = all.filter((r) => initial.has(r.id) && grantBlock(staff, r));

  async function save() {
    const roleIds = all.filter((r) => selected.has(r.id)).map((r) => r.id);
    const unchanged = roleIds.length === initial.size && roleIds.every((id) => initial.has(id));
    if (unchanged) return onDone(t.staff.rolesUnchanged(member.name));
    setBusy(true);
    setError('');
    try {
      await run(() => staffApi.setRoles(member.id, roleIds, csrf()));
      await Promise.all([
        refreshSession(client).catch(() => undefined),
        client.invalidateQueries({ queryKey: STAFF_KEY }),
        client.invalidateQueries({ queryKey: ROLES_KEY }), // holder counts changed
      ]);
      onDone(t.staff.rolesSaved(member.name));
    } catch (e) {
      if (e instanceof ConfirmationCancelled) return;
      setError(e instanceof ApiError && e.code === 'business_rule' ? t.staff.rolesLastAdmin : errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const toggle = (r: Role, on: boolean) =>
    setChosen(() => {
      const next = new Set(selected);
      if (on) next.add(r.id);
      else next.delete(r.id);
      return next;
    });

  return (
    <>
      <fieldset className="mt-4 text-ink">
        <legend className="font-semibold">{t.staff.rolesLegend}</legend>
        {heldBlocked.length > 0 && (
          <p className="mt-1 text-sm text-warning">
            {t.staff.rolesHeldBlocked(heldBlocked.map((r) => r.name).join(', '))}
          </p>
        )}
        <ul className="mt-2">
          {all.map((r) => {
            const blocked = grantBlock(staff, r);
            // A held role they cannot give stays removable; anything else they cannot give is disabled.
            const disabled = !!blocked && !initial.has(r.id);
            const id = `staff-role-${r.id}`;
            return (
              <li key={r.id}>
                <label htmlFor={id} className="flex min-h-11 items-start gap-3 py-2">
                  <input
                    id={id}
                    type="checkbox"
                    className="mt-1 size-5 shrink-0 accent-crimson disabled:opacity-60"
                    checked={selected.has(r.id)}
                    disabled={disabled || busy}
                    onChange={(e) => toggle(r, e.target.checked)}
                  />
                  <span className={disabled ? 'text-muted' : ''}>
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
      </fieldset>
      {error && (
        <p role="alert" className="mt-3 font-semibold text-danger">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          {t.staff.rolesCancel}
        </Button>
        <Button busy={busy} busyLabel={t.staff.rolesSaving} onClick={save}>
          {t.staff.rolesSave}
        </Button>
      </div>
    </>
  );
}
