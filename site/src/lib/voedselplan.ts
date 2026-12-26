// Energieplanner voor de voedselvoorraad.
// Behoefte: EFSA, Average Requirement voor energie (Dietary Reference Values, samenvatting 2017, tabel 1), in MJ per dag:
// matig actief (PAL 1,6), voor 1 tot 3 jaar PAL 1,4; per groep het gemiddelde van de tabelwaarden voor beide geslachten.
// Planningswaarde: Sphere Handbook 2018 (WHO, UNHCR, UNICEF, WFP), 2.100 kcal per persoon per dag.
// Producten: USDA FoodData Central, SR Legacy (publiek domein), kcal per 100 g zoals in de verpakking.

export const KCAL_PER_MJ = 238.83;
export const PLANWAARDE = 2100;

const TABEL = {
  baby: [[2.7, 2.8, 2.9, 3.0, 3.1], [2.4, 2.5, 2.6, 2.7, 2.8]],
  j1: [[3.3, 4.3, 4.9], [3.0, 4.0, 4.6]],
  j4: [[6.0, 6.4, 6.7, 7.2, 7.6, 8.1], [5.6, 5.9, 6.3, 6.7, 7.1, 7.5]],
  j10: [[8.1, 8.5, 9.1, 9.8], [7.6, 8.0, 8.4, 8.8]],
  j14: [[10.5, 11.3, 11.9, 12.3], [9.1, 9.3, 9.5, 9.5]],
  j18: [[11.2, 10.8, 10.7, 10.5], [9.0, 8.7, 8.6, 8.5]],
  j60: [[9.6, 9.5], [7.8, 7.7]],
} as const;
const gem = (x: readonly number[]) => x.reduce((a, b) => a + b, 0) / x.length;
const kcal = (mj: number) => Math.round((mj * KCAL_PER_MJ) / 10) * 10;
const groep = (k: keyof typeof TABEL) => kcal((gem(TABEL[k][0]) + gem(TABEL[k][1])) / 2);

/** Leeftijdsgroepen met de gemiddelde behoefte in kcal per dag. Zuigelingen tot 6 maanden: geen waarde (borst- of flesvoeding). */
export const GROEPEN = {
  zuigeling: 0,
  baby: groep('baby'),
  j1: groep('j1'),
  j4: groep('j4'),
  j10: groep('j10'),
  j14: groep('j14'),
  j18: groep('j18'),
  j60: groep('j60'),
  /** Volwassen vrouw plus 2,1 MJ: derde trimester of volledige borstvoeding. */
  zwanger: kcal(gem(TABEL.j18[1]) + 2.1),
} as const;
export type Groep = keyof typeof GROEPEN;
export type Gezin = Partial<Record<Groep, number>>;
export type Rekenwijze = 'leeftijd' | 'plan';

export function behoefte(gezin: Gezin, wijze: Rekenwijze): number {
  return (Object.keys(GROEPEN) as Groep[]).reduce((s, g) => {
    const n = gezin[g] ?? 0;
    return s + n * (g === 'zuigeling' ? 0 : wijze === 'plan' ? PLANWAARDE : GROEPEN[g]);
  }, 0);
}

/** Volgorde van opeten: koelkast, diepvries, vers, houdbaar. */
export const PLAATSEN = ['koelkast', 'diepvries', 'vers', 'houdbaar'] as const;
export type Plaats = (typeof PLAATSEN)[number];

