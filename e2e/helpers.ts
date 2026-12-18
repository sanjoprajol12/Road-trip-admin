import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { totp } from './totp';

// Shared by the staff portal's browser tests.
export const ORIGIN = 'http://localhost:4274';

export async function axe(page: Page) {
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
export async function fits(page: Page) {
  const [scroll, width] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    window.innerWidth,
  ]);
  expect(scroll).toBeLessThanOrEqual(width);
}
/** Records every request, console line and storage write the page makes, for leak checks. */
export function watch(page: Page) {
  const requests: { url: string; method: string; body: string | null }[] = [];
  const consoleLines: string[] = [];
  page.on('request', (r) => requests.push({ url: r.url(), method: r.method(), body: r.postData() }));
  page.on('console', (m) => consoleLines.push(m.text()));
  page.on('pageerror', (e) => consoleLines.push(String(e)));
  return { requests, consoleLines };
}
export const staffCookie = async (page: Page) =>
  (await page.context().cookies()).find((c) => c.name === 'mrn_staff_session')?.value;
export const sessionState = async (page: Page) =>
  (await (await page.request.get('/api/v1/admin/auth/session')).json()).data as {
    staff: { name: string } | null;
    mfa: string | null;
    expiresAt: { idle: string; absolute: string } | null;
  };

/** Signs in on the page with the password and then an authenticator code or a recovery code. */
export async function signIn(
  page: Page,
  account: { email: string; secret: string },
  password: string,
  recoveryCode?: string,
) {
  await page.goto('/sign-in');
  await page.getByLabel('Email address').fill(account.email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Continue' }).click();
  if (recoveryCode) {
    await page.getByRole('button', { name: 'Use a recovery code instead' }).click();
    await page.getByLabel('Recovery code').fill(recoveryCode);
  } else await page.getByLabel('Authenticator code').fill(totp(account.secret));
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible();
}

export async function openMoreNavigation(page: Page) {
  const more = page.getByRole('button', { name: 'More', exact: true });
  if ((await more.isVisible()) && (await more.getAttribute('aria-expanded')) === 'false') {
    await more.click();
  }
}
