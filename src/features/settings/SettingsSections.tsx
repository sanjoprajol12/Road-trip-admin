import { MediaLibrary, Storage } from './MediaLibrary';
import { Cache } from './Cache';
import { Maintenance } from './Maintenance';
import { StatusPanel } from '../../components/StatusPanel';
import { t } from '../../i18n/en';
import { useStaffSession } from '../auth/session';
import { canSee } from '../nav/items';
import { useGeneralSettings, useRegistrationSettings } from './api';
import { GeneralSettingsForm } from './GeneralSettingsForm';
import { RegistrationSettingsForm } from './RegistrationSettingsForm';

// Each section is shown only to staff holding its permission, so the page never asks for what it may not read.
function General() {
  const q = useGeneralSettings();
  if (q.isPending) return <StatusPanel kind="loading" message={t.settings.loading} />;
  if (q.isError) return <StatusPanel kind="error" error={q.error} onRetry={() => void q.refetch()} />;
  return <GeneralSettingsForm saved={q.data} />;
}

function Registration() {
  const q = useRegistrationSettings();
  if (q.isPending) return <StatusPanel kind="loading" message={t.settings.loading} />;
  if (q.isError) return <StatusPanel kind="error" error={q.error} onRetry={() => void q.refetch()} />;
  return <RegistrationSettingsForm saved={q.data} />;
}

export function SettingsSections() {
  const staff = useStaffSession().data?.staff;
  if (!staff) return null;
  return (
    <main id="main" className="max-w-[78rem] px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-[2rem] leading-tight font-semibold">{t.settings.title}</h1>
      <p className="mt-2 max-w-[68ch] text-muted">{t.settings.intro}</p>
      <div className="mt-6 flex flex-col gap-6">
        {canSee(staff, 'settings.general.manage') && <General />}
        {canSee(staff, 'settings.registration.manage') && <Registration />}
        {canSee(staff, 'settings.maintenance.manage') && <Maintenance />}
        {canSee(staff, 'system.cache.manage') && <Cache />}
        {canSee(staff, 'settings.storage.manage') && <Storage />}
        {canSee(staff, 'media.manage') && <MediaLibrary />}
      </div>
    </main>
  );
}
