#!/usr/bin/env python3
"""Maakt de vaste gegevens voor de sterrenkaart en de plaatskeuze van de app.

Uitvoer:
  site/src/lib/sterren-data.ts   sterren tot magnitude 4,5 en de lijnen van de voornaamste sterrenbeelden
  site/src/lib/plaatsen-data.ts  steden met namen in vier talen, coördinaten en tijdzone

Bronnen (zelf downloaden naar één map en die als argument geven; het script haalt niets op):
  hyg.csv         HYG-sterrencatalogus v4.1 of nieuwer, CC BY-SA 4.0, https://codeberg.org/astronexus/hyg
  cel-lines.json  constellations.lines.json van d3-celestial, BSD-3-Clause, https://github.com/ofrohn/d3-celestial
  ne.geojson      Natural Earth 10m populated places, publiek domein, https://www.naturalearthdata.com

Gebruik: python3 pipeline/hemel_en_plaatsen.py <map met de drie bestanden>
"""
import csv
import json
import math
import sys
from pathlib import Path

WORTEL = Path(__file__).resolve().parent.parent
LIB = WORTEL / "site" / "src" / "lib"
MAX_MAG = 4.5

# Sterrenbeelden die op de kaart komen: herkenbaar, of nodig om het noorden of het zuiden te vinden.
BEELDEN = """And Aql Aqr Ari Aur Boo Cap Car Cas Cen Cep Cet CMa CMi Cnc CrB Cru Crv Cyg Del Dra Gem Gru
Her Hya Leo Lep Lib Lyr Oph Ori Peg Per Psc Sco Sgr Tau Tri UMa UMi Vir""".split()

# IANA-tijdzone per land; afwijkingen per stad eronder.
TIJDZONE = {
    "BE": "Europe/Brussels", "NL": "Europe/Amsterdam", "LU": "Europe/Luxembourg", "FR": "Europe/Paris", "DE": "Europe/Berlin",
    "AL": "Europe/Tirane", "AT": "Europe/Vienna", "BA": "Europe/Sarajevo", "BG": "Europe/Sofia", "CH": "Europe/Zurich",
    "CY": "Asia/Nicosia", "CZ": "Europe/Prague", "DK": "Europe/Copenhagen", "EE": "Europe/Tallinn", "ES": "Europe/Madrid",
    "FI": "Europe/Helsinki", "GB": "Europe/London", "GR": "Europe/Athens", "HR": "Europe/Zagreb", "HU": "Europe/Budapest",
    "IE": "Europe/Dublin", "IS": "Atlantic/Reykjavik", "IT": "Europe/Rome", "LT": "Europe/Vilnius", "LV": "Europe/Riga",
    "MD": "Europe/Chisinau", "ME": "Europe/Podgorica", "MK": "Europe/Skopje", "MT": "Europe/Malta", "NO": "Europe/Oslo",
    "PL": "Europe/Warsaw", "PT": "Europe/Lisbon", "RO": "Europe/Bucharest", "RS": "Europe/Belgrade", "SE": "Europe/Stockholm",
    "SI": "Europe/Ljubljana", "SK": "Europe/Bratislava", "TR": "Europe/Istanbul", "UA": "Europe/Kiev",
}
TIJDZONE_STAD = {"Las Palmas": "Atlantic/Canary", "Ponta Delgada": "Atlantic/Azores"}

