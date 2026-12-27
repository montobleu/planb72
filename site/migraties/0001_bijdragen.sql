-- PlanB72 bijdragen: accounts, voorstellen, nazicht, versies en logboek (D1/SQLite).
-- Uitleg: docs/bijdragen.md. Tijden zijn ISO 8601 in UTC.
--
-- Tabellen waar nooit iets gewijzigd of gewist wordt (afgedwongen met triggers onderaan):
--   versies, logboek, voorstel_versies, nazichten, adviezen, publicaties.
-- Ze verwijzen naar gebruikers met een willekeurige sleutel, nooit met een naam. Wist iemand zijn
-- account, dan verdwijnt de naam uit `gebruikers` en blijft de geschiedenis staan.

/* ---------- Accounts ---------- */

CREATE TABLE gebruikers (
  id TEXT PRIMARY KEY,                       -- willekeurig; ook de user handle van de passkey
  naam TEXT,                                 -- schuilnaam; NULL na het wissen van het account
  naam_sleutel TEXT UNIQUE,                  -- naam zonder hoofdletters en accenten, tegen verwarring
  taal TEXT NOT NULL DEFAULT 'nl' CHECK (taal IN ('nl', 'fr', 'de', 'en')),
  achtergrond TEXT NOT NULL DEFAULT '',      -- vakgebied zoals de gebruiker het zelf opgeeft (niet bevestigd)
  rang TEXT NOT NULL DEFAULT 'bijdrager' CHECK (rang IN ('bijdrager', 'ervaren', 'nakijker', 'deskundige', 'moderator', 'beheerder')),
  in_dank INTEGER NOT NULL DEFAULT 0,        -- 1: naam mag op de dankpagina
  geblokkeerd_tot TEXT,
  gemaakt TEXT NOT NULL,
  verwijderd TEXT
);

-- Bevestigde vakgebieden. Alleen deze tellen als "deskundige" bij het nazicht.
CREATE TABLE vakgebieden (
  gebruiker TEXT NOT NULL REFERENCES gebruikers(id),
  gebied TEXT NOT NULL,
  door TEXT NOT NULL,
  tijd TEXT NOT NULL,
  PRIMARY KEY (gebruiker, gebied)
);

CREATE TABLE passkeys (
  id TEXT PRIMARY KEY,                       -- credential id (base64url)
  gebruiker TEXT NOT NULL REFERENCES gebruikers(id),
  sleutel TEXT NOT NULL,                     -- publieke sleutel als JWK
  alg INTEGER NOT NULL,
  teller INTEGER NOT NULL DEFAULT 0,
  naam TEXT NOT NULL DEFAULT '',
  transport TEXT NOT NULL DEFAULT '[]',
  gemaakt TEXT NOT NULL,
  gebruikt TEXT
);
CREATE INDEX passkeys_gebruiker ON passkeys(gebruiker);

-- Van herstelcodes, sessies, uitdagingen en uitnodigingen bewaren we alleen de SHA-256.
CREATE TABLE herstelcodes (hash TEXT PRIMARY KEY, gebruiker TEXT NOT NULL REFERENCES gebruikers(id));
CREATE INDEX herstelcodes_gebruiker ON herstelcodes(gebruiker);

CREATE TABLE sessies (
  hash TEXT PRIMARY KEY,
  gebruiker TEXT NOT NULL REFERENCES gebruikers(id),
  gemaakt TEXT NOT NULL,
  verloopt TEXT NOT NULL,
  bevestigd TEXT NOT NULL                    -- laatste keer dat de passkey of een herstelcode getoond werd
);
CREATE INDEX sessies_gebruiker ON sessies(gebruiker);

CREATE TABLE uitdagingen (
  hash TEXT PRIMARY KEY,                     -- van de cookie waaraan de uitdaging hangt
  uitdaging TEXT NOT NULL,
  doel TEXT NOT NULL CHECK (doel IN ('account', 'aanmelden', 'passkey', 'bevestigen')),
  gegevens TEXT NOT NULL DEFAULT '{}',
  verloopt TEXT NOT NULL
);

CREATE TABLE uitnodigingen (
  hash TEXT PRIMARY KEY,
  rang TEXT NOT NULL DEFAULT 'beheerder' CHECK (rang IN ('nakijker', 'moderator', 'beheerder')),
  verloopt TEXT NOT NULL,
  gebruikt_door TEXT REFERENCES gebruikers(id),
  gebruikt TEXT
);

