import { Calendar, MapPin, Users, AlertCircle } from 'lucide-react';
import { formatDateTime } from '@/lib/format';
import type { EventWithCount } from '@/lib/api';

export function EventCard({ event, onOpen }: { event: EventWithCount; onOpen: () => void }) {
  const pct = Math.min(100, Math.round((event.yes_count / event.capacity) * 100));
  return (
    <button
      onClick={onOpen}
      className="w-full text-left bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md hover:border-slate-300 transition-all duration-200 p-5 flex flex-col gap-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg font-semibold text-slate-900 leading-snug">{event.title}</h3>
        {event.is_full ? (
          <span className="shrink-0 inline-flex items-center rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 border border-red-200">
            Event full
          </span>
        ) : (
          <span className="shrink-0 inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 border border-emerald-200">
            Open
          </span>
        )}
      </div>

      {event.description && (
        <p className="text-sm text-slate-600 line-clamp-2">{event.description}</p>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <Calendar className="h-4 w-4 text-slate-400" />
          {formatDateTime(event.starts_at)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="h-4 w-4 text-slate-400" />
          {event.location}
        </span>
      </div>

      <div>
        <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5" />
            {event.yes_count} of {event.capacity} attending
          </span>
          <span>{pct}%</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              event.is_full ? 'bg-red-500' : 'bg-emerald-500'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </button>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
      <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function FieldError({ message }: { message: string | null }) {
  if (!message) return null;
  return <p className="text-xs text-red-600 mt-1">{message}</p>;
}

export const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors';

export const labelClass = 'block text-sm font-medium text-slate-700 mb-1';
