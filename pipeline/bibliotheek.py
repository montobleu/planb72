#!/usr/bin/env python3
"""Catalogus van de bibliotheek: Wikipedia en andere open naslagwerken als ZIM-bestand.

Zoekt per pakket de nieuwste versie op download.kiwix.org en noteert grootte, controlesom en licentie in
data/bibliotheek.json. De web-app toont die lijst, en de Worker (site/worker/zim.js) geeft alleen
bestanden door die erin staan. Zie docs/bibliotheek.md.

Een pakket toevoegen: eerst de licentie nakijken op de site van de bron zelf (het ZIM-bestand vermeldt ze
meestal niet), dan een regel in PAKKETTEN met de pagina waar die licentie staat. Alleen wat iedereen vrij
mag verspreiden. Bewust niet opgenomen, na controle: zie NIET hieronder.

Gebruik:
  python3 pipeline/bibliotheek.py               # schrijf data/bibliotheek.json
  python3 pipeline/bibliotheek.py --controleer  # foutcode 1 als er nieuwere versies zijn
Alleen de standaardbibliotheek.
"""
import argparse
import base64
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UIT = os.path.join(ROOT, "data", "bibliotheek.json")

LIJST = "https://lb.download.kiwix.org/zim/"
# Dezelfde vaste spiegels als in site/worker/zim.js: een versie telt pas mee als een ervan ze heeft.
SPIEGELS = [
    "https://mirror.download.kiwix.org/zim/",
    "https://ftp.fau.de/kiwix/zim/",
    "https://mirrors.dotsrc.org/kiwix/zim/",
    "https://ftp.nluug.nl/pub/kiwix/zim/",
]
# Grotere bestanden lopen niet via planb72.org: de app verwijst dan naar Kiwix en opent het bestand van schijf.
DOORGEVEN_TOT = 8_000_000_000

BYSA4 = ("CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/")
BYSA3 = ("CC BY-SA 3.0", "https://creativecommons.org/licenses/by-sa/3.0/")
BYNCSA4 = ("CC BY-NC-SA 4.0", "https://creativecommons.org/licenses/by-nc-sa/4.0/")
BYNCSA3 = ("CC BY-NC-SA 3.0", "https://creativecommons.org/licenses/by-nc-sa/3.0/")
PD = ("Public domain", "https://www.usa.gov/government-copyright")

# Licenties nagekeken op deze datum, op de pagina in de laatste kolom.
NAGEKEKEN = "2026-12-26"


def wikimedia(project, taal, soort, lagen, naam):
    bron = f"https://{taal}.{project}.org/w/api.php?action=query&meta=siteinfo&siprop=rightsinfo&format=json"
    return [(project, f"{project}_{taal}_{laag}", taal, soort, naam, BYSA4, bron) for laag in lagen]


