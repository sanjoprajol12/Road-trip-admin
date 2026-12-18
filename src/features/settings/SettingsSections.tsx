import { Link, Navigate, useParams } from 'react-router';
import { frontText } from '../../i18n/front';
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
function General({ section }: { section: 'general' | 'appearance' | 'website' }) {
  const q = useGeneralSettings();
  if (q.isPending) return <StatusPanel kind="loading" message={t.settings.loading} />;
  if (q.isError) return <StatusPanel kind="error" error={q.error} onRetry={() => void q.refetch()} />;
  return <GeneralSettingsForm saved={q.data} section={section} />;
}

function Registration() {
  const q = useRegistrationSettings();
  if (q.isPending) return <StatusPanel kind="loading" message={t.settings.loading} />;
  if (q.isError) return <StatusPanel kind="error" error={q.error} onRetry={() => void q.refetch()} />;
  return <RegistrationSettingsForm saved={q.data} />;
}

const sections = [
  {
    id: 'general',
    label: t.settings.general.title,
    permission: 'settings.general.manage',
    content: () => <General section="general" />,
  },
  {
    id: 'website',
    label: frontText.title,
    permission: 'settings.general.manage',
    content: () => <General section="website" />,
  },
  {
    id: 'appearance',
    label: t.settings.general.appearance.heading,
    permission: 'settings.general.manage',
    content: () => <General section="appearance" />,
  },
  {
    id: 'registration',
    label: t.settings.registration.title,
    permission: 'settings.registration.manage',
    content: Registration,
  },
  {
    id: 'maintenance',
    label: t.settings.maintenance.title,
    permission: 'settings.maintenance.manage',
    content: Maintenance,
  },
  { id: 'cache', label: t.settings.cache.title, permission: 'system.cache.manage', content: Cache },
  { id: 'storage', label: t.settings.media.storage, permission: 'settings.storage.manage', content: Storage },
  { id: 'media', label: t.settings.media.title, permission: 'media.manage', content: MediaLibrary },
] as const;

export function SettingsSections() {
  const staff = useStaffSession().data?.staff;
  const { section } = useParams();
  if (!staff) return null;
  const allowed = sections.filter((item) => canSee(staff, item.permission));
  const current = allowed.find((item) => item.id === section) ?? (!section ? allowed[0] : undefined);
  if (!current) return allowed[0] ? <Navigate replace to={'/settings/' + allowed[0].id} /> : null;
  const Content = current.content;
  return (
    <main id="main" className="max-w-[78rem] px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-[2rem] leading-tight font-semibold">{t.settings.title}</h1>
      <nav aria-label={t.settings.title} className="my-6 flex flex-wrap gap-2 border-b border-line pb-3">
        {allowed.map(({ id, label }) => (
          <Link
            key={id}
            to={'/settings/' + id}
            aria-current={id === current.id ? 'page' : undefined}
            className={
              'inline-flex min-h-11 items-center rounded-sm px-3 py-2 font-semibold ' +
              (id === current.id ? 'bg-crimson-wash text-crimson-deep' : 'hover:bg-surface-sunken')
            }
          >
            {label}
          </Link>
        ))}
      </nav>
      <Content key={current.id} />
    </main>
  );
}
