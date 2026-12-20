import { statSync } from 'node:fs';

// Fails fast with a clear message when the API or the staff fixtures this app's tests depend on are missing.
export default async function globalSetup() {
  const apiUrl = process.env.E2E_API_URL ?? 'http://localhost:4001';
  try {
    const res = await fetch(`${apiUrl}/health/ready`);
    if (!res.ok) throw new Error(`answered ${res.status}`);
  } catch (err) {
    throw new Error(
      `E2E needs the API at ${apiUrl} (set E2E_API_URL to change it): ${(err as Error).message}. ` +
        'Start it in the backend project with `npm run build && ADMIN_URL=http://localhost:4274 npm run start:e2e`.',
      { cause: err },
    );
  }
  const fixtures = process.env.E2E_STAFF_FIXTURES;
  if (!fixtures)
    throw new Error(
      'E2E_STAFF_FIXTURES is not set. In the backend project run ' +
        '`npm run e2e:staff-fixtures -- --out <file outside the repositories> --sets chromium,firefox,mobile` ' +
        '(links last 15 minutes), then set E2E_STAFF_FIXTURES to that file.',
    );
  const mode = statSync(fixtures).mode & 0o777;
  if (mode !== 0o600) throw new Error(`the staff fixtures file must have mode 0600, not ${mode.toString(8)}`);
}