-- Snelheidslimiet per dag. De sleutel is een hash met een willekeurig zout dat alleen die dag bestaat;
-- de volgende dag verdwijnen zout en tellers.
CREATE TABLE dagzout (dag TEXT PRIMARY KEY, zout TEXT NOT NULL);
CREATE TABLE limieten (dag TEXT NOT NULL, sleutel TEXT NOT NULL, aantal INTEGER NOT NULL, PRIMARY KEY (dag, sleutel));

/* ---------- Teksten en versies ---------- */

-- Wijzer naar de huidige versie van elke tekst. id = pad onder site/src/content zonder .md.
CREATE TABLE teksten (
  id TEXT PRIMARY KEY,
  origineel TEXT NOT NULL,                   -- id van de Nederlandse tekst
  soort TEXT NOT NULL CHECK (soort IN ('scenarios', 'gidsen', 'eerstehulp')),
  taal TEXT NOT NULL CHECK (taal IN ('nl', 'fr', 'de', 'en')),
  titel TEXT NOT NULL,
  versie INTEGER NOT NULL,                   -- versies.id
  na_te_kijken TEXT                          -- vertaling: sinds wanneer de Nederlandse tekst gewijzigd is
);
CREATE INDEX teksten_origineel ON teksten(origineel);

CREATE TABLE versies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tekst TEXT NOT NULL,
  nr INTEGER NOT NULL,
  inhoud TEXT NOT NULL,                      -- het volledige bestand, met frontmatter
  inhoud_hash TEXT NOT NULL,
  auteur TEXT,                               -- gebruikers.id; NULL: naamloos of uit git
  herkomst TEXT NOT NULL CHECK (herkomst IN ('git', 'voorstel', 'terugdraaien')),
  voorstel INTEGER,
  aanvaard_door TEXT,
  nakijkers TEXT NOT NULL DEFAULT '[]',      -- gebruikers.id van wie goedkeurde
  git TEXT,                                  -- commit, als de versie uit git komt
  toelichting TEXT NOT NULL DEFAULT '',
  tijd TEXT NOT NULL,
  vorige_hash TEXT NOT NULL,                 -- hash van de vorige versie van deze tekst ('' voor de eerste)
  hash TEXT NOT NULL UNIQUE,
  UNIQUE (tekst, nr)
);

-- Welke aanvaarde versies al in git staan (site/scripts/bijdragen-ophalen.mjs).
CREATE TABLE publicaties (versie INTEGER PRIMARY KEY, git TEXT NOT NULL, tijd TEXT NOT NULL);

/* ---------- Voorstellen en nazicht ---------- */

CREATE TABLE voorstellen (
  nr INTEGER PRIMARY KEY,
  tekst TEXT NOT NULL REFERENCES teksten(id),
  auteur TEXT REFERENCES gebruikers(id),     -- NULL: naamloos
  volgsleutel TEXT,                          -- hash van de sleutel waarmee een naamloze indiener kan volgen
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'aanvaard', 'geweigerd', 'ingetrokken')),
  versie INTEGER NOT NULL DEFAULT 1,         -- huidige versie van het voorstel (voorstel_versies.nr)
  verborgen INTEGER NOT NULL DEFAULT 0,
  kenmerken TEXT NOT NULL DEFAULT '{}',      -- na aanvaarding: { bron, noodnummer }
  reden TEXT NOT NULL DEFAULT '',            -- motivatie van de beslissing
  gemaakt TEXT NOT NULL,
  gewijzigd TEXT NOT NULL
);
CREATE INDEX voorstellen_status ON voorstellen(status, gewijzigd);
CREATE INDEX voorstellen_auteur ON voorstellen(auteur, status);
CREATE INDEX voorstellen_tekst ON voorstellen(tekst, status);

-- Elke indiening en elke latere wijziging. De oude tekst staat onveranderlijk in versies(basis).
CREATE TABLE voorstel_versies (
  voorstel INTEGER NOT NULL,
  nr INTEGER NOT NULL,
  basis INTEGER NOT NULL REFERENCES versies(id),
  basis_hash TEXT NOT NULL,
  nieuw TEXT NOT NULL,
  nieuw_hash TEXT NOT NULL,
  soort TEXT NOT NULL CHECK (soort IN ('inhoud', 'taal', 'terugdraaien')),
  motivatie TEXT NOT NULL,
  bron TEXT NOT NULL DEFAULT '',
  controle TEXT NOT NULL DEFAULT '[]',       -- bevindingen van de automatische controle
  door TEXT,
  tijd TEXT NOT NULL,
  PRIMARY KEY (voorstel, nr)
);

