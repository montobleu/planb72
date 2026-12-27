// Onderscheidingen: een vaste lijst met regels. Alleen aanvaard en behandeld werk telt; een geweigerd
// voorstel levert niets op. Naam en betekenis in vier talen: public/bijdragen/woorden.js.
import { alle, een, voegIn, doe, bericht, nu, instellingen, stap } from './db.js';
import { niveau } from './rechten.js';

/** code: regel op de statistiek van een gebruiker (zie statistiek hieronder). */
export const REGELS = {
  eerste: (s) => s.aanvaard >= 1,
  'verbeteraar-10': (s) => s.aanvaard >= 10,
  'verbeteraar-50': (s) => s.aanvaard >= 50,
  'verbeteraar-100': (s) => s.aanvaard >= 100,
  'verbeteraar-500': (s) => s.aanvaard >= 500,
  'nakijker-10': (s) => s.nagekeken >= 10,
  'nakijker-100': (s) => s.nagekeken >= 100,
  bron: (s) => s.bronnen >= 1,
  noodnummer: (s) => s.noodnummers >= 1,
  'vertaler-fr': (s) => s.fr >= 5,
  'vertaler-de': (s) => s.de >= 5,
  'vertaler-en': (s) => s.en >= 5,
  jaar: (s) => s.aanvaard >= 5 && s.dagen >= 365,
};
/** Alleen door een beheerder te geven, met motivatie. */
export const VERDIENSTE = 'verdienste';
export const CODES = [...Object.keys(REGELS), VERDIENSTE];

export const verdiend = (s) => Object.keys(REGELS).filter((k) => REGELS[k](s));

/** Cijfers over het werk van een gebruiker. "Nagekeken" telt pas als het voorstel beslist is. */
export async function statistiek(env, id) {
  const a = await een(env, `SELECT COUNT(*) AS aanvaard, MIN(v.gemaakt) AS eerste, MAX(v.gemaakt) AS laatste,
      SUM(json_extract(v.kenmerken, '$.bron') = 1) AS bronnen, SUM(json_extract(v.kenmerken, '$.noodnummer') = 1) AS noodnummers,
      SUM(t.taal = 'fr') AS fr, SUM(t.taal = 'de') AS de, SUM(t.taal = 'en') AS en
    FROM voorstellen v JOIN teksten t ON t.id = v.tekst WHERE v.auteur = ? AND v.status = 'aanvaard'`, id);
  const n = await een(env, `SELECT COUNT(DISTINCT n.voorstel) AS nagekeken FROM nazichten n JOIN voorstellen v ON v.nr = n.voorstel
    WHERE n.gebruiker = ? AND n.oordeel IN ('goed', 'wijzigen') AND v.status IN ('aanvaard', 'geweigerd') AND COALESCE(v.auteur, '') <> n.gebruiker`, id);
  return {
    aanvaard: a.aanvaard, bronnen: a.bronnen ?? 0, noodnummers: a.noodnummers ?? 0, fr: a.fr ?? 0, de: a.de ?? 0, en: a.en ?? 0,
    dagen: a.eerste ? Math.floor((Date.parse(a.laatste) - Date.parse(a.eerste)) / 86_400_000) : 0, nagekeken: n.nagekeken,
  };
}

/** Na een beslissing: nieuwe onderscheidingen en de automatische rang "ervaren bijdrager". */
export async function werkBij(env, gebruikers) {
  for (const id of new Set(gebruikers.filter(Boolean))) {
    await doe(env, async () => {
      const g = await een(env, 'SELECT * FROM gebruikers WHERE id = ? AND verwijderd IS NULL', id);
      if (!g) return { stappen: [], log: [] };
      const s = await statistiek(env, id);
      const heeft = new Set((await alle(env, 'SELECT code FROM onderscheidingen WHERE gebruiker = ?', id)).map((o) => o.code));
      const stappen = [], log = [];
      for (const code of verdiend(s).filter((c) => !heeft.has(c))) {
        stappen.push(voegIn(env, 'onderscheidingen', { gebruiker: id, code, tijd: nu() }), bericht(env, id, 'onderscheiding', { code }));
        log.push({ handeling: 'onderscheiding', soort: 'gebruiker', doel: id, gegevens: { code } });
      }
      const inst = await instellingen(env);
      const dagen = (Date.now() - Date.parse(g.gemaakt)) / 86_400_000;
      if (niveau(g.rang) < niveau('ervaren') && s.aanvaard >= inst.ervaren_aantal && dagen >= inst.ervaren_dagen) {
        stappen.push(stap(env, "UPDATE gebruikers SET rang = 'ervaren' WHERE id = ? AND rang = 'bijdrager'", id), bericht(env, id, 'rang', { rang: 'ervaren' }));
        log.push({ handeling: 'rang', soort: 'gebruiker', doel: id, gegevens: { van: g.rang, naar: 'ervaren', reden: 'automatisch' } });
      }
      return { stappen, log };
    });
  }
}
