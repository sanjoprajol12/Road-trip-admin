import { expect, test, type Page } from '@playwright/test';
import { staffSet } from './fixtures';
import { axe, fits, signIn } from './helpers';

test.use({ trace: 'off', video: 'off', screenshot: 'off' });

test('an organizer changes the published ride route and the participant sees the change', async ({
  page,
  browser,
}, info) => {
  test.skip(process.env.E2E_EVENT_ROUTES !== '1', 'Requires both previews and the isolated route fixtures');
  const f = staffSet(info);
  const organizerContext = await browser.newContext({
    ...info.project.use,
    baseURL: 'http://localhost:4273',
  });
  const participantContext = await browser.newContext({
    ...info.project.use,
    baseURL: 'http://localhost:4273',
  });

  async function riderSignIn(rider: Page, email: string) {
    await rider.goto('/sign-in?next=%2Fevents');
    await rider.getByLabel('Email address').fill(email);
    await rider.getByLabel('Password').fill(f.password);
    await rider.getByRole('button', { name: 'Sign in' }).click();
    await expect(rider).toHaveURL(/\/events$/);
  }

  const organizer = await organizerContext.newPage();
  const participant = await participantContext.newPage();
  const name = 'Fixture group ride ' + crypto.randomUUID();

  try {
    await riderSignIn(organizer, f.riders[0].email);
    const session = await organizer.request.get('/api/v1/auth/session');
    const claim = await organizer.request.post('/api/v1/me/verification-claims', {
      headers: { 'X-CSRF-Token': (await session.json()).data.csrfToken },
      data: { kind: 'organizer', evidence: 'Synthetic event organizing application fixture.' },
    });
    expect(claim.ok()).toBe(true);
    await signIn(page, f.staffActionsAdmin, f.password, f.staffActionsAdmin.recoveryCodes[0]);
    const staffSession = await page.request.get('/api/v1/admin/auth/session');
    const approved = await page.request.post(
      '/api/v1/admin/verification-claims/' + (await claim.json()).data.id + '/decision',
      {
        headers: { 'X-CSRF-Token': (await staffSession.json()).data.csrfToken },
        data: { status: 'approved' },
      },
    );
    expect(approved.ok()).toBe(true);

    await organizer.reload();
    await organizer.locator('summary').filter({ hasText: 'Create event draft' }).click();
    const form = organizer.locator('form').filter({ has: organizer.getByLabel('Meeting point') });
    await form.getByLabel('Name', { exact: true }).fill(name);
    await form.getByLabel('Overview').fill('Synthetic event for the route change browser test.');
    await form.getByLabel('Meeting point').fill('Fixture meeting point');
    const starts = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 16);
    await form.getByLabel('Start date and time (local)').fill(starts);
    await form.getByLabel('Number of places').fill('3');
    await form.getByLabel('Ride route (optional)').fill('001 Map fixture');
    await form.getByRole('button', { name: '001 Map fixture', exact: true }).click();
    await form.getByRole('button', { name: 'Create event draft' }).click();

    const hostEvent = organizer
      .getByRole('article')
      .filter({ has: organizer.getByRole('heading', { name }) });
    await expect(hostEvent.getByRole('link', { name: '001 Map fixture' })).toHaveAttribute(
      'href',
      '/routes/e2e-trip-map',
    );
    await hostEvent.getByText('Organizer', { exact: true }).click();
    await hostEvent.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(hostEvent.getByText(/· Published/)).toBeVisible();

    await riderSignIn(participant, f.riders[1].email);
    const event = participant
      .getByRole('article')
      .filter({ has: participant.getByRole('heading', { name }) });
    await expect(event.getByRole('link', { name: '001 Map fixture' })).toBeVisible();
    await event.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(event.getByText('Approved', { exact: true })).toBeVisible();
    await expect(event.getByRole('button', { name: 'Change ride route' })).toHaveCount(0);

    await hostEvent.getByRole('button', { name: 'Change ride route' }).click();
    await fits(organizer);
    await axe(organizer);
    await hostEvent.getByLabel('Ride route (optional)').fill('Fixture recommendation');
    await hostEvent.getByRole('button', { name: 'Fixture recommendation', exact: true }).click();
    await hostEvent.getByRole('button', { name: 'Save ride route' }).click();
    await expect(hostEvent.getByRole('link', { name: 'Fixture recommendation' })).toHaveAttribute(
      'href',
      '/routes/e2e-match',
    );

    await participant.reload();
    await expect(event.getByRole('link', { name: 'Fixture recommendation' })).toHaveAttribute(
      'href',
      '/routes/e2e-match',
    );
    await expect(event.getByRole('link', { name: '001 Map fixture' })).toHaveCount(0);
    await participant
      .getByRole('navigation', { name: 'Site' })
      .getByRole('link', { name: 'Notifications', exact: true })
      .click();
    const notice = participant.getByText(/^Events · Ride route changed/);
    await expect(notice).toHaveCount(1);
    await expect(notice).toBeVisible();
  } finally {
    await Promise.all([organizerContext.close(), participantContext.close()]);
  }
});
