import { useStaffSession } from '../../features/auth/session';
import { t } from '../../i18n/en';

// The portal's landing page. Counts and permission-based panels arrive in Phases 6–7.
export function Component() {
  const staff = useStaffSession().data?.staff;
  return (
    <main id="main" className="max-w-[78rem] px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-[2rem] leading-tight font-semibold">{t.overview.title}</h1>
      {staff && <p className="mt-3 font-semibold">{t.signedInAs(staff.name)}</p>}
      <p className="mt-2 text-muted">{t.overview.intro}</p>
    </main>
  );
}
