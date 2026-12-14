/*
# Review fixes for the generated schema (written by hand, not by Bolt)

1. Capacity cannot drop below the "yes" RSVPs already accepted.
   Before: PATCH events set capacity = 1 on an event with 3 "yes" RSVPs succeeded,
   and the UI showed "2 of 1 attending".

2. Attendee emails are private, and visitors cannot edit other people's RSVPs.
   Before: anyone holding the public anon key (it ships in the frontend bundle) could
   GET /rest/v1/rsvps?select=email for every event, and PATCH or DELETE any RSVP.
   After:
   - visitors may read only id, event_id, name, status, created_at (column privileges)
   - RSVPs are written only through submit_rsvp(), which inserts or updates the row
     for that email on that event; direct INSERT/UPDATE/DELETE is revoked
   - one RSVP per email per event is enforced by a unique index

   Still open (needs sign-in, out of scope for this exercise): anyone can still edit or
   delete events, and whoever knows someone's email can change that person's answer.
*/

-- 1. Capacity guard ---------------------------------------------------------------
CREATE OR REPLACE FUNCTION check_capacity_on_event_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  yes_count integer;
BEGIN
  SELECT count(*) INTO yes_count FROM rsvps WHERE event_id = NEW.id AND status = 'yes';
  IF NEW.capacity < yes_count THEN
    RAISE EXCEPTION 'Capacity cannot be lower than the % people already attending.', yes_count
      USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_check_capacity_on_event_update ON events;
CREATE TRIGGER trg_check_capacity_on_event_update
BEFORE UPDATE OF capacity ON events
FOR EACH ROW EXECUTE FUNCTION check_capacity_on_event_update();

-- 2. RSVP privacy -----------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS uq_rsvps_event_email ON rsvps (event_id, lower(email));

REVOKE SELECT, INSERT, UPDATE, DELETE ON rsvps FROM anon, authenticated;
GRANT SELECT (id, event_id, name, status, created_at) ON rsvps TO anon, authenticated;

DROP POLICY IF EXISTS "Public can create rsvps" ON rsvps;
DROP POLICY IF EXISTS "Public can update rsvps" ON rsvps;
DROP POLICY IF EXISTS "Public can delete rsvps" ON rsvps;

CREATE OR REPLACE FUNCTION submit_rsvp(
  p_event_id uuid,
  p_name text,
  p_email text,
  p_status text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- validate_rsvp and check_capacity_on_rsvp still run on this insert/update.
  INSERT INTO rsvps (event_id, name, email, status)
  VALUES (p_event_id, trim(p_name), lower(trim(p_email)), p_status)
  ON CONFLICT (event_id, lower(email))
  DO UPDATE SET name = EXCLUDED.name, status = EXCLUDED.status;
END;
$$;

REVOKE ALL ON FUNCTION submit_rsvp(uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION submit_rsvp(uuid, text, text, text) TO anon, authenticated;
