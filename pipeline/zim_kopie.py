#!/usr/bin/env python3
"""Eigen kopie van naslagwerken in R2: van Kiwix halen, controlesom nakijken, uploaden als zim/<bestand>.

De Worker (site/worker/zim.js) neemt een bestand eerst uit R2 en anders van Kiwix. Zo blijft de korte
Wikipedia te downloaden als Kiwix onbereikbaar is of een oude uitgave weghaalt.
wrangler uploadt tot 300 MB per bestand; grotere uitgaven blijven rechtstreeks van Kiwix komen.

  python3 pipeline/zim_kopie.py                 # de korte Wikipedia in elke taal
  python3 pipeline/zim_kopie.py <pakket-id> …
"""
import hashlib
import json
import os
import subprocess
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UIT = os.path.join(ROOT, "pipeline", "out", "zim")
GRENS = 300 * 1024 * 1024


def main():
    with open(os.path.join(ROOT, "data", "bibliotheek.json"), encoding="utf-8") as f:
        cat = json.load(f)
    gevraagd = set(sys.argv[1:])
    werk = [p for p in cat["pakketten"] if (p["id"] in gevraagd if gevraagd else p["soort"] == "wikipedia" and p["omvang"] == "top" and p["beeld"] == "mini")]
    os.makedirs(UIT, exist_ok=True)
    mis = 0
    for p in werk:
        if p["bytes"] > GRENS:
            print(f"{p['id']}: te groot voor wrangler, overgeslagen", flush=True)
            continue
        pad = os.path.join(UIT, p["bestand"])
        try:
            som = hashlib.sha256()
            req = urllib.request.Request(f"{cat['bron']}{p['map']}/{p['bestand']}", headers={"User-Agent": "planb72-pipeline"})
            with urllib.request.urlopen(req, timeout=60) as r, open(pad, "wb") as f:
                while deel := r.read(1 << 20):
                    som.update(deel)
                    f.write(deel)
            if som.hexdigest() != p["sha256"] or os.path.getsize(pad) != p["bytes"]:
                raise RuntimeError("grootte of controlesom klopt niet")
            subprocess.run(["npx", "wrangler", "r2", "object", "put", f"planb72-pakketten/zim/{p['bestand']}", "--file", pad, "--remote"],
                           cwd=os.path.join(ROOT, "site"), check=True, capture_output=True, text=True)
            print(f"{p['id']}: {p['bytes'] / 1e6:.0f} MB in R2", flush=True)
        except Exception as e:  # één mislukt bestand houdt de andere niet tegen
            mis += 1
            print(f"FOUT {p['id']}: {e} {getattr(e, 'stderr', '') or ''}", flush=True)
        finally:
            if os.path.exists(pad):
                os.remove(pad)
    return 1 if mis else 0


if __name__ == "__main__":
    sys.exit(main())
