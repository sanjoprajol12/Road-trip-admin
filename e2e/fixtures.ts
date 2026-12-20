import { readFileSync } from 'node:fs';
import type { TestInfo } from '@playwright/test';

// Staff fixtures for this run, created on the E2E database by the backend's E2E-only script
// (`npm run e2e:staff-fixtures`, owner decision C2) and passed here by path only. The file holds one-time
// links, an invitation token, a reset token, TOTP secrets and recovery codes for throwaway accounts: it lives outside the
// repositories (mode 0600), is never logged or uploaded, and global-teardown deletes it.
export interface StaffSet {
  password: string;
  enrol: { email: string; name: string; link: string };
  pending: { email: string };
  enrolled: { email: string; name: string; secret: string; recoveryCodes: string[] };
  invitation: { email: string; token: string };
  /** Enrolled, with a 30-minute password reset token (S1.2b); its password changes during the run. */
  reset: { email: string; name: string; token: string; secret: string; recoveryCodes: string[] };
  /** Enrolled, for the password change journey (S1.2b); its password changes during the run. */
  changer: { email: string; name: string; secret: string; recoveryCodes: string[] };
  /** S1.3 (F3): an enrolled administrator, two enrolled moderators to act on, and two riders. */
  admin: EnrolledStaff;
  siteAdmin: EnrolledStaff;
  staffAdmin: EnrolledStaff;
  staffActionsAdmin: EnrolledStaff;
  targets: [EnrolledStaff, EnrolledStaff];
  riders: [Rider, Rider];
  verificationRider: Rider;
  moderationRider: Rider;
  eventReportFixture: string | null;
}
export interface EnrolledStaff {
  id: string;
  email: string;
  name: string;
  secret: string;
  recoveryCodes: string[];
}
export interface Rider {
  id: string;
  email: string;
  displayName: string;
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
