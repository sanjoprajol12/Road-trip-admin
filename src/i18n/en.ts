// Every text a staff member reads (Q-17: no hard-coded interface text; English is the default and the
// fallback). A Nepali catalogue is added only when a human translator supplies it.
import { ApiError } from '../lib/api/client';
import type { components } from '../lib/api/schema';

type Permission = components['schemas']['StaffSelf']['permissions'][number];
type PermissionModule = components['schemas']['PermissionCatalogue']['data'][number]['module'];
/** What follows a key's first segment: `users.emails.view` → `emails.view`. */
type ActionOf<K> = K extends `${string}.${infer Rest}` ? Rest : never;
/** First segments that are not module ids (their keys are grouped under another module). */
type KeyPrefix = PermissionModule | 'moderation' | 'system';

export const en = {
  brand: 'My Ride Nepal',
  portal: 'Staff portal',
  skipToContent: 'Skip to content',
  loading: 'Loading…',
  reference: (id: string) => `Reference: ${id}`,

  signIn: {
    title: 'Sign in',
    intro: 'Staff accounts only. Riders sign in on the public website.',
    email: 'Email address',
    password: 'Password',
    submit: 'Continue',
    submitting: 'Checking…',
    codeTitle: 'Two-step verification',
    codeIntro: 'Enter the 6-digit code from your authenticator app.',
    code: 'Authenticator code',
    codeHint: '6 digits, changes every 30 seconds.',
    verify: 'Sign in',
    verifying: 'Signing in…',
    useRecovery: 'Use a recovery code instead',
    useCode: 'Use an authenticator code instead',
    recoveryCode: 'Recovery code',
    recoveryHint: 'One of the codes you saved when you set up two-step verification. Each works once.',
    startOver: 'Use a different account',
    serviceStatus: 'Service status',
    forgot: 'Forgot your password?',
    endedTitle: 'You were signed out',
    endedIdle: 'You were signed out because nothing was done for 15 minutes. Sign in again to continue.',
    endedAbsolute: 'You were signed out because staff sessions end after 8 hours. Sign in again to continue.',
  },
  forgot: {
    title: 'Reset your password',
    intro: 'Enter the email address of your staff account. We will send a link to choose a new password.',
    email: 'Email address',
    submit: 'Send the link',
    submitting: 'Sending…',
    sentTitle: 'Check your email',
    sent: 'If an active staff account uses this address, a link to choose a new password is on its way. It works once, within 30 minutes.',
    back: 'Back to sign-in',
  },
  reset: {
    title: 'Choose a new password',
    intro:
      'Your two-step verification stays as it is. Every device signed in to this account will be signed out.',
    password: 'New password',
    passwordHint: '12 to 128 characters. A passphrase of several words works well.',
    submit: 'Save the new password',
    submitting: 'Saving…',
    doneTitle: 'Password changed',
    done: 'Sign in with your new password and your authenticator app. If you have not set up two-step verification yet, ask an administrator for a set-up link.',
    signIn: 'Go to sign-in',
    noLinkTitle: 'Open your reset link',
    noLink: 'Open the link from the password reset email, or ask for a new one.',
    invalidTitle: 'This reset link cannot be used',
    invalid: 'The link has expired (links last 30 minutes) or has already been used. Ask for a new one.',
    again: 'Ask for a new link',
  },
  account: {
    title: 'Your account',
    passwordTitle: 'Change your password',
    passwordIntro:
      'Every other device signed in to your account will be signed out. This one stays signed in.',
    current: 'Current password',
    next: 'New password',
    nextHint: '12 to 128 characters. A passphrase of several words works well.',
    submit: 'Change password',
    submitting: 'Changing…',
    done: 'Password changed. Other devices were signed out.',
  },
  nav: {
    label: 'Staff portal',
    overview: 'Overview',
    roles: 'Roles',
    account: 'Your account',
  },
  permission: {
    title: 'You do not have access to this page',
    body: (label: string, key: string) =>
      `You need the permission “${label}” (${key}) to open it. Ask an administrator if you need it.`,
  },

  // Permission names (owner decision F2): a module name and an action word per key, composed as
  // "Users: suspend accounts", with the key itself shown in small text. Names only, no invented descriptions.
  permissions: {
    modules: {
      overview: 'Overview',
      users: 'Users',
      roles: 'Roles',
      audit: 'Audit log',
      verification: 'Verification',
      content: 'Content',
      places: 'Places',
      contributions: 'Contributions',
      moderation: 'Moderation',
      events: 'Events',
      guides: 'Guides',
      media: 'Media',
      cms: 'Website content',
      contact: 'Contact messages',
      settings: 'Settings',
      system: 'System',
    } satisfies Record<KeyPrefix, string> as Record<string, string | undefined>,
    actions: {
      view: 'view',
      'emails.view': 'see email addresses',
      invite: 'invite staff',
      activate: 'reactivate accounts',
      suspend: 'suspend accounts',
      password_reset: 'send password reset links',
      'sessions.revoke': 'sign people out everywhere',
      'roles.manage': 'change staff roles',
      manage_staff: 'manage staff accounts',
      'deletions.view': 'view deletion requests',
      manage: 'manage',
      decide: 'decide',
      decide_sensitive: 'decide sensitive requests',
      'destinations.manage': 'manage destinations',
      'routes.manage': 'manage routes',
      'services.manage': 'manage services',
      publish: 'publish',
      review: 'review',
      moderate: 'moderate',
      'evidence.view': 'view evidence',
      cancel: 'cancel',
      'home.edit': 'edit the home page',
      'home.publish': 'publish the home page',
      'pages.manage': 'manage pages',
      'faqs.manage': 'manage FAQs',
      'blog.manage': 'manage the blog',
      'team.manage': 'manage the team page',
      'promotions.manage': 'manage promotions',
      'menus.manage': 'manage menus',
      'notices.manage': 'manage notices',
      'content.publish': 'publish content',
      'general.manage': 'general',
      'branding.manage': 'branding',
      'social.manage': 'social links',
      'seo.manage': 'search engines',
      'footer.manage': 'footer',
      'mail.manage': 'email',
      'storage.manage': 'storage',
      'maps.manage': 'maps',
      'security.manage': 'security',
      'trust.manage': 'trust',
      'registration.manage': 'registration',
      'maintenance.manage': 'maintenance mode',
      'cache.manage': 'manage the cache',
    } satisfies Record<ActionOf<Permission>, string> as Record<string, string | undefined>,
  },

  roles: {
    title: 'Roles',
    intro:
      'A role is a named set of permissions. A change applies to everyone holding the role from their next action; nobody is signed out.',
    create: 'New role',
    loading: 'Loading roles…',
    name: 'Name',
    type: 'Type',
    permissionCount: 'Permissions',
    staff: 'Held by',
    actions: 'Actions',
    builtIn: 'Built in',
    custom: 'Custom',
    all: (n: number) => `All ${n}`,
    staffCount: (n: number) => (n === 1 ? '1 person' : `${n} people`),
    edit: 'Edit',
    editNamed: (name: string) => `Edit ${name}`,
    delete: 'Delete',
    deleteNamed: (name: string) => `Delete ${name}`,
    fixed: 'Holds every permission; cannot be changed or deleted.',
    noDeleteBuiltIn: 'Built-in roles cannot be deleted.',
    noDeleteHeld: (n: number) =>
      `Cannot be deleted while ${n === 1 ? '1 person holds' : `${n} people hold`} it.`,
    notYours: 'Has permissions you do not hold, so you cannot change or delete it.',
    empty: 'No roles yet.',
    created: (name: string) => `Role “${name}” created.`,
    saved: (name: string) => `Role “${name}” saved.`,
    deleted: (name: string) => `Role “${name}” deleted.`,
    deleteTitle: (name: string) => `Delete the role “${name}”?`,
    deleteBody:
      'This cannot be undone. Nobody holds this role, so nobody loses access. Its name can be used again afterwards.',
    deleteKeep: 'Keep the role',
    deleteConfirm: 'Delete role',
    deleting: 'Deleting…',
  },
  roleEditor: {
    createTitle: 'New role',
    editTitle: (name: string) => `Edit role: ${name}`,
    back: 'Back to roles',
    loading: 'Loading the role…',
    name: 'Role name',
    nameHint: '2 to 60 characters, for example “Content team”. Staff see this name; it must be unique.',
    slug: (slug: string) => `Identifier: ${slug} (it stays the same when you rename the role)`,
    permissions: 'Permissions',
    permissionsIntro:
      'Choose what holders of this role may do. You can only choose permissions you hold yourself.',
    selected: (n: number, total: number) => `${n} of ${total} selected`,
    notHeld: 'you do not hold this permission',
    save: 'Save role',
    create: 'Create role',
    saving: 'Saving…',
    cancel: 'Cancel',
    notFoundTitle: 'Role not found',
    notFound: 'This role does not exist or was deleted.',
    adminTitle: 'The administrator role cannot be changed',
    admin: 'It always holds every permission, including permissions added later.',
    notYoursTitle: 'You cannot change this role',
    notYours: 'It has permissions you do not hold. Ask an administrator to change it.',
    nameRequired: 'Enter a name for the role.',
    nameLength: 'Use 2 to 60 characters.',
  },
  confirmPassword: {
    title: 'Confirm your password',
    body: 'For security, enter your password again to continue. You will not be asked again for 10 minutes.',
    password: 'Your password',
    submit: 'Confirm and continue',
    submitting: 'Confirming…',
    cancel: 'Cancel',
    required: 'Enter your password.',
    wrong: 'The password is not correct.',
  },
  idle: {
    title: 'Your session is about to end',
    body: (left: string) =>
      `Nothing has been done for a while. For security you will be signed out in ${left}.`,
    stay: 'Stay signed in',
    staying: 'Staying signed in…',
    signOut: 'Sign out now',
    absoluteTitle: 'Your session ends soon',
    absoluteBody: (time: string) =>
      `Staff sessions end after 8 hours. You will be signed out at ${time}. Save your work, then sign in again.`,
    ok: 'OK',
    lessThanMinute: 'less than a minute',
    minutes: (m: number, half: boolean) =>
      `${m} ${m === 1 ? 'minute' : 'minutes'}${half ? ' 30 seconds' : ''}`,
  },
  signOut: 'Sign out',
  signingOut: 'Signing out…',
  signedInAs: (name: string) => `Signed in as ${name}`,

  enrol: {
    title: 'Set up two-step verification',
    opening: 'Opening your set-up link…',
    noLinkTitle: 'Open your set-up link',
    noLink:
      'Set-up starts from the one-time link an administrator sent you. Open that link from your email, or ask an administrator for a new one.',
    linkInvalidTitle: 'This set-up link cannot be used',
    linkInvalid:
      'The link has expired (links last 15 minutes) or has already been used. Ask an administrator for a new set-up link.',
    linkUnsent:
      'The set-up could not start because the server could not be reached. Open the link from your email again.',
    sessionEnded:
      'Your set-up session has ended (it lasts 15 minutes). Ask an administrator for a new set-up link.',
    preparing: 'Preparing your authenticator key…',
    step1: 'Step 1 of 3: add your account to an authenticator app',
    step1Intro:
      'Scan the code with an authenticator app (for example the one your organisation uses), or type the key into it.',
    qrLabel: 'QR code for your authenticator app',
    keyLabel: 'Key to type in by hand',
    copyKey: 'Copy key',
    copied: 'Copied',
    openApp: 'Open in an authenticator app on this device',
    step2: 'Step 2 of 3: confirm with a code',
    code: 'Code from the app',
    codeHint: '6 digits.',
    confirm: 'Confirm',
    confirming: 'Confirming…',
    step3: 'Step 3 of 3: save your recovery codes',
    codesIntro:
      'If you lose your phone, each of these codes signs you in once. They are shown only now. Store them in a password manager or print them, and keep them private.',
    codesLabel: 'Recovery codes',
    copyCodes: 'Copy all codes',
    downloadCodes: 'Download as a text file',
    saved: 'I have stored these recovery codes somewhere safe.',
    continue: 'Continue to the staff portal',
    savedRequired: 'Confirm that you have stored the recovery codes first.',
    downloadName: 'my-ride-nepal-staff-recovery-codes.txt',
    downloadHeading: 'My Ride Nepal staff portal: recovery codes. Each code works once.',
  },

  invitation: {
    title: 'Accept your staff invitation',
    intro: 'Choose your name and password. Two-step verification is set up straight after, on this page.',
    name: 'Your name',
    nameHint: 'As colleagues should see it. 2 to 80 characters.',
    password: 'Choose a password',
    passwordHint: '12 to 128 characters. A passphrase of several words works well.',
    submit: 'Accept and continue',
    submitting: 'Creating your account…',
    noLinkTitle: 'Open your invitation link',
    noLink: 'Open the invitation link from your email. Invitations last 72 hours.',
    invalidTitle: 'This invitation cannot be used',
    invalid:
      'The invitation has expired, was withdrawn or has already been accepted. Ask an administrator for a new one.',
  },

  overview: {
    title: 'Overview',
    intro: 'You are signed in to the staff portal. Staff tools arrive in the next stages.',
  },
  notFound: {
    title: 'Page not found',
    body: 'This address does not match any staff page.',
    back: 'Go to the overview',
  },

  form: {
    summary: 'Please correct the following:',
    emailRequired: 'Enter your email address.',
    passwordRequired: 'Enter your password.',
    nameRequired: 'Enter your name.',
    newPasswordRequired: 'Choose a password.',
    currentPasswordRequired: 'Enter your current password.',
    recoveryRequired: 'Enter one of your recovery codes.',
    email: 'Enter a valid email address.',
    code: 'Enter the 6 digits from your app.',
    nameLength: 'Use 2 to 80 characters.',
    passwordLength: 'Use 12 to 128 characters.',
  },

  errors: {
    network_error: 'Could not reach the server. Check your connection and try again.',
    invalid_credentials: 'The email or password is not correct.',
    mfa_enrolment_required:
      'Two-step verification is not set up for this account yet. Ask an administrator for a new set-up link.',
    invalid_code: 'That code is not correct. Check the app and try again.',
    rate_limited: 'Too many attempts. Please wait a few minutes and try again.',
    unauthenticated: 'Your sign-in took too long or has ended. Enter your password again.',
    csrf_failed: 'Your session token is out of date. Reload the page and try again.',
    forbidden: 'You do not have permission to do this.',
    not_found: 'This item no longer exists. Reload the page to see the current list.',
    password_confirmation_required: 'Your password could not be confirmed. Please try again.',
    role_built_in: 'Built-in roles cannot be deleted, and the administrator role cannot be changed.',
    role_in_use:
      'This role cannot be deleted: staff members hold it or an open invitation offers it. Give them other roles first, or wait until the invitation is accepted or expires.',
    validation_failed: 'Some fields need attention.',
    generic: 'Something went wrong. Please try again.',
  } as Record<string, string>,
} as const;

export const t = en;

/** A message for an API failure, chosen by its stable error code; never echoes what was sent. */
export function errorText(err: unknown): string {
  if (err instanceof ApiError) return en.errors[err.code] ?? en.errors.generic!;
  return en.errors.generic!;
}

/** "Users: suspend accounts" for `users.suspend` (owner decision F2). A key without names shows as itself. */
export function permissionLabel(key: string): string {
  const dot = key.indexOf('.');
  const module = en.permissions.modules[key.slice(0, dot)];
  const action = en.permissions.actions[key.slice(dot + 1)];
  return dot > 0 && module && action ? `${module}: ${action}` : key;
}

/** The name of a module of the permission catalogue (GET /admin/permissions). */
export const moduleLabel = (module: string) => en.permissions.modules[module] ?? module;
