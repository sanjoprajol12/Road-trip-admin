import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { staffSet } from './fixtures';
import { totp } from './totp';

// S1.2: staff first enrolment, invitation acceptance, sign-in, sign-out and the route guard, against the real
// API over HTTP. Rate limits are per API process (until R1): set-up links and invitations allow 30 per 10
// minutes per IP each; this file uses 2 set-up links and 1 invitation per browser project.

// Traces, videos and screenshots would capture one-time links and secrets: off for this file.
test.use({ trace: 'off', video: 'off', screenshot: 'off' });

const ORIGIN = 'http://localhost:4274';
const QR = 'QR code for your authenticator app';

async function axe(page: Page) {
  // Playwright 1.65.1's Firefox crashes the page on the next interaction after any axe scan (reproduced on a
  // bare page, session 10). Axe runs in Chromium and the mobile project; Firefox runs every other check.
  if (page.context().browser()?.browserType().name() === 'firefox') return;
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual(
    [],
  );
}
/** No horizontal scrolling at the current width (DESIGN_SYSTEM §5). */
async function fits(page: Page) {
  const [scroll, width] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    window.innerWidth,
  ]);
  expect(scroll).toBeLessThanOrEqual(width);
}
/** Records every request, console line and storage write the page makes, for leak checks. */
function watch(page: Page) {
  const requests: { url: string; method: string; body: string | null }[] = [];
  const consoleLines: string[] = [];
  page.on('request', (r) => requests.push({ url: r.url(), method: r.method(), body: r.postData() }));
  page.on('console', (m) => consoleLines.push(m.text()));
  page.on('pageerror', (e) => consoleLines.push(String(e)));
  return { requests, consoleLines };
}
const staffCookie = async (page: Page) =>
  (await page.context().cookies()).find((c) => c.name === 'mrn_staff_session')?.value;
const sessionState = async (page: Page) =>
  (await (await page.request.get('/api/v1/admin/auth/session')).json()).data as {
    staff: { name: string } | null;
    mfa: string | null;
  };

/** Steps 1–3 on the page; returns the key and recovery codes it showed. */
async function enrolOnPage(page: Page) {
  await expect(page.getByRole('img', { name: QR })).toBeVisible();
  const key = (await page.getByTestId('mfa-key').textContent())!.replace(/\s/g, '');
  expect(key).toMatch(/^[A-Z2-7]{32}$/);
  await page.getByLabel('Code from the app').fill(totp(key));
  await page.getByRole('button', { name: 'Confirm' }).click();
  const list = page.getByRole('list', { name: 'Recovery codes' });
  await expect(list.getByRole('listitem')).toHaveCount(10);
  const codes = await list.getByRole('listitem').allTextContents();
  return { key, codes };
}

test('set-up link: enrols, shows the codes once, replaces the session, and leaks the token nowhere', async ({
  page,
  browser,
}, info) => {
  const f = staffSet(info);
  const token = f.enrol.link;
  if (info.project.name === 'mobile') await page.setViewportSize({ width: 360, height: 780 });
  const seen = watch(page);

  await page.goto(`/enrol#token=${encodeURIComponent(token)}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Set up two-step verification' })).toBeVisible();
  // B9: the fragment is gone before anything renders, and the router never saw it.
  expect(page.url()).toBe(`${ORIGIN}/enrol`);
  await expect(page.getByRole('img', { name: QR })).toBeVisible();
  const enrolCookie = await staffCookie(page);
  expect(enrolCookie).toBeTruthy();
  expect((await sessionState(page)).mfa).toBe('enroll');
  await fits(page);
  await axe(page);

  // A wrong code first: an inline error, and the person can try again.
  await page.getByLabel('Code from the app').fill('000000');
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('That code is not correct. Check the app and try again.')).toBeVisible();

  const { key, codes } = await enrolOnPage(page);
  await fits(page);
  await axe(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download as a text file' }).click();
  const file = readFileSync((await (await download).path())!, 'utf8');
  for (const c of codes) expect(file).toContain(c);

  await page.getByRole('checkbox', { name: /stored these recovery codes/ }).check();
  await page.getByRole('button', { name: 'Continue to the staff portal' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible();
  await expect(page.getByRole('main').getByText(`Signed in as ${f.enrol.name}`)).toBeVisible();
  await axe(page);

  // Session replacement: a new cookie, a verified session, and the enrolment cookie no longer works.
  const fullCookie = await staffCookie(page);
  expect(fullCookie).toBeTruthy();
  expect(fullCookie).not.toBe(enrolCookie);
  expect((await sessionState(page)).mfa).toBe('verified');
  const stale = await page.request.get('/api/v1/admin/auth/session', {
    headers: { Cookie: `mrn_staff_session=${enrolCookie}` },
  });
  expect((await stale.json()).data.staff).toBeNull();

  // Leak checks (B9): no storage, nothing in the page, the console or any URL; the token travelled only
  // in the body of the one enrolment-start request; no request left this origin.
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
  const html = await page.content();
  for (const secret of [token, key, ...codes]) expect(html).not.toContain(secret);
  for (const line of seen.consoleLines) for (const s of [token, key, ...codes]) expect(line).not.toContain(s);
  for (const r of seen.requests) {
    expect(r.url.startsWith(`${ORIGIN}/`) || r.url.startsWith('data:') || r.url.startsWith('blob:')).toBe(
      true,
    );
    expect(decodeURIComponent(r.url)).not.toContain(token);
  }
  const carrying = seen.requests.filter((r) => r.body?.includes(token));
  expect(carrying.map((r) => `${r.method} ${new URL(r.url).pathname}`)).toEqual([
    'POST /api/v1/admin/auth/enrolment/start',
  ]);
  expect(seen.requests.filter((r) => r.url.endsWith('/enrolment/start'))).toHaveLength(1);

  // A used link cannot be used again.
  {
    const again = await (await browser.newContext()).newPage();
    await again.goto(`/enrol#token=${encodeURIComponent(token)}`);
    await expect(again.getByText('This set-up link cannot be used')).toBeVisible();
    expect(again.url()).toBe(`${ORIGIN}/enrol`);
    expect(await again.content()).not.toContain(token);
    await again.context().close();
  }
});

