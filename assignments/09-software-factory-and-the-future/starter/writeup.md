# Week 9 Writeup: The Software Factory (Event RSVP with bolt.new)

**Generator:** bolt.new (its agent chose React + Vite + Tailwind with a Bolt-hosted Supabase
database). **Reviewer and fixer:** me with Claude Code (Claude Opus 5.5). **Result:** the generated
app met the scope on the first prompt and ran. Review found **three verified defects** (one
display bug that corrupts data, one validation gap, one privacy/security gap) plus two smaller
ones. All are fixed and re-tested against the live database and in the browser.

Commits, in order: [`16c776c`](https://github.com/bsyilmaz/event-rsvp-week9/commit/16c776c) is the
untouched Bolt export, then one commit per fix.

## 1. Prompts and iterations

**Generation: 1 iteration.** I pasted [`PROMPT.md`](https://github.com/scottyUX/Software-engineering-in-the-age-of-ai/blob/main/assignments/09-software-factory-and-the-future/starter/PROMPT.md)
unchanged:

> Build a small **Event RSVP** web app. **Entities** — `Event`: title, description, date/time,
> location, capacity (integer). `RSVP`: attendee name, email, status (`yes` / `no`), linked to an
> event. **Features** — CRUD events; RSVP yes/no with name and email; enforce capacity and show
> "Event full"; live count of yes RSVPs vs. capacity; basic validation with friendly errors.
> **Tech** — any modern full-stack default; persistent storage; clean simple UI. **Deliverable** —
> a running app with clear instructions to run it locally.

Inside that one turn, Bolt's agent worked through these steps:
1. wrote a Postgres migration (tables, RLS, a validation trigger and a capacity trigger)
2. built the React UI
3. fixed its own typo in `App.tsx`
4. ran build and typecheck
5. tested the capacity trigger with SQL
6. wrote a README

It met every scope item, so I did not re-prompt for features.

**One more Bolt message, deployment only.** Bolt's database has no SQL editor ("Ask Bolt to
create or modify tables"). So I wrote the schema fix by hand and sent it with: *"Apply the
following SQL migration to the database exactly as written... Do not change any project files...
reply with just whether it succeeded."* Bolt applied it and changed nothing else.

## 2. Issues found and how each was fixed

I treated Bolt's claims as hypotheses. I probed the deployed backend with the app's own public
key (scripts in [`evidence/`](evidence/), test rows only, deleted afterwards) and checked the UI in a browser.
My machine is on UTC+3.

### Issue 1 — Event times shift by the UTC offset, and every save shifts them again (bug)
- **Found:** `EventForm` sent the `datetime-local` value (`"2027-02-01T18:00"`) as-is. That
  string has no time zone, so Postgres stored it as **18:00 UTC**. Reproduced in the browser:
  - I created an event for **18:00** and the list showed **21:00**.
  - I opened Edit and saved without changing anything: the event moved to **00:00 the next day**.
  - Each save adds another 3 hours. This silently corrupts data for every user outside UTC.
- **Fix (by hand, `cad2f71`):** the form submits
  `new Date(values.starts_at).toISOString()`, which reads the input as local time and sends an
  absolute instant.
- **Verified:** created for 18:00, it shows 18:00, and after edit-and-save it still shows 18:00.

### Issue 2 — Capacity could be lowered below the people already attending (missing validation)
- **Found:** I set up an event with capacity 3 and three "yes" RSVPs, then sent
  `PATCH capacity=1`. It returned **200**, and the list then showed **"2 of 1 attending"**.
  Bolt's capacity trigger guards RSVP inserts only, never edits to the event.
- **Fix (by hand, `9bd60a6`):** a `BEFORE UPDATE OF capacity` trigger raises *"Capacity cannot be
  lower than the N people already attending."* I also fixed the frontend's error mapping, which
  turned any message containing "capacity" into *"Capacity must be at least 1."*, so the real
  reason never reached the user.
- **Verified:** the same PATCH now returns **400** with that message, and the Edit form shows it.

### Issue 3 — Every attendee's email was public, and anyone could edit or delete RSVPs (security / privacy)
- **Found:** Bolt's migration grants `SELECT, INSERT, UPDATE, DELETE` on `rsvps` to `anon` with
  `USING (true)` policies, and the event page printed each attendee's email. The anon key ships
  in the JS bundle, so this is open to anyone:
  - `GET /rest/v1/rsvps?select=email` returned every email
  - `PATCH` and `DELETE` on someone else's RSVP returned **200**

  RLS was "enabled", but every policy allowed everything.
- **Fix (by hand, `9bd60a6`; applied through Bolt as described above):**
  - visitors get column-level `SELECT` on `id, event_id, name, status, created_at` only
  - direct writes are revoked
  - RSVPs go through a `SECURITY DEFINER` function `submit_rsvp()`. It inserts or updates the
    row for that email on that event, and a unique index on `(event_id, lower(email))` enforces
    one row per email. The existing triggers still validate the email and enforce capacity.
  - the UI no longer requests or shows emails
- **Verified:** reading emails, direct PATCH, DELETE and INSERT now return **401**. The RPC still
  works: 2 "yes" answers are accepted, the 3rd gets "Event full", and a repeat email updates the
  existing answer instead of adding a duplicate. The attendee list shows names only.
- **Still open (stated in the README):** there is no sign-in, so anyone can still edit or delete
  *events*, and someone who knows your email can change your answer. Fixing that needs
  authentication, which is beyond "fix two things".

### Smaller issues
- **`npm run lint` failed** on an unused import (`EventsPage.tsx:2`). Bolt reported "build and
  typecheck pass" and never ran lint (`82cfd54`).
- **The README could not be followed from a clone:** it said the credentials were "already
  configured in `.env`", but `.env` is git-ignored. I rewrote it with prereqs, install, an env
  table with `.env.example`, the migration order and the known limits (`0a3a945`).

### A claim I could not break
Bolt said the capacity trigger makes overbooking impossible "even with simultaneous
submissions". The trigger counts rows without locking, so I expected a race under
`READ COMMITTED`. I tried 20 concurrent "yes" RSVPs on capacity 1, and 3 rounds of 40
barrier-synchronized requests on capacity 2. Every run accepted exactly the capacity. So I did
**not** count this as a defect. It may still be possible with a different timing, but I could
not show it.

## 3. What I learned

Generating the app took one prompt and a few minutes, and it really did cover the whole scope:
CRUD, validation, a capacity trigger and even its own SQL test. Building it by hand would have
taken me hours. The defects were exactly the kind a demo does not show. The app worked on Bolt's
server in UTC, the RLS checkbox was ticked, and the build passed. Yet the times were wrong for
every user outside UTC, and every attendee's email was readable by anyone. So my job moved from
writing code to **not trusting the generator's summary**: I probed the real API and checked the
UI in a browser, not just read the code.

If this app had to improve itself with little human input, **authorization would break first**.
A self-improving loop that optimizes for "tests and build pass" would happily keep
`USING (true)` policies, because nothing fails. The time-zone bug shows the second risk: the
generator's own environment (UTC) hides bugs that only real users see. The guardrail I would add
is a fixed, human-owned check suite that runs on every change and that the generator cannot edit:
- security probes with the public key (no PII readable, no writes to other users' rows)
- the same tests run under a non-UTC time zone
- lint and typecheck, with the deploy blocked if any of these fail
