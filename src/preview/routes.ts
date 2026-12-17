import type { RouteObject } from 'react-router';

// Children of the staff layout, so RequireStaff (a verified MFA session) guards them like every other screen.
export const previewRoutes: RouteObject[] = [
  { path: '/preview/content', lazy: () => import('./pages/ContentPage') },
  { path: '/preview/moderation', lazy: () => import('./pages/ModerationPage') },
  { path: '/preview/rules', lazy: () => import('./pages/RulesPage') },
  { path: '/preview/events', lazy: () => import('./pages/EventsPage') },
];
