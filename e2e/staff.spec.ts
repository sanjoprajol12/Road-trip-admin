import { expect, test } from '@playwright/test';
import { staffSet } from './fixtures';
import { axe, fits, signIn, openMoreNavigation } from './helpers';

// S1.3b-P4 against the real API over HTTP: the staff list (unpaginated, F8). Actions arrive in P5–P8.

// Traces, videos and screenshots would capture the TOTP secrets and the password: off for this file.
test.use({ trace: 'off', video: 'off', screenshot: 'off' });

test('staff: the list shows each fixture account with status, two-step verification and roles', async ({
  page,
}, info) => {
  const f = staffSet(info);
  if (info.project.name === 'mobile') await page.setViewportSize({ width: 360, height: 780 });
  // Dedicated staff administrators keep this spec inside the real per-account sign-in limit.
  await signIn(page, f.staffAdmin, f.password, f.staffAdmin.recoveryCodes[4]);
  await openMoreNavigation(page);
  await page.getByRole('link', { name: 'Staff', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Staff' })).toBeVisible();

  const rowFor = (email: string) => page.getByRole('row').filter({ hasText: email });
  const me = rowFor(f.staffAdmin.email);
  await expect(me).toContainText('You');
  await expect(me).toContainText('admin');
  await expect(me.getByText('Set up', { exact: true })).toBeVisible(); // not "Not set up"
  const target = rowFor(f.targets[0].email);
  await expect(target).toContainText('moderator');
  await expect(target).toContainText('Active');
  await expect(target.getByText('You')).toHaveCount(0);
  // Never enrolled (the "pending" fixture): two-step verification not set up.
  await expect(rowFor(f.pending.email)).toContainText('Not set up');
  await expect(page.getByRole('navigation', { name: 'Pages' })).toHaveCount(0);
  await fits(page);
  await axe(page);
});

test('staff: staff without users.view get no link and a permission page', async ({ page, browser }, info) => {
  const f = staffSet(info);
  // Make a staff member with no role at all: sign in as the administrator and give target 2 no roles.
  await signIn(page, f.staffAdmin, f.password, f.staffAdmin.recoveryCodes[5]);
  const csrf = (await (await page.request.get('/api/v1/admin/auth/session')).json()).data.csrfToken;
  const res = await page.request.put(`/api/v1/admin/staff/${f.targets[1].id}/roles`, {
    headers: { 'X-CSRF-Token': csrf },
    data: { roleIds: [] },
  });
  expect(res.status()).toBe(200);

  const other = await (await browser.newContext()).newPage();
  const asked: string[] = [];
  other.on('request', (r) => {
    if (new URL(r.url()).pathname === '/api/v1/admin/staff') asked.push(r.url());
  });
  await signIn(other, f.targets[1], f.password, f.targets[1].recoveryCodes[0]);
  await expect(other.getByRole('link', { name: 'Staff', exact: true })).toHaveCount(0);
  await other.goto('/staff');
  await expect(other.getByText(/“Users: view” \(users\.view\)/)).toBeVisible();
  await axe(other);
  expect(asked).toEqual([]);
  expect((await other.request.get('/api/v1/admin/staff')).status()).toBe(403);
  await other.context().close();
});

test('staff invite: send an invitation with a role; an existing staff email is refused on the field', async ({
  page,
}, info) => {
  const f = staffSet(info);
  if (info.project.name === 'mobile') await page.setViewportSize({ width: 360, height: 780 });
  await signIn(page, f.staffAdmin, f.password, f.staffAdmin.recoveryCodes[6]);
  await page.goto('/staff');
  await page.getByRole('button', { name: 'Invite staff' }).click();
  const dialog = page.getByRole('dialog', { name: 'Invite a staff member' });
  await expect(dialog.getByLabel('Email address')).toBeFocused();
  const roles = dialog.getByRole('group', { name: 'Roles' });
  await expect(roles.getByRole('checkbox', { name: /Moderator/ })).toBeEnabled();
  await axe(page);

  // An address that already has a staff account: refused, shown on the email field.
  await dialog.getByLabel('Email address').fill(f.targets[0].email);
  await dialog.getByLabel('Their name').fill('E2E duplicate');
  await dialog.getByRole('button', { name: 'Send invitation' }).click();
  await expect(
    dialog.getByText('A staff account with this email address already exists.').first(),
  ).toBeVisible();

  // A new address with the Moderator role (signing in counts as a fresh password confirmation).
  const email = `e2e-invite-${info.project.name}-${Date.now().toString(36)}@example.test`;
  await dialog.getByLabel('Email address').fill(email);
  await dialog.getByLabel('Their name').fill('E2E Invitee');
  await roles.getByRole('checkbox', { name: /Moderator/ }).check();
  await dialog.getByRole('button', { name: 'Send invitation' }).click();
  await expect(page.getByRole('status').filter({ hasText: `Invitation sent to ${email}` })).toBeVisible();
  await expect(dialog).toBeHidden();
  await fits(page);

  // The real effect: an audited invitation with the moderator role, by this administrator.
  const roleList = (await (await page.request.get('/api/v1/admin/roles')).json()).data as {
    id: string;
    slug: string;
  }[];
  const moderator = roleList.find((r) => r.slug === 'moderator')!.id;
  const audit = await page.request.get(
    `/api/v1/admin/audit-logs?action=staff.invited&actorId=${f.staffAdmin.id}`,
  );
  const [latest] = (await audit.json()).data as { data: { roleIds: string[] } }[];
  expect(latest!.data.roleIds).toEqual([moderator]);
});

test('staff status: suspend and reactivate with reasons; the last-administrator refusal is shown (F4)', async ({
  page,
}, info) => {
  const f = staffSet(info);
  if (info.project.name === 'mobile') await page.setViewportSize({ width: 360, height: 780 });
  await signIn(page, f.staffAdmin, f.password, f.staffAdmin.recoveryCodes[7]);
  await page.goto('/staff');
  const target = f.targets[1]; // no roles since the permission-page test above
  const row = page.getByRole('row').filter({ hasText: target.email });
  await expect(page.getByRole('row').filter({ hasText: f.staffAdmin.email })).toContainText(
    'You cannot change your own account here.',
  );

  // Suspend with a reason (signing in counts as a fresh password confirmation).
  await row.getByRole('button', { name: `Suspend ${target.name}` }).click();
  const suspend = page.getByRole('dialog', { name: `Suspend ${target.name}?` });
  // showModal() focuses the first control: the required reason (S1.3b-P9: the first button was wrong).
  await expect(suspend.getByLabel('Reason')).toBeFocused();
  await axe(page);
  await suspend.getByRole('button', { name: 'Suspend staff member' }).click();
  await expect(suspend.getByText('Enter a reason.')).toBeVisible();
  await suspend.getByLabel('Reason').fill('E2E: suspended by the browser test');
  await suspend.getByRole('button', { name: 'Suspend staff member' }).click();
  await expect(page.getByRole('status').filter({ hasText: `${target.name} was suspended` })).toBeVisible();
  await expect(row).toContainText('Suspended');

  // Reactivate with a reason.
  await row.getByRole('button', { name: `Reactivate ${target.name}` }).click();
  const reactivate = page.getByRole('dialog', { name: `Reactivate ${target.name}?` });
  await reactivate.getByLabel('Reason').fill('E2E: reactivated by the browser test');
  await reactivate.getByRole('button', { name: 'Reactivate staff member' }).click();
  await expect(page.getByRole('status').filter({ hasText: `${target.name} was reactivated` })).toBeVisible();
  await expect(row).toContainText('Active');

  // F4: the last-administrator refusal cannot be produced reliably here (administrators accumulate in the E2E
  // database), so this one request is answered by the test with the API's refusal; backend tests prove the rule.
  let intercepted = 0;
  await page.route(`**/api/v1/admin/staff/${target.id}/status`, async (route) => {
    intercepted++;
    await route.fulfill({
      status: 422,
      json: {
        error: {
          code: 'business_rule',
          message: 'The last active administrator must keep the role and stay active.',
        },
      },
    });
  });
  await row.getByRole('button', { name: `Deactivate ${target.name}` }).click();
  const deactivate = page.getByRole('dialog', { name: `Deactivate ${target.name}?` });
  await deactivate.getByLabel('Reason').fill('E2E: refused');
  await deactivate.getByRole('button', { name: 'Deactivate staff member' }).click();
  await expect(deactivate.getByRole('alert')).toHaveText(
    'This is the last active administrator, who must stay active. Make someone else an administrator first.',
  );
  await axe(page);
  await deactivate.getByRole('button', { name: 'Cancel' }).click();
  await expect(row).toContainText('Active');
  expect(intercepted).toBe(1);
  await page.unroute(`**/api/v1/admin/staff/${target.id}/status`);
  await fits(page);

  // The real effect: both changes audited with their reasons, newest first.
  const audit = await page.request.get(
    `/api/v1/admin/audit-logs?subjectType=staff_account&subjectId=${target.id}&actorId=${f.staffAdmin.id}`,
  );
  const entries = ((await audit.json()).data as { action: string; data: { reason?: string } }[]).filter((e) =>
    ['staff.suspended', 'staff.reactivated', 'staff.deactivated'].includes(e.action),
  );
  expect(entries.slice(0, 2).map((e) => e.action)).toEqual(['staff.reactivated', 'staff.suspended']);
  expect(entries[1]!.data.reason).toBe('E2E: suspended by the browser test');
});

test('staff roles: give and remove a role; the change is audited and nothing changed sends nothing', async ({
  page,
}, info) => {
  const f = staffSet(info);
  if (info.project.name === 'mobile') await page.setViewportSize({ width: 360, height: 780 });
  await signIn(page, f.staffActionsAdmin, f.password, f.staffActionsAdmin.recoveryCodes[8]);
  await page.goto('/staff');
  // Prepare the target independently of the permission-page test.
  const target = f.targets[1];
  const csrf = (await (await page.request.get('/api/v1/admin/auth/session')).json()).data.csrfToken;
  const prepared = await page.request.put(`/api/v1/admin/staff/${target.id}/roles`, {
    headers: { 'X-CSRF-Token': csrf },
    data: { roleIds: [] },
  });
  expect(prepared.status()).toBe(200);
  await page.reload();
  const row = page.getByRole('row').filter({ hasText: target.email });
  await expect(row).toContainText('No roles');

  // Saving without a change sends nothing.
  const puts: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'PUT' && r.url().endsWith(`/staff/${target.id}/roles`)) puts.push(r.url());
  });
  await row.getByRole('button', { name: `Change roles for ${target.name}` }).click();
  let dialog = page.getByRole('dialog', { name: `Change roles for ${target.name}` });
  await expect(dialog.getByRole('checkbox', { name: /Moderator/ })).not.toBeChecked();
  await axe(page);
  await dialog.getByRole('button', { name: 'Save roles' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: `Nothing changed for ${target.name}` }),
  ).toBeVisible();
  expect(puts).toEqual([]);

  // Give Moderator (signing in counts as a fresh password confirmation).
  await row.getByRole('button', { name: `Change roles for ${target.name}` }).click();
  dialog = page.getByRole('dialog', { name: `Change roles for ${target.name}` });
  await dialog.getByRole('checkbox', { name: /Moderator/ }).check();
  await dialog.getByRole('button', { name: 'Save roles' }).click();
  await expect(page.getByRole('status').filter({ hasText: `Roles for ${target.name} saved` })).toBeVisible();
  await expect(row).toContainText('moderator');

  // Remove it again: back to no roles.
  await row.getByRole('button', { name: `Change roles for ${target.name}` }).click();
  dialog = page.getByRole('dialog', { name: `Change roles for ${target.name}` });
  await expect(dialog.getByRole('checkbox', { name: /Moderator/ })).toBeChecked();
  await dialog.getByRole('checkbox', { name: /Moderator/ }).uncheck();
  await dialog.getByRole('button', { name: 'Save roles' }).click();
  await expect(row).toContainText('No roles');
  expect(puts).toHaveLength(2);
  await fits(page);

  // The real effect: both changes audited with before and after.
  const audit = await page.request.get(
    `/api/v1/admin/audit-logs?action=staff.roles_changed&subjectId=${target.id}&actorId=${f.staffActionsAdmin.id}`,
  );
  const entries = ((await audit.json()).data as { data: { before: string[]; after: string[] } }[]).slice(
    0,
    2,
  );
  expect(entries.map((e) => e.data)).toEqual([
    { before: ['moderator'], after: [] },
    { before: [], after: ['moderator'] },
  ]);
});

