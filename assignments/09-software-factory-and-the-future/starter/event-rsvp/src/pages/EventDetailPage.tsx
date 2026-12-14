import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Users,
  CheckCircle2,
  XCircle,
  Trash2,
  Pencil,
} from 'lucide-react';
import { ErrorBanner, FieldError, inputClass, labelClass } from '@/components/ui';
import { EventForm, type EventFormValues } from '@/components/EventForm';
import { fetchRsvps, submitRsvp, updateEvent, deleteEvent } from '@/lib/api';
import { formatDateTime, isValidEmail } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { EventRow, RsvpRow, RsvpStatus } from '@/lib/types';

interface Props {
  eventId: string;
  onBack: () => void;
}

export function EventDetailPage({ eventId, onBack }: Props) {
  const [event, setEvent] = useState<EventRow | null>(null);
  const [rsvps, setRsvps] = useState<RsvpRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    setLoadError(null);
    const [evRes, rsvpRes] = await Promise.all([
      supabase.from('events').select('*').eq('id', eventId).maybeSingle(),
      fetchRsvps(eventId),
    ]);

    if (evRes.error) {
      setLoadError(evRes.error.message || 'Could not load this event.');
      setEvent(null);
    } else if (!evRes.data) {
      setLoadError('This event no longer exists.');
      setEvent(null);
    } else {
      setEvent(evRes.data as EventRow);
      setRsvps(rsvpRes);
    }
    setLoading(false);
  }, [eventId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-6 w-32 bg-slate-100 rounded animate-pulse" />
        <div className="h-72 rounded-xl bg-slate-100 animate-pulse" />
      </div>
    );
  }

  if (loadError || !event) {
    return (
      <div className="space-y-4">
        <button onClick={onBack} className="inline-flex items-center gap-2 text-sm font-medium text-blue-600 hover:text-blue-700">
          <ArrowLeft className="h-4 w-4" /> All events
        </button>
        <ErrorBanner message={loadError ?? 'Event not found.'} />
      </div>
    );
  }

  const yesCount = rsvps.filter((r) => r.status === 'yes').length;
  const noCount = rsvps.length - yesCount;
  const isFull = yesCount >= event.capacity;
  const pct = Math.min(100, Math.round((yesCount / event.capacity) * 100));

  return (
    <div className="space-y-6">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-blue-600 hover:text-blue-700 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> All events
      </button>

      {editing ? (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Edit event</h2>
          <EventForm
            existing={event}
            onCancel={() => setEditing(false)}
            onSubmit={async (values: EventFormValues) => {
              const { error: err } = await updateEvent(event.id, values);
              if (err) return err;
              setEditing(false);
              await load();
              return null;
            }}
          />
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-gradient-to-r from-blue-600 to-sky-500 px-6 py-5">
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-2xl font-bold text-white leading-snug">{event.title}</h1>
              <div className="flex gap-1 shrink-0">
                <button
                  aria-label="Edit event"
                  onClick={() => setEditing(true)}
                  className="rounded-md bg-white/15 hover:bg-white/25 p-2 text-white transition-colors"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  aria-label="Delete event"
                  onClick={async () => {
                    if (!window.confirm('Delete this event and all its RSVPs? This cannot be undone.')) return;
                    const { error: err } = await deleteEvent(event.id);
                    if (!err) onBack();
                  }}
                  className="rounded-md bg-white/15 hover:bg-white/25 p-2 text-white transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {event.description && (
              <p className="text-sm text-slate-600 leading-relaxed">{event.description}</p>
            )}

            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-700">
              <span className="inline-flex items-center gap-2">
                <Calendar className="h-4 w-4 text-blue-600" />
                {formatDateTime(event.starts_at)}
              </span>
              <span className="inline-flex items-center gap-2">
                <MapPin className="h-4 w-4 text-blue-600" />
                {event.location}
              </span>
            </div>

            <div className="rounded-lg bg-slate-50 border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
                  <Users className="h-4 w-4 text-slate-500" />
                  {yesCount} of {event.capacity} attending
                  {isFull && (
                    <span className="ml-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                      Event full
                    </span>
                  )}
                </span>
                <span className="text-xs text-slate-500">{noCount} said no</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${isFull ? 'bg-red-500' : 'bg-emerald-500'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            <RsvpForm eventId={event.id} isFull={isFull} onDone={load} rsvps={rsvps} />
          </div>
        </div>
      )}
    </div>
  );
}

function RsvpForm({
  eventId,
  isFull,
  onDone,
  rsvps,
}: {
  eventId: string;
  isFull: boolean;
  onDone: () => Promise<void> | void;
  rsvps: RsvpRow[];
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState<RsvpStatus | null>(null);

  async function handle(status: RsvpStatus) {
    const errs: typeof errors = {};
    if (!name.trim()) errs.name = 'Please enter your name.';
    if (!email.trim()) errs.email = 'Please enter your email.';
    else if (!isValidEmail(email)) errs.email = 'Please enter a valid email address.';
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) return;

    setBusy(status);
    setSubmitError(null);
    setSuccess(null);
    const { error: err } = await submitRsvp(eventId, name, email, status);
    setBusy(null);
    if (err) {
      setSubmitError(err);
      await onDone();
    } else {
      setSuccess(
        status === 'yes'
          ? "You're on the list! See you at the event."
          : 'Thanks for letting us know — maybe next time.'
      );
      await onDone();
    }
  }

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-slate-900">RSVP</h2>

      {isFull && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium">
          Event full — this event has reached its capacity, so new "yes" RSVPs are closed. You can still RSVP "no".
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {submitError && <ErrorBanner message={submitError} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="rsvp-name" className={labelClass}>
            Your name <span className="text-red-500">*</span>
          </label>
          <input
            id="rsvp-name"
            type="text"
            className={inputClass}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setErrors((er) => ({ ...er, name: undefined }));
            }}
            placeholder="Jane Doe"
          />
          <FieldError message={errors.name ?? null} />
        </div>
        <div>
          <label htmlFor="rsvp-email" className={labelClass}>
            Your email <span className="text-red-500">*</span>
          </label>
          <input
            id="rsvp-email"
            type="email"
            className={inputClass}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setErrors((er) => ({ ...er, email: undefined }));
            }}
            placeholder="jane@example.com"
          />
          <FieldError message={errors.email ?? null} />
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => handle('yes')}
          disabled={busy !== null}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
        >
          <CheckCircle2 className="h-4 w-4" />
          {busy === 'yes' ? 'Saving…' : 'Yes, count me in'}
        </button>
        <button
          type="button"
          onClick={() => handle('no')}
          disabled={busy !== null}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
        >
          <XCircle className="h-4 w-4" />
          {busy === 'no' ? 'Saving…' : 'No, I can’t make it'}
        </button>
      </div>

      {rsvps.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-slate-700 mb-2">Attendee list</h3>
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 overflow-hidden">
            {rsvps.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-2.5 bg-white text-sm">
                <span className="min-w-0">
                  <span className="font-medium text-slate-900">{r.name}</span>
                </span>
                <span
                  className={`shrink-0 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium border ${
                    r.status === 'yes'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {r.status === 'yes' ? 'Going' : 'Not going'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
