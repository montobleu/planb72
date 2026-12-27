#!/usr/bin/env python3
"""Kaartpakketten voor de landen buiten het plan van kaartpakketten.py.

Zelfde bron en zelfde soorten pakketten (overzicht z9, standaard z12, straatniveau z15), maar
geknipt met de landsgrens (pipeline/grenzen/<land>.geojson, naar de .poly van Geofabrik) in
plaats van met een kader. Is een uitsnede groter dan PAKKET_DOEL, dan wordt ze verdeeld volgens
de tegels van een lager zoomniveau; zo overlappen de stukken niet.

  python3 pipeline/kaarten_europa.py --stap 12            # overzicht en standaard, alle landen
  python3 pipeline/kaarten_europa.py --stap 15            # straatniveau, klein land eerst
  python3 pipeline/kaarten_europa.py --stap 15 --land at  # één land
  python3 pipeline/kaarten_europa.py --schrijf            # kaarten.json bijwerken met wat in R2 staat

Elk stuk gaat na het knippen naar R2 en wordt daarna lokaal verwijderd. De stand staat in
pipeline/kaarten-europa.json: opnieuw starten gaat verder waar het bleef.
"""
import argparse
import json
import math
import os
import re
import subprocess
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kaartpakketten import BUCKET, OVERZICHT, PAKKET_DOEL, ROOT, recentste_build  # noqa: E402

GRENZEN = os.path.join(ROOT, "pipeline", "grenzen")
UIT = os.path.join(ROOT, "pipeline", "out", "kaarten-europa")
STAND = os.path.join(ROOT, "pipeline", "kaarten-europa.json")
KERN = {"be", "nl", "lu", "fr", "de"}
# Zonder eigen grensbestand: een klein kader (het ligt volledig binnen een buurland).
KADERS = {"sm": [12.40, 43.89, 12.52, 43.995], "va": [12.445, 41.900, 12.459, 41.908], "gi": [-5.37, 36.10, -5.33, 36.16]}
# Op de achtergrond: macOS geeft deze netwerk- en schijftaken dan voorrang na al het andere.
RUSTIG = ["taskpolicy", "-b"] if sys.platform == "darwin" else ["nice", "-n", "15"]
OMS = {9: "Gemeenten, hoofdwegen, rivieren", 12: "Alle wegen en dorpen, geen gebouwen", 15: "Straten, gebouwen en paden"}
SOORT = {9: "overzicht", 12: "standaard", 15: "straatniveau"}
slot = threading.Lock()


def lees_stand():
    if os.path.exists(STAND):
        with open(STAND, encoding="utf-8") as f:
            return json.load(f)
    return {"pakketten": {}, "klaar": []}


def bewaar(stand):
    with open(STAND + ".nieuw", "w", encoding="utf-8") as f:
        json.dump(stand, f, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    os.replace(STAND + ".nieuw", STAND)


def kader(land):
    if land in KADERS:
        return KADERS[land]
    with open(os.path.join(GRENZEN, f"{land}.geojson"), encoding="utf-8") as f:
        g = json.load(f)
    p = [q for poly in (g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]) for q in poly[0]]
    return [min(q[0] for q in p), min(q[1] for q in p), max(q[0] for q in p), max(q[1] for q in p)]


def gebied(land):
    if land in KADERS:
        return "--bbox=" + ",".join(map(str, KADERS[land]))
    return f"--region={os.path.join(GRENZEN, land + '.geojson')}"


def knip(bron, doel, waar, zoom, droog=False, draden=8):
    """pmtiles extract; geeft de grootte in bytes."""
    opdracht = ["pmtiles", "extract", bron, os.devnull if droog else doel, waar, f"--maxzoom={zoom}", f"--download-threads={draden}"]
    for poging in range(1, 6):
        r = subprocess.run((RUSTIG if bron.startswith("http") else []) + opdracht + (["--dry-run"] if droog else []),
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        if r.returncode == 0:
            if not droog:
                return os.path.getsize(doel)
            m = re.search(r"archive size of ([\d.]+) (\w?B)", r.stdout)
            if m:
                return int(float(m.group(1)) * {"B": 1, "kB": 1e3, "KB": 1e3, "MB": 1e6, "GB": 1e9}[m.group(2)])
        time.sleep(20 * poging)
    raise RuntimeError(f"knippen mislukt: {' '.join(opdracht)}: {r.stdout[-300:]}")


def cel_kader(z, x, y):
    n = 2 ** z
    lat = lambda j: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * j / n))))
    return [x / n * 360 - 180, lat(y + 1), (x + 1) / n * 360 - 180, lat(y)]


