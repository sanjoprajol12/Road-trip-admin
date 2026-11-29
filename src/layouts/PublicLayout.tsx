import type { ReactNode } from 'react';
import { t } from '../i18n/en';

// Signed-out staff pages (sign-in, set-up link, invitation): a narrow column with the portal's mark.
export function PublicLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-surface-subtle">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:bg-page focus:px-3 focus:py-2"
      >
        {t.skipToContent}
      </a>
      <header className="bg-night px-4 py-4 text-night-text sm:px-6">
        <p className="font-semibold tracking-[0.02em]">{t.brand}</p>
        <p className="mt-1 text-xs font-semibold tracking-[0.06em] text-marigold uppercase">{t.portal}</p>
      </header>
      <main id="main" className="mx-auto w-full max-w-xl px-4 py-8 sm:px-6 sm:py-12">
        <h1 className="text-[2rem] leading-tight font-semibold">{title}</h1>
        <div className="mt-6 flex flex-col gap-6">{children}</div>
      </main>
    </div>
  );
}
