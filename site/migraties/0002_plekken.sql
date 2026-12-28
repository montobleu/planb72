-- Plekken op de kaart worden net als teksten bijgehouden: teksten.soort krijgt de waarde 'plekken'.
-- SQLite kan een CHECK niet wijzigen, dus de tabel wordt opnieuw gemaakt. `voorstellen` verwijst ernaar:
-- met defer_foreign_keys telt pas aan het einde of alles klopt, en dan staan alle rijen er weer.
PRAGMA defer_foreign_keys = on;

CREATE TABLE teksten_kopie AS SELECT * FROM teksten;
DROP TABLE teksten;
CREATE TABLE teksten (
  id TEXT PRIMARY KEY,                       -- pad onder site/src/content zonder .md, of plekken/<land>/<laag>/<id op de kaart>
  origineel TEXT NOT NULL,                   -- id van de Nederlandse tekst; bij een plek: zichzelf
  soort TEXT NOT NULL CHECK (soort IN ('scenarios', 'gidsen', 'eerstehulp', 'plekken')),
  taal TEXT NOT NULL CHECK (taal IN ('nl', 'fr', 'de', 'en')),
  titel TEXT NOT NULL,
  versie INTEGER NOT NULL,                   -- versies.id
  na_te_kijken TEXT                          -- vertaling: sinds wanneer de Nederlandse tekst gewijzigd is
);
INSERT INTO teksten (id, origineel, soort, taal, titel, versie, na_te_kijken)
  SELECT id, origineel, soort, taal, titel, versie, na_te_kijken FROM teksten_kopie;
DROP TABLE teksten_kopie;
CREATE INDEX teksten_origineel ON teksten(origineel);
CREATE INDEX teksten_soort ON teksten(soort);
