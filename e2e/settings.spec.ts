import { expect, test } from '@playwright/test';
import { staffSet } from './fixtures';
import { axe, fits, signIn } from './helpers';

test.use({ trace: 'off', video: 'off', screenshot: 'off' });

test('settings validates the site name and saves general settings', async ({ page }, info) => {
  const f = staffSet(info);
  await signIn(page, f.siteAdmin, f.password, f.siteAdmin.recoveryCodes[0]);
  await expect(page.getByRole('link', { name: /Pending road reports/ })).toHaveAttribute(
    'href',
    '/road-reports',
  );
  await expect(page.getByRole('link', { name: /New contact messages/ })).toBeVisible();
  await fits(page);
  await axe(page);
  await expect(page.getByText(/Published ride experiences/)).toBeVisible();
  const more = page.getByRole('button', { name: 'More', exact: true });
  const routes = page.getByRole('link', { name: 'Routes', exact: true });
  await expect(
    page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Settings' }),
  ).toBeVisible();
  if (await more.isVisible()) {
    await expect(routes).toBeHidden();
    await more.click();
    await expect(routes).toBeVisible();
    await fits(page);
  }
  await routes.click();
  if (await more.isVisible()) await expect(more).toHaveAttribute('aria-expanded', 'false');
  await page.getByText('Recommendation weights', { exact: true }).click();
  await expect(page.getByText(/Total weight · 100%/)).toBeVisible();
  await page.getByLabel('Time available (%)').fill('101');
  await expect(page.getByRole('button', { name: 'Publish weights' })).toBeDisabled();
  await fits(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  const general = page.getByRole('region', { name: 'General' });
  const name = general.getByLabel('Site name');
  const save = general.getByRole('button', { name: 'Save changes' });
  await expect(name).toHaveValue(/.+/);
  await fits(page);
  await axe(page);

  // Browser projects share one site. Exercise the real PUT while preserving its current name.
  const original = await name.inputValue();
  await name.clear();
  await save.click();
  await expect(page.getByText('Please correct the following:')).toBeVisible();
  await name.fill(original);
  const saved = page.waitForResponse(
    (r) => r.url().endsWith('/api/v1/admin/settings/general') && r.request().method() === 'PUT',
  );
  await save.click();
  expect((await saved).ok()).toBe(true);
  await expect(general.getByText('Saved.')).toBeVisible();
  await page.getByRole('link', { name: 'Site appearance', exact: true }).click();
  const appearance = page.getByRole('region', { name: 'Site appearance' });
  const saveColors = appearance.getByRole('button', { name: 'Save colors' });
  const primary = appearance.getByLabel('Primary', { exact: true });
  const before = await primary.inputValue();
  const next = before === '#582680' ? '#134966' : '#582680';
  await primary.fill(next);
  await appearance.getByText('Customize individual colors').click();
  const hero = appearance.getByLabel('Homepage banner', { exact: true });
  const originalHero = await hero.inputValue();
  const automatic =
    (await appearance.getByRole('button', { name: /automatic color.*Homepage banner/ }).count()) === 0;
  await hero.fill('#151623');
  await fits(page);
  await expect(primary).toHaveValue(next);
  await saveColors.click();
  await expect(appearance.getByText('Saved.')).toBeVisible();
  await page.reload();
  try {
    await expect(primary).toHaveValue(next);
    await expect(page.locator('html')).toHaveCSS('--hero-bg', '#151623');
    await expect(page.locator('html')).toHaveCSS('--color-crimson', next);
  } finally {
    await primary.fill(before);
    await appearance.getByText('Customize individual colors').click();
    if (automatic) await appearance.getByRole('button', { name: /automatic color.*Homepage banner/ }).click();
    else await hero.fill(originalHero);
    await saveColors.click();
    await expect(appearance.getByText('Saved.')).toBeVisible();
  }
});

// Opt in only with a dedicated E2E API and the public preview running. This switch is site-wide.
test('maintenance closes the public site, allows a signed preview and reopens', async ({
  page,
  context,
}, info) => {
  test.skip(
    !process.env.E2E_MAINTENANCE || info.project.name !== 'chromium',
    'Requires exclusive E2E database access',
  );
  const f = staffSet(info);
  await signIn(page, f.siteAdmin, f.password, f.siteAdmin.recoveryCodes[1]);
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('link', { name: 'Maintenance mode', exact: true }).click();
  const section = page.getByRole('region', { name: 'Maintenance mode' });
  const reopen = section.getByRole('button', { name: 'Reopen site' });
  await section.getByRole('checkbox').check();
  const visitor = await context.newPage();
  try {
    await section.getByRole('button', { name: 'Close site for maintenance' }).click();
    await expect(reopen).toBeVisible();
    await visitor.goto('http://localhost:4273/');
    await expect(visitor.getByRole('heading', { name: 'We’re updating the site' })).toBeVisible();
    await section.getByRole('button', { name: 'Create preview link' }).click();
    const opened = context.waitForEvent('page');
    await section.getByRole('link', { name: 'Open read-only preview' }).click();
    const preview = await opened;
    await expect(preview.getByText('Maintenance preview. Changes are disabled.')).toBeVisible();
    expect(new URL(preview.url()).hash).toBe('');
    await expect(preview.getByRole('heading', { name: 'Service status' })).toBeVisible();
  } finally {
    await reopen.click();
    await expect(section.getByRole('checkbox')).toBeVisible();
  }
  await visitor.getByRole('button', { name: 'Try again' }).click();
  await expect(visitor.getByRole('heading', { name: 'Service status' })).toBeVisible();
});

// This changes a site-wide setting, so run it serially against the dedicated E2E API.
test('staff can close and reopen public rider registration', async ({ page, context }, info) => {
  test.skip(
    process.env.E2E_REGISTRATION !== '1' || info.project.name !== 'chromium',
    'Requires exclusive E2E database access and the rider preview',
  );
  const f = staffSet(info);
  await signIn(page, f.siteAdmin, f.password, f.siteAdmin.recoveryCodes[2]);
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('link', { name: 'Rider registration', exact: true }).click();
  const section = page.getByRole('region', { name: 'Rider registration' });
  const open = section.getByRole('radio', { name: /^Open/ });
  const closed = section.getByRole('radio', { name: /^Closed/ });
  await expect(open).toBeVisible();
  const wasOpen = await open.isChecked();
  const visitor = await context.newPage();
  const registrationUrl = 'http://localhost:4273/sign-up';

  async function save(next: boolean) {
    await (next ? open : closed).check();
    await section.getByRole('button', { name: 'Save changes' }).click();
    await expect(section.getByRole('status')).toHaveText('Saved.');
  }

  try {
    await save(false);
    await visitor.goto(registrationUrl);
    await expect(visitor.getByText('Registration is currently closed.')).toBeVisible();
    await expect(visitor.getByRole('link', { name: 'Create an account', exact: true })).toHaveCount(0);
    await expect(visitor.getByLabel('Email address')).toHaveCount(0);

    await save(true);
    await visitor.reload();
    await expect(visitor.getByLabel('Email address')).toBeVisible();
    await expect(visitor.getByRole('link', { name: 'Create an account', exact: true })).toBeVisible();
  } finally {
    await save(wasOpen);
    await visitor.close();
  }
});