/** [sleutel, FoodData Central id, kcal per 100 g, plaats, koken nodig, gewone verpakking in gram] */
type Rij = readonly [string, number, number, Plaats, boolean, number];
export const PRODUCTEN = [
  ['rijst', 169756, 365, 'houdbaar', true, 1000],
  ['pasta', 168928, 371, 'houdbaar', true, 500],
  ['couscous', 169699, 376, 'houdbaar', true, 500],
  ['havermout', 173904, 379, 'houdbaar', false, 500],
  ['muesli', 171646, 489, 'houdbaar', false, 500],
  ['cornflakes', 174648, 384, 'houdbaar', false, 375],
  ['knackebrod', 172739, 366, 'houdbaar', false, 250],
  ['crackers', 172740, 395, 'houdbaar', false, 200],
  ['bloem', 169761, 364, 'houdbaar', true, 1000],
  ['puree', 170445, 354, 'houdbaar', true, 250],
  ['linzen', 172420, 352, 'houdbaar', true, 500],
  ['kikkererwten', 173800, 139, 'houdbaar', false, 265],
  ['bonen', 175182, 94, 'houdbaar', false, 400],
  ['kidneybonen', 174285, 124, 'houdbaar', false, 250],
  ['erwten', 170104, 69, 'houdbaar', false, 280],
  ['mais', 169214, 67, 'houdbaar', false, 285],
  ['wortelen', 170396, 25, 'houdbaar', false, 265],
  ['tomaten', 170051, 16, 'houdbaar', false, 400],
  ['ravioli', 173329, 97, 'houdbaar', false, 800],
  ['soep', 171163, 63, 'houdbaar', false, 300],
  ['tonijnOlie', 173708, 198, 'houdbaar', false, 110],
  ['tonijnWater', 173709, 86, 'houdbaar', false, 110],
  ['sardines', 175139, 208, 'houdbaar', false, 90],
  ['makreel', 175121, 156, 'houdbaar', false, 90],
  ['cornedbeef', 170602, 250, 'houdbaar', false, 340],
  ['kipBlik', 171110, 185, 'houdbaar', false, 200],
  ['worstjes', 172942, 230, 'houdbaar', false, 200],
  ['salami', 172938, 407, 'houdbaar', false, 200],
  ['pindakaas', 172470, 598, 'houdbaar', false, 350],
  ['noten', 170585, 607, 'houdbaar', false, 200],
  ['zonnebloempitten', 170562, 584, 'houdbaar', false, 200],
  ['rozijnen', 168165, 299, 'houdbaar', false, 250],
  ['abrikozen', 173941, 241, 'houdbaar', false, 250],
  ['perziken', 169930, 44, 'houdbaar', false, 400],
  ['ananas', 169126, 60, 'houdbaar', false, 550],
  ['appelmoes', 171696, 68, 'houdbaar', false, 700],
  ['confituur', 169641, 278, 'houdbaar', false, 450],
  ['honing', 169640, 304, 'houdbaar', false, 450],
  ['suiker', 169655, 387, 'houdbaar', false, 1000],
  ['olie', 171413, 884, 'houdbaar', false, 900],
  ['melkpoeder', 170876, 496, 'houdbaar', false, 500],
  ['melk', 171265, 61, 'houdbaar', false, 1000],
  ['sojadrank', 172446, 54, 'houdbaar', false, 1000],
  ['cacao', 169593, 228, 'houdbaar', false, 250],
  ['chocolade', 170273, 598, 'houdbaar', false, 100],
  ['koekjes', 172725, 450, 'houdbaar', false, 250],
  ['repen', 167542, 471, 'houdbaar', false, 150],
  ['brood', 172688, 252, 'vers', false, 800],
  ['aardappelen', 170026, 77, 'vers', true, 1000],
  ['appels', 171688, 52, 'vers', false, 1000],
  ['bananen', 173944, 89, 'vers', false, 1000],
  ['kaas', 171241, 356, 'koelkast', false, 300],
  ['eieren', 171287, 143, 'koelkast', true, 360],
  ['boter', 173410, 717, 'koelkast', false, 250],
] as const satisfies readonly Rij[];
export type ProductId = (typeof PRODUCTEN)[number][0];

export type Lijn = { product: ProductId | 'eigen'; naam?: string; gram: number; kcal100?: number; plaats?: Plaats };

const rij = (p: string) => PRODUCTEN.find((r) => r[0] === p) as Rij | undefined;
export const kcalVan = (l: Lijn) => (Math.max(0, l.gram) * (l.kcal100 ?? rij(l.product)?.[2] ?? 0)) / 100;
export const plaatsVan = (l: Lijn): Plaats => l.plaats ?? rij(l.product)?.[3] ?? 'houdbaar';
export const koken = (l: Lijn) => rij(l.product)?.[4] ?? false;

export function bereken(gezin: Gezin, voorraad: Lijn[], doelDagen: number, wijze: Rekenwijze) {
  const perDag = behoefte(gezin, wijze);
  const som = (f: (l: Lijn) => boolean) => voorraad.filter(f).reduce((s, l) => s + kcalVan(l), 0);
  const totaal = som(() => true);
  const koud = som((l) => !koken(l));
  const nodig = perDag * doelDagen;
  const dagen = (k: number) => (perDag ? k / perDag : 0);
  const volgorde = PLAATSEN.map((plaats) => {
    const lijnen = voorraad.filter((l) => plaatsVan(l) === plaats);
    return { plaats, lijnen, dagen: dagen(lijnen.reduce((s, l) => s + kcalVan(l), 0)) };
  }).filter((x) => x.lijnen.length);
  return { perDag, totaal, dagen: dagen(totaal), dagenKoud: dagen(koud), nodig, tekort: Math.max(0, nodig - totaal), volgorde };
}