def cellen(kad, z):
    n = 2 ** z
    kx = lambda lon: min(n - 1, max(0, int((lon + 180) / 360 * n)))
    ky = lambda lat: min(n - 1, max(0, int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)))
    return [(z, x, y) for x in range(kx(kad[0]), kx(kad[2]) + 1) for y in range(ky(kad[3]), ky(kad[1]) + 1)]


def verdeel(bestand, land, zoom):
    """Tegelcellen (z, x, y) waarvan het stuk onder PAKKET_DOEL blijft; None = het hele bestand past."""
    if os.path.getsize(bestand) <= PAKKET_DOEL:
        return [(None, os.path.getsize(bestand))]
    uit, wacht = [], cellen(kader(land), 4)
    while wacht:
        cel = wacht.pop()
        b = cel_kader(*cel)
        e = 360 / 2 ** 18
        grootte = knip(bestand, None, "--bbox=" + ",".join(f"{v:.7f}" for v in (b[0] + e, b[1] + e, b[2] - e, b[3] - e)), zoom, droog=True)
        if grootte > PAKKET_DOEL and cel[0] < 12:
            z, x, y = cel
            wacht += [(z + 1, 2 * x + i, 2 * y + j) for i in (0, 1) for j in (0, 1)]
        else:
            uit.append((cel, grootte))
    # Cellen zonder eigen tegels op het hoogste niveau bevatten alleen de paar grove tegels.
    return [(c, g) for c, g in uit if g > 60_000]


def snijd(a, b):
    return [round(max(a[0], b[0]), 5), round(max(a[1], b[1]), 5), round(min(a[2], b[2]), 5), round(min(a[3], b[3]), 5)]


def upload(pid, pad):
    for poging in range(1, 6):
        r = subprocess.run([*RUSTIG, "npx", "wrangler", "r2", "object", "put", f"{BUCKET}/{pid}.pmtiles", "--file", pad, "--remote",
                            "--content-type", "application/octet-stream"], cwd=os.path.join(ROOT, "site"), capture_output=True, text=True)
        if r.returncode == 0:
            return
        time.sleep(30 * poging)
    raise RuntimeError(f"{pid}: upload mislukt: {r.stderr[-200:]}")


def verwerk(stand, bestand, land, zoom, build):
    """Een landbestand verdelen, uploaden en in de stand zetten."""
    delen = verdeel(bestand, land, zoom)
    nieuw = {}

    def een(cel):
        if cel is None:
            pid, pad, kad = f"{land}-z{zoom}", bestand, [round(v, 5) for v in kader(land)]
        else:
            pid = f"{land}-{cel[0]}-{cel[1]}-{cel[2]}-z{zoom}"
            b, e = cel_kader(*cel), 360 / 2 ** 18
            pad = os.path.join(UIT, f"{pid}.pmtiles")
            knip(bestand, pad, "--bbox=" + ",".join(f"{v:.7f}" for v in (b[0] + e, b[1] + e, b[2] - e, b[3] - e)), zoom)
            kad = snijd(b, kader(land))
        item = {"id": pid, "groep": "regio" if zoom == 15 else "land", "land": land, "bbox": kad, "maxzoom": zoom,
                "zak": zoom == 9, "bytes": os.path.getsize(pad), "build": build}
        upload(pid, pad)
        if cel is not None:
            os.remove(pad)
        nieuw[pid] = item

    with ThreadPoolExecutor(2) as pool:
        list(pool.map(een, [c for c, _ in delen]))
    with slot:
        # Oude stukken van dit land en niveau vallen weg.
        for k in [k for k, v in stand["pakketten"].items() if v["land"] == land and v["maxzoom"] == zoom]:
            del stand["pakketten"][k]
        stand["pakketten"].update(nieuw)
        if f"{land}-{zoom}" not in stand["klaar"]:
            stand["klaar"].append(f"{land}-{zoom}")
        bewaar(stand)
    print(f"{time.strftime('%H:%M')} {land} z{zoom}: {len(nieuw)} stuk(ken), {sum(i['bytes'] for i in nieuw.values()) / 1e6:.0f} MB", flush=True)


