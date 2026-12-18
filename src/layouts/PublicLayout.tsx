import { useContext } from 'react';
import { SiteBrand } from '../app/site-brand';
import { MountainSnow } from 'lucide-react';
import type { ReactNode } from 'react';
import { t } from '../i18n/en';

// Signed-out staff pages (sign-in, set-up link, invitation): a narrow column with the portal's mark.
export function PublicLayout({ title, children }: { title: string; children: ReactNode }) {
  const brand = useContext(SiteBrand);
  const logo = brand?.front?.images?.logo;
  return (
    <div className="entry-page min-h-dvh bg-surface-subtle px-4 py-6 sm:py-14">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:bg-page focus:px-3 focus:py-2"
      >
        {t.skipToContent}
      </a>
      <header className="mx-auto flex max-w-lg items-center gap-4 rounded-t-md border-b-4 border-marigold bg-night px-6 py-5 text-night-text sm:px-9">
        {logo ? (
          <img
            src={'/api/v1/media/' + logo + '/image'}
            className="size-10 shrink-0 rounded-sm object-contain"
            alt=""
          />
        ) : (
          <MountainSnow size={36} aria-hidden="true" />
        )}
        <div>
          <p className="text-xl font-bold tracking-tight wrap-anywhere">{brand?.name ?? t.brand}</p>
          <p className="mt-1 text-xs font-semibold tracking-[0.06em] text-marigold uppercase">{t.portal}</p>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-lg border border-t-0 border-line bg-page p-6 sm:p-9">
        <h1 className="text-[2rem] leading-tight font-semibold">{title}</h1>
        <div className="mt-6 flex flex-col gap-6">{children}</div>
      </main>
      <footer className="site-footer mx-auto max-w-lg rounded-b-md">
        © {new Date().getFullYear()} {brand?.name ?? t.brand} · {t.portal}
      </footer>
    </div>
  );
}
