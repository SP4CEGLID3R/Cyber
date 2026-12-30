"""Wypisuje UDID symulatora iPhone z najnowszym iOS (woli model Pro)."""
import json
import re
import subprocess

devs = json.loads(subprocess.run(["xcrun", "simctl", "list", "devices", "available", "-j"], check=True, capture_output=True, text=True).stdout)["devices"]
best = max(
    (([int(x) for x in re.findall(r"\d+", rt.rsplit(".", 1)[-1])], d["name"].endswith("Pro"), d["name"], d["udid"])
     for rt, ds in devs.items() if "iOS" in rt for d in ds if d["name"].startswith("iPhone")))
print(best[3])
