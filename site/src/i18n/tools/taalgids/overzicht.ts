// Welke zinnen en welke talen de taalgids kent. De vertalingen staan per taal in <code>.json en
// worden pas geladen als iemand die taal kiest. Hoe je een taal toevoegt of naleest: docs/hulpmiddelen-zorg-en-voorraad.md.

export const RUBRIEKEN = ['hulp', 'medisch', 'lichaam', 'vermist', 'weg', 'water', 'opvang', 'gevaar', 'kinderen', 'tijd'] as const;
export type Rubriek = (typeof RUBRIEKEN)[number];
export type Zin = { id: string; rubriek: Rubriek; janee?: boolean };

// `?` achter een id: een vraag waarop je met ja of nee kunt antwoorden.
const PER_RUBRIEK: Record<Rubriek, string> = {
  hulp: 'help niet_spreken wijs_antwoord tolk? bel112 ambulance politie brandweer telefoon? ja nee weetniet dank begrijp_niet',
  medisch: 'waar_pijn pijn? adem? bloed? hoofd_gestoten? bewusteloos? allergie? medicatie? toon_medicatie zwanger? suikerziekte? hart? astma? epilepsie? koorts? braken? diarree? gevoel? bewegen? sinds_wanneer niet_bewegen liggen aanraken? blijf_bij_u dokter ik_allergie ik_medicijn insuline reageert_niet ademt_niet',
  lichaam: 'hoofd nek borst buik rug arm hand been voet oog',
  vermist: 'zoek_persoon gezien? zoek_kind waar_laatst naam leeftijd schrijf',
  weg: 'waar_ben_ik ziekenhuis opvangplaats veilig_hier? kaart links rechts rechtdoor',
  water: 'water eten drinkbaar? babyvoeding toilet dorst? honger?',
  opvang: 'slapen koud papieren_kwijt papieren_toon asiel opladen',
  gevaar: 'gevaar ga_weg brand gas binnen niet_drinken volg_mij stop niet_aanraken bedreigd',
  kinderen: 'ouders je_bent_veilig hoe_heet_je ik_help_je',
  tijd: 'wanneer hoe_laat nu vandaag morgen gisteren uren dagen hoeveel_personen',
};

export const ZINNEN: Zin[] = RUBRIEKEN.flatMap((rubriek) =>
  PER_RUBRIEK[rubriek].split(' ').map((s) => (s.endsWith('?') ? { id: s.slice(0, -1), rubriek, janee: true } : { id: s, rubriek })));

/** `eigen`: de naam van de taal in die taal zelf. `spraak`: voorkeur voor de stem als die afwijkt van de code. */
export type GidsTaal = { code: string; eigen: string; rtl?: boolean; spraak?: string };
export const TALEN_GIDS: GidsTaal[] = [
  { code: 'nl', eigen: 'Nederlands' }, { code: 'fr', eigen: 'Français' }, { code: 'de', eigen: 'Deutsch' }, { code: 'en', eigen: 'English', spraak: 'en-GB' },
  { code: 'es', eigen: 'Español', spraak: 'es-ES' }, { code: 'it', eigen: 'Italiano' }, { code: 'pt', eigen: 'Português', spraak: 'pt-PT' }, { code: 'ro', eigen: 'Română' },
  { code: 'pl', eigen: 'Polski' }, { code: 'bg', eigen: 'Български' }, { code: 'cs', eigen: 'Čeština' }, { code: 'sk', eigen: 'Slovenčina' }, { code: 'hu', eigen: 'Magyar' },
  { code: 'hr', eigen: 'Hrvatski, bosanski, srpski' }, { code: 'sl', eigen: 'Slovenščina' }, { code: 'el', eigen: 'Ελληνικά' },
  { code: 'sv', eigen: 'Svenska' }, { code: 'da', eigen: 'Dansk' }, { code: 'fi', eigen: 'Suomi' }, { code: 'et', eigen: 'Eesti' }, { code: 'lv', eigen: 'Latviešu' }, { code: 'lt', eigen: 'Lietuvių' },
  { code: 'uk', eigen: 'Українська' }, { code: 'ru', eigen: 'Русский' }, { code: 'tr', eigen: 'Türkçe' },
  { code: 'ar', eigen: 'العربية', rtl: true }, { code: 'fa', eigen: 'فارسی', rtl: true }, { code: 'so', eigen: 'Soomaali' },
];
export type TaalBestand = { status: string; zinnen: Record<string, string>; weggelaten?: string[] };
