// Every text a staff member reads (Q-17: no hard-coded interface text; English is the default and the
// fallback). A Nepali catalogue is added only when a human translator supplies it.
import { ApiError } from '../lib/api/client';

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
    account: 'Your account',
  },
  permission: {
    title: 'You do not have access to this page',
    body: (permission: string) =>
      `You need the permission “${permission}” to open it. Ask an administrator if you need it.`,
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
    generic: 'Something went wrong. Please try again.',
  } as Record<string, string>,
} as const;

export const t = en;

/** A message for an API failure, chosen by its stable error code; never echoes what was sent. */
export function errorText(err: unknown): string {
  if (err instanceof ApiError) return en.errors[err.code] ?? en.errors.generic!;
  return en.errors.generic!;
}
