import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Button } from '../../components/Button';
import { ErrorSummary } from '../../components/ErrorSummary';
import { Field } from '../../components/Field';
import { pressingButton } from '../../components/press';
import { StatusPanel } from '../../components/StatusPanel';
import { ConfirmationCancelled, useCsrf, useRecentPassword } from '../auth/RecentPassword';
import { refreshSession, useStaffSession } from '../auth/session';
import type { Permission } from '../nav/items';
import {
  canManage,
  ROLES_KEY,
  rolesApi,
  usePermissionCatalogue,
  useRoles,
  type PermissionGroup,
  type Role,
} from './api';
import { errorText, moduleLabel, permissionLabel, t } from '../../i18n/en';
import { ApiError } from '../../lib/api/client';

// Role editor (S1.3a): /roles/new creates, /roles/:id edits. Permissions are grouped by module from the API's
// catalogue and named by the text catalogue (F2). Permissions the person does not hold are shown, disabled,
// with the reason; the API refuses them anyway. The change needs a recent password (useRecentPassword).

const page = 'max-w-[78rem] px-4 py-10 sm:px-6 lg:px-8';

function BackLink() {
  return (
    <Link
      to="/roles"
      className="inline-flex min-h-11 items-center gap-2 font-semibold text-crimson-deep underline underline-offset-4 hover:text-ink"
    >
      <ArrowLeft aria-hidden="true" size={20} strokeWidth={1.75} />
      {t.roleEditor.back}
    </Link>
  );
}

export function RoleEditor() {
  const { id } = useParams();
  const roles = useRoles();
  const catalogue = usePermissionCatalogue();
  const staff = useStaffSession().data?.staff;
  const role = id ? roles.data?.find((r) => r.id === id) : undefined;
  const title = id ? t.roleEditor.editTitle(role?.name ?? '') : t.roleEditor.createTitle;

  let body;
  if (roles.isPending || catalogue.isPending || !staff)
    body = <StatusPanel kind="loading" message={t.roleEditor.loading} />;
  else if (roles.isError || catalogue.isError)
    body = (
      <StatusPanel
        kind="error"
        error={roles.error ?? catalogue.error}
        onRetry={() => {
          if (roles.isError) roles.refetch();
          if (catalogue.isError) catalogue.refetch();
        }}
      />
    );
  else if (id && !role)
    body = (
      <StatusPanel kind="notice" title={t.roleEditor.notFoundTitle}>
        {t.roleEditor.notFound}
      </StatusPanel>
    );
  else if (role?.slug === 'admin')
    body = (
      <StatusPanel kind="notice" title={t.roleEditor.adminTitle}>
        {t.roleEditor.admin}
      </StatusPanel>
    );
  else if (role && !canManage(staff, role))
    body = (
      <StatusPanel kind="notice" title={t.roleEditor.notYoursTitle}>
        {t.roleEditor.notYours}
      </StatusPanel>
    );
  else
    body = (
      <RoleForm
        role={role}
        groups={catalogue.data}
        holds={(key) => staff.isAdmin || staff.permissions.includes(key)}
      />
    );

  return (
    <main id="main" className={page}>
      <BackLink />
      <h1 className="mt-4 text-[2rem] leading-tight font-semibold">
        {id && !role ? t.roleEditor.notFoundTitle : title}
      </h1>
      <div className="mt-6">{body}</div>
    </main>
  );
}

type Errors = { name?: string; form?: string };

