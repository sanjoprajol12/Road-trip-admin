import { test, expect } from '@playwright/test';
import { staffSet } from './fixtures';
import { signIn, fits } from './helpers';
test.use({ trace: 'off', video: 'off', screenshot: 'off' });

test('three distinct rider flags prioritize a published service observation', async ({
  page,
  request,
  browser,
}, info) => {
  test.skip(process.env.E2E_TRIP_ROUTE !== '1', 'Requires the isolated rider route fixture');
  const f = staffSet(info);
  const auth = await request.post('/api/v1/auth/login', {
    data: { email: f.riders[0].email, password: f.password },
  });
  expect(auth.status()).toBe(200);
  const session = await request.get('/api/v1/auth/session');
  const route = await request.get('/api/v1/routes/e2e-trip-map');
  const serviceId = (await route.json()).data.services[0].id;
  const note = 'Fixture pump open at noon ' + crypto.randomUUID();
  const submitted = await request.post('/api/v1/me/service-observations', {
    headers: { 'X-CSRF-Token': (await session.json()).data.csrfToken },
    data: { serviceId, observed: '2026-01-01', note },
  });
  expect(submitted.status()).toBe(200);
  await signIn(page, f.staffActionsAdmin, f.password, f.staffActionsAdmin.recoveryCodes[2]);
  await page.getByRole('link', { name: /Service observations awaiting review/ }).click();
  const queue = page.locator('section').filter({ hasText: 'Review service observations' }).last();
  const item = queue.locator('article').filter({ hasText: note });
  await expect(queue.locator('article').first()).toBeVisible();
  while (!(await item.count()) && (await queue.getByRole('button', { name: 'Next' }).isVisible())) {
    await queue.getByRole('button', { name: 'Next' }).click();
    await expect(queue.locator('article').first()).toBeVisible();
  }
  await item.getByRole('combobox').selectOption('published');
  await fits(page);
  await item.getByRole('button', { name: 'Record decision' }).click();
  await expect(item).toHaveCount(0);
  const result = await page.request.get('/api/v1/services/' + serviceId + '/observations');
  const id = (await submitted.json()).data.id;
  expect((await result.json()).data).toContainEqual({ id, observed: '2026-01-01', note });
  async function flagFrom(email: string, kind: 'misleading' | 'dangerous', checkDuplicate = false) {
    const context = await browser.newContext({ baseURL: 'http://localhost:4274' });
    try {
      const reporter = await context.request.post('/api/v1/auth/login', {
        data: { email, password: f.password },
      });
      expect(reporter.status()).toBe(200);
      const session = await context.request.get('/api/v1/auth/session');
      const headers = { 'X-CSRF-Token': (await session.json()).data.csrfToken };
      const path = '/api/v1/me/service-observations/' + id + '/flag';
      const flag = () => context.request.post(path, { headers, data: { kind } });
      expect((await flag()).status()).toBe(200);
      if (checkDuplicate) expect((await flag()).status()).toBe(409);
    } finally {
      await context.close();
    }
  }

  await flagFrom(f.riders[1].email, 'misleading', true);
  await flagFrom(f.verificationRider.email, 'misleading');
  await page.reload();
  await expect(item.getByText(/Open flags 2 · Dangerous 0/)).toBeVisible();
  await expect(item.getByText(/Priority review/)).toHaveCount(0);

  await flagFrom(f.moderationRider.email, 'misleading');
  await page.reload();
  await expect(item.getByText(/Open flags 3 · Dangerous 0.*Priority review/)).toBeVisible();
  const flagged = await page.request.get('/api/v1/services/' + serviceId + '/observations');
  expect((await flagged.json()).data).toContainEqual({ id, observed: '2026-01-01', note });
  await item.getByRole('combobox').selectOption('published');
  await item.getByRole('button', { name: 'Record decision' }).click();
  await expect(item).toHaveCount(0);

  await flagFrom(f.riders[1].email, 'dangerous');
  await page.reload();
  await expect(item.getByText(/Open flags 1 · Dangerous 1.*Priority review/)).toBeVisible();
  await item.getByRole('combobox').selectOption('correction');
  await item.locator('textarea').fill('Please confirm the actual opening time.');
  await item.getByRole('button', { name: 'Record decision' }).click();
  await expect(item).toHaveCount(0);
  const hidden = await page.request.get('/api/v1/services/' + serviceId + '/observations');
  expect((await hidden.json()).data).not.toContainEqual(expect.objectContaining({ id }));
});
