export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function toDateInputValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function isValidEmail(email: string): boolean {
  return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email.trim());
}

export function friendlyDbError(error: { message: string } | null | undefined): string {
  const msg = error?.message ?? '';
  if (msg.startsWith('Event full')) {
    return 'Event full — this event has reached its capacity.';
  }
  if (msg.includes('permission denied') || msg.includes('row-level security')) {
    return 'Something went wrong saving your RSVP. Please try again.';
  }
  if (msg.includes('Failed to fetch') || msg.includes('network')) {
    return 'Network problem. Please check your connection and try again.';
  }
  return msg || 'Something went wrong. Please try again.';
}
