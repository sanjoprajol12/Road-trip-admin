import { Link } from 'react-router';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '../../components/Button';
import { StatusPanel } from '../../components/StatusPanel';
import { t } from '../../i18n/en';
import { frontText as s } from '../../i18n/front';
import { apiGet } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
import { useStaffSession } from '../auth/session';
import { canSee } from '../nav/items';
import type { GeneralSettings } from './api';

type Front = NonNullable<GeneralSettings['front']>;
type Page = keyof typeof s.pages;
const pages = Object.keys(s.pages) as Page[];
const panel = 'my-3 min-w-0 rounded-md border border-line p-3';
const summary = 'cursor-pointer py-2 font-semibold';
const grid = 'grid min-w-0 gap-4 py-3 sm:grid-cols-2';

function ImageChooser({ title, id, change }: { title: string; id?: string; change: (id?: string) => void }) {
  const [open, setOpen] = useState(false);
  const [offset, setOffset] = useState(0);
  const q = useQuery({
    queryKey: ['media', offset],
    queryFn: ({ signal }) =>
      apiGet<components['schemas']['MediaLibrary']>('/admin/media?offset=' + offset, signal).then(
        (r) => r.data,
      ),
    enabled: open,
  });
  const items = q.data?.filter((item) => item.approved);
  return (
    <fieldset className={panel}>
      <legend className="px-1 font-semibold">{title}</legend>
      <div className="flex flex-wrap items-center gap-3">
        {id && (
          <img
            className="h-20 w-32 rounded-sm object-contain"
            alt={title}
            src={'/api/v1/media/' + id + '/image'}
          />
        )}
        <Button variant="secondary" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? t.settings.media.cancel : s.choose}
        </Button>
        {id && (
          <Button variant="quiet" onClick={() => change()}>
            {s.remove}
          </Button>
        )}
      </div>
      {open && (
        <>
          <Link className="my-3 block text-crimson-deep underline" to="/settings/media">
            {s.library}
          </Link>
          {q.isPending ? (
            <p>{t.settings.loading}</p>
          ) : q.isError ? (
            <StatusPanel kind="error" error={q.error} onRetry={() => void q.refetch()} />
          ) : !items?.length ? (
            <p>{s.empty}</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={item.id === id}
                  className="min-w-0 rounded-sm border border-line p-2 text-left wrap-anywhere hover:border-crimson"
                  onClick={() => {
                    change(item.id);
                    setOpen(false);
                  }}
                >
                  <img
                    loading="lazy"
                    className="aspect-video w-full object-contain"
                    alt=""
                    src={'/api/v1/media/' + item.id + '/image'}
                  />
                  {item.alt}
                </button>
              ))}
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-3">
            {offset > 0 && (
              <Button variant="quiet" onClick={() => setOffset(offset - 30)}>
                {t.settings.media.previous}
              </Button>
            )}
            {q.data?.length === 30 && (
              <Button variant="quiet" onClick={() => setOffset(offset + 30)}>
                {t.settings.media.next}
              </Button>
            )}
          </div>
        </>
      )}
    </fieldset>
  );
}

