import { RequirePermission } from '../../features/nav/nav';
import { SettingsSections } from '../../features/settings/SettingsSections';

// Site settings (S2): needs either settings permission; each section checks its own.
export function Component() {
  return (
    <RequirePermission
      permission={[
        'settings.general.manage',
        'settings.registration.manage',
        'settings.maintenance.manage',
        'system.cache.manage',
        'settings.storage.manage',
        'media.manage',
      ]}
    >
      <SettingsSections />
    </RequirePermission>
  );
}
