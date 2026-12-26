"""Gedeelde onderdelen voor de rasterpakketten (satelliet.py en hoogte.py).

- Web-Mercator-tegels van 512 pixels, geschreven als MBTiles en omgezet naar PMTiles met de
  opdracht `pmtiles` (brew install pmtiles).
- Welke tegels bij een land of regio horen: elke tegel die het gebied raakt (grenzen van
  Geofabrik, .poly). Elke tegel is volledig gevuld, ook over de grens, zodat pakketten van
  buurlanden dezelfde tegels hebben en de kaart er gewoon één van kan nemen.
- Downloaden met hervatten, en een mozaïek (VRT) over losse GeoTIFF's zonder ze samen te voegen.

Anders dan de rest van de pijplijn zijn hier numpy, rasterio, pillow, shapely en scipy nodig.
De scripts vermelden ze bovenaan (PEP 723); `uv run pipeline/satelliet.py ...` haalt ze zelf op.
"""
import fcntl
import json
import math
import os
import sqlite3
import subprocess
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import rasterio
from rasterio.transform import Affine
from shapely.geometry import MultiPolygon, Polygon, box
from shapely.ops import unary_union
from shapely.prepared import prep

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Grote tussenbestanden mogen ook elders staan (PLANB72_RASTER_BRON), bv. op een externe schijf.
BRON = os.environ.get("PLANB72_RASTER_BRON", os.path.join(ROOT, "pipeline", "out", "raster-bron"))
UIT = os.path.join(ROOT, "pipeline", "out", "raster")
DATA = os.path.join(ROOT, "site", "public", "data")
KAARTEN = os.path.join(DATA, "kaarten.json")
AGENT = {"User-Agent": "PlanB72-build/0.1 (+https://planb72.org)"}
BUCKET = "planb72-pakketten"
WRANGLER_LIMIET = 300 * 1024 * 1024

TEGEL = 512
STRAAL = 6378137.0
HALF = math.pi * STRAAL
GDAL_OPTIES = {
    "GDAL_DISABLE_READDIR_ON_OPEN": "EMPTY_DIR",
    "GDAL_HTTP_MULTIRANGE": "YES",
    "GDAL_HTTP_MERGE_CONSECUTIVE_RANGES": "YES",
    "GDAL_HTTP_MAX_RETRY": "6",
    "GDAL_HTTP_RETRY_DELAY": "3",
    "GDAL_HTTP_USERAGENT": AGENT["User-Agent"],
    "CPL_VSIL_CURL_ALLOWED_EXTENSIONS": ".tif",
}

LANDNAAM = {"be": "België", "nl": "Nederland", "lu": "Luxemburg", "fr": "Frankrijk", "de": "Duitsland"}
GEOFABRIK = {"be": "europe/belgium", "nl": "europe/netherlands", "lu": "europe/luxembourg",
             "fr": "europe/france", "de": "europe/germany"}


# ---------------------------------------------------------------- tegels

def resolutie(z):
    return 2 * HALF / (TEGEL * 2 ** z)


def tegel_bbox(z, x, y):
    """Grenzen in EPSG:3857: west, zuid, oost, noord."""
    b = 2 * HALF / 2 ** z
    return (-HALF + x * b, HALF - (y + 1) * b, -HALF + (x + 1) * b, HALF - y * b)


def lonlat(mx, my):
    return math.degrees(mx / STRAAL), math.degrees(2 * math.atan(math.exp(my / STRAAL)) - math.pi / 2)


def mercator(lon, lat):
    return STRAAL * math.radians(lon), STRAAL * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))


def tegel_lonlat(z, x, y):
    w, s, e, n = tegel_bbox(z, x, y)
    (lw, ls), (le, ln) = lonlat(w, s), lonlat(e, n)
    return lw, ls, le, ln


def tegels_in(gebied, z):
    """Alle tegels op zoom z die het gebied (lon/lat) raken."""
    w, s, e, n = gebied.bounds
    x0, y1 = _tegel(w, s, z)
    x1, y0 = _tegel(e, n, z)
    p = prep(gebied)
    return [(z, x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1) if p.intersects(box(*tegel_lonlat(z, x, y)))]


def _tegel(lon, lat, z):
    mx, my = mercator(lon, lat)
    n = 2 ** z
    return min(n - 1, max(0, int((mx + HALF) / (2 * HALF) * n))), min(n - 1, max(0, int((HALF - my) / (2 * HALF) * n)))


# ---------------------------------------------------------------- gebieden

