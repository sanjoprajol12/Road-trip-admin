import { test, expect } from '@playwright/test';
import { staffSet } from './fixtures';
import { signIn, fits } from './helpers';
test.use({ trace: 'off', video: 'off', screenshot: 'off' });

test('a moderator publishes a dated observation independently of the rider', async ({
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
  await signIn(page, f.admin, f.password, f.admin.recoveryCodes[7]);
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
  const otherContext = await browser.newContext({ baseURL: 'http://localhost:4274' });
  try {
    const reporter = await otherContext.request.post('/api/v1/auth/login', {
      data: { email: f.riders[1].email, password: f.password },
    });
    expect(reporter.status()).toBe(200);
    const other = await otherContext.request.get('/api/v1/auth/session');
    const flag = await otherContext.request.post('/api/v1/me/service-observations/' + id + '/flag', {
      headers: { 'X-CSRF-Token': (await other.json()).data.csrfToken },
      data: { kind: 'dangerous' },
    });
    expect(flag.status()).toBe(200);
  } finally {
    await otherContext.close();
  }
  await page.reload();
  await expect(item.getByText(/Priority review/)).toBeVisible();
  await item.getByRole('combobox').selectOption('correction');
  await item.locator('textarea').fill('Please confirm the actual opening time.');
  await item.getByRole('button', { name: 'Record decision' }).click();
  await expect(item).toHaveCount(0);
  const hidden = await page.request.get('/api/v1/services/' + serviceId + '/observations');
  expect((await hidden.json()).data).not.toContainEqual(expect.objectContaining({ id }));
});
