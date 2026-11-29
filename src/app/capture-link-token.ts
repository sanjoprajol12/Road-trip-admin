// Imported first in main.tsx. ES modules run in import order, so this removes a one-time link token from the
// URL before the router module (which reads window.location when it is created) is evaluated (B9).
import { captureLinkToken } from '../features/auth/link-token';

captureLinkToken();
