// Alle bronnen van PlanB72, voor de pagina Bronnen. Nergens anders op de site staat een bronnenlijst.
// Elke bron komt één keer voor. Bij het bouwen verzameld uit:
//   - de teksten: `bronnen` in de frontmatter en de regels "Bron: [naam](url)" (lib/rehype-bron.mjs haalt die uit de pagina);
//   - de landinfo (data/landen);
//   - de hulpmiddelen (HULPMIDDELEN hieronder);
//   - het bronnenregister (data/bronnen/register.json): kaarten, naslagwerken en alles wat verder geraadpleegd is.
import { APP } from '../i18n/app';
import type { Taal } from '../i18n/talen';
import { landenVoor } from './data';
import { inhoud, type Soort } from './inhoud';
import { bronTitel, register } from './register';
import { bronnenUitTekst } from './rehype-bron.mjs';

export type Vermelding = { url: string; naam: string; adres?: string; licentie?: string };
export type Bronnen = { teksten: Vermelding[]; kaarten: Vermelding[]; naslag: Vermelding[]; landen: { land: string; bronnen: Vermelding[] }[]; aantal: number };

/** Bronnen van de rekenhulpen en andere app-pagina's zonder eigen tekstbestand. */
const HULPMIDDELEN = [
  // bibliotheek
  'https://library.kiwix.org/',
  'https://download.kiwix.org/zim/',
  'https://wiki.openzim.org/wiki/ZIM_file_format',
  // coordinaten
  'https://www.vlaanderen.be/digitaal-vlaanderen/van-lambert-1972-naar-lambert-2008/omzettingsmethoden',
  'https://orbi.uliege.be/bitstream/2268/131003/1/BEREF',
  'https://www.vlaanderen.be/datavindplaats/catalogus/testdata-transformatie-lambert-72-naar-lambert-2008-coordinaten',
  'https://www.nsgi.nl/coordinatenstelsels-en-transformaties/coordinatentransformaties/rdnap-etrs89-rdnaptrans',
  'https://earth-info.nga.mil/',
  // energie
  'https://power.larc.nasa.gov/',
  'https://www.ready.gov/power-outages',
  'https://www.bbk.bund.de/SharedDocs/Downloads/DE/Mediathek/Publikationen/Buergerinformationen/stromausfall-vorsorge-selbsthilfe.pdf?__blob=publicationFile&v=17',
  // fluit
  'https://www.alpenverein.de/artikel/so-geht-das-notfall-alpin_62bc1334-e9c7-4d8b-8a02-89dd681cbb83',
  'https://www.nps.gov/subjects/healthandsafety/upload/NPS-Outdoor-Emergency-Plan-508c.pdf',
  'https://www.itu.int/dms_pubrec/itu-r/rec/m/R-REC-M.1677-1-200910-I!!PDF-E.pdf',
  // gevoelstemperatuur
  'https://cdn.knmi.nl/system/data_center_publications/files/000/068/402/original/TR309.pdf',
  'https://www.canada.ca/en/services/environment/weather/severeweather/wind-chill-index.html',
  'https://www.wpc.ncep.noaa.gov/html/heatindex_equation.shtml',
  'https://www.weather.gov/ama/heatindex',
  'https://www.meteo.be/nl/info/weerwoorden/beaufortschaal',
  // meten
  'https://archive.org/details/milmanual-fm-3-25.26-map-reading-and-land-navigation',
  'https://www.almanac.com/how-estimate-distance-your-thumb',
  'https://www.ordnancesurvey.co.uk/blog/why-were-adjusting-naismiths-rule',
  'https://www.alpenverein.de/artikel/tourenplanung-so-planst-du-deine-bergwanderung_33b4c02b-bb81-492e-be09-8213b2d00649',
  'https://arxiv.org/abs/2303.16065',
  'https://www.iso.org/standard/70483.html',
  // metronoom
  'https://www.erc.edu/media/p5ymaeej/gl2025_layperson_book_ipdf-v11-e.pdf',
  'https://www.gezondheidenwetenschap.be/richtlijnen/reanimatie-cardiopulmonale-resuscitatie-of-cpr',
  'https://www.rodekruis.be/storage/main/2026-affiche-reanimeren-en-defibrilleren.pdf',
  'https://www.resus.org.uk/node/36439',
  // noodnummers
  'https://www.112.be',
  // omrekenen
  'https://www.nist.gov/pml/special-publication-811',
  'https://fdc.nal.usda.gov/',
  'https://www.rivm.nl/documenten/huishoudelijke-maten-portie-online',
  // onweer
  'https://www.meteo.be/nl/info/veelgestelde-vragen/hoe-je-beschermen-tegen-gevaarlijk-weer/hoe-bescherm-ik-me-tegen-bliksem',
  'https://www.nps.gov/grca/planyourvisit/lightning-danger.htm',
  'https://cdn.knmi.nl/knmi/pdf/bibliotheek/weerbrochures/FS_Onweer.pdf',
  // schuilen
  'https://www.berlin.de/ba-tempelhof-schoeneberg/service/bevoelkerungsschutz/artikel.1656638.php',
  // signalen
  'https://www.iaru-r1.org/index.php/emergency-communications/emergency-communications-frequencies',
  // sterren
  'https://codeberg.org/astronexus/hyg',
  'https://github.com/ofrohn/d3-celestial',
  'https://ssd.jpl.nasa.gov/horizons/',
  'https://www.naturalearthdata.com/',
  // voedsel
  'https://www.efsa.europa.eu/sites/default/files/2017_09_DRVs_summary_report.pdf',
  'https://emergency.unhcr.org/sites/default/files/2024-05/SphereFS%2BN.pdf',
  'https://crisiscentrum.be/nl/risicos-belgie/maatschappelijke-risicos/verstoring-van-elektriciteit',
  'https://www.ready.gov/food',
  // water-zuiveren
  'https://www.cdc.gov/water-emergency/about/index.html',
  'https://www.epa.gov/ground-water-and-drinking-water/emergency-disinfection-drinking-water',
  'https://www.ready.gov/water',
  'https://fema.gov/node/what-are-emergency-water-sources-if-im-running-out-clean-water',
  'https://wedc-knowledge.lboro.ac.uk/resources/who_notes/WHO_TNE_ALL.pdf',
  'https://www.cdc.gov/yellow-book/hcp/preparing-international-travelers/water-disinfection-for-travelers.html',
  // zon-en-maan
  'https://gml.noaa.gov/grad/solcalc/calcdetails.html',
  'https://aa.usno.navy.mil/faq/RST_defs',
];

