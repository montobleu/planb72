#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "rasterio>=1.4", "pillow>=11", "shapely>=2", "scipy"]
# ///
"""Hoogtegegevens als offline pakket (PMTiles, terrarium in verliesvrije webp) per land of regio.

Voor reliëfschaduw, hoogtelijnen en "hoogte op dit punt". Bronnen (licenties: docs/satelliet.md):
- Copernicus DEM GLO-30 (AWS Open Data): heel Europa, 30 m. Een oppervlaktemodel: in bos en
  stad ligt het hoger dan de grond.
- Waar een open terreinmodel uit laserscanning bestaat, gaat dat voor (de grond zelf):
  Nederland AHN (PDOK, CC0), Vlaanderen DHMV II (Digitaal Vlaanderen, gratis hergebruik),
  Luxemburg Lidar 2024 (CC0). We lezen de verkleinde versies in de bronbestanden (8 tot 10 m),
  niet de volledige bestanden van honderden GB.
De overgang tussen terreinmodel en GLO-30 verloopt over ongeveer 400 m.

Hoogtes in meter boven zeeniveau (NAP; TAW wordt met 2,33 m verlaagd, GLO-30 is EGM2008 en
wijkt daar hoogstens enkele decimeters van af). Opgeslagen per 0,2 m tot 60 m hoogte (onder
zoom 12 per 0,5 m), daarboven per 0,5 m, en boven 200 m per meter.

Gebruik (vanuit de root van de repository):
  uv run pipeline/hoogte.py be nl lu
  uv run pipeline/hoogte.py fr de
  uv run pipeline/hoogte.py --lijst
Resultaat: pipeline/out/raster/<id>-hoogte.pmtiles, een regel in site/public/data/kaarten.json
en de sleutels voor R2 in pipeline/out/raster/r2-sleutels.txt. Draai daarna
python3 pipeline/catalogus.py. Dit script uploadt niets.
"""
import argparse
import io
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ProcessPoolExecutor, as_completed

import numpy as np
import rasterio
from PIL import Image
from rasterio.enums import Resampling
from rasterio.transform import from_origin
from rasterio.warp import reproject
from scipy.ndimage import binary_dilation, distance_transform_edt

import rasterpakket as rp
from regiolijst import PAKKETTEN

GLO = "https://copernicus-dem-30m.s3.amazonaws.com"
GLOMAP = os.path.join(rp.BRON, "glo30")
KLEIN = os.path.join(rp.BRON, "glo30-klein")
AHN = "https://service.pdok.nl/rws/actueel-hoogtebestand-nederland/atom/downloads/dtm_05m"
VLAANDEREN = "https://geo.api.vlaanderen.be/DHMV/wcs"
LUXEMBURG = ("https://download.data.public.lu/resources/bd-l-lidar2024-releve-3d-du-territoire-luxembourgeois/"
             "20241223-093912/MNT_Lidar2024.tif")
TAW_NAAR_NAP = -2.33
LEEG = -9999.0
MINZOOM = 5
OVERGANG = 400  # meter
BRON_COP = ("Hoogte: gemaakt met Copernicus WorldDEM-30 © DLR e.V. 2010-2014 en © Airbus Defence and Space GmbH 2014-2018, "
            "geleverd onder COPERNICUS door de Europese Unie en ESA; alle rechten voorbehouden")
BRON_EXTRA = {
    "be": "Vlaanderen: Digitaal Hoogtemodel Vlaanderen II, bron: Digitaal Vlaanderen",
    "nl": "Nederland: AHN (CC0)",
    "lu": "Luxemburg: Lidar 2024, ACT (CC0)",
}


# ---------------------------------------------------------------- bronnen ophalen

def schrijf(doel, a, transform, crs):
    os.makedirs(os.path.dirname(doel), exist_ok=True)
    with rasterio.open(doel + ".deel", "w", driver="GTiff", width=a.shape[1], height=a.shape[0], count=1, dtype="float32",
                       nodata=LEEG, crs=crs, transform=transform, compress="deflate", predictor=3, tiled=True) as u:
        u.write(a.astype(np.float32), 1)
    os.replace(doel + ".deel", doel)
    return doel


def herhaal(functie, wat, pogingen=6):
    for poging in range(pogingen):
        try:
            return functie()
        except (rasterio.errors.RasterioError, OSError) as e:
            fout = e
            time.sleep(4 * (poging + 1))
    raise SystemExit(f"mislukt: {wat}: {fout}")


