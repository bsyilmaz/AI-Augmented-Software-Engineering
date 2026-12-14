import { useState } from 'react';
import { Plus, Trash2, Pencil, CalendarX } from 'lucide-react';
import { EventCard, ErrorBanner } from '@/components/ui';
import { EventForm, type EventFormValues } from '@/components/EventForm';
import { createEvent, deleteEvent, updateEvent, useEvents } from '@/lib/api';
import type { EventRow } from '@/lib/types';

export function EventsPage({ onOpenEvent }: { onOpenEvent: (id: string) => void }) {
  const { events, loading, error, refresh } = useEvents();
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<EventRow | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleCreate(values: EventFormValues) {
    const { error: err } = await createEvent(values);
    if (err) return err;
    setShowCreate(false);
    await refresh();
    return null;
  }

  async function handleUpdate(values: EventFormValues) {
    if (!editing) return 'No event selected.';
    const { error: err } = await updateEvent(editing.id, values);
    if (err) return err;
    setEditing(null);
    await refresh();
    return null;
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Delete this event and all its RSVPs? This cannot be undone.')) return;
    setDeletingId(id);
    const { error: err } = await deleteEvent(id);
    setDeletingId(null);
    if (err) {
      setActionError(err);
      return;
    }
    await refresh();
  }

  const sorted = [...events].sort((a, b) => a.starts_at.localeCompare(b.starts_at));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Events</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {loading ? 'Loading…' : `${events.length} event${events.length === 1 ? '' : 's'} scheduled`}
          </p>
        </div>
        <button
          onClick={() => {
            setShowCreate((s) => !s);
            setEditing(null);
            setActionError(null);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Create event
        </button>
      </div>

      {actionError && <ErrorBanner message={actionError} />}

      {showCreate && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">New event</h2>
          <EventForm
            onSubmit={handleCreate}
            onCancel={() => setShowCreate(false)}
          />
        </div>
      )}

      {editing && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Edit event</h2>
          <EventForm
            existing={editing}
            onSubmit={handleUpdate}
            onCancel={() => setEditing(null)}
          />
        </div>
      )}

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-44 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/50 py-16 text-center">
          <CalendarX className="h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-medium text-slate-700">No events yet</p>
          <p className="mt-1 text-sm text-slate-500">Create your first event to start collecting RSVPs.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {sorted.map((ev) => (
            <div key={ev.id} className="relative group">
              <EventCard event={ev} onOpen={() => onOpenEvent(ev.id)} />
              <div className="absolute top-3 right-3 flex gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                <button
                  aria-label={`Edit ${ev.title}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowCreate(false);
                    setEditing(ev);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="rounded-md bg-white/95 border border-slate-200 p-1.5 text-slate-600 hover:text-blue-600 hover:border-blue-300 shadow-sm"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  aria-label={`Delete ${ev.title}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(ev.id);
                  }}
                  disabled={deletingId === ev.id}
                  className="rounded-md bg-white/95 border border-slate-200 p-1.5 text-slate-600 hover:text-red-600 hover:border-red-300 shadow-sm disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
