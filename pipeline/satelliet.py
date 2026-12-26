#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "rasterio>=1.4", "pillow>=11", "shapely>=2", "scipy"]
# ///
"""Satellietbeeld als offline pakket (PMTiles, webp) per land of regio.

Bron: het jaarmozaïek Sentinel-2 RGBNIR 2021 van ESA WorldCover (mediaan van alle wolkenvrije
opnamen van dat jaar, 10 m), CC BY 4.0, op AWS Open Data (bucket esa-worldcover-s2, zonder
account). Bestanden per 1 x 1 graad, ongeveer 0,5 GB elk. Licentie en keuze: docs/satelliet.md.

- be, nl, lu: tot zoom 13 met tegels van 512 pixels (6 m per pixel, het beeld zelf is 10 m).
- fr, de: per regio of deelstaat, tot zoom 12 (12 m per pixel).
Zoom 5 tot 9 komt uit de verkleinde versies in de bronbestanden.

Gebruik (vanuit de root van de repository):
  uv run pipeline/satelliet.py be nl lu
  uv run pipeline/satelliet.py fr de            # alle regio's; ongeveer 60 GB aan bronbestanden
  uv run pipeline/satelliet.py de-hessen        # één regio
  uv run pipeline/satelliet.py --lijst          # alle pakketten
  uv run pipeline/satelliet.py fr --opruimen    # bronbestanden wissen zodra geen regio ze nog nodig heeft
Resultaat: pipeline/out/raster/<id>.pmtiles, een regel in site/public/data/kaarten.json en de
lijst met sleutels voor R2 in pipeline/out/raster/r2-sleutels.txt. Draai daarna
python3 pipeline/catalogus.py. Dit script uploadt niets.
"""
import argparse
import io
import os
import time
from concurrent.futures import ProcessPoolExecutor, as_completed

import numpy as np
import rasterio
from PIL import Image
from rasterio.enums import Resampling
from rasterio.transform import from_origin
from rasterio.warp import reproject

import rasterpakket as rp
from regiolijst import PAKKETTEN

JAAR = "2021"
BASIS = f"https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/{JAAR}"
MAP = os.path.join(rp.BRON, "worldcover-s2")
KLEIN = os.path.join(rp.BRON, "worldcover-s2-klein")
RES = 1 / 12000
MINZOOM = 5
KWALITEIT = 84
ZEE = (28, 48, 58)  # open zee zonder opname: egale kleur, zodat er geen rafelrand ontstaat
BRONTEKST = f"© ESA WorldCover {JAAR}, bevat gewijzigde Copernicus Sentinel-gegevens ({JAAR}), CC BY 4.0"


def naam(lat, lon):
    return f"ESA_WorldCover_10m_{JAAR}_v200_{'N' if lat >= 0 else 'S'}{abs(lat):02d}{'E' if lon >= 0 else 'W'}{abs(lon):03d}_S2RGBNIR.tif"


def url(lat, lon):
    return f"{BASIS}/{'N' if lat >= 0 else 'S'}{abs(lat):02d}/{naam(lat, lon)}"


def graden(tegels):
    """De vakken van 1 x 1 graad onder een lijst kaarttegels."""
    uit = set()
    for t in tegels:
        w, s, e, n = rp.tegel_lonlat(*t)
        marge = 0.01
        for lat in range(int(np.floor(s - marge)), int(np.floor(n + marge)) + 1):
            for lon in range(int(np.floor(w - marge)), int(np.floor(e + marge)) + 1):
                uit.add((lat, lon))
    return sorted(uit)


def volledig(plek):
    return rp.haal(url(*plek), os.path.join(MAP, naam(*plek)))


