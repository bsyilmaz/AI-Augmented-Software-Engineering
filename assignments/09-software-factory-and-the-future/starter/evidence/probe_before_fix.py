"""The first probe, run against the Bolt-generated schema before any fix.
Usage (from event-rsvp/, with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY exported):
    python ../evidence/probe_before_fix.py ../evidence
Output on 2026-12-14 (before the fix):
    race:   capacity 1, accepted 1, yes_rows 1            -> not reproduced
    shrink: PATCH capacity 3 -> 1 returned 200, yes_rows 3 -> defect
    pii:    every email readable, PATCH/DELETE of another RSVP returned 200 -> defect
"""
import concurrent.futures as cf, json, sys
sys.path.insert(0, sys.argv[1]); import probe

results = {}
eid = probe.new_event("[TEST] race", 1)
with cf.ThreadPoolExecutor(20) as ex:
    codes = list(ex.map(lambda i: probe.req("POST", "rsvps", {"event_id": eid, "name": f"r{i}",
                        "email": f"r{i}@example.com", "status": "yes"})[0], range(20)))
results["race"] = {"capacity": 1, "accepted": codes.count(201), "yes_rows": probe.yes_count(eid)}

eid2 = probe.new_event("[TEST] shrink", 3)
for i in range(3):
    probe.req("POST", "rsvps", {"event_id": eid2, "name": f"s{i}", "email": f"s{i}@example.com", "status": "yes"})
st, _ = probe.req("PATCH", f"events?id=eq.{eid2}", {"capacity": 1})
results["shrink"] = {"patch_status": st, "capacity_now": 1, "yes_rows": probe.yes_count(eid2)}

emails = [r["email"] for r in probe.req("GET", f"rsvps?select=email&event_id=eq.{eid2}")[1]]
victim = probe.req("GET", f"rsvps?select=id&event_id=eq.{eid2}&limit=1")[1][0]["id"]
st_upd, _ = probe.req("PATCH", f"rsvps?id=eq.{victim}", {"name": "attacker", "status": "no"})
st_del, _ = probe.req("DELETE", f"rsvps?id=eq.{victim}")
results["pii"] = {"emails_readable": emails, "update_other_rsvp": st_upd, "delete_other_rsvp": st_del}
print(json.dumps(results, indent=1))
