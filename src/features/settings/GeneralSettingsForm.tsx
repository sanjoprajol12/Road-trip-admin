import { WebsiteEditor } from './WebsiteEditor';
import { frontText } from '../../i18n/front';
import { AppearanceEditor } from './AppearanceEditor';
import { defaults } from '../../app/theme';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { ErrorSummary } from '../../components/ErrorSummary';
import { Field } from '../../components/Field';
import { SelectField } from '../../components/SelectField';
import { TextArea } from '../../components/TextArea';
import { errorText, t } from '../../i18n/en';
import { ApiError } from '../../lib/api/client';
import { ConfirmationCancelled, useCsrf, useRecentPassword } from '../auth/RecentPassword';
import { GENERAL_KEY, settingsApi, type GeneralSettings } from './api';
import { checkGeneral, LIMITS, toBody, toForm, type GeneralErrors, type GeneralField } from './general-form';

const FIELDS: GeneralField[] = [
  'name',
  'tagline',
  'description',
  'contactEmail',
  'contactPhone',
  'address',
  'timeZone',
  'dateFormat',
];
const fieldId = (f: GeneralField) => `general-${f}`;

export function GeneralSettingsForm({
  saved,
  section,
}: {
  saved: GeneralSettings;
  section: 'general' | 'appearance' | 'website';
}) {
  const client = useQueryClient();
  const csrf = useCsrf();
  const { run, dialog } = useRecentPassword();
  const [front, setFront] = useState<GeneralSettings['front']>();
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState(false);
  const [publishError, setPublishError] = useState<string>();
  const [draft, setDraft] = useState<typeof defaults>();
  const [colorDone, setColorDone] = useState(false);
  const [colorError, setColorError] = useState<string>();
  const [savingColors, setSavingColors] = useState(false);
  const [form, setForm] = useState(() => toForm(saved));
  const [errors, setErrors] = useState<GeneralErrors>({});
  const [formError, setFormError] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const s = t.settings.general;

  const set = (key: GeneralField, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setDone(false);
  };

  function fail(found: GeneralErrors, message?: string) {
    setErrors(found);
    setFormError(message);
    setAttempt((n) => n + 1);
  }

  function changeFront(next?: GeneralSettings['front']) {
    setFront(next);
    setPublished(false);
    setPublishError(undefined);
  }
  async function publish(ev: FormEvent) {
    ev.preventDefault();
    if (!front || busy || savingColors || publishing) return;
    setPublishing(true);
    setPublishError(undefined);
    const clean = (fields?: Record<string, string>) =>
      Object.fromEntries(Object.entries(fields ?? {}).filter(([, v]) => v.trim()));
    try {
      const value = await run(async () => {
        const latest = await settingsApi.readGeneral();
        return settingsApi.saveGeneral(
          { ...latest, front: { ...front, labels: clean(front.labels), copy: clean(front.copy) } },
          csrf(),
        );
      });
      client.setQueryData(GENERAL_KEY, value);
      setFront(undefined);
      setPublished(true);
      void client.invalidateQueries({ queryKey: ['site'] });
      void client.invalidateQueries({ queryKey: ['media'] });
    } catch (e) {
      if (!(e instanceof ConfirmationCancelled)) setPublishError(errorText(e));
    } finally {
      setPublishing(false);
    }
  }
  async function saveColors(ev: FormEvent) {
    ev.preventDefault();
    if (!draft || busy || savingColors || publishing) return;
    setSavingColors(true);
    setColorError(undefined);
    setColorDone(false);
    try {
      const value = await run(async () => {
        const current = await settingsApi.readGeneral();
        return settingsApi.saveGeneral({ ...current, appearance: draft }, csrf());
      });
      client.setQueryData(GENERAL_KEY, value);
      setDraft(undefined);
      setColorDone(true);
      void client.invalidateQueries({ queryKey: ['site'] });
    } catch (e) {
      if (!(e instanceof ConfirmationCancelled)) setColorError(errorText(e));
    } finally {
      setSavingColors(false);
    }
  }

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    if (savingColors || busy || publishing) return;
    const found = checkGeneral(form);
    if (Object.keys(found).length) return fail(found);
    setBusy(true);
    try {
      const value = await run(async () => {
        const current = await settingsApi.readGeneral();
        return settingsApi.saveGeneral({ ...current, ...toBody(form) }, csrf());
      });
      client.setQueryData(GENERAL_KEY, value);
      setForm(toForm(value));

      void client.invalidateQueries({ queryKey: ['site'] });
      fail({});
      setDone(true);
    } catch (e) {
      if (e instanceof ConfirmationCancelled) return;
      const fields = e instanceof ApiError ? (e.fields ?? {}) : {};
      const known = Object.fromEntries(
        FIELDS.filter((f) => fields[f]?.[0]).map((f) => [f, fields[f]![0]]),
      ) as GeneralErrors;
      fail(known, Object.keys(known).length ? undefined : errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const list = [
    ...(formError ? [{ message: formError }] : []),
    ...FIELDS.filter((f) => errors[f]).map((f) => ({ field: fieldId(f), message: errors[f]! })),
  ];
  const text = (key: Exclude<GeneralField, 'dateFormat' | 'description'>, extra: object = {}) => ({
    id: fieldId(key),
    label: s.labels[key],
    error: errors[key],
    value: form[key],
    onChange: (e: { target: { value: string } }) => set(key, e.target.value),
    ...extra,
  });

  return (
    <>
      {section === 'website' && (
        <section
          id="public-website"
          aria-labelledby="public-title"
          className="min-w-0 rounded-md border border-line bg-page p-5"
        >
          <h2 className="text-lg font-semibold" id="public-title">
            {frontText.title}
          </h2>
          <p className="my-2 max-w-prose text-muted">{frontText.intro}</p>
          <form className="max-w-2xl" onSubmit={publish}>
            <fieldset className="min-w-0" disabled={publishing}>
              <WebsiteEditor value={front ?? saved.front ?? {}} onChange={changeFront} />
            </fieldset>
            {publishError && (
              <p role="alert" className="text-danger">
                {publishError}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="submit"
                disabled={!front || busy || savingColors}
                busy={publishing}
                busyLabel={t.settings.saving}
              >
                {frontText.publish}
              </Button>
              {front && (
                <Button variant="quiet" disabled={publishing} onClick={() => changeFront()}>
                  {frontText.discard}
                </Button>
              )}
              <p role="status" className="font-semibold text-success">
                {published ? frontText.success : ''}
              </p>
            </div>
          </form>
        </section>
      )}
      {section === 'appearance' && (
        <section
          id="site-appearance"
          aria-labelledby="appearance-title"
          className="rounded-md border border-line bg-page p-5"
        >
          <h2 id="appearance-title" className="text-lg font-semibold">
            {s.appearance.heading}
          </h2>
          <form className="mt-4 flex max-w-xl flex-col gap-4" onSubmit={saveColors}>
            <fieldset disabled={savingColors} className="min-w-0">
              <AppearanceEditor
                value={draft ?? saved.appearance ?? defaults}
                onChange={(colors) => {
                  setDraft(colors);
                  setColorDone(false);
                  setColorError(undefined);
                }}
              />
            </fieldset>
            {colorError && (
              <p role="alert" className="text-danger">
                {colorError}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="submit"
                disabled={!draft || busy || publishing}
                busy={savingColors}
                busyLabel={t.settings.saving}
              >
                {s.appearance.save}
              </Button>
              <p role="status" className="font-semibold text-success">
                {colorDone ? t.settings.saved : ''}
              </p>
            </div>
          </form>
        </section>
      )}
      {section === 'general' && (
        <section aria-labelledby="general-title" className="rounded-md border border-line bg-page p-6">
          <h2 id="general-title" className="text-lg font-semibold">
            {s.title}
          </h2>
          <p className="mt-1 max-w-[68ch] text-muted">{s.intro}</p>
          <form onSubmit={submit} noValidate className="mt-4 flex max-w-xl flex-col gap-5">
            <ErrorSummary attempt={attempt} errors={list} />
            <Field {...text('name', { maxLength: LIMITS.name, autoComplete: 'organization' })} />
            <Field {...text('tagline', { maxLength: LIMITS.tagline, hint: s.optional })} />
            <TextArea
              id={fieldId('description')}
              label={s.labels.description}
              hint={s.optional}
              error={errors.description}
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              maxLength={LIMITS.description}
              rows={4}
            />
            <Field {...text('contactEmail', { type: 'email', hint: s.contactHint })} />
            <Field
              {...text('contactPhone', { type: 'tel', maxLength: LIMITS.contactPhone, hint: s.contactHint })}
            />
            <Field {...text('address', { maxLength: LIMITS.address, hint: s.contactHint })} />
            <Field {...text('timeZone', { hint: s.timeZoneHint, autoComplete: 'off' })} />
            <SelectField
              id={fieldId('dateFormat')}
              label={s.labels.dateFormat}
              value={form.dateFormat}
              onChange={(e) => set('dateFormat', e.target.value)}
              options={[
                { value: 'day-month-year', label: s.dateFormats['day-month-year'] },
                { value: 'year-month-day', label: s.dateFormats['year-month-day'] },
              ]}
            />
            <p className="text-sm text-muted">{s.language}</p>
            <div className="flex flex-wrap items-center gap-4">
              <Button
                type="submit"
                disabled={savingColors || publishing}
                busy={busy}
                busyLabel={t.settings.saving}
              >
                {t.settings.save}
              </Button>
              <p role="status" className="font-semibold text-success">
                {done ? t.settings.saved : ''}
              </p>
            </div>
          </form>
        </section>
      )}
      {dialog}
    </>
  );
}
