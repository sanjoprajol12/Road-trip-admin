import { test, expect } from '@playwright/test';
import { staffSet } from './fixtures';
import { signIn, fits, axe, openMoreNavigation } from './helpers';

test.use({ trace: 'off', video: 'off', screenshot: 'off' });
test('staff publish a sourced destination and riders find it in the directory', async ({
  page,
  context,
}, info) => {
  test.skip(
    process.env.E2E_DESTINATIONS !== '1',
    'Requires the public preview against the same isolated API',
  );
  const f = staffSet(info);
  const slug = 'e2e-' + info.project.name + '-' + Date.now();
  await signIn(page, f.siteAdmin, f.password, f.siteAdmin.recoveryCodes[3]);
  await openMoreNavigation(page);
  await page.getByRole('link', { name: 'Destinations', exact: true }).click();
  await page.getByRole('button', { name: 'New destination' }).click();
  await page.getByLabel('Destination name').fill(slug);
  await page.getByLabel('URL name').fill(slug);
  await page.getByLabel('Province').selectOption('Bagmati');
  await page.getByLabel('District').fill('Kathmandu');
  await page.getByLabel('Locality').fill('Kathmandu');
  await page.getByLabel('Overview').fill('A browser test destination.');
  await page.getByLabel('Latitude').fill('27.71');
  await page.getByLabel('Longitude').fill('85.32');
  await page.getByRole('button', { name: 'Add a fact' }).click();
  await page.getByLabel('Details').fill('Test permit information');
  await page.getByLabel('Source and citation').fill('Test source');
  await page.getByLabel('Publish on the public website').check();
  await fits(page);
  await page.getByRole('button', { name: 'Save destination' }).click();
  await expect(page.getByText('Destination saved.')).toBeVisible();
  const visitor = await context.newPage();
  await visitor.goto('http://localhost:4273/destinations');
  await visitor.getByLabel('Search by name').fill(slug);
  await visitor.getByRole('button', { name: 'Explore destinations' }).click();
  await visitor.getByRole('link', { name: new RegExp(slug) }).click();
  await expect(visitor.getByText('Test permit information')).toBeVisible();
  await expect(visitor.getByText(/Never confirmed/)).toBeVisible();
  await expect(visitor.locator('.leaflet-container')).toBeVisible();
  await fits(visitor);
  await axe(visitor);
  const row = page.getByRole('article').filter({ hasText: slug });
  await page.getByLabel('Search by name').fill(slug);
  await page.getByRole('button', { name: 'Search by name' }).click();
  await row.getByRole('button', { name: 'Edit' }).click();
  await page.getByLabel('Publish on the public website').uncheck();
  await page.getByRole('button', { name: 'Save destination' }).click();
  await row.getByRole('button', { name: 'Delete draft' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete draft' }).click();
  await expect(page.getByText('Draft deleted.')).toBeVisible();
});
