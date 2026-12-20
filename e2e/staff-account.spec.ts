import { expect, test } from '@playwright/test';
import { staffSet } from './fixtures';
import { axe, fits, ORIGIN, sessionState, signIn, watch, openMoreNavigation } from './helpers';

// S1.2b against the real API over HTTP: forgot and reset password, password change, the session time-limit
// warning, permission-filtered navigation. Reset links follow the B9 rules, like set-up links.

// Traces, videos and screenshots would capture one-time links and secrets: off for this file.
test.use({ trace: 'off', video: 'off', screenshot: 'off' });

test('forgot password: the same answer for an existing and an unknown address', async ({ page }, info) => {
  const f = staffSet(info);
  if (info.project.name === 'mobile') await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/sign-in');
  await page.getByRole('link', { name: 'Forgot your password?' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Reset your password' })).toBeVisible();
  await fits(page);
  await axe(page);
  await page.getByRole('button', { name: 'Send the link' }).click();
  await expect(page.locator('[aria-labelledby="error-summary-title"]')).toBeFocused();

  const answers: string[] = [];
  // The "pending" account is active but has no reset token in the fixtures, so nothing is voided.
  for (const email of [f.pending.email, `nobody-${Date.now()}@example.test`]) {
    await page.goto('/forgot-password');
    await page.getByLabel('Email address').fill(email);
    const answered = page.waitForResponse((r) => r.url().endsWith('/password/forgot'));
    await page.getByRole('button', { name: 'Send the link' }).click();
    expect((await answered).status()).toBe(202);
    await expect(page.getByText('Check your email')).toBeVisible();
    answers.push(await page.getByRole('main').innerText());
  }
  expect(answers[0]).toBe(answers[1]);
});

test('reset password: from the link to a new password, with the token leaking nowhere', async ({
  page,
  browser,
}, info) => {
  const f = staffSet(info);
  const token = f.reset.token;
  if (info.project.name === 'mobile') await page.setViewportSize({ width: 360, height: 780 });
  const seen = watch(page);

  await page.goto(`/reset-password#token=${encodeURIComponent(token)}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Choose a new password' })).toBeVisible();
  expect(page.url()).toBe(`${ORIGIN}/reset-password`); // B9: removed before the router started
  await fits(page);
  await axe(page);
  await page.getByLabel('New password').fill('short');
  await page.getByRole('button', { name: 'Save the new password' }).click();
  await expect(page.getByRole('link', { name: 'Use 12 to 128 characters.' })).toBeVisible();
  const newPassword = `${f.password} after reset`;
  await page.getByLabel('New password').fill(newPassword);
  await page.getByRole('button', { name: 'Save the new password' }).click();
  await expect(page.getByText('Password changed')).toBeVisible();
  await axe(page);

  // B9 leak checks: nothing in the page, the console, storage or any URL; the token only in the reset call.
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
  expect(await page.content()).not.toContain(token);
  for (const line of seen.consoleLines) expect(line).not.toContain(token);
  for (const r of seen.requests) {
    expect(r.url.startsWith(`${ORIGIN}/`) || r.url.startsWith('data:') || r.url.startsWith('blob:')).toBe(
      true,
    );
    expect(decodeURIComponent(r.url)).not.toContain(token);
  }
  expect(
    seen.requests.filter((r) => r.body?.includes(token)).map((r) => `${r.method} ${new URL(r.url).pathname}`),
  ).toEqual(['POST /api/v1/admin/auth/password/reset']);

  // The old password no longer works; the new one does, with the same authenticator.
  await page.goto('/sign-in');
  await page.getByLabel('Email address').fill(f.reset.email);
  await page.getByLabel('Password').fill(f.password);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('The email or password is not correct.')).toBeVisible();
  await signIn(page, f.reset, newPassword);

  // The link works once.
  const again = await (await browser.newContext()).newPage();
  await again.goto(`/reset-password#token=${encodeURIComponent(token)}`);
  await again.getByLabel('New password').fill(`${newPassword} again`);
  await again.getByRole('button', { name: 'Save the new password' }).click();
  await expect(again.getByText('This reset link cannot be used')).toBeVisible();
  expect(await again.content()).not.toContain(token);
  await again.context().close();
});

test('password change: ends the other session, keeps this one; navigation shows the permitted pages', async ({
  page,
  browser,
}, info) => {
  const f = staffSet(info);
  if (info.project.name === 'mobile') await page.setViewportSize({ width: 360, height: 780 });
  await signIn(page, f.changer, f.password);
  const other = await (await browser.newContext()).newPage();
  await signIn(other, f.changer, f.password, f.changer.recoveryCodes[0]);

  const top = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(top.getByRole('link')).toHaveText(['Overview', 'Publishing', 'Settings']);
  await expect(top.getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
  await openMoreNavigation(page);
  const sidebar = page.getByRole('navigation', { name: 'Staff portal' });
  await expect(sidebar.getByRole('link')).toHaveText([
    'Staff',
    'Riders',
    'Places',
    'Events',
    'Routes',
    'Services',
    'Road reports',
    'Destinations',
    'Verification applications',
  ]);
  await page.getByRole('button', { name: f.changer.name, exact: true }).click();
  await page.getByRole('link', { name: 'Account security' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Your account' })).toBeVisible();
  await fits(page);
  await axe(page);

  await page.getByLabel('Current password').fill('not the current password');
  await page.getByLabel('New password').fill(`${f.password} changed`);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByLabel('Current password')).toHaveAttribute('aria-invalid', 'true');

  await page.getByLabel('Current password').fill(f.password);
  await page.getByLabel('New password').fill(`${f.password} changed`);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('Password changed. Other devices were signed out.')).toBeVisible();
  expect((await sessionState(page)).mfa).toBe('verified');
  await other.goto('/');
  await expect(other).toHaveURL(`${ORIGIN}/sign-in`);
  expect((await sessionState(other)).staff).toBeNull();
  await other.context().close();
});

test('session time limit: a warning before the idle end, Stay signed in, and an explained sign-out', async ({
  page,
}, info) => {
  const f = staffSet(info);
  if (info.project.name === 'mobile') await page.setViewportSize({ width: 360, height: 780 });
  await page.clock.install(); // the browser's clock only: the API keeps real time
  await signIn(page, f.enrolled, f.password, f.enrolled.recoveryCodes[2]);
  const server = await sessionState(page);
  expect(Date.parse(server.expiresAt!.idle) - Date.now()).toBeGreaterThan(14 * 60_000);
  const requests: string[] = [];
  page.on(
    'request',
    (r) =>
      r.url().includes('/api/v1/admin/auth/') && requests.push(`${r.method()} ${new URL(r.url()).pathname}`),
  );

  await page.clock.fastForward('12:30');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.clock.fastForward('00:40');
  const dialog = page.getByRole('dialog', { name: 'Your session is about to end' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('you will be signed out in 2 minutes');
  expect(requests).toEqual([]); // the countdown does not refresh the session
  await expect(dialog.getByRole('button', { name: 'Stay signed in' })).toBeFocused();
  await axe(page);
  await page.keyboard.press('Escape'); // the person must choose: Esc does not dismiss it
  await expect(dialog).toBeVisible();
  await fits(page);

  const extended = page.waitForResponse((r) => r.url().endsWith('/api/v1/admin/auth/session'));
  await dialog.getByRole('button', { name: 'Stay signed in' }).click();
  expect((await extended).status()).toBe(200);
  await expect(dialog).toBeHidden();
  expect(requests).toEqual(['GET /api/v1/admin/auth/session']);

  // Nothing done for another 15 minutes: signed out on the server, and the sign-in page says why.
  const loggedOut = page.waitForRequest((r) => r.url().endsWith('/api/v1/admin/auth/logout'));
  await page.clock.fastForward('15:30');
  await loggedOut;
  await expect(page).toHaveURL(`${ORIGIN}/sign-in`);
  await expect(page.getByText('You were signed out because nothing was done for 15 minutes.')).toBeVisible();
  expect((await sessionState(page)).staff).toBeNull();
});