def glo_naam(lat, lon):
    return f"Copernicus_DSM_COG_10_{'N' if lat >= 0 else 'S'}{abs(lat):02d}_00_{'E' if lon >= 0 else 'W'}{abs(lon):03d}_00_DEM"


def glo(plek):
    n = glo_naam(*plek)
    doel = os.path.join(GLOMAP, n + ".tif")
    leeg = os.path.join(GLOMAP, n + ".leeg")
    if os.path.exists(leeg):
        return None
    if rp.haal(f"{GLO}/{n}/{n}.tif", doel):
        return doel
    open(leeg, "w").close()  # open zee
    return None


def glo_klein(plek):
    """Overzicht (ongeveer 250 m) voor de lage zoomniveaus."""
    doel = os.path.join(KLEIN, glo_naam(*plek) + ".tif")
    if os.path.exists(doel):
        return doel
    pad = glo(plek)
    if not pad:
        return None
    with rasterio.open(pad) as d:
        a = d.read(1, out_shape=(450, 450), resampling=Resampling.average)
        b = d.bounds
        return schrijf(doel, a, from_origin(b.left, b.top, (b.right - b.left) / 450, (b.top - b.bottom) / 450), d.crs)


def decimeer(url, doel, stap, venster=None, crs=None):
    """Een verkleinde versie uit een COG lezen (alleen de overzichten worden opgehaald)."""
    if os.path.exists(doel):
        return doel

    def werk():
        with rasterio.Env(**rp.GDAL_OPTIES), rasterio.open("/vsicurl/" + url) as d:
            v = venster or rasterio.windows.Window(0, 0, d.width, d.height)
            vorm = (max(1, int(v.height // stap)), max(1, int(v.width // stap)))
            a = d.read(1, window=v, out_shape=vorm, resampling=Resampling.nearest).astype(np.float32)
            a[~np.isfinite(a) | (a == d.nodata) | (a < -50) | (a > 1500)] = LEEG
            t = d.window_transform(v) * d.transform.scale(v.width / vorm[1], v.height / vorm[0])
            return a, t, d.crs or crs
    a, t, c = herhaal(werk, url)
    return schrijf(doel, a, t, c)


def nederland(draden):
    index = rp.haal(f"{AHN}/kaartbladindex.json", os.path.join(rp.BRON, "ahn", "kaartbladindex.json"))
    with open(index, encoding="utf-8") as f:
        namen = [f["properties"]["name"] for f in json.load(f)["features"]]
    lijst = []
    for i, pad in enumerate(rp.parallel(lambda n: decimeer(f"{AHN}/{n}", os.path.join(rp.BRON, "ahn", n), 16), namen, draden), 1):
        lijst.append(pad)
        if i % 200 == 0:
            print(f"    AHN {i}/{len(namen)}", flush=True)
    return rp.vrt(lijst, os.path.join(rp.BRON, "ahn.vrt"), (8.0, 8.0), nodata=LEEG)


def vlaanderen(draden):
    """DHMV II, terreinmodel 1 m, in stukken van 10 x 10 km op 10 m opgevraagd bij de WCS (overdrachtdienst)."""
    stukken = [(x, y) for x in range(20000, 260000, 10000) for y in range(150000, 250000, 10000)]

    def stuk(plek):
        x, y = plek
        doel = os.path.join(rp.BRON, "dhmv2", f"{x}_{y}.tif")
        if os.path.exists(doel):
            return doel
        q = urllib.parse.urlencode({"service": "WCS", "version": "1.0.0", "request": "GetCoverage", "coverage": "DHMVII_DTM_1m",
                                    "format": "GeoTIFF", "crs": "EPSG:31370", "bbox": f"{x},{y},{x + 10000},{y + 10000}",
                                    "width": 1000, "height": 1000})
        ruw = doel + ".ruw"
        os.makedirs(os.path.dirname(doel), exist_ok=True)

        def werk():
            with urllib.request.urlopen(urllib.request.Request(f"{VLAANDEREN}?{q}", headers=rp.AGENT), timeout=180) as r, open(ruw, "wb") as f:
                f.write(r.read())
            with rasterio.open(ruw) as d:
                return d.read(1), d.transform
        a, t = herhaal(werk, f"DHMV II {x},{y}", 8)
        a = np.where((a < -50) | (a > 400) | ~np.isfinite(a), LEEG, a)
        # Buiten Vlaanderen geeft de dienst 0 in plaats van leeg: een groot, exact vlak op 0,00 telt niet.
        a = np.where(a == 0, LEEG, a)
        a = np.where(a > LEEG, a + TAW_NAAR_NAP, LEEG)
        schrijf(doel, a, t, "EPSG:31370")
        os.remove(ruw)
        return doel
    lijst = list(rp.parallel(stuk, stukken, min(draden, 3)))
    return rp.vrt(lijst, os.path.join(rp.BRON, "dhmv2.vrt"), (10.0, 10.0), nodata=LEEG)


def luxemburg(_draden):
    pad = decimeer(LUXEMBURG, os.path.join(rp.BRON, "lu", "mnt-8m.tif"), 16, crs="EPSG:2169")
    return rp.vrt([pad], os.path.join(rp.BRON, "lu.vrt"), (8.0, 8.0), nodata=LEEG)


TERREIN = {"nl": nederland, "be": vlaanderen, "lu": luxemburg}


# ---------------------------------------------------------------- tegels

def terrarium(h, z):
    """Hoogte naar terrarium-kleuren: h = R * 256 + G + B / 256 - 32768."""
    stap = np.where(h < 60, 0.2 if z >= 12 else 0.5, np.where(h < 200, 0.5, 1.0))
    v = np.round(h / stap) * stap + 32768
    heel = np.floor(v)
    rgb = np.dstack([heel // 256, heel % 256, np.minimum(255, np.round((v - heel) * 256))]).astype(np.uint8)
    buf = io.BytesIO()
    Image.fromarray(rgb).save(buf, "WEBP", lossless=True, quality=60, method=5)
    return buf.getvalue()


def lees(vrt, transform, maat, manier):
    a = np.full((maat, maat), LEEG, dtype=np.float32)
    with rasterio.open(vrt) as d:
        reproject(rasterio.band(d, 1), a, src_nodata=LEEG, dst_nodata=LEEG, dst_transform=transform, dst_crs="EPSG:3857",
                  resampling=manier, warp_mem_limit=512)
    return a


def hoogtevlak(glo_vrt, terreinen, z, x, y, n):
    """Hoogte in een blok van n x n tegels: terreinmodel waar het er is, anders GLO-30, met zachte overgang."""
    marge = 48
    transform, maat = rp.vlak(z, x, y, n, marge)
    a = lees(glo_vrt, transform, maat, Resampling.cubic if z >= 11 else Resampling.average)
    a[a <= LEEG + 1] = 0  # open zee
    glo_hoogte = a
    grond = rp.resolutie(z) * 0.64
    for t in terreinen:
        b = lees(t, transform, maat, Resampling.average)
        aanwezig = b > LEEG + 1
        # Foute pieken en putten in de bron (bij Gent staat een vlek op 230 m): de grond kan niet ver boven
        # het oppervlaktemodel liggen, en er niet verder onder dan een hoge toren hoog is.
        fout = aanwezig & ((b > glo_hoogte + 20) | (b < glo_hoogte - 60) | (b < -12))
        if fout.any():
            fout = binary_dilation(fout, iterations=2)
        geldig = aanwezig & ~fout
        if not geldig.any():
            continue
        # Kleine gaten (water, gebouwen) in het terreinmodel: het dichtstbijzijnde gemeten punt, geen dak of boomkruin.
        afstand, plek = distance_transform_edt(~geldig, return_indices=True)
        gat = ~geldig & (afstand * grond < 250)
        vol = np.where(gat, b[tuple(plek)], b)
        ruim = geldig | gat
        gewicht = np.where(ruim, np.clip(distance_transform_edt(ruim) * grond / OVERGANG, 0, 1), 0)
        a = np.where(ruim, vol * gewicht + a * (1 - gewicht), a)
    return a[marge:-marge, marge:-marge]


def blok(werk):
    glo_vrt, terreinen, maxz, (zb, bx, by), gewenst = werk
    n = 2 ** (maxz - zb)
    a = hoogtevlak(glo_vrt, terreinen, maxz, bx * n, by * n, n)
    uit = []
    for z in range(maxz, zb - 1, -1):
        n = 2 ** (z - zb)
        for dy in range(n):
            for dx in range(n):
                t = (z, bx * n + dx, by * n + dy)
                if t in gewenst:
                    uit.append((*t, terrarium(a[dy * rp.TEGEL:(dy + 1) * rp.TEGEL, dx * rp.TEGEL:(dx + 1) * rp.TEGEL], z)))
        if z > zb:
            a = (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4
    return uit


def los(werk):
    glo_vrt, t = werk
    return [(*t, terrarium(hoogtevlak(glo_vrt, [], *t, 1), t[0]))]


def graden(tegels):
    uit = set()
    for t in tegels:
        w, s, e, n = rp.tegel_lonlat(*t)
        for lat in range(int(np.floor(s - 0.1)), int(np.floor(n + 0.1)) + 1):
            for lon in range(int(np.floor(w - 0.1)), int(np.floor(e + 0.1)) + 1):
                uit.add((lat, lon))
    return sorted(uit)


def maak(p, terreinen, draden, processen):
    begin = time.time()
    maxz, zb = p["zoom_hoogte"], p["zoom_hoogte"] - 2
    pid = f"{p['id']}-hoogte"
    vorm = rp.gebied(p["grens"])
    blokken = rp.tegels_in(vorm, zb)
    laag = [t for z in range(MINZOOM, zb) for t in rp.tegels_in(vorm, z)]
    os.makedirs(rp.UIT, exist_ok=True)
    fijn = [b for b in rp.parallel(glo, graden(blokken), draden) if b]
    grof = [b for b in rp.parallel(glo_klein, graden(laag), draden) if b]
    glo_vrt = rp.vrt(fijn, os.path.join(rp.UIT, pid + ".vrt"), (1 / 3600, 1 / 3600), nodata=LEEG)
    klein_vrt = rp.vrt(grof, os.path.join(rp.UIT, pid + "-klein.vrt"), (1 / 450, 1 / 450), nodata=LEEG)
    print(f"  {pid}: {len(fijn)} bronbestanden, {len(blokken)} blokken", flush=True)

    # Alleen de terreinmodellen die het pakket kunnen raken: ook over de grens, voor gelijke tegels.
    bron = "; ".join([BRON_COP] + [BRON_EXTRA[c] for c in terreinen])
    pakket = rp.Pakket(pid, "webp", {"attribution": bron, "encoding": "terrarium"})
    gewenst = {t for z in range(zb, maxz + 1) for t in rp.tegels_in(vorm, z)}
    with ProcessPoolExecutor(processen) as pool:
        taken = [pool.submit(los, (klein_vrt, t)) for t in laag]
        for b in blokken:
            eigen = {t for t in gewenst if t[1] >> (t[0] - zb) == b[1] and t[2] >> (t[0] - zb) == b[2]}
            taken.append(pool.submit(blok, (glo_vrt, list(terreinen.values()), maxz, b, eigen)))
        for taak in as_completed(taken):
            for z, x, y, data in taak.result():
                pakket.zet(z, x, y, data)
    bbox = rp.afronden(vorm)
    grootte = pakket.klaar(bbox)
    for v in (glo_vrt, klein_vrt):
        os.remove(v)
    print(f"  {pid}: {grootte / 1e6:.0f} MB ({time.time() - begin:.0f} s)", flush=True)
    return {"id": pid, "naam": f"{p['naam']}, hoogte", "omschrijving": "Reliëf, hoogtelijnen en hoogte op een punt",
            "groep": "hoogte", "land": p["land"], "bbox": bbox, "maxzoom": maxz, "zak": False, "bytes": grootte,
            "pad": f"/data/{pid}.pmtiles", "r2": f"{pid}.pmtiles", "sha256": rp.sha256(pakket.pad),
            "build": time.strftime("%Y%m%d"), "bron": bron}


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("wat", nargs="*", help="landen (be nl lu fr de) of pakketten (de-hessen)")
    ap.add_argument("--lijst", action="store_true")
    ap.add_argument("--draden", type=int, default=4)
    ap.add_argument("--processen", type=int, default=3)
    args = ap.parse_args()
    gekozen = [p for p in PAKKETTEN if p["land"] in args.wat or p["id"] in args.wat]
    if args.lijst or not gekozen:
        for p in PAKKETTEN:
            print(f"{p['id']:28} zoom {p['zoom_hoogte']}  {p['naam']}")
        return
    # Alle terreinmodellen altijd meenemen (een tegel aan de grens is dan in elk pakket gelijk).
    terreinen = {}
    for code, functie in TERREIN.items():
        print(f"  terreinmodel {code}", flush=True)
        terreinen[code] = functie(args.draden)
    for p in gekozen:
        vorm = rp.gebied(p["grens"]).buffer(0.3)
        raakt = {c: v for c, v in terreinen.items() if vorm.intersects(rp.gebied(rp.GEOFABRIK[c]))}
        rp.registreer([maak(p, raakt, args.draden, args.processen)])


if __name__ == "__main__":
    main()
