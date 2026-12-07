#!/usr/bin/env python3
"""Fail if two screenshots in the same size set have the same MD5."""
import hashlib, sys
from pathlib import Path
from collections import defaultdict

root = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
pngs = sorted(root.glob("*.png"))
if not pngs:
    sys.exit("no PNGs in " + str(root))
by_prefix = defaultdict(list)
for p in pngs:
    # se-01-..., 65-02-..., ipad-06b-...
    name = p.name
    prefix = name.split("-", 1)[0]
    by_prefix[prefix].append(p)

required = {"se", "65", "69", "ipad"}
missing = required - set(by_prefix)
if missing:
    sys.exit("missing size sets: " + ", ".join(sorted(missing)))

failed = False
for prefix, files in sorted(by_prefix.items()):
    hashes = defaultdict(list)
    for p in files:
        h = hashlib.md5(p.read_bytes()).hexdigest()
        hashes[h].append(p.name)
    print(f"{prefix}: {len(files)} files, {len(hashes)} unique")
    for h, names in hashes.items():
        if len(names) > 1:
            failed = True
            print(f"  DUPLICATE {h[:8]}: {', '.join(names)}")
    needed = ["01-launch-onboarding", "02-today", "03-apps", "04-insights", "05-settings", "06-paywall", "07-shortcuts-setup", "08-pause", "09-relaunch"]
    have = [p.name for p in files]
    for n in needed:
        if not any(p.name.endswith(n + ".png") or f"-{n}.png" in p.name or p.name == f"{prefix}-{n}.png" for p in files):
            # 06-paywall is required
            if n == "06-paywall" or n in ("01-launch-onboarding", "02-today", "05-settings", "09-relaunch"):
                failed = True
                print(f"  MISSING {prefix}-{n}.png")
if failed:
    sys.exit("screenshot walk produced identical or missing frames")
print("all size sets have unique frames")
