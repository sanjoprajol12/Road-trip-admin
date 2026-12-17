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

export function GeneralSettingsForm({ saved }: { saved: GeneralSettings }) {
  const client = useQueryClient();
  const csrf = useCsrf();
  const { run, dialog } = useRecentPassword();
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

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    const found = checkGeneral(form);
    if (Object.keys(found).length) return fail(found);
    setBusy(true);
    try {
      const value = await run(() => settingsApi.saveGeneral(toBody(form), csrf()));
      client.setQueryData(GENERAL_KEY, value);
      setForm(toForm(value));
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
          <Button type="submit" busy={busy} busyLabel={t.settings.saving}>
            {t.settings.save}
          </Button>
          <p role="status" className="font-semibold text-success">
            {done ? t.settings.saved : ''}
          </p>
        </div>
      </form>
      {dialog}
    </section>
  );
}
