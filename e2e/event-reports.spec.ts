import { expect, test } from '@playwright/test';
import { staffSet } from './fixtures';
import { axe, fits, openMoreNavigation, signIn } from './helpers';

test.use({ trace: 'off', video: 'off', screenshot: 'off' });

test('a returned ride report stays private until staff approve its revision', async ({
  page,
  browser,
}, info) => {
  test.skip(process.env.E2E_EVENT_REPORTS !== '1', 'Requires the completed event fixture and both previews');
  const f = staffSet(info);
  expect(f.eventReportFixture).toBeTruthy();
  const name = f.eventReportFixture!;
  const origin = 'http://localhost:4273';
  const riderContext = await browser.newContext({ ...info.project.use, baseURL: origin });
  const guestContext = await browser.newContext({ ...info.project.use, baseURL: origin });
  try {
    const rider = await riderContext.newPage();
    const guest = await guestContext.newPage();
    await rider.goto('/sign-in?next=%2Fevents');
    await rider.getByLabel('Email address').fill(f.riders[0].email);
    await rider.getByLabel('Password').fill(f.password);
    await rider.getByRole('button', { name: 'Sign in' }).click();
    await rider.getByRole('button', { name: 'My events' }).click();
    const ride = rider
      .getByRole('article')
      .filter({ has: rider.getByRole('heading', { name, exact: true }) });
    await ride.getByText('Post-ride reports', { exact: true }).press('Enter');
    const note = 'The synthetic ride had a rough section near the meeting point.';
    await ride.getByLabel('What did you observe during the ride?').fill(note);
    await axe(rider);
    await ride.getByRole('button', { name: 'Submit report for review' }).press('Enter');
    const riderStatus = ride.getByText('Your report is awaiting review.');
    await expect(riderStatus).toBeVisible();
    await expect(riderStatus).toBeFocused();

    await guest.goto('/events');
    await guest.getByRole('button', { name: 'Past events' }).click();
    const publicRide = guest
      .getByRole('article')
      .filter({ has: guest.getByRole('heading', { name, exact: true }) });
    await publicRide.getByText('Post-ride reports', { exact: true }).click();
    await expect(publicRide.getByText('No published reports.')).toBeVisible();
    await expect(publicRide.getByText(note, { exact: true })).toHaveCount(0);

    await signIn(page, f.staffActionsAdmin, f.password, f.staffActionsAdmin.recoveryCodes[3]);
    await openMoreNavigation(page);
    await page.getByRole('link', { name: 'Events', exact: true }).click();
    await page.getByRole('button', { name: 'Post-ride reports' }).click();
    const review = page
      .getByRole('article')
      .filter({ has: page.getByRole('heading', { name, exact: true }) });
    await expect(review.getByText(note, { exact: true })).toBeVisible();
    const reason = 'Please identify where the rough section began.';
    await review.getByLabel('Report decision').selectOption('rejected');
    const reviewReason = review.getByLabel('Reason shown to the rider');
    await expect(reviewReason).toHaveAttribute('required', '');
    await reviewReason.fill(reason);
    await axe(page);
    await review.getByRole('button', { name: 'Record decision' }).press('Enter');
    await expect(review).toHaveCount(0);
    await expect(page.getByText('Decision recorded.', { exact: true })).toBeFocused();

    await rider.reload();
    await rider.getByRole('button', { name: 'My events' }).click();
    await ride.getByText('Post-ride reports', { exact: true }).press('Enter');
    await expect(ride.getByText('Your report was returned for revision.')).toBeVisible();
    await expect(ride.getByText(reason, { exact: true })).toBeVisible();
    const revision = ride.getByLabel('What did you observe during the ride?');
    await expect(revision).toHaveValue(note);
    const revised = 'The rough section began about 200 metres after the meeting point.';
    await revision.fill(revised);
    await ride.getByRole('button', { name: 'Submit report for review' }).press('Enter');
    await expect(riderStatus).toBeFocused();

    await guest.reload();
    await guest.getByRole('button', { name: 'Past events' }).click();
    await publicRide.getByText('Post-ride reports', { exact: true }).click();
    await expect(publicRide.getByText('No published reports.')).toBeVisible();
    await expect(publicRide.getByText(revised, { exact: true })).toHaveCount(0);

    await page.reload();
    await page.getByRole('button', { name: 'Post-ride reports' }).click();
    await expect(review.getByText(revised, { exact: true })).toBeVisible();
    await review.getByLabel('Report decision').selectOption('published');
    await review.getByRole('button', { name: 'Record decision' }).press('Enter');
    await expect(review).toHaveCount(0);

    await guest.reload();
    await guest.getByRole('button', { name: 'Past events' }).click();
    await publicRide.getByText('Post-ride reports', { exact: true }).click();
    await expect(publicRide.getByText(revised, { exact: true })).toBeVisible();
    await expect(publicRide.getByText(note, { exact: true })).toHaveCount(0);
    await expect(publicRide.getByText(reason, { exact: true })).toHaveCount(0);
    await expect(publicRide.getByText(new RegExp(f.riders[0].displayName))).toBeVisible();
    await fits(guest);
    await axe(guest);
  } finally {
    await Promise.all([riderContext.close(), guestContext.close()]);
  }
});
