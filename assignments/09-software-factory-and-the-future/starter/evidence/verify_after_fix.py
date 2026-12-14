import json, sys
sys.path.insert(0, sys.argv[1]); import probe
r = {}
eid = probe.new_event("[TEST] after-fix", 2)
rpc = lambda name, email, status: probe.req("POST", "rpc/submit_rsvp", {"p_event_id": eid, "p_name": name, "p_email": email, "p_status": status})
r["rpc yes #1"] = rpc("a", "a@example.com", "yes")[0]
r["rpc yes #2"] = rpc("b", "b@example.com", "yes")[0]
r["rpc yes #3 (full)"] = rpc("c", "c@example.com", "yes")
r["rpc same email again -> update, not duplicate"] = rpc("A again", "A@Example.com", "no")[0]
r["yes rows (capacity 2)"] = probe.yes_count(eid)
r["shrink capacity to 0 yes? -> to 0"] = probe.req("PATCH", f"events?id=eq.{eid}", {"capacity": 0})[0]
r["shrink capacity below yes count"] = probe.req("PATCH", f"events?id=eq.{probe.req('GET', 'events?select=id&title=eq.%5BTEST%5D%20shrink')[1][0]['id']}", {"capacity": 1})
r["read emails"] = probe.req("GET", f"rsvps?select=email&event_id=eq.{eid}")
r["read public columns"] = probe.req("GET", f"rsvps?select=name,status&event_id=eq.{eid}")
victim = probe.req("GET", f"rsvps?select=id&event_id=eq.{eid}&limit=1")[1][0]["id"]
r["direct PATCH other rsvp"] = probe.req("PATCH", f"rsvps?id=eq.{victim}", {"status": "no"})
r["direct DELETE other rsvp"] = probe.req("DELETE", f"rsvps?id=eq.{victim}")
r["direct INSERT rsvp"] = probe.req("POST", "rsvps", {"event_id": eid, "name": "x", "email": "x@example.com", "status": "yes"})[0]
print(json.dumps(r, indent=1, ensure_ascii=False))