LAGEN = ["top_mini", "top_nopic", "top_maxi", "all_mini", "all_nopic"]
# (map op de server, voorvoegsel = id, taal, soort, naam, licentie, waar de licentie staat)
PAKKETTEN = [
    *wikimedia("wikipedia", "nl", "wikipedia", LAGEN, "Wikipedia"),
    *wikimedia("wikibooks", "nl", "boeken", ["all_nopic", "all_maxi"], "Wikibooks"),
    *wikimedia("wikivoyage", "nl", "reizen", ["all_nopic", "all_maxi"], "Wikivoyage"),
    ("other", "scoutwiki.org_nl_all_maxi", "nl", "scouting", "Scoutpedia", BYNCSA4, "https://nl.scoutwiki.org/"),
    ("ifixit", "ifixit_nl_all", "nl", "herstellen", "iFixit", BYNCSA3, "https://www.ifixit.com/Info/Licensing"),

    *wikimedia("wikipedia", "fr", "wikipedia", LAGEN, "Wikipédia"),
    *wikimedia("wikipedia", "fr", "geneeskunde", ["medicine_nopic", "medicine_maxi"], "Wikipédia"),
    *wikimedia("wikibooks", "fr", "boeken", ["all_nopic"], "Wikilivres"),
    *wikimedia("wikivoyage", "fr", "reizen", ["all_nopic"], "Wikivoyage"),
    ("vikidia", "vikidia_fr_all_nopic", "fr", "kinderen", "Vikidia", BYSA3, "https://fr.vikidia.org/w/api.php?action=query&meta=siteinfo&siprop=rightsinfo&format=json"),
    ("ifixit", "ifixit_fr_all", "fr", "herstellen", "iFixit", BYNCSA3, "https://www.ifixit.com/Info/Licensing"),

    *wikimedia("wikipedia", "de", "wikipedia", LAGEN, "Wikipedia"),
    *wikimedia("wikipedia", "de", "geneeskunde", ["medicine_nopic", "medicine_maxi"], "Wikipedia"),
    *wikimedia("wikibooks", "de", "boeken", ["all_nopic"], "Wikibooks"),
    *wikimedia("wikivoyage", "de", "reizen", ["all_nopic"], "Wikivoyage"),
    ("other", "klexikon_de_all_maxi", "de", "kinderen", "Klexikon", BYSA4, "https://klexikon.zum.de/wiki/Klexikon:Willkommen_im_Klexikon"),
    ("other", "kochwiki.org_de_all_nopic", "de", "koken", "Koch-Wiki", BYSA3, "https://www.kochwiki.org/w/api.php?action=query&meta=siteinfo&siprop=rightsinfo&format=json"),
    ("ifixit", "ifixit_de_all", "de", "herstellen", "iFixit", BYNCSA3, "https://www.ifixit.com/Info/Licensing"),

    *wikimedia("wikipedia", "en", "wikipedia", LAGEN, "Wikipedia"),
    *wikimedia("wikipedia", "en", "geneeskunde", ["medicine_mini", "medicine_nopic", "medicine_maxi"], "Wikipedia"),
    *wikimedia("wikibooks", "en", "boeken", ["all_nopic"], "Wikibooks"),
    *wikimedia("wikivoyage", "en", "reizen", ["all_nopic"], "Wikivoyage"),
    ("other", "appropedia_en_all_maxi", "en", "zelfbouw", "Appropedia", BYSA4, "https://www.appropedia.org/Appropedia:Copyrights"),
    ("other", "energypedia_en_all_maxi", "en", "energie", "energypedia", BYSA4, "https://energypedia.info/wiki/Main_Page"),
    # Agriculture Information Bulletin 539, een uitgave van het Amerikaanse ministerie van Landbouw.
    ("other", "usda-2015_en", "en", "inmaken", "USDA Complete Guide to Home Canning", PD, "https://www.usa.gov/government-copyright"),
    ("ifixit", "ifixit_en_all", "en", "herstellen", "iFixit", BYNCSA3, "https://www.ifixit.com/Info/Licensing"),
]
# Het pakket dat de app per taal voorstelt: klein, maar over alles iets.
AANBEVOLEN = {"wikipedia_nl_top_mini", "wikipedia_fr_top_mini", "wikipedia_de_top_mini", "wikipedia_en_top_mini"}

# Nagekeken en niet opgenomen, omdat niet vaststaat dat iedereen ze mag verspreiden:
NIET = {
    "zimgit-water_en": "bevat naast overheidsuitgaven teksten zonder licentie, waaronder een pagina van endtimesreport.com",
    "zimgit-knots_en": "bevat boeken zonder vrije licentie",
    "zimgit-medicine_en": "bevat de Wound Closure Manual van een fabrikant en andere boeken zonder vrije licentie",
    "zimgit-food-preparation_en": "bevat kookboeken zonder vrije licentie",
    "zimgit-post-disaster_en": "bevat onder meer het SAS Survival Handbook en de Foxfire-boeken, auteursrechtelijk beschermd",
    "medlineplus.gov_en_all": "bevat de encyclopedie van A.D.A.M. en geneesmiddelenfiches van ASHP; doorgeven mag niet zonder toestemming (medlineplus.gov/about/using/usingcontent)",
    "trueprepper.com_en_all": "auteursrechtelijk beschermd",
    "ted_*": "CC BY-NC-ND en eigen voorwaarden",
}


def vraag(url, methode="GET", koppen=None, volgen=True):
    class Niet(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *a):
            return None

    opener = urllib.request.build_opener() if volgen else urllib.request.build_opener(Niet)
    r = urllib.request.Request(url, method=methode, headers={"User-Agent": "Mozilla/5.0 (compatible; zim-catalogus)", **(koppen or {})})
    for poging in range(4):
        try:
            with opener.open(r, timeout=40) as a:
                return a.status, a.headers, a.read()
        except urllib.error.HTTPError as e:
            if e.code < 500 and e.code != 429:
                return e.code, e.headers, b""
        except OSError:
            pass
        time.sleep(2 * (poging + 1))
    return 0, {}, b""


def sha256_van(pad):
    """De controlesom die de verdeelserver van Kiwix bij elke doorverwijzing meegeeft."""
    _, koppen, _ = vraag(LIJST + pad, "HEAD", volgen=False)
    for waarde in koppen.get_all("Digest", []) if koppen else []:
        m = re.search(r"SHA-256=([A-Za-z0-9+/=]+)", waarde)
        if m:
            return base64.b64decode(m.group(1)).hex()
    return None


