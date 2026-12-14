# Helpers shared by the probes. Reads VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY from the env.
"""Probe the generated app's real backend with its own public (anon) key. Test data only."""
import concurrent.futures as cf, json, os, sys, urllib.request

URL, KEY = os.environ["VITE_SUPABASE_URL"], os.environ["VITE_SUPABASE_ANON_KEY"]
HDR = {"apikey": KEY, "Authorization": f"Bearer {KEY}", "Content-Type": "application/json",
       "Prefer": "return=representation"}

def req(method, path, body=None):
    r = urllib.request.Request(URL + "/rest/v1/" + path, method=method, headers=HDR,
                               data=json.dumps(body).encode() if body is not None else None)
    try:
        with urllib.request.urlopen(r, timeout=30) as resp:
            txt = resp.read().decode(); return resp.status, (json.loads(txt) if txt else None)
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()[:160]

def new_event(title, cap):
    return req("POST", "events", {"title": title, "description": "probe", "location": "test",
                                  "starts_at": "2027-01-15T18:00:00Z", "capacity": cap})[1][0]["id"]

def yes_count(eid):
    return len(req("GET", f"rsvps?select=id&event_id=eq.{eid}&status=eq.yes")[1])

