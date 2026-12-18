import { useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { StatusPanel } from '../../components/StatusPanel';
import { ConfirmationCancelled, useCsrf, useRecentPassword } from '../auth/RecentPassword';
import { refreshSession, useStaffSession } from '../auth/session';
import { canManage, ROLES_KEY, rolesApi, useRoles, type Role } from './api';
import { errorText, t } from '../../i18n/en';

// Roles (S1.3a): every role with its type, permission count and holders. Create and edit open the role
// editor; delete asks for confirmation naming the role. What the person may not do is explained in the row,
// never just hidden (DESIGN_SYSTEM §7); the API enforces every rule itself. Completed actions are announced
// in an inline status line (owner decision F7).

const cell = 'flex gap-3 py-1 md:table-cell md:px-3 md:py-3 md:align-top';
const cellLabel = 'w-24 shrink-0 font-semibold text-muted md:hidden';
const linkButton =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-sm border px-4 font-semibold';

export function RolesList() {
  const roles = useRoles();
  const staff = useStaffSession().data?.staff;
  const location = useLocation();
  const navigate = useNavigate();
  const [status, setStatus] = useState('');
  const [target, setTarget] = useState<Role | null>(null);

  // The editor reports "created" or "saved" through navigation state. It is moved into the live region after
  // the first render (so screen readers announce it) and removed from history (so a reload does not repeat it).
  const passed = (location.state as { status?: string } | null)?.status;
  useEffect(() => {
    if (!passed) return;
    // No cleanup: clearing the history state re-runs this effect, which must not cancel the message.
    setTimeout(() => setStatus(passed), 0);
    navigate('.', { replace: true, state: null });
  }, [passed, navigate]);

  return (
    <main id="main" className="max-w-[78rem] px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-[68ch]">
          <h1 className="text-[2rem] leading-tight font-semibold">{t.roles.title}</h1>
          <p className="mt-2 text-muted">{t.roles.intro}</p>
        </div>
        <Link
          to="/roles/new"
          className={`${linkButton} border-crimson bg-crimson text-white hover:bg-crimson-deep`}
        >
          <Plus aria-hidden="true" size={20} strokeWidth={1.75} />
          {t.roles.create}
        </Link>
      </div>
      <p role="status" className="mt-4 font-semibold text-success">
        {status}
      </p>

      <div className="mt-4">
        {roles.isPending ? (
          <StatusPanel kind="loading" message={t.roles.loading} />
        ) : roles.isError ? (
          <StatusPanel kind="error" error={roles.error} onRetry={() => roles.refetch()} />
        ) : !roles.data.length ? (
          <StatusPanel kind="notice" title={t.roles.empty}>
            {t.roles.intro}
          </StatusPanel>
        ) : (
          <div className="min-w-0 overflow-x-auto">
            <table className="w-full border-collapse bg-page text-left">
              <caption className="sr-only">{t.roles.title}</caption>
              <thead className="hidden md:table-header-group">
                <tr className="border-b border-line-strong">
                  {[t.roles.name, t.roles.type, t.roles.permissionCount, t.roles.staff, t.roles.actions].map(
                    (h) => (
                      <th key={h} scope="col" className="sticky top-0 bg-page px-3 py-3 font-semibold">
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {roles.data.map((role) => (
                  <RoleRow
                    key={role.id}
                    role={role}
                    manageable={!!staff && canManage(staff, role)}
                    onDelete={() => {
                      setStatus('');
                      setTarget(role);
                    }}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <DeleteRole
        role={target}
        onClose={() => setTarget(null)}
        onDeleted={(name) => {
          setTarget(null);
          setStatus(t.roles.deleted(name));
        }}
      />
    </main>
  );
}

function RoleRow({ role, manageable, onDelete }: { role: Role; manageable: boolean; onDelete: () => void }) {
  const reasonId = useId();
  const isAdminRole = role.slug === 'admin';
  const deleteBlocked = role.isSystem
    ? t.roles.noDeleteBuiltIn
    : role.staffCount > 0
      ? t.roles.noDeleteHeld(role.staffCount)
      : null;

  return (
    <tr className="block border-b border-line px-4 py-3 md:table-row md:px-0 md:py-0">
      <th scope="row" className={`${cell} text-left font-normal`}>
        <span className={cellLabel}>{t.roles.name}</span>
        <span>
          <span className="block font-semibold">{role.name}</span>
          <span className="block text-sm text-muted">{role.slug}</span>
        </span>
      </th>
      <td className={cell}>
        <span className={cellLabel}>{t.roles.type}</span>
        {role.isSystem ? t.roles.builtIn : t.roles.custom}
      </td>
      <td className={cell}>
        <span className={cellLabel}>{t.roles.permissionCount}</span>
        {isAdminRole ? t.roles.all(role.permissions.length) : role.permissions.length}
      </td>
      <td className={cell}>
        <span className={cellLabel}>{t.roles.staff}</span>
        {t.roles.staffCount(role.staffCount)}
      </td>
      <td className={cell}>
        <span className={cellLabel}>{t.roles.actions}</span>
        {isAdminRole ? (
          <span className="text-sm text-muted">{t.roles.fixed}</span>
        ) : !manageable ? (
          <span className="text-sm text-muted">{t.roles.notYours}</span>
        ) : (
          <span className="flex flex-col gap-2">
            <span className="flex flex-wrap gap-2">
              <Link
                to={`/roles/${role.id}`}
                aria-label={t.roles.editNamed(role.name)}
                className={`${linkButton} border-ink text-ink hover:bg-surface-subtle`}
              >
                {t.roles.edit}
              </Link>
              <Button
                variant="danger"
                aria-label={t.roles.deleteNamed(role.name)}
                disabled={!!deleteBlocked}
                aria-describedby={deleteBlocked ? reasonId : undefined}
                onClick={onDelete}
              >
                {t.roles.delete}
              </Button>
            </span>
            {deleteBlocked && (
              <span id={reasonId} className="text-sm text-muted">
                {deleteBlocked}
              </span>
            )}
          </span>
        )}
      </td>
    </tr>
  );
}

function DeleteRole({
  role,
  onClose,
  onDeleted,
}: {
  role: Role | null;
  onClose: () => void;
  onDeleted: (name: string) => void;
}) {
  const client = useQueryClient();
  const csrf = useCsrf();
  const { run, dialog } = useRecentPassword();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Keeps the title while the dialog closes.
  const [shown, setShown] = useState<Role | null>(null);
  if (role && role !== shown) setShown(role);

  const close = () => {
    setError('');
    onClose();
  };

  async function confirm() {
    if (!role) return;
    setBusy(true);
    setError('');
    try {
      await run(() => rolesApi.remove(role.id, csrf()));
      await Promise.all([
        refreshSession(client).catch(() => undefined),
        client.invalidateQueries({ queryKey: ROLES_KEY }),
      ]);
      onDeleted(role.name);
    } catch (e) {
      if (!(e instanceof ConfirmationCancelled)) setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Dialog
        open={!!role}
        title={t.roles.deleteTitle(shown?.name ?? '')}
        onCancel={busy ? undefined : close}
        actions={
          <>
            <Button variant="secondary" onClick={close} disabled={busy}>
              {t.roles.deleteKeep}
            </Button>
            <Button variant="dangerFilled" busy={busy} busyLabel={t.roles.deleting} onClick={confirm}>
              {t.roles.deleteConfirm}
            </Button>
          </>
        }
      >
        <p>{t.roles.deleteBody}</p>
        {error && (
          <p role="alert" className="mt-3 font-semibold text-danger">
            {error}
          </p>
        )}
      </Dialog>
      {dialog}
    </>
  );
}