# Naast de hoofdsteden: steden per land (naam zoals in Natural Earth, veld NAME).
STEDEN = {
    "BE": ["Antwerpen", "Arlon", "Brugge", "Charleroi", "Gent", "Hasselt", "Liège", "Mons", "Namur"],
    "NL": ["Arnhem", "Eindhoven", "Groningen", "Leeuwarden", "Maastricht", "Middelburg", "Rotterdam", "The Hague", "Utrecht", "Zwolle"],
    "LU": ["Diekirch"],
    "FR": ["Ajaccio", "Bordeaux", "Brest", "Clermont-Ferrand", "Dijon", "Lille", "Lyon", "Marseille", "Metz", "Nantes", "Nice", "Rennes", "Strasbourg", "Toulouse"],
    "DE": ["Bremen", "Cologne", "Dresden", "Frankfurt", "Hamburg", "Hannover", "Kiel", "Leipzig", "Munich", "Nürnberg", "Rostock", "Stuttgart"],
    "AT": ["Innsbruck"], "CH": ["Geneva", "Zürich"], "ES": ["Barcelona", "Las Palmas", "Málaga"], "FI": ["Rovaniemi"],
    "GB": ["Belfast", "Edinburgh"], "GR": ["Thessaloniki"], "IT": ["Milan", "Palermo"], "NO": ["Bergen", "Trondheim", "Tromsø"],
    "PL": ["Kraków"], "PT": ["Ponta Delgada"], "SE": ["Kiruna"], "TR": ["Istanbul"], "UA": ["Lvov", "Odessa"],
}


def hoek(ra1, d1, ra2, d2):
    ra1, d1, ra2, d2 = map(math.radians, (ra1, d1, ra2, d2))
    c = math.sin(d1) * math.sin(d2) + math.cos(d1) * math.cos(d2) * math.cos(ra1 - ra2)
    return math.degrees(math.acos(max(-1, min(1, c))))


