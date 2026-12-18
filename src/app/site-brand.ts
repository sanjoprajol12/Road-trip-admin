import { createContext } from 'react';
import type { components } from '../lib/api/schema';

export const SiteBrand = createContext<components['schemas']['SiteSettings']['data'] | undefined>(undefined);