const SOORTEN: Soort[] = ['scenarios', 'gidsen', 'eerstehulp'];
const isWeb = (u: unknown): u is string => typeof u === 'string' && /^https?:\/\//.test(u);
/** Met of zonder https, www of schuine streep op het einde: dezelfde bron. */
const sleutel = (u: string) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
/** Hebben verschillende bronnen dezelfde naam, dan staat het adres erbij. */
function onderscheid(lijst: Vermelding[]) {
  const aantal = new Map<string, number>();
  for (const b of lijst) aantal.set(b.naam.toLowerCase(), (aantal.get(b.naam.toLowerCase()) ?? 0) + 1);
  for (const b of lijst) {
    if (aantal.get(b.naam.toLowerCase()) === 1) continue;
    const adres = decodeURI(sleutel(b.url));
    b.adres = adres.length > 70 ? `…${adres.slice(-68)}` : adres;
  }
  return lijst;
}

export async function alleBronnen(taal: Taal): Promise<Bronnen> {
  const gezien = new Set<string>();
  const licenties = new Map(register.map((r) => [sleutel(r.url), r.licentie]));
  const neem = (lijst: Vermelding[], url: unknown, naam?: string, licentie = false) => {
    if (!isWeb(url) || gezien.has(sleutel(url))) return;
    gezien.add(sleutel(url));
    lijst.push({ url, naam: naam || bronTitel(url), licentie: licentie ? licenties.get(sleutel(url)) : undefined });
  };
  const opNaam = (lijst: Vermelding[]) => onderscheid(lijst).sort((a, b) => a.naam.localeCompare(b.naam, taal, { sensitivity: 'base', numeric: true }) || a.url.localeCompare(b.url));
  const register_ = (re: RegExp) => register.filter((r) => r.gebruikt_in?.some((g) => re.test(g)));

  // Eerst de kaarten en naslagwerken: daar hoort de licentie bij, ook als een tekst dezelfde bron gebruikt.
  const kaarten: Vermelding[] = [], naslag: Vermelding[] = [], teksten: Vermelding[] = [];
  for (const r of register_(/^(kaart|basiskaart)/)) neem(kaarten, r.url, r.naam, true);
  for (const r of register_(/^naslag/)) neem(naslag, r.url, r.naam, true);

  // De teksten in de taal van de pagina; zonder vertaling de Nederlandse.
  for (const soort of SOORTEN) {
    for (const { origineel, vertaling } of await inhoud(soort, taal)) {
      const t = vertaling ?? origineel;
      for (const b of [...bronnenUitTekst(t.body ?? ''), ...t.data.bronnen]) neem(teksten, b.url, b.naam);
    }
  }
  for (const b of [...APP[taal].nummers.nietLuktBronnen, ...APP[taal].eerstehulp.officieel]) neem(teksten, b.url, b.naam);
  for (const url of HULPMIDDELEN) neem(teksten, url, undefined, true);

  const landinfo = landenVoor(taal).map((l) => {
    const bronnen: Vermelding[] = [];
    for (const u of [
      ...l.noodnummers.map((n) => n.bron), ...l.kanalen.map((k) => k.bron),
      l.nucleair.bron, l.nucleair.zones_bron, l.nucleair.jodium_bron,
      l.schuilen.bron, l.schuilen.netwerk_bron, l.voorraad.water_bron.tekst, l.voorraad.advies_bron,
    ]) neem(bronnen, u);
    for (const r of register_(/^landinfo/)) if (r.land?.toLowerCase() === l.code) neem(bronnen, r.url, r.naam);
    return { land: l.naam, code: l.code, bronnen: opNaam(bronnen) };
  }).filter((l) => l.bronnen.length);

  // Wat verder in het register staat.
  for (const r of register) neem(teksten, r.url, r.naam);

  const [eigen, ...andere] = landinfo;
  return {
    teksten: opNaam(teksten), kaarten: opNaam(kaarten), naslag: opNaam(naslag),
    landen: [eigen, ...andere.sort((a, b) => a.land.localeCompare(b.land, taal))],
    aantal: gezien.size,
  };
}
