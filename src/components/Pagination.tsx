import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { t } from '../i18n/en';
import { pageWindow } from './page-window';

// DESIGN_SYSTEM §7 Pagination (S1.3b-P1; reused by the riders list): previous and next, page numbers, and
// "21–40 of 134". The page lives in the URL, so every page is a real link (back button, sharing, reload).
// `hrefFor` builds the link for a page and keeps the other query parameters.

const item = 'inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-sm px-3 font-semibold';

export function Pagination({
  page,
  perPage,
  total,
  hrefFor,
}: {
  page: number;
  perPage: number;
  total: number;
  hrefFor: (page: number) => string;
}) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  const from = total === 0 ? 0 : Math.min((page - 1) * perPage + 1, total);
  const to = Math.min(page * perPage, total);
  const edge = (target: number, label: string, icon: 'prev' | 'next', enabled: boolean) => {
    const content = (
      <>
        {icon === 'prev' && <ChevronLeft aria-hidden="true" size={20} strokeWidth={1.75} />}
        {label}
        {icon === 'next' && <ChevronRight aria-hidden="true" size={20} strokeWidth={1.75} />}
      </>
    );
    return enabled ? (
      <Link to={hrefFor(target)} className={`${item} border border-line-strong hover:bg-surface-subtle`}>
        {content}
      </Link>
    ) : (
      <span aria-disabled="true" className={`${item} border border-line text-muted`}>
        {content}
      </span>
    );
  };

  return (
    <nav aria-label={t.pagination.label} className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
      <p className="text-muted">{t.pagination.range(from, to, total)}</p>
      {pages > 1 && (
        <ul className="flex flex-wrap items-center gap-1">
          <li>{edge(page - 1, t.pagination.previous, 'prev', page > 1)}</li>
          {pageWindow(page, pages).map((p, i) =>
            p === 'gap' ? (
              <li key={`gap-${i}`} aria-hidden="true" className="px-1 text-muted">
                …
              </li>
            ) : (
              <li key={p}>
                <Link
                  to={hrefFor(p)}
                  aria-label={t.pagination.page(p)}
                  aria-current={p === page ? 'page' : undefined}
                  className={`${item} ${p === page ? 'bg-ink text-white' : 'hover:bg-surface-subtle'}`}
                >
                  {p}
                </Link>
              </li>
            ),
          )}
          <li>{edge(page + 1, t.pagination.next, 'next', page < pages)}</li>
        </ul>
      )}
    </nav>
  );
}