def haal(url, doel, pogingen=6):
    """Download met hervatten; bestaat het doel al, dan gebeurt er niets."""
    if os.path.exists(doel) and os.path.getsize(doel) > 0:
        return doel
    os.makedirs(os.path.dirname(doel), exist_ok=True)
    deel = doel + ".deel"
    for poging in range(pogingen):
        begin = os.path.getsize(deel) if os.path.exists(deel) else 0
        try:
            kop = dict(AGENT, **({"Range": f"bytes={begin}-"} if begin else {}))
            with urllib.request.urlopen(urllib.request.Request(url, headers=kop), timeout=120) as r:
                if r.status != 206:
                    begin = 0
                totaal = begin + int(r.headers.get("Content-Length") or 0)
                with open(deel, "ab" if begin else "wb") as f:
                    while stuk := r.read(1 << 20):
                        f.write(stuk)
            if totaal and os.path.getsize(deel) != totaal:
                raise OSError("onvolledig")
            os.replace(deel, doel)
            return doel
        except urllib.error.HTTPError as e:
            if e.code in (403, 404):
                return None  # geen tegel (open zee)
            if e.code == 416:
                os.remove(deel)
        except OSError:
            pass
        time.sleep(3 * (poging + 1))
    raise SystemExit(f"download mislukt: {url}")


def _lees_poly(pad):
    """Geofabrik .poly (Osmosis): ringen, met ! voor een gat."""
    delen, gaten, ring, gat = [], [], None, False
    for regel in open(pad, encoding="utf-8").read().splitlines()[1:]:
        kaal = regel.strip()
        if kaal == "END":
            if ring:
                (gaten if gat else delen).append(Polygon(ring).buffer(0))
            ring = None
        elif ring is None:
            ring, gat = [], kaal.startswith("!")
        else:
            ring.append(tuple(map(float, kaal.split()[:2])))
    vorm = unary_union(delen)
    return vorm.difference(unary_union(gaten)) if gaten else vorm


def gebied(pad):
    """Grens van een land of regio, bv. 'europe/belgium' of 'europe/germany/hessen'."""
    doel = os.path.join(BRON, "grenzen", pad.replace("/", "_") + ".poly")
    if not haal(f"https://download.geofabrik.de/{pad}.poly", doel):
        raise SystemExit(f"geen grens gevonden voor {pad}")
    vorm = _lees_poly(doel)
    land = os.path.basename(pad)
    # Het Franse extract van Geofabrik loopt ver de zee in; de bbox van het land is genoeg.
    if land in ("france",):
        vorm = vorm.intersection(box(-5.6, 41.2, 9.8, 51.3))
    return vorm if isinstance(vorm, MultiPolygon) else MultiPolygon([vorm])


# ---------------------------------------------------------------- mozaïek

GDALTYPE = {"uint16": "UInt16", "float32": "Float32", "uint8": "Byte", "int16": "Int16", "float64": "Float64"}


def vrt(bestanden, doel, res, banden=(1,), nodata=None, resampling="bilinear"):
    """Een virtueel mozaïek over GeoTIFF's in hetzelfde coördinatenstelsel; `res` = (dx, dy)."""
    info = []
    for b in bestanden:
        with rasterio.open(b) as d:
            info.append((b, d.width, d.height, d.bounds, d.nodata, d.dtypes[0], d.crs.to_wkt()))
    w = min(i[3].left for i in info)
    n = max(i[3].top for i in info)
    e = max(i[3].right for i in info)
    s = min(i[3].bottom for i in info)
    dx, dy = res
    breed, hoog = round((e - w) / dx), round((n - s) / dy)
    leeg = nodata if nodata is not None else info[0][4]
    uit = [f'<VRTDataset rasterXSize="{breed}" rasterYSize="{hoog}">', f"<SRS>{_xml(info[0][6])}</SRS>",
           f"<GeoTransform>{w!r},{dx!r},0,{n!r},0,{-dy!r}</GeoTransform>"]
    for i, band in enumerate(banden, 1):
        uit.append(f'<VRTRasterBand dataType="{GDALTYPE[info[0][5]]}" band="{i}">')
        if leeg is not None:
            uit.append(f"<NoDataValue>{leeg!r}</NoDataValue>")
        for pad, bb, hh, g, nd, _, _ in info:
            zelfde = abs((g.right - g.left) / bb - dx) < dx * 1e-3 and abs((g.top - g.bottom) / hh - dy) < dy * 1e-3
            uit.append(
                f'<ComplexSource{"" if zelfde else f" resampling={chr(34)}{resampling}{chr(34)}"}><SourceFilename relativeToVRT="0">{_xml(pad)}</SourceFilename>'
                f'<SourceBand>{band}</SourceBand><SrcRect xOff="0" yOff="0" xSize="{bb}" ySize="{hh}"/>'
                f'<DstRect xOff="{(g.left - w) / dx!r}" yOff="{(n - g.top) / dy!r}" xSize="{(g.right - g.left) / dx!r}" ySize="{(g.top - g.bottom) / dy!r}"/>'
                + (f"<NODATA>{nd!r}</NODATA>" if nd is not None else "") + "</ComplexSource>")
        uit.append("</VRTRasterBand>")
    uit.append("</VRTDataset>")
    with open(doel, "w", encoding="utf-8") as f:
        f.write("\n".join(uit))
    return doel