def landnamen():
    uit = {}
    for f in os.listdir(os.path.join(ROOT, "data", "landen")):
        with open(os.path.join(ROOT, "data", "landen", f), encoding="utf-8") as h:
            uit[f[:-5]] = json.load(h)["naam"]["nl"]
    return uit


def schrijf():
    """kaarten.json: de pakketten uit de stand naast die van kaartpakketten.py."""
    stand, namen = lees_stand(), landnamen()
    with open(OVERZICHT, encoding="utf-8") as f:
        kaarten = json.load(f)
    houd = [p for p in kaarten["pakketten"] if p.get("land") is None or p["land"] in KERN]
    nieuw = []
    for p in sorted(stand["pakketten"].values(), key=lambda p: (p["land"], p["maxzoom"], p["id"])):
        # Pas als alle stukken van een niveau binnen zijn: half een land is misleidend.
        if p["land"] in namen and f"{p['land']}-{p['maxzoom']}" in stand["klaar"]:
            nieuw.append({"id": p["id"], "naam": f"{namen[p['land']]}, {SOORT[p['maxzoom']]}", "omschrijving": OMS[p["maxzoom"]],
                          **{k: p[k] for k in ("groep", "land", "bbox", "maxzoom", "zak", "bytes", "build")}, "pad": f"/data/{p['id']}.pmtiles"})
    kaarten["pakketten"] = houd + nieuw
    kaarten["bijgewerkt"] = time.strftime("%Y-%m-%dT%H:%M:%S+00:00", time.gmtime())
    with open(OVERZICHT, "w", encoding="utf-8") as f:
        f.write('{"bijgewerkt":%s,"bron":%s,"pakketten":[\n' % (json.dumps(kaarten["bijgewerkt"]), json.dumps(kaarten["bron"], ensure_ascii=False)))
        f.write(",\n".join(json.dumps(p, ensure_ascii=False, separators=(",", ":")) for p in kaarten["pakketten"]))
        f.write("\n]}\n")
    print(f"kaarten.json: {len(kaarten['pakketten'])} pakketten, {sum(p['bytes'] for p in kaarten['pakketten']) / 1e9:.1f} GB, "
          f"{len({p.get('land') for p in kaarten['pakketten']}) - 1} landen")


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--stap", type=int, choices=(12, 15))
    ap.add_argument("--land", nargs="+")
    ap.add_argument("--schrijf", action="store_true")
    a = ap.parse_args()
    if a.schrijf:
        return schrijf()
    os.makedirs(UIT, exist_ok=True)
    stand = lees_stand()
    alle = [c for c in sorted([f[:-8] for f in os.listdir(GRENZEN)] + list(KADERS)) if c not in KERN]
    landen = [c.lower() for c in a.land] if a.land else alle
    build, url = recentste_build()
    fouten = []

    def land12(c):
        try:
            for zoom in (9, 12):
                if f"{c}-{zoom}" in stand["klaar"] and not a.land:
                    continue
                f = os.path.join(UIT, f"{c}-heel-z{zoom}.pmtiles")
                knip(url, f, gebied(c), zoom)
                verwerk(stand, f, c, zoom, build)
                os.remove(f)
        except Exception as e:  # een land dat mislukt, houdt de andere niet tegen
            fouten.append(c)
            print(f"FOUT {c}: {e}", flush=True)

    def land15(c):
        try:
            f = os.path.join(UIT, f"{c}-heel-z15.pmtiles")
            knip(url, f, gebied(c), 15, draden=12)
            verwerk(stand, f, c, 15, build)
            os.remove(f)
        except Exception as e:
            fouten.append(c)
            print(f"FOUT {c}: {e}", flush=True)

    if a.stap == 12:
        with ThreadPoolExecutor(3) as pool:
            list(pool.map(land12, landen))
    else:
        # Klein land eerst: de standaardkaart zegt hoe groot een land ongeveer is.
        maat = lambda c: sum(p["bytes"] for p in stand["pakketten"].values() if p["land"] == c and p["maxzoom"] == 12)
        # Twee landen tegelijk: het ene downloadt terwijl het andere uploadt.
        with ThreadPoolExecutor(2) as pool:
            list(pool.map(land15, sorted([c for c in landen if a.land or f"{c}-15" not in stand["klaar"]], key=maat)))
    print("Klaar." + (f" Mislukt: {' '.join(fouten)}" if fouten else ""), flush=True)
    return 1 if fouten else 0


if __name__ == "__main__":
    sys.exit(main())
