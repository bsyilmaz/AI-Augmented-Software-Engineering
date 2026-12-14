import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { EventRow, RsvpRow, RsvpStatus } from '@/lib/types';

export interface EventWithCount extends EventRow {
  yes_count: number;
  is_full: boolean;
}

export function useEvents() {
  const [events, setEvents] = useState<EventWithCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    const { data, error: err } = await supabase
      .from('events')
      .select('*, rsvps(status)')
      .order('starts_at', { ascending: true });

    if (err) {
      setError(err.message || 'Could not load events.');
      setEvents([]);
    } else {
      const rows: EventWithCount[] = ((data ?? []) as (EventRow & { rsvps: { status: string }[] })[]).map((e) => {
        const yesCount = (e.rsvps ?? []).filter((r) => r.status === 'yes').length;
        return {
          id: e.id,
          title: e.title,
          description: e.description,
          starts_at: e.starts_at,
          location: e.location,
          capacity: e.capacity,
          created_at: e.created_at,
          yes_count: yesCount,
          is_full: yesCount >= e.capacity,
        };
      });
      setEvents(rows);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { events, loading, error, refresh };
}

export async function createEvent(input: {
  title: string;
  description: string;
  starts_at: string;
  location: string;
  capacity: number;
}): Promise<{ error: string | null }> {
  const { error: err } = await supabase.from('events').insert(input);
  return { error: err ? friendlyErr(err) : null };
}

export async function updateEvent(
  id: string,
  input: {
    title: string;
    description: string;
    starts_at: string;
    location: string;
    capacity: number;
  }
): Promise<{ error: string | null }> {
  const { error: err } = await supabase.from('events').update(input).eq('id', id);
  return { error: err ? friendlyErr(err) : null };
}

export async function deleteEvent(id: string): Promise<{ error: string | null }> {
  const { error: err } = await supabase.from('events').delete().eq('id', id);
  return { error: err ? friendlyErr(err) : null };
}

function friendlyErr(err: { message: string }): string {
  const msg = err.message ?? '';
  if (msg.startsWith('Capacity cannot be lower')) return msg;
  if (msg.includes('capacity_check')) return 'Capacity must be at least 1.';
  return msg || 'Something went wrong. Please try again.';
}

export async function submitRsvp(
  eventId: string,
  name: string,
  email: string,
  status: RsvpStatus
): Promise<{ error: string | null }> {
  // One server-side call: insert, or update this email's earlier answer. Visitors can no longer
  // read, update or delete RSVP rows directly (see the security migration).
  const { error: err } = await supabase.rpc('submit_rsvp', {
    p_event_id: eventId,
    p_name: name.trim(),
    p_email: email.trim().toLowerCase(),
    p_status: status,
  });
  return { error: err ? friendlyRsvpErr(err) : null };
}

function friendlyRsvpErr(err: { message: string }): string {
  const msg = err.message ?? '';
  if (msg.startsWith('Event full')) return 'Event full — this event has reached its capacity.';
  if (msg.toLowerCase().includes('valid email')) return 'Please enter a valid email address.';
  if (msg.toLowerCase().includes('name')) return 'Please enter your name.';
  return msg || 'Could not save your RSVP. Please try again.';
}

export async function fetchRsvps(eventId: string): Promise<RsvpRow[]> {
  const { data, error } = await supabase
    .from('rsvps')
    .select('id, event_id, name, status, created_at')  // email is not readable by visitors
    .eq('event_id', eventId)
    .order('created_at', { ascending: true });
  if (error) return [];
  return (data ?? []) as RsvpRow[];
}