def klein(plek):
    """Verkleinde versie (1/8) van een vak, uit het volledige bestand of rechtstreeks van de server."""
    doel = os.path.join(KLEIN, naam(*plek))
    leeg = doel + ".leeg"
    if os.path.exists(doel):
        return doel
    if os.path.exists(leeg):
        return None
    os.makedirs(KLEIN, exist_ok=True)
    lokaal = os.path.join(MAP, naam(*plek))
    pad = lokaal if os.path.exists(lokaal) else "/vsicurl/" + url(*plek)
    for poging in range(5):
        try:
            with rasterio.Env(**rp.GDAL_OPTIES), rasterio.open(pad) as d:
                a = d.read([1, 2, 3], out_shape=(3, 1500, 1500), resampling=Resampling.nearest)
                prof = {"driver": "GTiff", "width": 1500, "height": 1500, "count": 3, "dtype": "uint16", "nodata": 0,
                        "crs": d.crs, "transform": from_origin(plek[1], plek[0] + 1, 1 / 1500, 1 / 1500), "compress": "deflate", "tiled": True}
            with rasterio.open(doel + ".deel", "w", **prof) as u:
                u.write(a)
            os.replace(doel + ".deel", doel)
            return doel
        except rasterio.errors.RasterioIOError as e:
            if "404" in str(e) or "does not exist" in str(e) or "403" in str(e):
                open(leeg, "w").close()  # open zee: geen bestand
                return None
            time.sleep(3 * (poging + 1))
    raise SystemExit(f"verkleinde versie mislukt: {plek}")


# ---------------------------------------------------------------- beeld

def kleur(a):
    """Reflectie (0..10000) naar schermkleur: gamma en wat meer verzadiging, voor heel Europa gelijk."""
    x = np.clip(a / 3700.0, 0, 1) ** (1 / 1.65)
    grijs = x.mean(axis=0)
    return np.clip(grijs + (x - grijs) * 1.25, 0, 1)


def webp(rgb, geldig):
    beeld = (rgb * 255 + 0.5).astype(np.uint8).transpose(1, 2, 0)
    beeld[~geldig] = ZEE
    im = Image.fromarray(beeld)
    buf = io.BytesIO()
    im.save(buf, "WEBP", quality=KWALITEIT, method=5)
    return buf.getvalue()


def halveer(rgb, geldig):
    """Tegels van een lager zoomniveau: gemiddelde van 2 x 2 geldige pixels."""
    g = geldig.astype(np.float32)
    som = lambda a: a[..., 0::2, 0::2] + a[..., 1::2, 0::2] + a[..., 0::2, 1::2] + a[..., 1::2, 1::2]
    n = som(g)
    return som(rgb * g) / np.maximum(n, 1), n >= 2


def lees_vlak(mozaiek, z, x, y, tegels):
    transform, maat = rp.vlak(z, x, y, tegels)
    a = np.zeros((3, maat, maat), dtype=np.float32)
    with rasterio.open(mozaiek) as d:
        reproject(rasterio.band(d, [1, 2, 3]), a, src_nodata=0, dst_nodata=0, dst_transform=transform,
                  dst_crs="EPSG:3857", resampling=Resampling.cubic, warp_mem_limit=512)
    geldig = (a > 0).all(axis=0)
    return kleur(a).astype(np.float32), geldig


def blok(werk):
    """Eén blok van 8 x 8 tegels op het hoogste zoomniveau, met de niveaus eronder tot één tegel."""
    mozaiek, maxz, (zb, bx, by), gewenst = werk
    n = 2 ** (maxz - zb)
    rgb, geldig = lees_vlak(mozaiek, maxz, bx * n, by * n, n)
    uit = []
    for z in range(maxz, zb - 1, -1):
        n = 2 ** (z - zb)
        for dy in range(n):
            for dx in range(n):
                t = (z, bx * n + dx, by * n + dy)
                vak = np.s_[dy * rp.TEGEL:(dy + 1) * rp.TEGEL, dx * rp.TEGEL:(dx + 1) * rp.TEGEL]
                if t in gewenst:
                    uit.append((*t, webp(rgb[(slice(None), *vak)], geldig[vak])))
        if z > zb:
            rgb, geldig = halveer(rgb, geldig)
    return uit


def los(werk):
    mozaiek, t = werk
    rgb, geldig = lees_vlak(mozaiek, *t, 1)
    return [(*t, webp(rgb, geldig))]