test('staff actions: sign out everywhere, send a reset link, reset two-step verification; each audited', async ({
  page,
}, info) => {
  const f = staffSet(info);
  if (info.project.name === 'mobile') await page.setViewportSize({ width: 360, height: 780 });
  await signIn(page, f.staffActionsAdmin, f.password, f.staffActionsAdmin.recoveryCodes[9]);
  await page.goto('/staff');
  // targets[1] is used only in this file; this test runs last in it, because it resets their authenticator.
  const target = f.targets[1];
  const row = page.getByRole('row').filter({ hasText: target.email });
  const act = async (label: string, confirm: string, done: RegExp) => {
    await row.getByRole('button', { name: `${label}: ${target.name}` }).click();
    const dialog = page.getByRole('dialog').filter({ has: page.getByRole('button', { name: confirm }) });
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await axe(page);
    await dialog.getByRole('button', { name: confirm }).click();
    await expect(page.getByRole('status').filter({ hasText: done })).toBeVisible();
  };

  await act('Sign out everywhere', 'Sign out everywhere', /was signed out everywhere/);
  await act('Send password reset link', 'Send the link', /A password reset link was sent/);
  await expect(row.getByText('Set up', { exact: true })).toBeVisible(); // not "Not set up"
  await act('Reset two-step verification', 'Reset two-step verification', /was reset/);
  await expect(row.getByText('Not set up', { exact: true })).toBeVisible();
  await expect(row.getByText('Set up', { exact: true })).toHaveCount(0);
  await fits(page);

  // The real effect, by this administrator, newest first.
  const audit = await page.request.get(
    `/api/v1/admin/audit-logs?subjectType=staff_account&subjectId=${target.id}&actorId=${f.staffActionsAdmin.id}`,
  );
  const actions = ((await audit.json()).data as { action: string }[]).map((e) => e.action);
  expect(actions.slice(0, 4)).toEqual([
    'staff.mfa_enrolment_link_issued',
    'staff.mfa_reset',
    'staff.password_reset_sent',
    'staff.sessions_revoked',
  ]);
});
