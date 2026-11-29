import { rmSync } from 'node:fs';

// The staff fixtures hold one-time links and secrets for throwaway E2E accounts: delete them after the run.
export default function globalTeardown() {
  const path = process.env.E2E_STAFF_FIXTURES;
  if (path) rmSync(path, { force: true });
}
