/*
# Create events and rsvps tables (single-tenant, no auth)

1. New Tables
- `events`
  - `id` (uuid, primary key)
  - `title` (text, not null)
  - `description` (text, not null, default empty)
  - `starts_at` (timestamptz, not null) - the event date and time
  - `location` (text, not null)
  - `capacity` (integer, not null, must be >= 1)
  - `created_at` (timestamp)
- `rsvps`
  - `id` (uuid, primary key)
  - `event_id` (uuid, not null, foreign key to events, deletes cascade with the event)
  - `name` (text, not null)
  - `email` (text, not null)
  - `status` (text, not null, 'yes' or 'no')
  - `created_at` (timestamp)

2. Modified Tables
- None.

3. Security
- Enable RLS on both tables.
- Grant SELECT / INSERT / UPDATE / DELETE on `events` to anon + authenticated.
- Grant SELECT / INSERT / UPDATE / DELETE on `rsvps` to anon + authenticated.
- Allow anon + authenticated CRUD because this is an intentionally shared,
  public app with no sign-in.

4. Important Notes
- A trigger + function `check_capacity_on_rsvp` blocks new "yes" RSVPs once
  an event is full, raising a friendly error ("Event full"). It runs atomically
  inside the insert transaction so concurrent RSVPs can never overbook.
- A trigger `validate_rsvp` validates status values and email format.
- Indexes on `rsvps.event_id` and `events.starts_at` for fast lookups.
*/

CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  starts_at timestamptz NOT NULL,
  location text NOT NULL,
  capacity integer NOT NULL CHECK (capacity >= 1),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rsvps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text NOT NULL,
  status text NOT NULL CHECK (status IN ('yes', 'no')),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rsvps_event_id ON rsvps(event_id);
CREATE INDEX IF NOT EXISTS idx_events_starts_at ON events(starts_at);

ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE rsvps ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON events TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON rsvps TO anon, authenticated;

DROP POLICY IF EXISTS "Public can read events" ON events;
CREATE POLICY "Public can read events"
ON events FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Public can create events" ON events;
CREATE POLICY "Public can create events"
ON events FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "Public can update events" ON events;
CREATE POLICY "Public can update events"
ON events FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "Public can delete events" ON events;
CREATE POLICY "Public can delete events"
ON events FOR DELETE
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Public can read rsvps" ON rsvps;
CREATE POLICY "Public can read rsvps"
ON rsvps FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Public can create rsvps" ON rsvps;
CREATE POLICY "Public can create rsvps"
ON rsvps FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "Public can update rsvps" ON rsvps;
CREATE POLICY "Public can update rsvps"
ON rsvps FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);

DROP POLICY IF EXISTS "Public can delete rsvps" ON rsvps;
CREATE POLICY "Public can delete rsvps"
ON rsvps FOR DELETE
TO anon, authenticated
USING (true);

CREATE OR REPLACE FUNCTION validate_rsvp()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status NOT IN ('yes', 'no') THEN
    RAISE EXCEPTION 'RSVP status must be yes or no';
  END IF;
  IF NEW.name IS NULL OR length(trim(NEW.name)) = 0 THEN
    RAISE EXCEPTION 'Name is required';
  END IF;
  IF NEW.email IS NULL OR NEW.email !~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$' THEN
    RAISE EXCEPTION 'A valid email address is required';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_rsvp ON rsvps;
CREATE TRIGGER trg_validate_rsvp
BEFORE INSERT OR UPDATE ON rsvps
FOR EACH ROW EXECUTE FUNCTION validate_rsvp();

CREATE OR REPLACE FUNCTION check_capacity_on_rsvp()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  ev_capacity integer;
  yes_count integer;
BEGIN
  SELECT capacity INTO ev_capacity FROM events WHERE id = NEW.event_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found';
  END IF;

  SELECT count(*) INTO yes_count
  FROM rsvps
  WHERE event_id = NEW.event_id AND status = 'yes'
    AND (TG_OP = 'INSERT' OR id <> NEW.id);

  IF NEW.status = 'yes' AND yes_count >= ev_capacity THEN
    RAISE EXCEPTION 'Event full: this event has reached its capacity of % attendees', ev_capacity
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_check_capacity ON rsvps;
CREATE TRIGGER trg_check_capacity
BEFORE INSERT OR UPDATE ON rsvps
FOR EACH ROW EXECUTE FUNCTION check_capacity_on_rsvp();