export function WebsiteEditor({ value, onChange }: { value: Front; onChange: (next: Front) => void }) {
  const staff = useStaffSession().data?.staff;
  const media = staff && canSee(staff, 'media.manage');
  const nav = value.navigation ?? pages;
  const hidden = value.hidden ?? [];
  function update(group: 'images' | 'copy' | 'labels', key: string, text?: string) {
    const next: Record<string, string> = { ...value[group] };
    if (text) next[key] = text;
    else delete next[key];
    onChange({ ...value, [group]: next });
  }
  function field(key: string, label: string, long = false) {
    const group = long ? 'copy' : 'labels';
    const props = {
      value: value[group]?.[key] ?? '',
      placeholder: s.default,
      className: 'mt-1 block w-full',
      onChange: (e: { target: { value: string } }) => update(group, key, e.target.value),
    };
    return (
      <label className="block min-w-0 font-semibold" key={key}>
        {label}
        {long ? <textarea {...props} maxLength={360} /> : <input {...props} maxLength={80} />}
      </label>
    );
  }
  const label = (key: keyof typeof s.labels) => field(key, s.labels[key]);
  const image = (slot: string, title: string) =>
    media ? (
      <ImageChooser
        key={slot}
        title={title}
        id={value.images?.[slot]}
        change={(id) => update('images', slot, id)}
      />
    ) : null;
  const link = (key: string, fallback: Page) => (
    <label className="block font-semibold">
      {s.target}
      <select
        className="mt-1 block w-full"
        value={value.links?.[key] ?? fallback}
        onChange={(e) => onChange({ ...value, links: { ...value.links, [key]: e.target.value as Page } })}
      >
        {pages.map((page) => (
          <option key={page} value={page}>
            {s.pages[page]}
          </option>
        ))}
      </select>
    </label>
  );
  function move(i: number, d: number) {
    const list = [...nav];
    const [entry] = list.splice(i, 1);
    if (entry) list.splice(i + d, 0, entry);
    onChange({ ...value, navigation: list });
  }
  return (
    <>
      <details className={panel}>
        <summary className={summary}>{s.images}</summary>
        {media ? (
          <>
            <Link to="/settings/media" className="text-crimson-deep underline">
              {s.library}
            </Link>
            {Object.entries(s.imagesLabels).map(([slot, title]) => image(slot, title))}
          </>
        ) : (
          <p>{s.limited}</p>
        )}
      </details>
      <details className={panel}>
        <summary className={summary}>{s.hero}</summary>
        {label('eyebrow')}
        <div className={grid}>
          {label('primary')}
          {link('primary', 'destinations')}
          {label('secondary')}
          {link('secondary', 'routes')}
        </div>
      </details>
      <details className={panel}>
        <summary className={summary}>{s.nav}</summary>
        <div className={grid}>
          {label('menu')}
          {label('signIn')}
          {label('signUp')}
          {label('account')}
          {label('signOut')}
        </div>
        {[...nav, ...pages.filter((k) => !nav.includes(k))].map((page, i) => (
          <div key={page} className="my-3 border-t border-line pt-3">
            {field(page, s.pages[page])}
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <label className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  checked={nav.includes(page)}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      navigation: e.target.checked ? [...nav, page] : nav.filter((k) => k !== page),
                    })
                  }
                />
                {s.show} {s.pages[page]}
              </label>
              {i < nav.length && (
                <>
                  <Button variant="quiet" disabled={!i} onClick={() => move(i, -1)}>
                    {s.up}
                  </Button>
                  <Button variant="quiet" disabled={i === nav.length - 1} onClick={() => move(i, 1)}>
                    {s.down}
                  </Button>
                </>
              )}
            </div>
          </div>
        ))}
      </details>
      <details className={panel}>
        <summary className={summary}>{s.cards}</summary>
        {label('explore')}
        {(['places', 'events', 'library'] as const).map((key) => (
          <fieldset className={panel} key={key}>
            <legend>{s.pages[key]}</legend>
            <div className={grid}>
              {field(key + 'Title', s.cardTitle)}
              {link(key, key)}
            </div>
            {field(key, s.description, true)}
            {image(key, s.pages[key])}
          </fieldset>
        ))}
      </details>
      <details className={panel}>
        <summary className={summary}>{s.directories}</summary>
        {pages.map((page) => (
          <fieldset className={panel} key={page}>
            <legend>{s.pages[page]}</legend>
            {field(page + 'Intro', s.introLabel, true)}
            {image(page + 'Cover', s.cover)}
          </fieldset>
        ))}
      </details>
      <details className={panel}>
        <summary className={summary}>{s.account}</summary>
        <div className={grid}>
          {label('signInTitle')}
          {label('signUpTitle')}
          {label('forgot')}
          {label('reset')}
          {label('verify')}
        </div>
        {field('signUp', s.registerIntro, true)}
      </details>
      <details className={panel}>
        <summary className={summary}>{s.footer}</summary>
        <div className={grid}>
          {label('contact')}
          {label('status')}
        </div>
        {field('footer', s.footerText, true)}
      </details>
      <details className={panel}>
        <summary className={summary}>{s.visibility}</summary>
        <div className={grid}>
          {(Object.keys(s.sections) as (keyof typeof s.sections)[]).map((key) => (
            <label key={key} className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={!hidden.includes(key)}
                onChange={(e) =>
                  onChange({
                    ...value,
                    hidden: e.target.checked ? hidden.filter((v) => v !== key) : [...hidden, key],
                  })
                }
              />
              {s.sections[key]}
            </label>
          ))}
        </div>
      </details>
    </>
  );
}