def _xml(t):
    return t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def vlak(z, x, y, tegels, marge=0):
    """Transform en grootte van een blok van tegels x tegels, vanaf tegel (z, x, y), met marge in pixels."""
    r = resolutie(z)
    w, _, _, n = tegel_bbox(z, x, y)
    maat = tegels * TEGEL + 2 * marge
    return Affine(r, 0, w - marge * r, 0, -r, n + marge * r), maat


# ---------------------------------------------------------------- schrijven

class Pakket:
    """MBTiles schrijven en naar PMTiles omzetten."""

    def __init__(self, pid, formaat, meta):
        os.makedirs(UIT, exist_ok=True)
        self.pid, self.formaat = pid, formaat
        self.mb = os.path.join(UIT, pid + ".mbtiles")
        self.pad = os.path.join(UIT, pid + ".pmtiles")
        for p in (self.mb, self.pad):
            if os.path.exists(p):
                os.remove(p)
        self.db = sqlite3.connect(self.mb, check_same_thread=False)
        self.db.executescript("PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF;"
                              "CREATE TABLE metadata (name text, value text);"
                              "CREATE TABLE tiles (zoom_level integer, tile_column integer, tile_row integer, tile_data blob);"
                              "CREATE UNIQUE INDEX tile_index ON tiles (zoom_level, tile_column, tile_row);")
        self.meta = meta
        self.per_zoom = {}

    def zet(self, z, x, y, data):
        self.db.execute("INSERT OR REPLACE INTO tiles VALUES (?,?,?,?)", (z, x, 2 ** z - 1 - y, sqlite3.Binary(data)))
        n, b = self.per_zoom.get(z, (0, 0))
        self.per_zoom[z] = (n + 1, b + len(data))

    def klaar(self, bbox):
        zooms = sorted(self.per_zoom)
        meta = dict(self.meta, format=self.formaat, minzoom=zooms[0], maxzoom=zooms[-1],
                    bounds=",".join(f"{v:.4f}" for v in bbox), type="overlay", name=self.pid)
        self.db.executemany("INSERT INTO metadata VALUES (?,?)", [(k, str(v)) for k, v in meta.items()])
        self.db.commit()
        self.db.close()
        subprocess.run(["pmtiles", "convert", self.mb, self.pad], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        os.remove(self.mb)
        for z in zooms:
            n, b = self.per_zoom[z]
            print(f"    z{z}: {n} tegels, {b / 1e6:.1f} MB")
        return os.path.getsize(self.pad)


def afronden(vorm):
    w, s, e, n = vorm.bounds
    return [round(v, 2) for v in (math.floor(w * 100) / 100, math.floor(s * 100) / 100, math.ceil(e * 100) / 100, math.ceil(n * 100) / 100)]


def registreer(items):
    """Zet de pakketten in kaarten.json (vervangt dezelfde id's, laat de rest staan)."""
    with open(os.path.join(UIT, "kaarten.slot"), "w") as slot:
        fcntl.flock(slot, fcntl.LOCK_EX)  # satelliet.py en hoogte.py mogen naast elkaar draaien
        with open(KAARTEN, encoding="utf-8") as f:
            lijst = json.load(f)
        nieuw = {i["id"]: i for i in items}
        lijst["pakketten"] = [nieuw.pop(p["id"], p) for p in lijst["pakketten"]] + list(nieuw.values())
        with open(KAARTEN, "w", encoding="utf-8") as f:
            json.dump(lijst, f, ensure_ascii=False, indent=2)
        sleutels()


def sleutels():
    """Lijst voor de upload naar R2: sleutel, bytes en opdracht."""
    with open(KAARTEN, encoding="utf-8") as f:
        items = [p for p in json.load(f)["pakketten"] if p["groep"] in ("satelliet", "hoogte")]
    with open(os.path.join(UIT, "r2-sleutels.txt"), "w", encoding="utf-8") as f:
        f.write(f"# Bucket {BUCKET}; bestanden staan in pipeline/out/raster/. Uploaden vanuit site/:\n")
        for p in items:
            f.write(f"npx wrangler r2 object put {BUCKET}/{p['r2']} --file ../pipeline/out/raster/{p['r2']} "
                    f"--remote --content-type application/octet-stream  # {p['bytes']} bytes\n")


def parallel(functie, lijst, draden):
    with ThreadPoolExecutor(max_workers=draden) as pool:
        yield from pool.map(functie, lijst)


def sha256(pad):
    import hashlib
    h = hashlib.sha256()
    with open(pad, "rb") as f:
        while stuk := f.read(1 << 20):
            h.update(stuk)
    return h.hexdigest()
