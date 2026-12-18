import { SiteBrand } from './site-brand';
import type { ReactNode } from 'react';
import { t } from '../i18n/en';
import { useQuery } from '@tanstack/react-query';
import { apiGet } from '../lib/api/client';
import type { components } from '../lib/api/schema';
import { useLayoutEffect } from 'react';
import { defaults, palette } from './theme';

export function SiteTheme({ children }: { children: ReactNode }) {
  const site = useQuery({
    queryKey: ['site'],
    queryFn: ({ signal }) =>
      apiGet<components['schemas']['SiteSettings']>('/site', signal).then((r) => r.data),
    refetchInterval: 60000,
    retry: false,
  });
  const colors = site.data?.appearance;
  useLayoutEffect(() => {
    const style = document.documentElement.style;
    const tokens = palette(colors ?? defaults);
    for (const [key, value] of Object.entries(tokens)) style.setProperty(key, value);
    return () => {
      for (const key of Object.keys(tokens)) style.removeProperty(key);
    };
  }, [colors]);
  const name = site.data?.name;
  const logo = site.data?.front?.images?.logo;
  useLayoutEffect(() => {
    const previous = document.title;
    if (name) document.title = t.portal + ' · ' + name;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const oldColor = meta?.content;
    if (meta) meta.content = palette(colors ?? defaults)['--color-night'];
    return () => {
      document.title = previous;
      if (meta && oldColor) meta.content = oldColor;
    };
  }, [name, colors]);
  const icon = logo ? <link rel="icon" type="image/webp" href={'/api/v1/media/' + logo + '/image'} /> : null;
  return (
    <SiteBrand value={site.data}>
      {icon}
      {children}
    </SiteBrand>
  );
}
