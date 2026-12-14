import { useEffect, useState } from 'react';
import { Save, X } from 'lucide-react';
import { ErrorBanner, FieldError, inputClass, labelClass } from '@/components/ui';
import { toDateInputValue } from '@/lib/format';
import type { EventRow } from '@/lib/types';

export interface EventFormValues {
  title: string;
  description: string;
  starts_at: string;
  location: string;
  capacity: number;
}

interface Props {
  existing?: EventRow;
  onSubmit: (values: EventFormValues) => Promise<string | null>;
  onCancel: () => void;
}

function emptyValues(): EventFormValues {
  return {
    title: '',
    description: '',
    starts_at: '',
    location: '',
    capacity: 10,
  };
}

function fromEvent(e: EventRow): EventFormValues {
  return {
    title: e.title,
    description: e.description,
    starts_at: toDateInputValue(e.starts_at),
    location: e.location,
    capacity: e.capacity,
  };
}

export function EventForm({ existing, onSubmit, onCancel }: Props) {
  const [values, setValues] = useState<EventFormValues>(existing ? fromEvent(existing) : emptyValues);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof EventFormValues, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setValues(existing ? fromEvent(existing) : emptyValues);
    setFieldErrors({});
    setSubmitError(null);
  }, [existing]);

  function set<K extends keyof EventFormValues>(key: K, value: EventFormValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    setFieldErrors((f) => ({ ...f, [key]: undefined }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errors: Partial<Record<keyof EventFormValues, string>> = {};
    if (!values.title.trim()) errors.title = 'Title is required.';
    if (!values.starts_at) errors.starts_at = 'Date and time are required.';
    if (!values.location.trim()) errors.location = 'Location is required.';
    if (!Number.isInteger(values.capacity) || values.capacity < 1)
      errors.capacity = 'Capacity must be a whole number of at least 1.';

    if (Object.keys(errors).some((k) => errors[k as keyof typeof errors])) {
      setFieldErrors(errors);
      return;
    }

    setSaving(true);
    setSubmitError(null);
    const err = await onSubmit({
      ...values,
      title: values.title.trim(),
      description: values.description.trim(),
      location: values.location.trim(),
      // datetime-local has no time zone. Read it as the user's local time and send an
      // absolute instant; otherwise the database stores it as UTC and every save shifts it.
      starts_at: new Date(values.starts_at).toISOString(),
    });
    setSaving(false);
    if (err) setSubmitError(err);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {submitError && <ErrorBanner message={submitError} />}

      <div>
        <label htmlFor="title" className={labelClass}>
          Title <span className="text-red-500">*</span>
        </label>
        <input
          id="title"
          type="text"
          className={inputClass}
          value={values.title}
          onChange={(e) => set('title', e.target.value)}
          placeholder="Summer networking meetup"
        />
        <FieldError message={fieldErrors.title ?? null} />
      </div>

      <div>
        <label htmlFor="description" className={labelClass}>
          Description
        </label>
        <textarea
          id="description"
          rows={3}
          className={inputClass}
          value={values.description}
          onChange={(e) => set('description', e.target.value)}
          placeholder="What is this event about?"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="starts_at" className={labelClass}>
            Date &amp; time <span className="text-red-500">*</span>
          </label>
          <input
            id="starts_at"
            type="datetime-local"
            className={inputClass}
            value={values.starts_at}
            onChange={(e) => set('starts_at', e.target.value)}
          />
          <FieldError message={fieldErrors.starts_at ?? null} />
        </div>

        <div>
          <label htmlFor="capacity" className={labelClass}>
            Capacity <span className="text-red-500">*</span>
          </label>
          <input
            id="capacity"
            type="number"
            min={1}
            step={1}
            className={inputClass}
            value={values.capacity}
            onChange={(e) => set('capacity', e.target.value === '' ? NaN : parseInt(e.target.value, 10))}
          />
          <FieldError message={fieldErrors.capacity ?? null} />
        </div>
      </div>

      <div>
        <label htmlFor="location" className={labelClass}>
          Location <span className="text-red-500">*</span>
        </label>
        <input
          id="location"
          type="text"
          className={inputClass}
          value={values.location}
          onChange={(e) => set('location', e.target.value)}
          placeholder="Community hall, 123 Main St"
        />
        <FieldError message={fieldErrors.location ?? null} />
      </div>

      <div className="flex items-center gap-3 pt-2">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving…' : existing ? 'Save changes' : 'Create event'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2 transition-colors"
        >
          <X className="h-4 w-4" />
          Cancel
        </button>
      </div>
    </form>
  );
}
