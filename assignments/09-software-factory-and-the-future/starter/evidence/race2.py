import concurrent.futures as cf, json, sys, threading
sys.path.insert(0, sys.argv[1]); import probe
ids = []
for trial in range(3):
    eid = probe.new_event(f"[TEST] race2-{trial}", 2); ids.append(eid)
    gate = threading.Barrier(40)
    def go(i):
        gate.wait()
        return probe.req("POST", "rsvps", {"event_id": eid, "name": f"q{i}", "email": f"q{trial}-{i}@example.com", "status": "yes"})[0]
    with cf.ThreadPoolExecutor(40) as ex: codes = list(ex.map(go, range(40)))
    print(f"trial {trial}: capacity 2, accepted {codes.count(201)}, yes rows {probe.yes_count(eid)}")
json.dump(ids, open(sys.argv[2], "w"))
