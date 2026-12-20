import { FlaskConical } from 'lucide-react';
import type { ReactNode } from 'react';
import { p } from '../text';

/** The frame of every preview screen: the demonstration label, the title, and what replaces it. */
export function PreviewPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <main id="main" className="max-w-[78rem] px-4 py-10 sm:px-6 lg:px-8">
      <p className="inline-flex items-center gap-1 rounded-sm border border-line-strong px-2 py-0.5 text-xs font-semibold tracking-[0.06em] text-muted uppercase">
        <FlaskConical aria-hidden="true" size={14} strokeWidth={1.75} />
        {p.badge}
      </p>
      <h1 className="mt-3 text-[2rem] leading-tight font-semibold">{title}</h1>
      <p className="mt-2 max-w-[68ch] text-muted">{intro}</p>
      <p className="mt-2 max-w-[68ch] text-sm text-muted">{p.banner}</p>
      <div className="mt-6 flex flex-col gap-6">{children}</div>
    </main>
  );
}