def sterren(bron: Path) -> str:
    alle = []
    with open(bron / "hyg.csv", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            mag = float(r["mag"])
            if r["proper"] == "Sol" or mag > 7:
                continue
            alle.append((float(r["ra"]) * 15, float(r["dec"]), mag, r["proper"]))
    # Dubbelsterren die als twee nagenoeg gelijke punten in de catalogus staan: enkel de helderste.
    alle.sort(key=lambda s: s[2])
    helder = []
    for s in alle:
        if s[2] <= MAX_MAG and not any(abs(s[1] - h[1]) < 0.02 and hoek(s[0], s[1], h[0], h[1]) < 0.02 for h in helder):
            helder.append(s)
    index = {id(s): i for i, s in enumerate(helder)}
    lijst = list(helder)

    def ster_bij(ra, dec):
        kandidaten = [(hoek(ra, dec, s[0], s[1]), s) for s in alle if abs(s[1] - dec) < 0.3]
        dicht = [(d, s) for d, s in kandidaten if d < 0.25]
        if not dicht:
            raise SystemExit(f"Geen ster bij {ra:.3f} {dec:.3f}")
        s = min(dicht, key=lambda x: (x[1][2] > MAX_MAG, x[0]))[1]
        if id(s) not in index:
            # Zelfde punt als een helderdere component?
            for h in helder:
                if hoek(s[0], s[1], h[0], h[1]) < 0.02:
                    return index[id(h)]
            index[id(s)] = len(lijst)
            lijst.append(s)
        return index[id(s)]

    lijnen = {}
    for f in json.loads((bron / "cel-lines.json").read_text())["features"]:
        if f["id"] in BEELDEN:
            lijnen[f["id"]] = [[ster_bij(ra % 360, dec) for ra, dec in deel] for deel in f["geometry"]["coordinates"]]
    ontbreekt = set(BEELDEN) - set(lijnen)
    if ontbreekt:
        raise SystemExit(f"Ontbrekende sterrenbeelden: {ontbreekt}")

    namen = {i: s[3] for i, s in enumerate(lijst) if s[3] and (s[2] < 1.6 or s[3] in ("Polaris", "Dubhe", "Merak", "Alnilam", "Mizar", "Schedar"))}
    plat = [round(x, 2) for s in lijst for x in (s[0], s[1], s[2])]
    regels = [
        "// Gemaakt door pipeline/hemel_en_plaatsen.py. Niet met de hand wijzigen.",
        "// Sterren: HYG-catalogus (Hipparcos, Yale Bright Star, Gliese), David Nash, CC BY-SA 4.0 (https://codeberg.org/astronexus/hyg).",
        "// Gewijzigd: selectie op helderheid, afgerond. Dit bestand valt daarom onder CC BY-SA 4.0.",
        "// Lijnen: afgeleid van d3-celestial, Copyright (c) 2015, Olaf Frohn, BSD-3-Clause (zie docs/hulpmiddelen-richting-en-weer.md).",
        "",
        "/** Per ster drie getallen: rechte klimming en declinatie in graden (J2000), magnitude. */",
        f"export const STERREN: number[] = {json.dumps(plat, separators=(',', ':'))};",
        "",
        "/** Namen van heldere sterren: volgnummer van de ster -> naam. */",
        f"export const STERNAMEN: Record<number, string> = {json.dumps(namen, ensure_ascii=False)};",
        "",
        "/** Sterrenbeelden: lijnstukken als reeksen volgnummers van sterren. */",
        "export const LIJNEN: Record<string, number[][]> = {",
        *[f"  {k}: {json.dumps(lijnen[k], separators=(',', ':'))}," for k in BEELDEN],
        "};",
        "",
    ]
    print(f"{len(lijst)} sterren ({len(helder)} tot magnitude {MAX_MAG}), {len(lijnen)} sterrenbeelden, {len(namen)} namen")
    return "\n".join(regels)


def plaatsen(bron: Path) -> str:
    fs = json.loads((bron / "ne.geojson").read_text(encoding="utf-8"))["features"]
    rijen = []
    for land in TIJDZONE:
        kand = [f for f in fs if f["properties"]["ISO_A2"] == land]
        hoofd = [f for f in kand if f["properties"]["FEATURECLA"] == "Admin-0 capital"]
        rest = []
        for naam in STEDEN.get(land, []):
            m = [f for f in kand if f["properties"]["NAME"] == naam or f["properties"]["NAMEASCII"] == naam or f["properties"]["NAME_EN"] == naam]
            if not m:
                raise SystemExit(f"Niet gevonden: {land} {naam}")
            rest.append(m[0])
        if len(hoofd) != 1:
            raise SystemExit(f"{land}: {len(hoofd)} hoofdsteden")
        for f in hoofd + rest:
            p = f["properties"]
            lon, lat = f["geometry"]["coordinates"]
            tz = next((TIJDZONE_STAD[n] for n in (p["NAME"], p["NAME_EN"]) if n in TIJDZONE_STAD), None)
            rij = [land, p["NAME_NL"], p["NAME_FR"], p["NAME_DE"], p["NAME_EN"], round(lat, 2), round(lon, 2)]
            rijen.append(rij + ([tz] if tz else []))
    print(f"{len(rijen)} plaatsen in {len(TIJDZONE)} landen")
    return "\n".join([
        "// Gemaakt door pipeline/hemel_en_plaatsen.py. Niet met de hand wijzigen.",
        "// Plaatsen: Natural Earth, populated places 10m (publiek domein).",
        "",
        "/** IANA-tijdzone per land. */",
        f"export const TIJDZONES: Record<string, string> = {json.dumps(TIJDZONE)};",
        "",
        "/** Land, naam in nl, fr, de en en, breedte, lengte, en een tijdzone als die afwijkt van het land. */",
        "export type PlaatsRij = [land: string, nl: string, fr: string, de: string, en: string, lat: number, lon: number, tz?: string];",
        "export const PLAATSEN: PlaatsRij[] = [",
        *[f"  {json.dumps(r, ensure_ascii=False)}," for r in rijen],
        "];",
        "",
    ])


def main():
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    bron = Path(sys.argv[1])
    (LIB / "sterren-data.ts").write_text(sterren(bron), encoding="utf-8")
    (LIB / "plaatsen-data.ts").write_text(plaatsen(bron), encoding="utf-8")


if __name__ == "__main__":
    main()
