import { readFileSync } from 'node:fs';
import type { TestInfo } from '@playwright/test';

// Staff fixtures for this run, created on the E2E database by the backend's E2E-only script
// (`npm run e2e:staff-fixtures`, owner decision C2) and passed here by path only. The file holds one-time
// links, an invitation token, a TOTP secret and recovery codes for throwaway accounts: it lives outside the
// repositories (mode 0600), is never logged or uploaded, and global-teardown deletes it.
export interface StaffSet {
  password: string;
  enrol: { email: string; name: string; link: string };
  pending: { email: string };
  enrolled: { email: string; name: string; secret: string; recoveryCodes: string[] };
  invitation: { email: string; token: string };
}

export const fixturesPath = () => process.env.E2E_STAFF_FIXTURES;

export function staffSet(info: TestInfo): StaffSet {
  const path = fixturesPath();
  if (!path) throw new Error('E2E_STAFF_FIXTURES is not set (see e2e/global-setup.ts)');
  const set = (JSON.parse(readFileSync(path, 'utf8')) as { sets: Record<string, StaffSet> }).sets[
    info.project.name
  ];
  if (!set) throw new Error(`no staff fixtures for the "${info.project.name}" project; add it to --sets`);
  return set;
}
