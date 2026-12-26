"""Pakketten voor satelliet en hoogte: België, Nederland en Luxemburg in één stuk, Frankrijk en
Duitsland per regio of deelstaat (één bestand per land zou te groot zijn voor de upload).
`grens` is het pad van het gebied bij Geofabrik."""


def _p(pid, land, naam, grens, zs, zh):
    return {"id": pid, "land": land, "naam": naam, "grens": grens, "zoom_satelliet": zs, "zoom_hoogte": zh}


FR = [("alsace", "Elzas"), ("aquitaine", "Aquitanië"), ("auvergne", "Auvergne"), ("basse-normandie", "Laag-Normandië"),
      ("bourgogne", "Bourgondië"), ("bretagne", "Bretagne"), ("centre", "Centre-Val de Loire"), ("champagne-ardenne", "Champagne-Ardenne"),
      ("corse", "Corsica"), ("franche-comte", "Franche-Comté"), ("haute-normandie", "Hoog-Normandië"), ("ile-de-france", "Île-de-France"),
      ("languedoc-roussillon", "Languedoc-Roussillon"), ("limousin", "Limousin"), ("lorraine", "Lotharingen"),
      ("midi-pyrenees", "Midi-Pyrénées"), ("nord-pas-de-calais", "Nord-Pas-de-Calais"), ("pays-de-la-loire", "Pays de la Loire"),
      ("picardie", "Picardië"), ("poitou-charentes", "Poitou-Charentes"), ("provence-alpes-cote-d-azur", "Provence-Alpes-Côte d’Azur"),
      ("rhone-alpes", "Rhône-Alpes")]
DE = [("baden-wuerttemberg", "Baden-Württemberg"), ("bayern", "Beieren"), ("berlin", "Berlijn"), ("brandenburg", "Brandenburg"),
      ("bremen", "Bremen"), ("hamburg", "Hamburg"), ("hessen", "Hessen"), ("mecklenburg-vorpommern", "Mecklenburg-Voor-Pommeren"),
      ("niedersachsen", "Nedersaksen"), ("nordrhein-westfalen", "Noordrijn-Westfalen"), ("rheinland-pfalz", "Rijnland-Palts"),
      ("saarland", "Saarland"), ("sachsen", "Saksen"), ("sachsen-anhalt", "Saksen-Anhalt"), ("schleswig-holstein", "Sleeswijk-Holstein"),
      ("thueringen", "Thüringen")]

PAKKETTEN = [
    _p("be", "be", "België", "europe/belgium", 13, 12),
    _p("nl", "nl", "Nederland", "europe/netherlands", 13, 12),
    _p("lu", "lu", "Luxemburg", "europe/luxembourg", 13, 12),
    *[_p(f"fr-{r}", "fr", n, f"europe/france/{r}", 12, 11) for r, n in FR],
    *[_p(f"de-{r}", "de", n, f"europe/germany/{r}", 12, 11) for r, n in DE],
]
