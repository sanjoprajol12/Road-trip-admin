// First import, on purpose: removes one-time link tokens from the URL before the router exists (B9).
import './app/capture-link-token';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import './styles/index.css';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { SiteTheme } from './app/SiteTheme';
import { router } from './app/routes';

import { initializeColorMode } from './app/color-mode';

initializeColorMode();

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <SiteTheme>
        <RouterProvider router={router} />
      </SiteTheme>
    </QueryClientProvider>
  </StrictMode>,
);