test('invitation: choose a name and password, then enrol straight away', async ({ page }, info) => {
  const f = staffSet(info);
  if (info.project.name === 'mobile') await page.setViewportSize({ width: 360, height: 780 });
  const seen = watch(page);
  await page.goto(`/accept-invitation#token=${encodeURIComponent(f.invitation.token)}`);
  expect(page.url()).toBe(`${ORIGIN}/accept-invitation`);
  await expect(page.getByRole('heading', { level: 1, name: 'Accept your staff invitation' })).toBeVisible();
  await fits(page);
  await axe(page);

  // Client-side validation first: an error summary that moves focus, and nothing sent.
  await page.getByRole('button', { name: 'Accept and continue' }).click();
  await expect(page.getByRole('heading', { name: 'Please correct the following:' })).toBeVisible();
  await expect(page.locator('[aria-labelledby="error-summary-title"]')).toBeFocused();
  await page.getByRole('link', { name: 'Enter your name.' }).click();
  await expect(page.getByLabel('Your name')).toBeFocused();
  expect(seen.requests.filter((r) => r.url.includes('/invitations/accept'))).toHaveLength(0);

  await page.getByLabel('Your name').fill('E2E Invitee');
  await page.getByLabel('Choose a password').fill(f.password);
  await page.getByRole('button', { name: 'Accept and continue' }).click();
  await enrolOnPage(page);
  await page.getByRole('checkbox', { name: /stored these recovery codes/ }).check();
  await page.getByRole('button', { name: 'Continue to the staff portal' }).click();
  await expect(page.getByRole('main').getByText('Signed in as E2E Invitee')).toBeVisible();
  expect((await sessionState(page)).mfa).toBe('verified');
  expect(await page.content()).not.toContain(f.invitation.token);
  for (const r of seen.requests) expect(decodeURIComponent(r.url)).not.toContain(f.invitation.token);
});

test('sign-in: a password alone never signs in a never-enrolled account', async ({ page }, info) => {
  const f = staffSet(info);
  await page.goto('/sign-in');
  await page.getByLabel('Email address').fill(f.pending.email);
  await page.getByLabel('Password').fill(f.password);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText(/not set up for this account yet\. Ask an administrator/)).toBeVisible();
  expect(await staffCookie(page)).toBeUndefined();
  await page.goto('/');
  await expect(page).toHaveURL(`${ORIGIN}/sign-in`);
});

test('sign-in with a code and with a recovery code; sign-out; the guard', async ({ page }, info) => {
  const f = staffSet(info);
  if (info.project.name === 'mobile') await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/');
  await expect(page).toHaveURL(`${ORIGIN}/sign-in`);
  await fits(page);
  await axe(page);

  await page.getByLabel('Email address').fill(f.enrolled.email);
  await page.getByLabel('Password').fill(f.password);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Authenticator code').fill(totp(f.enrolled.secret));
  await axe(page);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible();
  await fits(page);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(`${ORIGIN}/sign-in`);
  expect((await sessionState(page)).staff).toBeNull();
  await page.goto('/');
  await expect(page).toHaveURL(`${ORIGIN}/sign-in`);

  await page.getByLabel('Email address').fill(f.enrolled.email);
  await page.getByLabel('Password').fill(f.password);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Use a recovery code instead' }).click();
  await page.getByLabel('Recovery code').fill(f.enrolled.recoveryCodes[0]!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('main').getByText(`Signed in as ${f.enrolled.name}`)).toBeVisible();
});

test('link pages without a link explain what to do and call nothing', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  const seen = watch(page);
  await page.goto('/enrol');
  await expect(page.getByText('Open your set-up link')).toBeVisible();
  await fits(page);
  await axe(page);
  await page.goto('/accept-invitation');
  await expect(page.getByText('Open your invitation link')).toBeVisible();
  await fits(page);
  expect(seen.requests.filter((r) => r.url.includes('/api/') && r.method !== 'GET')).toHaveLength(0);
});

test('keyboard only: sign in with a recovery code, focus moving to each step', async ({ page }, info) => {
  const f = staffSet(info);
  await page.goto('/sign-in');
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
  await page.keyboard.press('Tab'); // skip link
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Email address')).toBeFocused();
  await page.keyboard.type(f.enrolled.email);
  await page.keyboard.press('Tab');
  await page.keyboard.type(f.password);
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Authenticator code')).toBeFocused();
  await page.keyboard.press('Tab'); // Sign in
  await page.keyboard.press('Tab'); // Use a recovery code instead
  await expect(page.getByRole('button', { name: 'Use a recovery code instead' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.getByLabel('Recovery code').focus();
  await page.keyboard.type(f.enrolled.recoveryCodes[1]!);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
});