def grootte_van(pad):
    for spiegel in SPIEGELS:
        status, koppen, _ = vraag(spiegel + pad, koppen={"Range": "bytes=0-0"})
        m = re.fullmatch(r"bytes 0-0/(\d+)", koppen.get("Content-Range", "") if koppen else "")
        if status == 206 and m:
            return int(m.group(1))
    return None


def versies(lijst, voorvoegsel):
    gevonden = set(re.findall(rf'"({re.escape(voorvoegsel)}_(\d{{4}}-\d{{2}}[a-z]?)\.zim)"', lijst))
    return sorted(gevonden, key=lambda x: x[1], reverse=True)


def bestand_info(map_, naam):
    sha, n = sha256_van(f"{map_}/{naam}"), grootte_van(f"{map_}/{naam}")
    return {"bestand": naam, "bytes": n, "sha256": sha} if sha and n else None


def maak(lijsten, p):
    map_, id_, taal, soort, naam, (licentie, licentie_url), licentie_bron = p
    goed = []
    for bestand, _ in versies(lijsten[map_], id_):
        info = bestand_info(map_, bestand)
        if info:
            goed.append(info)
        if len(goed) == 2:
            break
    if not goed:
        return id_, None
    beeld = id_.rsplit("_", 1)[1]
    uit = {
        "id": id_, "map": map_, **goed[0],
        "datum": re.search(r"_(\d{4}-\d{2})[a-z]?\.zim$", goed[0]["bestand"]).group(1),
        "taal": taal, "soort": soort, "naam": naam,
        "omvang": "top" if "_top_" in id_ else "alles",
        "beeld": beeld if beeld in ("mini", "nopic") else "maxi",
        "licentie": licentie, "licentie_url": licentie_url, "licentie_bron": licentie_bron, "licentie_nagekeken": NAGEKEKEN,
    }
    if id_ in AANBEVOLEN:
        uit["aanbevolen"] = True
    if goed[0]["bytes"] > DOORGEVEN_TOT:
        uit["extern"] = True
    # De vorige versie blijft toegelaten, zodat een download die al loopt nog afgemaakt kan worden.
    if len(goed) > 1:
        uit["vorige"] = goed[1]
    return id_, uit


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--controleer", action="store_true", help="niets schrijven; foutcode 1 als er iets nieuwers is")
    args = ap.parse_args()

    lijsten = {}
    for map_ in sorted({p[0] for p in PAKKETTEN}):
        status, _, inhoud = vraag(f"{LIJST}{map_}/")
        if status != 200:
            sys.exit(f"{map_}: lijst niet te lezen ({status})")
        lijsten[map_] = inhoud.decode("utf-8", "replace")

    oud = {}
    if os.path.exists(UIT):
        with open(UIT, encoding="utf-8") as f:
            oud = {p["id"]: p for p in json.load(f)["pakketten"]}

    if args.controleer:
        nieuw = [(p[1], v[0][0]) for p in PAKKETTEN if (v := versies(lijsten[p[0]], p[1])) and oud.get(p[1], {}).get("bestand") != v[0][0]]
        for id_, bestand in nieuw:
            print(f"nieuwer: {bestand} (nu {oud.get(id_, {}).get('bestand', 'niet in de catalogus')})")
        sys.exit(1 if nieuw else 0)

    with ThreadPoolExecutor(4) as werkers:
        resultaten = list(werkers.map(lambda p: maak(lijsten, p), PAKKETTEN))
    pakketten, fout = [], False
    for id_, pakket in resultaten:
        if pakket:
            pakketten.append(pakket)
        elif id_ in oud:
            print(f"LET OP {id_}: niet gevonden, de vorige gegevens blijven staan", file=sys.stderr)
            pakketten.append(oud[id_])
        else:
            print(f"FOUT {id_}: niet gevonden", file=sys.stderr)
            fout = True
    if fout:
        sys.exit(1)
    catalogus = {
        "_": "Gemaakt door pipeline/bibliotheek.py. Niet met de hand wijzigen.",
        "gemaakt": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "bron": "https://download.kiwix.org/zim/",
        "pakketten": pakketten,
    }
    with open(UIT, "w", encoding="utf-8") as f:
        json.dump(catalogus, f, ensure_ascii=False, indent=1)
        f.write("\n")
    for p in pakketten:
        print(f"{p['bytes'] / 1e6:>9.0f} MB  {p['bestand']}  {p['licentie']}{'  (extern)' if p.get('extern') else ''}")


if __name__ == "__main__":
    main()
