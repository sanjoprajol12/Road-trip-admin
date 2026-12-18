import { expect, test, type Page } from '@playwright/test';
import { staffSet } from './fixtures';
import { axe, fits, signIn, openMoreNavigation } from './helpers';

// S1.3a against the real API over HTTP: the Roles screen (create, edit, delete), the recent-password dialog,
// and the permission-filtered entry point. Every request reaches the real API except one, noted below.

// Traces, videos and screenshots would capture the TOTP secrets and the password: off for this file.
test.use({ trace: 'off', video: 'off', screenshot: 'off' });

const rolesWrites = (page: Page) => {
  const seen: string[] = [];
  page.on('request', (r) => {
    const path = new URL(r.url()).pathname;
    if (path.startsWith('/api/v1/admin/roles') && r.method() !== 'GET') seen.push(`${r.method()} ${path}`);
    if (path === '/api/v1/admin/auth/confirm-password') seen.push(`${r.method()} ${path}`);
  });
  return seen;
};

test('roles: create (after a password check), edit and delete a role', async ({ page }, info) => {
  const f = staffSet(info);
  if (info.project.name === 'mobile') await page.setViewportSize({ width: 360, height: 780 });
  const writes = rolesWrites(page);
  await signIn(page, f.admin, f.password);

  await openMoreNavigation(page);
  await page.getByRole('link', { name: 'Roles' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Roles' })).toBeVisible();
  await expect(page.getByRole('table', { name: 'Roles' })).toBeVisible();
  await expect(page.getByRole('row', { name: /Administrator/ })).toContainText(
    'Holds every permission; cannot be changed or deleted.',
  );
  await fits(page);
  await axe(page);

  // Create. Signing in counts as a fresh password confirmation (10 minutes), so to show the dialog against
  // the real API this one request is answered by the test, once, as the API answers after 10 minutes. The
  // confirmation and the repeated request then go to the real API.
  const name = `E2E role ${info.project.name} ${Date.now().toString(36)}`;
  let intercepted = false;
  await page.route('**/api/v1/admin/roles', async (route) => {
    if (route.request().method() !== 'POST' || intercepted) return route.fallback();
    intercepted = true;
    await route.fulfill({
      status: 403,
      json: {
        error: { code: 'password_confirmation_required', message: 'Please confirm your password first.' },
      },
    });
  });
  await page.getByRole('link', { name: 'New role' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New role' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Users' })).toBeVisible();
  await fits(page);
  await axe(page);
  await page.getByRole('button', { name: 'Create role' }).click();
  await expect(page.locator('[aria-labelledby="error-summary-title"]')).toBeFocused();
  await page.getByLabel('Role name').fill(name);
  // Exact accessible names (label and key): "Users: view" alone also matches "Users: view deletion requests".
  await page.getByRole('checkbox', { name: 'Users: view users.view' }).check();
  await page.getByRole('checkbox', { name: 'Audit log: view audit.view' }).check();
  await expect(page.getByText(/^2 of \d+ selected$/)).toBeVisible();
  await page.getByRole('button', { name: 'Create role' }).click();

  const confirm = page.getByRole('dialog', { name: 'Confirm your password' });
  await expect(confirm).toBeVisible();
  await expect(confirm.getByLabel('Your password')).toBeFocused();
  await axe(page);
  await confirm.getByLabel('Your password').fill(`${f.password} wrong`);
  await confirm.getByRole('button', { name: 'Confirm and continue' }).click();
  await expect(confirm.getByText('The password is not correct.')).toBeVisible();
  await confirm.getByLabel('Your password').fill(f.password);
  await confirm.getByRole('button', { name: 'Confirm and continue' }).click();
  // Password check (argon2), the retried create, the session and list reads: more than the 5 s default on a
  // loaded machine (session 21: one mobile run still showed "Saving…" at 5 s, then passed when repeated).
  await expect(page.getByRole('heading', { level: 1, name: 'Roles' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('status').filter({ hasText: `Role “${name}” created.` })).toBeVisible();
  expect(writes).toEqual([
    'POST /api/v1/admin/roles', // answered by the test
    'POST /api/v1/admin/auth/confirm-password', // wrong password
    'POST /api/v1/admin/auth/confirm-password',
    'POST /api/v1/admin/roles', // the one retry, created by the API
  ]);
  const row = page.getByRole('row', { name: new RegExp(name) });
  await expect(row).toContainText('Custom');
  await expect(row).toContainText('0 people');

  // Edit: rename, remove a permission. The password was just confirmed, so no dialog.
  await row.getByRole('link', { name: `Edit ${name}` }).click();
  await expect(page.getByLabel('Role name')).toHaveValue(name);
  await expect(page.getByRole('checkbox', { name: 'Audit log: view audit.view' })).toBeChecked();
  const renamed = `${name} edited`;
  await page.getByLabel('Role name').fill(renamed);
  await page.getByRole('checkbox', { name: 'Audit log: view audit.view' }).uncheck();
  await page.getByRole('button', { name: 'Save role' }).click();
  await expect(page.getByRole('status').filter({ hasText: `Role “${renamed}” saved.` })).toBeVisible();
  const edited = page.getByRole('row', { name: new RegExp(renamed) });
  await expect(edited.getByRole('cell').nth(1)).toHaveText(/1$/);

  // Delete: the confirmation names the role; Esc keeps it and focus returns to the button; then delete.
  const del = edited.getByRole('button', { name: `Delete ${renamed}` });
  await del.click();
  const sure = page.getByRole('dialog', { name: `Delete the role “${renamed}”?` });
  await expect(sure).toBeVisible();
  await expect(sure.getByRole('button', { name: 'Keep the role' })).toBeFocused();
  await axe(page);
  await page.keyboard.press('Escape');
  await expect(sure).toBeHidden();
  await expect(del).toBeFocused();
  await del.press('Enter');
  await sure.getByRole('button', { name: 'Delete role' }).click();
  await expect(page.getByRole('status').filter({ hasText: `Role “${renamed}” deleted.` })).toBeVisible();
  await expect(page.getByRole('row', { name: new RegExp(renamed) })).toHaveCount(0);
  await fits(page);
});

test('roles: built-in rows explain themselves; the API refuses deleting the moderator role', async ({
  page,
}, info) => {
  const f = staffSet(info);
  // The first test signed this administrator in with a TOTP code moments ago; the API never accepts the same
  // code twice (replay protection), so this sign-in uses one of the account's recovery codes.
  await signIn(page, f.admin, f.password, f.admin.recoveryCodes[0]);
  await page.goto('/roles');
  const moderator = page.getByRole('row', { name: /Moderator/ }).first();
  await expect(moderator.getByRole('button', { name: /^Delete / })).toBeDisabled();
  await expect(moderator).toContainText('Built-in roles cannot be deleted.');
  // The screen only explains; the API decides. Ask it directly with the page's own session.
  const csrf = (await (await page.request.get('/api/v1/admin/auth/session')).json()).data.csrfToken;
  const roles = (await (await page.request.get('/api/v1/admin/roles')).json()).data as {
    id: string;
    slug: string;
  }[];
  for (const slug of ['admin', 'moderator']) {
    const id = roles.find((r) => r.slug === slug)!.id;
    const res = await page.request.delete(`/api/v1/admin/roles/${id}`, { headers: { 'X-CSRF-Token': csrf } });
    expect(res.status()).toBe(409);
    expect((await res.json()).error.code).toBe('role_built_in');
  }
  const admin = roles.find((r) => r.slug === 'admin')!.id;
  const res = await page.request.patch(`/api/v1/admin/roles/${admin}`, {
    headers: { 'X-CSRF-Token': csrf },
    data: { permissions: [] },
  });
  expect(res.status()).toBe(409);
});

test('roles: staff without roles.manage get no link and a permission page, and the API refuses them', async ({
  page,
}, info) => {
  const f = staffSet(info);
  const asked: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).pathname.startsWith('/api/v1/admin/roles')) asked.push(r.url());
  });
  await signIn(page, f.targets[0], f.password); // a moderator: users.view, no roles.manage
  await openMoreNavigation(page);
  await expect(page.getByRole('navigation', { name: 'Staff portal' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Roles' })).toHaveCount(0);
  await page.goto('/roles');
  await expect(page.getByText('You do not have access to this page')).toBeVisible();
  await expect(page.getByText(/“Roles: manage” \(roles\.manage\)/)).toBeVisible();
  await axe(page);
  expect(asked).toEqual([]);
  const res = await page.request.get('/api/v1/admin/roles');
  expect(res.status()).toBe(403);
});