CREATE TABLE nazichten (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  voorstel INTEGER NOT NULL REFERENCES voorstellen(nr),
  voorstel_versie INTEGER NOT NULL,          -- een oordeel geldt alleen voor deze versie
  gebruiker TEXT,
  oordeel TEXT NOT NULL CHECK (oordeel IN ('goed', 'wijzigen', 'reactie')),
  tekst TEXT NOT NULL DEFAULT '',
  rang TEXT NOT NULL,                        -- rang op dat moment
  tijd TEXT NOT NULL
);
CREATE INDEX nazichten_voorstel ON nazichten(voorstel, voorstel_versie);
CREATE INDEX nazichten_gebruiker ON nazichten(gebruiker);

-- Advies van Claude. Telt nooit als goedkeuring.
CREATE TABLE adviezen (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  voorstel INTEGER NOT NULL REFERENCES voorstellen(nr),
  voorstel_versie INTEGER NOT NULL,
  model TEXT NOT NULL,
  resultaat TEXT NOT NULL,
  door TEXT NOT NULL,
  tijd TEXT NOT NULL
);
CREATE INDEX adviezen_voorstel ON adviezen(voorstel);

/* ---------- Gemeenschap ---------- */

CREATE TABLE aanvragen (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gebruiker TEXT NOT NULL REFERENCES gebruikers(id),
  rang TEXT NOT NULL CHECK (rang IN ('nakijker', 'deskundige', 'moderator')),
  gebied TEXT NOT NULL DEFAULT '',
  motivatie TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'toegekend', 'geweigerd', 'ingetrokken')),
  beslist_door TEXT,
  beslissing TEXT NOT NULL DEFAULT '',
  gemaakt TEXT NOT NULL,
  beslist TEXT
);
CREATE UNIQUE INDEX aanvragen_open ON aanvragen(gebruiker, rang, gebied) WHERE status = 'open';

CREATE TABLE meldingen (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  door TEXT,
  voorstel INTEGER REFERENCES voorstellen(nr),
  gebruiker TEXT REFERENCES gebruikers(id),
  reden TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'behandeld')),
  behandeld_door TEXT,
  gevolg TEXT NOT NULL DEFAULT '',
  gemaakt TEXT NOT NULL,
  behandeld TEXT
);
CREATE INDEX meldingen_status ON meldingen(status);

CREATE TABLE onderscheidingen (
  gebruiker TEXT NOT NULL REFERENCES gebruikers(id),
  code TEXT NOT NULL,
  motivatie TEXT NOT NULL DEFAULT '',
  door TEXT,                                 -- NULL: automatisch volgens de regel
  tijd TEXT NOT NULL,
  PRIMARY KEY (gebruiker, code)
);

