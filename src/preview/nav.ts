import { CalendarDays, ClipboardCheck, Map, SlidersHorizontal } from 'lucide-react';
import type { NavItem } from '../features/nav/items';
import { p } from './text';

// Each item carries the permission its finished screen will need, so the preview filters like the real portal.
// The recommendation rules have no permission key yet: it is added with that stage.
export const previewNav: NavItem[] = [
  {
    to: '/preview/content',
    label: p.nav.content,
    icon: Map,
    permission: ['content.destinations.manage', 'content.routes.manage'],
  },
  {
    to: '/preview/moderation',
    label: p.nav.moderation,
    icon: ClipboardCheck,
    permission: 'contributions.moderate',
  },
  { to: '/preview/rules', label: p.nav.rules, icon: SlidersHorizontal },
  { to: '/preview/events', label: p.nav.events, icon: CalendarDays, permission: 'events.view' },
];
