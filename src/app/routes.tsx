import { createBrowserRouter } from 'react-router';
import { RequireStaff } from '../features/auth/RequireStaff';
import { StaffLayout } from '../layouts/StaffLayout';
import { previewRoutes } from '../preview/entry';

// Pages are lazy-loaded per route. Signed-out pages sit outside the staff layout; everything else needs a
// verified staff session (RequireStaff, navigation only: the API authorises every request itself).
export const router = createBrowserRouter([
  { path: '/sign-in', lazy: () => import('../pages/sign-in/SignInPage') },
  { path: '/enrol', lazy: () => import('../pages/enrol/EnrolPage') },
  { path: '/accept-invitation', lazy: () => import('../pages/accept-invitation/AcceptInvitationPage') },
  { path: '/forgot-password', lazy: () => import('../pages/forgot-password/ForgotPasswordPage') },
  { path: '/reset-password', lazy: () => import('../pages/reset-password/ResetPasswordPage') },
  {
    element: (
      <RequireStaff>
        <StaffLayout />
      </RequireStaff>
    ),
    children: [
      { path: '/', lazy: () => import('../pages/overview/OverviewPage') },
      { path: '/roles', lazy: () => import('../pages/roles/RolesPage') },
      { path: '/roles/new', lazy: () => import('../pages/roles/RoleEditorPage') },
      { path: '/roles/:id', lazy: () => import('../pages/roles/RoleEditorPage') },
      { path: '/staff', lazy: () => import('../pages/staff/StaffPage') },
      { path: '/riders', lazy: () => import('../pages/riders/RidersPage') },
      { path: '/audit', lazy: () => import('../pages/audit/AuditPage') },
      { path: '/publishing', lazy: () => import('../pages/content/PublishingPage') },
      { path: '/contact', lazy: () => import('../pages/content/ContactPage') },
      { path: '/places', lazy: () => import('../pages/places/PlacesPage') },
      { path: '/events', lazy: () => import('../pages/events/EventsPage') },
      { path: '/routes', lazy: () => import('../pages/roads/RoutesPage') },
      { path: '/services', lazy: () => import('../pages/roads/ServicesPage') },
      { path: '/road-reports', lazy: () => import('../pages/roads/ModerationPage') },
      { path: '/destinations', lazy: () => import('../pages/destinations/DestinationsPage') },
      { path: '/verification', lazy: () => import('../pages/verification/VerificationPage') },
      { path: '/settings/:section?', lazy: () => import('../pages/settings/SettingsPage') },
      { path: '/account', lazy: () => import('../pages/account/AccountPage') },
      ...previewRoutes,
      { path: '*', lazy: () => import('../pages/not-found/NotFoundPage') },
    ],
  },
]);
