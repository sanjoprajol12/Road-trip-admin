import { UserPlus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from '../../components/Button';
import { StatusPanel } from '../../components/StatusPanel';
import { t } from '../../i18n/en';
import { useStaffSession } from '../auth/session';
import { canSee } from '../nav/items';
import { nepalDate } from '../riders/api';
import {
  canChangeRoles,
  missingRoleList,
  moreChoices,
  statusChoices,
  useStaffList,
  type MoreAction,
  type StaffMember,
  type StaffStatus,
} from './api';
import { InviteDialog } from './InviteStaff';
import { MoreButtons, MoreDialog } from './StaffMoreActions';
import { RolesDialog } from './StaffRoles';
import { StatusButtons, StatusDialog } from './StaffStatus';

// Staff list (S1.3b-P4, master plan §6.2): every staff account, unpaginated (F8), in a ruled table that stacks
// on phones. Invite (S1.3b-P5): a button for holders of users.invite; the result goes to the status line (F7).
// Status (S1.3b-P6): suspend, deactivate, reactivate in an Actions column for staff who may (never on your
// own row). Roles (S1.3b-P7): Change roles, for holders of users.roles.manage, users.manage_staff and
// roles.manage (decision 1). Other actions (S1.3b-P8): sign out everywhere, reset link, reset two-step
// verification, each with its permission.

const cell = 'flex gap-3 py-1 md:table-cell md:px-3 md:py-3 md:align-top';
const cellLabel = 'w-40 shrink-0 font-semibold text-muted md:hidden';

export function StaffTable() {
  const list = useStaffList();
  const staff = useStaffSession().data?.staff;
  const me = staff?.id;
  const canInvite = !!staff && canSee(staff, 'users.invite');
  const [inviting, setInviting] = useState(false);
  const [status, setStatus] = useState('');
  const [target, setTarget] = useState<{ member: StaffMember; status: StaffStatus } | null>(null);
  const [rolesFor, setRolesFor] = useState<StaffMember | null>(null);
  const canStatus =
    !!staff &&
    canSee(staff, 'users.manage_staff') &&
    (canSee(staff, 'users.suspend') || canSee(staff, 'users.activate'));
  const canRoles = !!staff && canChangeRoles(staff);
  const canMore = !!staff && (canSee(staff, 'users.sessions.revoke') || canSee(staff, 'users.manage_staff'));
  const [more, setMore] = useState<{ member: StaffMember; action: MoreAction } | null>(null);
  // The column appears when this person could act on some staff member.
  const showActions = canStatus || canRoles || canMore;

  return (
    <main id="main" className="max-w-[78rem] px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-[68ch]">
          <h1 className="text-[2rem] leading-tight font-semibold">{t.staff.title}</h1>
          <p className="mt-2 text-muted">{t.staff.intro}</p>
        </div>
        {canInvite && (
          <Button
            onClick={() => {
              setStatus('');
              setInviting(true);
            }}
          >
            <UserPlus aria-hidden="true" size={20} strokeWidth={1.75} />
            {t.staff.invite}
          </Button>
        )}
      </div>
      <p role="status" className="mt-4 font-semibold text-success">
        {status}
      </p>
      {canInvite && (
        <InviteDialog
          open={inviting}
          onClose={() => setInviting(false)}
          onSent={(email) => {
            setInviting(false);
            setStatus(t.staff.invited(email));
          }}
        />
      )}
      <div className="mt-2">
        {list.isPending ? (
          <StatusPanel kind="loading" message={t.staff.loading} />
        ) : list.isError ? (
          <StatusPanel kind="error" error={list.error} onRetry={() => list.refetch()} />
        ) : !list.data.length ? (
          <StatusPanel kind="notice" title={t.staff.emptyTitle}>
            {t.staff.empty}
          </StatusPanel>
        ) : (
          <>
            <p className="text-muted">
              {t.staff.count(list.data.length)} · {t.staff.rolesNote}
            </p>
            {staff && missingRoleList(staff) && (
              <p className="mt-1 text-sm text-muted">{t.staff.rolesNeedManage}</p>
            )}
            <div className="min-w-0 overflow-x-auto">
              <table className="mt-3 w-full border-collapse bg-page text-left">
                <caption className="sr-only">{t.staff.title}</caption>
                <thead className="hidden md:table-header-group">
                  <tr className="border-b border-line-strong">
                    {[
                      t.staff.name,
                      t.staff.email,
                      t.staff.status,
                      t.staff.mfa,
                      t.staff.roles,
                      t.staff.joined,
                      ...(showActions ? [t.staff.actions] : []),
                    ].map((h) => (
                      <th key={h} scope="col" className="sticky top-0 bg-page px-3 py-3 font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {list.data.map((s) => (
                    <Row
                      key={s.id}
                      member={s}
                      isMe={s.id === me}
                      actions={
                        !showActions ? null : s.id === me ? (
                          <span className="text-sm text-muted">{t.staff.yourself}</span>
                        ) : (
                          <span className="flex flex-wrap gap-2">
                            <StatusButtons
                              member={s}
                              choices={statusChoices(staff!, s)}
                              onChoose={(next) => {
                                setStatus('');
                                setTarget({ member: s, status: next });
                              }}
                            />
                            <MoreButtons
                              member={s}
                              choices={moreChoices(staff!, s)}
                              onChoose={(action) => {
                                setStatus('');
                                setMore({ member: s, action });
                              }}
                            />
                            {canRoles && (
                              <Button
                                variant="secondary"
                                aria-label={t.staff.changeRolesNamed(s.name)}
                                onClick={() => {
                                  setStatus('');
                                  setRolesFor(s);
                                }}
                              >
                                {t.staff.changeRoles}
                              </Button>
                            )}
                          </span>
                        )
                      }
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
      {canMore && (
        <MoreDialog
          target={more}
          onClose={() => setMore(null)}
          onDone={(message) => {
            setMore(null);
            setStatus(message);
          }}
        />
      )}
      {canRoles && (
        <RolesDialog
          member={rolesFor}
          onClose={() => setRolesFor(null)}
          onDone={(message) => {
            setRolesFor(null);
            setStatus(message);
          }}
        />
      )}
      {showActions && (
        <StatusDialog
          target={target}
          onClose={() => setTarget(null)}
          onDone={(message) => {
            setTarget(null);
            setStatus(message);
          }}
        />
      )}
    </main>
  );
}

function Row({ member: s, isMe, actions }: { member: StaffMember; isMe: boolean; actions: ReactNode }) {
  return (
    <tr className="block border-b border-line px-4 py-3 md:table-row md:px-0 md:py-0">
      <th scope="row" className={`${cell} text-left font-normal`}>
        <span className={cellLabel}>{t.staff.name}</span>
        <span className="min-w-0 font-semibold break-words">
          {s.name}
          {isMe && (
            <span className="ml-2 inline-block rounded-full border border-line-strong px-2 text-sm font-semibold text-muted">
              {t.staff.you}
            </span>
          )}
        </span>
      </th>
      <td className={cell}>
        <span className={cellLabel}>{t.staff.email}</span>
        <span className="min-w-0 break-all">{s.email}</span>
      </td>
      <td className={cell}>
        <span className={cellLabel}>{t.staff.status}</span>
        <span
          className={`inline-block self-start rounded-full border px-2 text-sm font-semibold ${
            s.status === 'active' ? 'border-success text-success' : 'border-danger text-danger'
          }`}
        >
          {t.staff.statuses[s.status]}
        </span>
      </td>
      <td className={cell}>
        <span className={cellLabel}>{t.staff.mfa}</span>
        <span className={s.mfaEnrolled ? '' : 'font-semibold text-warning'}>
          {s.mfaEnrolled ? t.staff.mfaOn : t.staff.mfaOff}
        </span>
      </td>
      <td className={cell}>
        <span className={cellLabel}>{t.staff.roles}</span>
        <span className="min-w-0 break-words">{s.roles.length ? s.roles.join(', ') : t.staff.noRoles}</span>
      </td>
      <td className={cell}>
        <span className={cellLabel}>{t.staff.joined}</span>
        <time dateTime={s.createdAt} className="whitespace-nowrap">
          {nepalDate(s.createdAt)}
        </time>
      </td>
      {actions && (
        <td className={cell}>
          <span className={cellLabel}>{t.staff.actions}</span>
          {actions}
        </td>
      )}
    </tr>
  );
}
