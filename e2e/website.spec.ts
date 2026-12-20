import { expect, test } from '@playwright/test';
import { staffSet } from './fixtures';
import { signIn, fits } from './helpers';

test.use({ trace: 'off', video: 'off', screenshot: 'off' });
test('publish a homepage image and text to the rider site', async ({ page, browser }, info) => {
  test.skip(process.env.E2E_WEBSITE !== '1', 'Needs both previews, an isolated database and serial workers.');
  test.setTimeout(60000);
  const f = staffSet(info);
  await signIn(page, f.siteAdmin, f.password, f.siteAdmin.recoveryCodes[4]);
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await page.getByRole('link', { name: 'Media library', exact: true }).click();
  const library = page.getByRole('region', { name: 'Media library' });
  const website = page.getByRole('region', { name: 'Public website' });
  const alt = 'Test mountain ' + Date.now();
  const original = await page.evaluate(
    async () => (await (await fetch('/api/v1/admin/settings/general')).json()).data,
  );
  const file = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 100;
    canvas.height = 60;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#234553';
    ctx.fillRect(0, 0, 100, 60);
    return canvas.toDataURL().split(',')[1]!;
  });
  await library
    .locator('input[type=file]')
    .setInputFiles({ name: 'mountain.png', mimeType: 'image/png', buffer: Buffer.from(file, 'base64') });
  await library.getByLabel('Describe the image for readers').fill(alt);
  const uploaded = page.waitForResponse(
    (r) => r.url().endsWith('/api/v1/admin/media') && r.request().method() === 'POST',
  );
  await library.getByRole('button', { name: 'Upload image' }).click();
  const response = await uploaded;
  expect(response.status()).toBe(200);
  const id = (await response.json()).data.id;
  const visitor = await browser.newPage();
  try {
    const row = library.getByRole('listitem').filter({ hasText: alt });
    await row.getByRole('button', { name: 'Approve', exact: true }).click();
    await expect(row.getByText('Approved', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Public website', exact: true }).click();
    await website.getByText('Images and logo').click();
    await website
      .getByRole('group', { name: 'Homepage banner', exact: true })
      .getByRole('button', { name: 'Choose image' })
      .click();
    await website.getByRole('button', { name: alt }).click();
    await website.getByText('Homepage and buttons').click();
    await website.getByLabel('Text above the headline').fill('Ride the valley');
    await website.getByLabel('First button', { exact: true }).first().fill('See local stops');
    await website.getByLabel('Link to').first().selectOption('places');
    await fits(page);
    await website.getByRole('button', { name: 'Publish website changes' }).click();
    await expect(website.getByText('Website updated.')).toBeVisible();
    await visitor.goto('http://localhost:4273/');
    await expect(visitor.getByText('Ride the valley', { exact: true })).toBeVisible();
    await expect(visitor.getByRole('link', { name: 'See local stops' })).toHaveAttribute('href', '/places');
    await expect
      .poll(() => visitor.getByAltText(alt).evaluate((el: HTMLImageElement) => el.naturalWidth))
      .toBeGreaterThan(0);
    await page.getByRole('link', { name: 'Media library', exact: true }).click();
    await expect(row.getByRole('button', { name: 'Delete' })).toBeDisabled();
    await page.getByRole('link', { name: 'Public website', exact: true }).click();
    await page.reload();
    await website.getByText('Images and logo').click();
    await expect(website.getByAltText('Homepage banner')).toHaveAttribute(
      'src',
      '/api/v1/media/' + id + '/image',
    );
  } finally {
    await visitor.close();
    const result = await page.evaluate(
      async ({ original, id }) => {
        const session = (await (await fetch('/api/v1/admin/auth/session')).json()).data;
        const headers = { 'X-CSRF-Token': session.csrfToken, 'Content-Type': 'application/json' };
        const reset = await fetch('/api/v1/admin/settings/general', {
          method: 'PUT',
          headers,
          body: JSON.stringify(original),
        });
        if (!reset.ok) return reset.status;
        return (await fetch('/api/v1/admin/media/' + id, { method: 'DELETE', headers })).status;
      },
      { original, id },
    );
    expect(result).toBe(200);
  }
});
