import { content } from '../../i18n/content';
import { BookOpen, Inbox } from 'lucide-react';
import { travel } from '../../i18n/travel';
import { Compass, CalendarDays } from 'lucide-react';
import { roads } from '../../i18n/roads';
import { Route, TriangleAlert, MapPinned } from 'lucide-react';
import { destinations } from '../../i18n/destinations';
import { MapPin } from 'lucide-react';
import { claims } from '../../i18n/claims';
import { BadgeCheck } from 'lucide-react';
import {
  Bike,
  KeyRound,
  LayoutDashboard,
  ScrollText,
  Settings,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { t } from '../../i18n/en';
import type { components } from '../../lib/api/schema';

// Permission-filtered navigation (S1.2b, E5). Navigation only: every API route checks the permission itself
// (SA-6), so hiding an item never protects anything. S1.3 adds its screens here, each with its permission.
type Staff = components['schemas']['StaffSelf'];
export type Permission = Staff['permissions'][number];
export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** One permission, or several of which any one is enough. */
  permission?: Permission | Permission[];
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: t.nav.overview, icon: LayoutDashboard },
  // S1.3a. Reading roles needs roles.manage (owner decision, 2026-11-30).
  { to: '/staff', label: t.nav.staff, icon: Users, permission: 'users.view' }, // S1.3b-P4
  { to: '/riders', label: t.nav.riders, icon: Bike, permission: 'users.view' }, // S1.3b-P2
  { to: '/roles', label: t.nav.roles, icon: KeyRound, permission: 'roles.manage' },
  { to: '/audit', label: t.nav.audit, icon: ScrollText, permission: 'audit.view' }, // S1.3b-P1
  {
    to: '/publishing',
    label: content.title,
    icon: BookOpen,
    permission: [
      'cms.home.edit',
      'cms.pages.manage',
      'cms.notices.manage',
      'cms.faqs.manage',
      'cms.blog.manage',
      'cms.team.manage',
      'guides.manage',
    ],
  },
  { to: '/contact', label: content.inbox, icon: Inbox, permission: 'contact.view' },
  { to: '/places', label: travel.places, icon: Compass, permission: 'places.review' },
  { to: '/events', label: travel.events, icon: CalendarDays, permission: 'events.view' },
  { to: '/routes', label: roads.title, icon: Route, permission: 'content.routes.manage' },
  { to: '/services', label: roads.services, icon: MapPinned, permission: 'content.services.manage' },
  { to: '/road-reports', label: roads.reports, icon: TriangleAlert, permission: 'contributions.moderate' },
  { to: '/destinations', label: destinations.title, icon: MapPin, permission: 'content.destinations.manage' },
  { to: '/verification', label: claims.title, icon: BadgeCheck, permission: 'verification.view' },
  {
    to: '/settings',
    label: t.nav.settings,
    icon: Settings,
    permission: [
      'settings.general.manage',
      'settings.registration.manage',
      'settings.maintenance.manage',
      'system.cache.manage',
      'settings.storage.manage',
      'media.manage',
    ],
  },
  { to: '/account', label: t.nav.account, icon: UserRound },
];

/** Administrators see everything; others see items whose permission (any one of a list) they hold. */
export const canSee = (
  staff: Pick<Staff, 'isAdmin' | 'permissions'>,
  permission?: Permission | Permission[],
) => !permission || staff.isAdmin || [permission].flat().some((p) => staff.permissions.includes(p));