-- Berichten in de eigen inbox (er is geen e-mail).
CREATE TABLE berichten (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gebruiker TEXT NOT NULL REFERENCES gebruikers(id),
  soort TEXT NOT NULL,
  gegevens TEXT NOT NULL DEFAULT '{}',
  tijd TEXT NOT NULL,
  gelezen INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX berichten_gebruiker ON berichten(gebruiker, gelezen);

CREATE TABLE instellingen (sleutel TEXT PRIMARY KEY, waarde INTEGER NOT NULL);

/* ---------- Logboek ---------- */

CREATE TABLE logboek (
  id INTEGER PRIMARY KEY,                    -- doorlopend, zonder gaten
  tijd TEXT NOT NULL,
  wie TEXT,                                  -- gebruikers.id; NULL: naamloos of automatisch
  handeling TEXT NOT NULL,
  soort TEXT NOT NULL,                       -- waarover: voorstel, tekst, gebruiker, aanvraag, melding, instelling, systeem
  doel TEXT NOT NULL,
  gegevens TEXT NOT NULL DEFAULT '{}',
  vorige_hash TEXT NOT NULL,
  hash TEXT NOT NULL UNIQUE
);
CREATE INDEX logboek_doel ON logboek(soort, doel);
CREATE INDEX logboek_wie ON logboek(wie);
CREATE INDEX logboek_handeling ON logboek(handeling);

-- Hulptabel: een rij met iets anders dan 1 laat de hele batch mislukken. Zo gebeurt "mag dit nog?"
-- in dezelfde transactie als de wijziging zelf. Blijft altijd leeg.
CREATE TABLE poort (ok INTEGER NOT NULL CONSTRAINT poort_dicht CHECK (ok = 1));

/* ---------- Onveranderlijk ---------- */

CREATE TRIGGER versies_vast_u BEFORE UPDATE ON versies BEGIN SELECT RAISE(ABORT, 'onveranderlijk: versies'); END;
CREATE TRIGGER versies_vast_d BEFORE DELETE ON versies BEGIN SELECT RAISE(ABORT, 'onveranderlijk: versies'); END;
CREATE TRIGGER logboek_vast_u BEFORE UPDATE ON logboek BEGIN SELECT RAISE(ABORT, 'onveranderlijk: logboek'); END;
CREATE TRIGGER logboek_vast_d BEFORE DELETE ON logboek BEGIN SELECT RAISE(ABORT, 'onveranderlijk: logboek'); END;
CREATE TRIGGER voorstel_versies_vast_u BEFORE UPDATE ON voorstel_versies BEGIN SELECT RAISE(ABORT, 'onveranderlijk: voorstel_versies'); END;
CREATE TRIGGER voorstel_versies_vast_d BEFORE DELETE ON voorstel_versies BEGIN SELECT RAISE(ABORT, 'onveranderlijk: voorstel_versies'); END;
CREATE TRIGGER nazichten_vast_u BEFORE UPDATE ON nazichten BEGIN SELECT RAISE(ABORT, 'onveranderlijk: nazichten'); END;
CREATE TRIGGER nazichten_vast_d BEFORE DELETE ON nazichten BEGIN SELECT RAISE(ABORT, 'onveranderlijk: nazichten'); END;
CREATE TRIGGER adviezen_vast_u BEFORE UPDATE ON adviezen BEGIN SELECT RAISE(ABORT, 'onveranderlijk: adviezen'); END;
CREATE TRIGGER adviezen_vast_d BEFORE DELETE ON adviezen BEGIN SELECT RAISE(ABORT, 'onveranderlijk: adviezen'); END;
CREATE TRIGGER publicaties_vast_u BEFORE UPDATE ON publicaties BEGIN SELECT RAISE(ABORT, 'onveranderlijk: publicaties'); END;
CREATE TRIGGER publicaties_vast_d BEFORE DELETE ON publicaties BEGIN SELECT RAISE(ABORT, 'onveranderlijk: publicaties'); END;

-- INSERT OR REPLACE wist rijen zonder de DELETE-triggers te starten (tenzij recursive_triggers aan
-- staat). Daarom weigeren we ook elke invoeging over een bestaande rij, en dwingen we de keten af.
CREATE TRIGGER versies_keten BEFORE INSERT ON versies
WHEN NEW.nr <> 1 + COALESCE((SELECT MAX(nr) FROM versies WHERE tekst = NEW.tekst), 0)
  OR NEW.vorige_hash <> COALESCE((SELECT hash FROM versies WHERE tekst = NEW.tekst ORDER BY nr DESC LIMIT 1), '')
  OR EXISTS (SELECT 1 FROM versies WHERE id = NEW.id OR hash = NEW.hash)
BEGIN SELECT RAISE(ABORT, 'keten_bezet: versies'); END;
CREATE TRIGGER logboek_keten BEFORE INSERT ON logboek
WHEN NEW.id <> 1 + COALESCE((SELECT MAX(id) FROM logboek), 0)
  OR NEW.vorige_hash <> COALESCE((SELECT hash FROM logboek ORDER BY id DESC LIMIT 1), '')
  OR EXISTS (SELECT 1 FROM logboek WHERE hash = NEW.hash)
BEGIN SELECT RAISE(ABORT, 'keten_bezet: logboek'); END;
CREATE TRIGGER voorstel_versies_nieuw BEFORE INSERT ON voorstel_versies
WHEN EXISTS (SELECT 1 FROM voorstel_versies WHERE voorstel = NEW.voorstel AND nr = NEW.nr)
BEGIN SELECT RAISE(ABORT, 'keten_bezet: voorstel_versies'); END;
CREATE TRIGGER nazichten_nieuw BEFORE INSERT ON nazichten WHEN EXISTS (SELECT 1 FROM nazichten WHERE id = NEW.id)
BEGIN SELECT RAISE(ABORT, 'keten_bezet: nazichten'); END;
CREATE TRIGGER adviezen_nieuw BEFORE INSERT ON adviezen WHEN EXISTS (SELECT 1 FROM adviezen WHERE id = NEW.id)
BEGIN SELECT RAISE(ABORT, 'keten_bezet: adviezen'); END;
CREATE TRIGGER publicaties_nieuw BEFORE INSERT ON publicaties WHEN EXISTS (SELECT 1 FROM publicaties WHERE versie = NEW.versie)
BEGIN SELECT RAISE(ABORT, 'keten_bezet: publicaties'); END;

-- Een voorstel en een account verdwijnen nooit: ze krijgen een andere status.
CREATE TRIGGER voorstellen_blijven BEFORE DELETE ON voorstellen BEGIN SELECT RAISE(ABORT, 'onveranderlijk: voorstellen'); END;
CREATE TRIGGER gebruikers_blijven BEFORE DELETE ON gebruikers BEGIN SELECT RAISE(ABORT, 'onveranderlijk: gebruikers'); END;
