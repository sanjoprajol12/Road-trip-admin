import { expect, test } from '@playwright/test';
import { staffSet } from './fixtures';
import { axe, fits, signIn, openMoreNavigation } from './helpers';

// S1.3b-P2 against the real API over HTTP: the riders list. The fixture riders (F3) are the newest riders in
// the E2E database, so they are on the first page. Read-only: rider actions are S1.3b-P3.

// Traces, videos and screenshots would capture the TOTP secrets and the password: off for this file.
test.use({ trace: 'off', video: 'off', screenshot: 'off' });

test('riders: an administrator sees riders with emails, filters by status in the URL', async ({
  page,
}, info) => {
  const f = staffSet(info);
  if (info.project.name === 'mobile') await page.setViewportSize({ width: 360, height: 780 });
  // Recovery codes per spec, so no two sign-ins of one account reuse a code: roles TOTP+0, audit 1, riders 2.
  await signIn(page, f.admin, f.password, f.admin.recoveryCodes[2]);

  await openMoreNavigation(page);
  await page.getByRole('link', { name: 'Riders' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Riders' })).toBeVisible();
  const [one] = f.riders;
  const row = page.getByRole('row', { name: new RegExp(one.displayName) }).filter({ hasText: one.email });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('Active');
  await expect(row.locator('time')).toHaveAttribute('datetime', /^\d{4}-\d\d-\d\dT/);
  await expect(page.getByText(/shown only to staff with the permission/)).toHaveCount(0);
  await fits(page);
  await axe(page);

  // Status filter: in the URL from page 1, kept on reload.
  await page.getByLabel('Status').selectOption('active');
  await page.getByRole('button', { name: 'Show' }).click();
  await expect(page).toHaveURL(/\/riders\?status=active$/);
  await expect(row).toHaveCount(1);
  await page.reload();
  await expect(page.getByLabel('Status')).toHaveValue('active');
  await expect(row).toHaveCount(1);

  // Fixture riders are never suspended at the start: the suspended list does not contain them.
  await page.goto('/riders?status=suspended');
  await expect(page.getByLabel('Status')).toHaveValue('suspended');
  await expect(page.getByText(one.email)).toHaveCount(0);
  await axe(page);
  await page.getByRole('link', { name: 'Clear filter' }).last().click();
  await expect(page).toHaveURL(/\/riders$/);
  await fits(page);
});

test('riders: staff without users.emails.view see no emails, and are told why', async ({ page }, info) => {
  const f = staffSet(info);
  const emails: string[] = [];
  page.on('response', async (r) => {
    if (new URL(r.url()).pathname === '/api/v1/admin/riders') emails.push(await r.text());
  });
  // A moderator: users.view, no users.emails.view. Roles uses TOTP, audit recovery code 0; this one code 1.
  await signIn(page, f.targets[0], f.password, f.targets[0].recoveryCodes[1]);
  await openMoreNavigation(page);
  await page.getByRole('link', { name: 'Riders' }).click();
  await expect(page.getByRole('row', { name: new RegExp(f.riders[0].displayName) }).first()).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Email', exact: true })).toHaveCount(0);
  await expect(page.getByText(/shown only to staff with the permission/)).toBeVisible();
  await axe(page);
  // The API itself leaves the emails out (RK-08); hiding them is not just the screen's choice.
  expect(emails.length).toBeGreaterThan(0);
  for (const body of emails) expect(body).not.toContain(f.riders[0].email);
});

test('rider actions: suspend with a reason, sign out everywhere, reinstate; each one audited', async ({
  page,
}, info) => {
  const f = staffSet(info);
  if (info.project.name === 'mobile') await page.setViewportSize({ width: 360, height: 780 });
  await signIn(page, f.staffActionsAdmin, f.password, f.staffActionsAdmin.recoveryCodes[1]);
  const target = f.riders[1]; // riders[0] stays active for the list tests
  await page.goto('/riders');
  const row = page
    .getByRole('row', { name: new RegExp(target.displayName) })
    .filter({ hasText: target.email });

  // Suspend: the dialog names the rider and the consequence, and needs a reason.
  await row.getByRole('button', { name: `Suspend ${target.displayName}` }).click();
  const suspend = page.getByRole('dialog', { name: `Suspend ${target.displayName}?` });
  // showModal() focuses the first control: the required reason (S1.3b-P9: the first button was wrong).
  await expect(suspend.getByLabel('Reason')).toBeFocused();
  await axe(page);
  await suspend.getByRole('button', { name: 'Suspend rider' }).click();
  await expect(suspend.getByText('Enter a reason.')).toBeVisible();
  await suspend.getByLabel('Reason').fill('E2E: suspended by the browser test');
  await suspend.getByRole('button', { name: 'Suspend rider' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: `${target.displayName} was suspended` }),
  ).toBeVisible();
  await expect(row).toContainText('Suspended');
  await expect(row).toContainText('Reason: E2E: suspended by the browser test');

  // Sign out everywhere (no reason), with Esc first: the dialog closes and focus returns to its button.
  const signOutButton = row.getByRole('button', { name: `Sign out everywhere: ${target.displayName}` });
  await signOutButton.click();
  await page.keyboard.press('Escape');
  await expect(signOutButton).toBeFocused();
  await signOutButton.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Sign out everywhere' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'signed out everywhere' })).toBeVisible();

  // Reinstate with a reason: active again.
  await row.getByRole('button', { name: `Reinstate ${target.displayName}` }).click();
  const reinstate = page.getByRole('dialog', { name: `Reinstate ${target.displayName}?` });
  await reinstate.getByLabel('Reason').fill('E2E: reinstated by the browser test');
  await reinstate.getByRole('button', { name: 'Reinstate rider' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: `${target.displayName} was reinstated` }),
  ).toBeVisible();
  await expect(row).toContainText('Active');
  await fits(page);

  // The real effect: three audit entries for this rider, newest first, with the reasons.
  const audit = await page.request.get(`/api/v1/admin/audit-logs?subjectType=user&subjectId=${target.id}`);
  const entries = ((await audit.json()).data as { action: string; data: { reason?: string } }[]).slice(0, 3);
  expect(entries.map((e) => e.action)).toEqual([
    'rider.reinstated',
    'rider.sessions_revoked',
    'rider.suspended',
  ]);
  expect(entries[0]!.data.reason).toBe('E2E: reinstated by the browser test');
  expect(entries[2]!.data.reason).toBe('E2E: suspended by the browser test');
});
