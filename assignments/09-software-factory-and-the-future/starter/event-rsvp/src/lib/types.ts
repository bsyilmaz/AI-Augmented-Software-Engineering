export type RsvpStatus = 'yes' | 'no';

export interface EventRow {
  id: string;
  title: string;
  description: string;
  starts_at: string;
  location: string;
  capacity: number;
  created_at: string;
}

export interface RsvpRow {
  id: string;
  event_id: string;
  name: string;
  status: RsvpStatus;
  created_at: string;
}
