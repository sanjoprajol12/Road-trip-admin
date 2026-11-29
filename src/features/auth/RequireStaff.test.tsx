import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { json, mockApi, renderAt } from '../../test/render';
import { RequireStaff } from './RequireStaff';

const staff = {
  id: 'f6b4ef1e-1111-4111-8111-111111111111',
  email: 's@example.test',
  name: 'Sita',
  isAdmin: false,
  permissions: [],
};
const guarded = (
  <RequireStaff>
    <p>secret area</p>
  </RequireStaff>
);

describe('RequireStaff', () => {
  it.each([
    ['nobody', { staff: null, mfa: null, csrfToken: null }],
    ['an MFA-pending session', { staff, mfa: 'verify', csrfToken: 'p' }],
    ['an enrolment session', { staff, mfa: 'enroll', csrfToken: 'e' }],
  ])('sends %s to the sign-in page', async (_, data) => {
    mockApi({ 'GET /admin/auth/session': () => json(200, { data }) });
    renderAt('/area', guarded);
    expect(await screen.findByText('at:sign-in')).toBeInTheDocument();
    expect(screen.queryByText('secret area')).not.toBeInTheDocument();
  });

  it('shows the portal to a verified staff session', async () => {
    mockApi({
      'GET /admin/auth/session': () => json(200, { data: { staff, mfa: 'verified', csrfToken: 'v' } }),
    });
    renderAt('/area', guarded);
    expect(await screen.findByText('secret area')).toBeInTheDocument();
  });
});
