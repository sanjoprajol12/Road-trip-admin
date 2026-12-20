import { expect, test } from '@playwright/test';
import { staffSet } from './fixtures';
import { axe, fits, signIn, openMoreNavigation } from './helpers';

// S1.3b-P1 against the real API over HTTP: the audit log screen. The administrator makes a real audited
// change (a role, created and deleted through the API with the page's own session), then finds it with the
// filters, which live in the URL.

// Traces, videos and screenshots would capture the TOTP secrets and the password: off for this file.
test.use({ trace: 'off', video: 'off', screenshot: 'off' });

test('audit log: find a real change with filters in the URL, page through, clear filters', async ({
  page,
}, info) => {
  const f = staffSet(info);
  if (info.project.name === 'mobile') await page.setViewportSize({ width: 360, height: 780 });
  // The Roles tests sign this administrator in with TOTP and recovery code 0: use recovery code 1 here.
  await signIn(page, f.admin, f.password, f.admin.recoveryCodes[1]);

  const csrf = (await (await page.request.get('/api/v1/admin/auth/session')).json()).data.csrfToken;
  const name = `E2E audit ${info.project.name} ${Date.now().toString(36)}`;
  const created = await page.request.post('/api/v1/admin/roles', {
    headers: { 'X-CSRF-Token': csrf },
    data: { name, permissions: ['audit.view'] },
  });
  expect(created.status()).toBe(201);
  const role = (await created.json()).data as { id: string; slug: string };

  await openMoreNavigation(page);
  await page.getByRole('link', { name: 'Audit log' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Audit log' })).toBeVisible();
  await expect(page.getByRole('table', { name: 'Audit log' })).toBeVisible();
  await fits(page);
  await axe(page);

  // Filter by the subject: exactly the role's entry, with Nepal time in <time> and the details as text.
  await page.getByLabel('Subject id').fill(role.id);
  await page.getByLabel('Action').fill('role.created');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(page).toHaveURL(new RegExp(`action=role\\.created&subjectId=${role.id}$`));
  const row = page.getByRole('row', { name: /role\.created/ });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText(`slug: ${role.slug}`);
  await expect(row).toContainText('permissions: audit.view');
  await expect(row.locator('time')).toHaveAttribute('datetime', /^\d{4}-\d\d-\d\dT/);
  await expect(page.getByText('1–1 of 1')).toBeVisible();

  // The actor id is a link to that actor's entries only.
  await row.getByRole('link', { name: `Show only entries by ${f.admin.id}` }).click();
  await expect(page).toHaveURL(new RegExp(`\\?actorId=${f.admin.id}$`));
  await expect(page.getByLabel('Actor id')).toHaveValue(f.admin.id);
  await expect(page.getByRole('row', { name: /role\.created/ }).first()).toBeVisible();

  // The URL alone reproduces a filtered page (reload); an unmatched filter offers Clear filters.
  await page.goto('/audit?action=no.such.action');
  await expect(page.getByText('No entries match these filters')).toBeVisible();
  await axe(page);
  await page.getByRole('link', { name: 'Clear filters' }).last().click();
  await expect(page).toHaveURL(/\/audit$/);
  await expect(page.getByRole('table', { name: 'Audit log' })).toBeVisible();

  // Keyboard: the filter form submits with Enter.
  await page.getByLabel('Action').fill('role.created');
  await page.getByLabel('Action').press('Enter');
  await expect(page).toHaveURL(/\?action=role\.created$/);

  // Clean up the role (also an audited change).
  const removed = await page.request.delete(`/api/v1/admin/roles/${role.id}`, {
    headers: { 'X-CSRF-Token': csrf },
  });
  expect(removed.status()).toBe(200);
  await fits(page);
});

test('audit log: staff without audit.view get no link and a permission page', async ({ page }, info) => {
  const f = staffSet(info);
  const asked: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).pathname.startsWith('/api/v1/admin/audit-logs')) asked.push(r.url());
  });
  // A moderator (no audit.view). The Roles tests use targets[0] with TOTP; this one uses recovery code 0.
  await signIn(page, f.targets[0], f.password, f.targets[0].recoveryCodes[0]);
  await expect(page.getByRole('link', { name: 'Audit log' })).toHaveCount(0);
  await page.goto('/audit');
  await expect(page.getByText(/“Audit log: view” \(audit\.view\)/)).toBeVisible();
  await axe(page);
  expect(asked).toEqual([]);
  expect((await page.request.get('/api/v1/admin/audit-logs')).status()).toBe(403);
});
