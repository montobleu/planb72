#!/usr/bin/env python3
"""Kaartlagen voor alle landen buiten de repository-landen (overpass.KERNLANDEN).

Per land, het kleinste extract eerst: Geofabrik-extract downloaden, de lagen en de
schuilplekken eruit halen, controlesommen in meta.json zetten en het extract weer
verwijderen. De geojson-bestanden staan in pipeline/out/lagen/<land>/ en gaan met
--upload naar R2 (lagen/<land>/<laag>.geojson); de Worker serveert ze op
/data/<land>/<laag>.geojson. In de repository komt alleen meta.json.

  python3 pipeline/lagen_europa.py                # wat nog ontbreekt
  python3 pipeline/lagen_europa.py --land AT CH   # deze landen, ook als ze er al zijn
  python3 pipeline/lagen_europa.py --upload       # alleen uploaden wat klaarstaat
"""
import argparse
import hashlib
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import overpass as op  # noqa: E402
import pbf  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
HIER = Path(__file__).resolve().parent
BUCKET = "planb72-pakketten"
# Van klein naar groot, zodat er snel iets staat en een fout vroeg opvalt.
VOLGORDE = ("MC LI AD FO MT CY XK ME IS MD MK AL AM AZ LU EE LV LT GE BA HR SI RS TN BG IE MA HU SK DZ BY KZ GR DK "
            "CH RO PT TR FI SE AT NO CZ UA ES GB PL IT SM VA GI RU").split()


def metapad(land):
    return ROOT / "site" / "public" / "data" / land.lower() / "meta.json"


def bestanden(land):
    """pad, grootte en controlesom per laag; ook voor catalogus.py."""
    uit = []
    for f in sorted(op.lagenmap(land).glob("*.geojson")):
        d = f.read_bytes()
        uit.append({"pad": f"/data/{land.lower()}/{f.name}", "bytes": len(d), "sha256": hashlib.sha256(d).hexdigest()})
    return uit


def maak(land):
    omg = {**os.environ, "PLANB72_BRON": "geofabrik"}
    for script in ("lagen.py", "schuilplekken.py"):
        r = subprocess.run([sys.executable, str(HIER / script), land, "--forceer"], env=omg, text=True,
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        if r.returncode != 0:
            print(f"{land}: {script} mislukt\n{r.stdout[-900:]}", flush=True)
            return False
    with open(metapad(land), encoding="utf-8") as f:
        meta = json.load(f)
    meta["bestanden"] = bestanden(land)
    with open(metapad(land), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(f"{land}: " + ", ".join(f"{k} {v['aantal']}" for k, v in meta["lagen"].items())
          + f"; {sum(b['bytes'] for b in meta['bestanden']) / 1e6:.1f} MB", flush=True)
    return True


def opruimen(land, nog):
    """Extracten weg die geen volgend land nodig heeft."""
    nodig = {p for c in nog for p in pbf._paden(c)}
    for p in pbf._paden(land):
        if p not in nodig:
            (pbf.MAP / f"{p.split('/')[-1]}.osm.pbf").unlink(missing_ok=True)
    for f in pbf.MAP.glob(f"{land.lower()}-*.osm.pbf"):
        f.unlink()


def upload(land):
    def zet(f):
        for _ in range(3):
            r = subprocess.run(["npx", "wrangler", "r2", "object", "put", f"{BUCKET}/lagen/{land.lower()}/{f.name}", "--file", str(f),
                                "--remote", "--content-type", "application/json"], cwd=ROOT / "site", capture_output=True, text=True)
            if r.returncode == 0:
                return True
        print(f"{land}/{f.name}: upload mislukt: {r.stderr[-200:]}", flush=True)
        return False
    fs = sorted(op.lagenmap(land).glob("*.geojson"))
    with ThreadPoolExecutor(4) as pool:
        ok = list(pool.map(zet, fs))
    print(f"{land}: {sum(ok)} van {len(fs)} lagen in R2", flush=True)
    return all(ok)


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--land", nargs="+")
    ap.add_argument("--upload", action="store_true")
    a = ap.parse_args()
    landen = [c for c in ([x.upper() for x in a.land] if a.land else VOLGORDE) if c.lower() not in op.KERNLANDEN]
    if a.upload:
        return 0 if all([upload(c) for c in landen if metapad(c).exists()]) else 1
    klaar = lambda c: metapad(c).exists() and "schuilplekken" in json.loads(metapad(c).read_text()).get("lagen", {})
    todo = [c for c in landen if a.land or not klaar(c)]
    mis = []
    for i, c in enumerate(todo):
        try:
            if not maak(c):
                mis.append(c)
        finally:
            opruimen(c, todo[i + 1:])
    print("Klaar." + (f" Mislukt: {' '.join(mis)}" if mis else ""))
    return 1 if mis else 0


if __name__ == "__main__":
    sys.exit(main())