def maak(p, draden, processen):
    begin = time.time()
    maxz, zb = p["zoom_satelliet"], p["zoom_satelliet"] - 3
    pid = f"{p['id']}-satelliet"
    vorm = rp.gebied(p["grens"])
    blokken = rp.tegels_in(vorm, zb)
    vakken = graden(blokken)
    laag = [t for z in range(MINZOOM, zb) for t in rp.tegels_in(vorm, z)]
    print(f"  {pid}: {len(vakken)} bronbestanden, {len(blokken)} blokken", flush=True)
    bestanden = [b for b in rp.parallel(volledig, vakken, draden) if b]
    kleintjes = [b for b in rp.parallel(klein, graden(laag), draden) if b]
    os.makedirs(rp.UIT, exist_ok=True)
    groot = rp.vrt(bestanden, os.path.join(rp.UIT, pid + ".vrt"), (RES, RES), (1, 2, 3), 0)
    overzicht = rp.vrt(kleintjes, os.path.join(rp.UIT, pid + "-klein.vrt"), (1 / 1500, 1 / 1500), (1, 2, 3), 0)

    pakket = rp.Pakket(pid, "webp", {"attribution": BRONTEKST, "description": f"Sentinel-2-jaarmozaïek {JAAR}"})
    gewenst = {t for z in range(zb, maxz + 1) for t in rp.tegels_in(vorm, z)}
    with ProcessPoolExecutor(processen) as pool:
        taken = [pool.submit(los, (overzicht, t)) for t in laag]
        for b in blokken:
            f = 2 ** 3
            eigen = {t for t in gewenst if t[1] >> (t[0] - zb) == b[1] and t[2] >> (t[0] - zb) == b[2]}
            taken.append(pool.submit(blok, (groot, maxz, b, eigen)))
        for i, taak in enumerate(as_completed(taken), 1):
            for z, x, y, data in taak.result():
                pakket.zet(z, x, y, data)
            if i % 25 == 0:
                print(f"    {i}/{len(taken)} ({time.time() - begin:.0f} s)", flush=True)
    bbox = rp.afronden(vorm)
    grootte = pakket.klaar(bbox)
    for v in (groot, overzicht):
        os.remove(v)
    print(f"  {pid}: {grootte / 1e6:.0f} MB ({time.time() - begin:.0f} s)", flush=True)
    return {"id": pid, "naam": f"{p['naam']}, satelliet", "omschrijving": "Satellietbeeld, 10 m per beeldpunt",
            "groep": "satelliet", "land": p["land"], "bbox": bbox, "maxzoom": maxz, "zak": False, "bytes": grootte,
            "pad": f"/data/{pid}.pmtiles", "r2": f"{pid}.pmtiles", "sha256": rp.sha256(pakket.pad),
            "build": f"{JAAR}", "bron": BRONTEKST}


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("wat", nargs="*", help="landen (be nl lu fr de) of pakketten (de-hessen)")
    ap.add_argument("--lijst", action="store_true")
    ap.add_argument("--draden", type=int, default=6, help="downloads tegelijk")
    ap.add_argument("--processen", type=int, default=4)
    ap.add_argument("--opruimen", action="store_true", help="bronbestanden wissen die geen later pakket in deze reeks nodig heeft")
    ap.add_argument("--hergebruik", action="store_true", help="pakketten die al in pipeline/out/raster staan overslaan")
    args = ap.parse_args()
    gekozen = [p for p in PAKKETTEN if p["land"] in args.wat or p["id"] in args.wat]
    if args.lijst or not gekozen:
        for p in PAKKETTEN:
            print(f"{p['id']:28} zoom {p['zoom_satelliet']}  {p['naam']}")
        return
    if args.hergebruik:
        gekozen = [p for p in gekozen if not os.path.exists(os.path.join(rp.UIT, f"{p['id']}-satelliet.pmtiles"))]
    nodig = {p["id"]: {naam(*v) for v in graden(rp.tegels_in(rp.gebied(p["grens"]), p["zoom_satelliet"] - 3))} for p in gekozen}
    for i, p in enumerate(gekozen):
        rp.registreer([maak(p, args.draden, args.processen)])
        if args.opruimen:
            later = set().union(*(nodig[q["id"]] for q in gekozen[i + 1:]))
            for bestand in nodig[p["id"]] - later:
                pad = os.path.join(MAP, bestand)
                if os.path.exists(pad):
                    os.remove(pad)


if __name__ == "__main__":
    main()