function RoleForm({
  role,
  groups,
  holds,
}: {
  role?: Role;
  groups: PermissionGroup[];
  holds: (key: Permission) => boolean;
}) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const csrf = useCsrf();
  const { run, dialog } = useRecentPassword();
  const [name, setName] = useState(role?.name ?? '');
  const [chosen, setChosen] = useState<Set<Permission>>(() => new Set(role?.permissions ?? []));
  const [errors, setErrors] = useState<Errors>({});
  const [summary, setSummary] = useState<Errors>({});
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const total = groups.reduce((n, g) => n + g.permissions.length, 0);

  const toggle = (key: Permission, on: boolean) =>
    setChosen((s) => {
      const next = new Set(s);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  const nameError = (v: string) =>
    !v.trim()
      ? t.roleEditor.nameRequired
      : v.trim().length < 2 || v.trim().length > 60
        ? t.roleEditor.nameLength
        : undefined;

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    const found: Errors = { name: nameError(name) };
    if (!found.name) delete found.name;
    setErrors(found);
    setSummary(found);
    if (Object.keys(found).length) return setAttempt((n) => n + 1);
    setBusy(true);
    // In the catalogue's order, so the request is stable.
    const permissions = groups.flatMap((g) => g.permissions).filter((k) => chosen.has(k));
    const body = { name: name.trim(), permissions };
    try {
      const saved = await run(() =>
        role ? rolesApi.update(role.id, body, csrf()) : rolesApi.create(body, csrf()),
      );
      // The person's own permissions may have changed (a role they hold): read the session again.
      await Promise.all([
        refreshSession(client).catch(() => undefined),
        client.invalidateQueries({ queryKey: ROLES_KEY }),
      ]);
      navigate('/roles', {
        state: { status: role ? t.roles.saved(saved.name) : t.roles.created(saved.name) },
      });
    } catch (e) {
      if (e instanceof ConfirmationCancelled) return;
      const field = e instanceof ApiError ? e.fields?.name?.[0] : undefined;
      const found2: Errors = field ? { name: field } : { form: errorText(e) };
      setErrors(found2);
      setSummary(found2);
      setAttempt((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  const list = [
    summary.form && { message: summary.form },
    summary.name && { field: 'role-name', message: summary.name },
  ].filter(Boolean) as { field?: string; message: string }[];

  return (
    <>
      <form onSubmit={submit} noValidate className="flex flex-col gap-6">
        <ErrorSummary attempt={attempt} errors={list} />
        <section className="max-w-xl rounded-md border border-line bg-page p-6">
          <Field
            id="role-name"
            label={t.roleEditor.name}
            hint={t.roleEditor.nameHint}
            error={errors.name}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!nameError(e.target.value)) setErrors((x) => ({ ...x, name: undefined }));
            }}
            onBlur={(e) => {
              if (pressingButton()) return; // F-1: the submit checks it instead
              const err = nameError(e.target.value);
              if (err) setErrors((x) => ({ ...x, name: err }));
            }}
            maxLength={60}
            autoComplete="off"
          />
          {role && <p className="mt-3 text-sm text-muted">{t.roleEditor.slug(role.slug)}</p>}
        </section>

        <section aria-labelledby="permissions-title" className="rounded-md border border-line bg-page p-6">
          <h2 id="permissions-title" className="text-lg font-semibold">
            {t.roleEditor.permissions}
          </h2>
          <p className="mt-1 text-muted">{t.roleEditor.permissionsIntro}</p>
          <p className="mt-1 text-sm text-muted" aria-live="polite">
            {t.roleEditor.selected(chosen.size, total)}
          </p>
          <div className="mt-4 grid gap-x-8 gap-y-6 lg:grid-cols-2">
            {groups.map((g) => (
              <fieldset key={g.module} className="border-t border-line pt-3">
                <legend className="font-semibold">{moduleLabel(g.module)}</legend>
                <ul className="mt-1">
                  {g.permissions.map((key) => {
                    const held = holds(key);
                    const inputId = `perm-${key}`;
                    return (
                      <li key={key}>
                        <label htmlFor={inputId} className="flex min-h-11 items-start gap-3 py-2">
                          <input
                            id={inputId}
                            type="checkbox"
                            className="mt-1 size-5 shrink-0 accent-crimson disabled:opacity-60"
                            checked={chosen.has(key)}
                            disabled={!held}
                            onChange={(e) => toggle(key, e.target.checked)}
                          />
                          <span className={held ? '' : 'text-muted'}>
                            {permissionLabel(key)}
                            <span className="block text-sm text-muted">
                              {key}
                              {!held && ` · ${t.roleEditor.notHeld}`}
                            </span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </fieldset>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" busy={busy} busyLabel={t.roleEditor.saving}>
            {role ? t.roleEditor.save : t.roleEditor.create}
          </Button>
          <Link
            to="/roles"
            className="inline-flex min-h-11 items-center justify-center rounded-sm border border-ink px-4 font-semibold text-ink hover:bg-surface-subtle"
          >
            {t.roleEditor.cancel}
          </Link>
        </div>
      </form>
      {/* Outside the form: the dialog holds its own form, and forms cannot nest. */}
      {dialog}
    </>
  );
}
