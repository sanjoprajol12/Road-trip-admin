import type { RouteObject } from 'react-router';
import type { NavItem } from '../features/nav/items';

// Stand-in for entry.ts in every normal build (VITE_DEMO_PREVIEW unset): the preview does not exist.
export const previewNav: NavItem[] = [];
export const previewRoutes: RouteObject[] = [];
export const previewSection: string | null = null;
