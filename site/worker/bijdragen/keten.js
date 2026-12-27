// Hashketen van versies en logboek. Zuiver, zonder afhankelijkheden: de Worker, de scripts in
// site/scripts/ en de tests gebruiken dezelfde code, zodat een export overal na te rekenen is.

const enc = new TextEncoder();

export async function sha256(tekst) {
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(tekst)));
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

// Een lijst in JSON heeft vaste grenzen tussen de velden: "ab"+"c" en "a"+"bc" geven een andere hash.
const versieVelden = (v) => [v.tekst, v.nr, v.inhoud_hash, v.auteur ?? null, v.herkomst, v.voorstel ?? null, v.aanvaard_door ?? null, v.nakijkers, v.git ?? null, v.toelichting, v.tijd, v.vorige_hash];
const logVelden = (r) => [r.id, r.tijd, r.wie ?? null, r.handeling, r.soort, r.doel, r.gegevens, r.vorige_hash];

export const versieHash = (v) => sha256(JSON.stringify(versieVelden(v)));
export const logHash = (r) => sha256(JSON.stringify(logVelden(r)));

/** Een versie klaarmaken om in te voegen: inhoud_hash en hash erbij. */
export async function maakVersie(v) {
  const rij = {
    auteur: null, voorstel: null, aanvaard_door: null, nakijkers: '[]', git: null, toelichting: '', vorige_hash: '',
    ...v, inhoud_hash: await sha256(v.inhoud),
  };
  return { ...rij, hash: await versieHash(rij) };
}

export const VERSIE_KOLOMMEN = ['tekst', 'nr', 'inhoud', 'inhoud_hash', 'auteur', 'herkomst', 'voorstel', 'aanvaard_door', 'nakijkers', 'git', 'toelichting', 'tijd', 'vorige_hash', 'hash'];
export const LOG_KOLOMMEN = ['id', 'tijd', 'wie', 'handeling', 'soort', 'doel', 'gegevens', 'vorige_hash', 'hash'];

/** Controleer het logboek (op volgorde van id). Geeft een lijst met fouten; leeg is goed. */
export async function controleerLogboek(rijen) {
  const fouten = [];
  let vorige = '', nr = 0;
  for (const r of rijen) {
    nr++;
    if (r.id !== nr) { fouten.push(`logboek ${r.id}: verwacht nummer ${nr}`); nr = r.id; }
    if (r.vorige_hash !== vorige) fouten.push(`logboek ${r.id}: sluit niet aan op de vorige regel`);
    if ((await logHash(r)) !== r.hash) fouten.push(`logboek ${r.id}: inhoud klopt niet met de hash`);
    vorige = r.hash;
  }
  return fouten;
}

/** Controleer de versies (op volgorde van tekst en nr). */
export async function controleerVersies(rijen) {
  const fouten = [];
  const laatste = new Map();
  for (const v of rijen) {
    const vorige = laatste.get(v.tekst);
    if (v.nr !== (vorige?.nr ?? 0) + 1) fouten.push(`${v.tekst} versie ${v.nr}: verwacht nummer ${(vorige?.nr ?? 0) + 1}`);
    if (v.vorige_hash !== (vorige?.hash ?? '')) fouten.push(`${v.tekst} versie ${v.nr}: sluit niet aan op de vorige versie`);
    if ((await sha256(v.inhoud)) !== v.inhoud_hash) fouten.push(`${v.tekst} versie ${v.nr}: tekst klopt niet met de hash`);
    if ((await versieHash(v)) !== v.hash) fouten.push(`${v.tekst} versie ${v.nr}: gegevens kloppen niet met de hash`);
    laatste.set(v.tekst, { nr: v.nr, hash: v.hash });
  }
  return fouten;
}
