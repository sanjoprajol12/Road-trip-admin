import { useQuery } from '@tanstack/react-query';
import { apiGet, apiSend } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';

// Site settings (S2, first slice): general details and whether rider registration is open. Each group has its
// own permission and needs a recent password to change (the API enforces both and audits every save).
export type GeneralSettings = components['schemas']['GeneralSettings']['data'];
export type RegistrationSettings = components['schemas']['RegistrationSettings']['data'];

export const GENERAL_KEY = ['admin', 'settings', 'general'] as const;
export const REGISTRATION_KEY = ['admin', 'settings', 'registration'] as const;

export const useGeneralSettings = () =>
  useQuery({
    queryKey: GENERAL_KEY,
    queryFn: ({ signal }) =>
      apiGet<{ data: GeneralSettings }>('/admin/settings/general', signal).then((r) => r.data),
  });

export const useRegistrationSettings = () =>
  useQuery({
    queryKey: REGISTRATION_KEY,
    queryFn: ({ signal }) =>
      apiGet<{ data: RegistrationSettings }>('/admin/settings/registration', signal).then((r) => r.data),
  });

export const settingsApi = {
  readGeneral: () => apiGet<{ data: GeneralSettings }>('/admin/settings/general').then((r) => r.data),
  saveGeneral: (body: GeneralSettings, csrf: string | null) =>
    apiSend<{ data: GeneralSettings }>('PUT', '/admin/settings/general', body, csrf).then((r) => r.data),
  saveRegistration: (body: RegistrationSettings, csrf: string | null) =>
    apiSend<{ data: RegistrationSettings }>('PUT', '/admin/settings/registration', body, csrf).then(
      (r) => r.data,
    ),
};

const maintenancePath = '/admin/settings/maintenance';
export const MAINTENANCE_KEY = ['admin', 'settings', 'maintenance'] as const;
export const useMaintenance = () =>
  useQuery({
    queryKey: MAINTENANCE_KEY,
    queryFn: ({ signal }) =>
      apiGet<components['schemas']['MaintenanceSettings']>(maintenancePath, signal).then((r) => r.data),
  });
export const saveMaintenance = (enabled: boolean, csrf: string | null) =>
  apiSend<components['schemas']['MaintenanceSettings']>('PUT', maintenancePath, { enabled }, csrf).then(
    (r) => r.data,
  );
export const issuePreview = (csrf: string | null) =>
  apiSend<components['schemas']['MaintenancePreview']>(
    'POST',
    maintenancePath + '/preview',
    undefined,
    csrf,
  ).then((r) => r.data.url);

export const clearSettingsCache = (csrf: string | null) =>
  apiSend('POST', '/admin/settings/cache/clear', undefined, csrf);
