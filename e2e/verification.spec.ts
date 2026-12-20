import { expect, test } from '@playwright/test';
import { staffSet } from './fixtures';
import { axe, fits, openMoreNavigation, signIn } from './helpers';

test.use({ trace: 'off', video: 'off', screenshot: 'off' });

test('a rider applies and sees the history of independent staff decisions', async ({
  page,
  browser,
}, info) => {
  test.skip(process.env.E2E_VERIFICATION !== '1', 'Requires the rider preview and isolated E2E database');
  const f = staffSet(info);
  const riderContext = await browser.newContext({
    ...info.project.use,
    baseURL: 'http://localhost:4273',
  });
  const rider = await riderContext.newPage();
  const evidence = 'Synthetic verification evidence ' + crypto.randomUUID();
  const reason = 'The written reference needs another review.';
  try {
    await rider.goto('/sign-in?next=%2Faccount%2Fclaims');
    await rider.getByLabel('Email address').fill(f.verificationRider.email);
    await rider.getByLabel('Password').fill(f.password);
    await rider.getByRole('button', { name: 'Sign in' }).click();
    const applications = rider.getByRole('region', { name: 'Verification applications' });
    await expect(applications.getByText('No applications here.')).toBeVisible();
    await fits(rider);
    await axe(rider);

    const supporting = applications.getByLabel(/Supporting information/);
    const apply = applications.getByRole('button', { name: 'Apply for review' });
    await applications.getByLabel('Verification type').selectOption('contributor');
    await supporting.fill(evidence);
    await apply.click();
    await expect(applications.getByText('Application submitted for review.')).toBeVisible();
    await expect(applications.getByText(/^Trip contributor · Pending/)).toBeVisible();
    await supporting.fill(evidence);
    await apply.click();
    await expect(applications.getByRole('alert')).toHaveText(
      'You already have an open application or active verification of this type.',
    );

    await signIn(page, f.admin, f.password, f.admin.recoveryCodes[9]);
    await openMoreNavigation(page);
    await page.getByRole('link', { name: 'Verification applications' }).click();
    const filter = page.getByLabel('Application status');
    const article = page.getByRole('article').filter({ hasText: evidence });

    async function decide(current: string, decision: string, explanation?: string) {
      await filter.selectOption(current);
      await expect(article).toBeVisible();
      await article.getByLabel('Choose a decision').selectOption(decision);
      if (explanation) await article.getByLabel('Reason shown to the rider').fill(explanation);
      await article.getByRole('button', { name: 'Record decision' }).click();
      await expect(article).toHaveCount(0);
    }

    await expect(article).toBeVisible();
    await fits(page);
    await axe(page);
    await decide('pending', 'approved');
    await decide('approved', 'suspended', reason);

    await rider.reload();
    await expect(applications.getByText(/^Trip contributor · Suspended/)).toBeVisible();
    await decide('suspended', 'reinstated');

    await rider.reload();
    await applications.getByText(/^Trip contributor · Approved/).click();
    await expect(applications.getByText(evidence, { exact: true })).toBeVisible();
    const history = applications.getByRole('listitem');
    await expect(history).toHaveText([/Approved/, /Suspended/, /Reinstated/]);
    await expect(history.nth(1)).toContainText(reason);
    await expect(applications.getByText(f.admin.email)).toHaveCount(0);
  } finally {
    await riderContext.close();
  }
});
