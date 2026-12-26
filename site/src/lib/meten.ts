// Schatten en meten zonder meettoestel. Alle lengtes in meter, hoeken in graden.
const RAD = Math.PI / 180;

/** Duimsprong: sprong in meter maal armlengte gedeeld door oogafstand (gemiddeld 10). */
export const duimsprong = (sprong: number, arm = 0.65, ogen = 0.065) => (sprong * arm) / ogen;

/** Afstand tot iets met een bekende hoogte: `mm` is wat je op armlengte (m) op een liniaal afleest. */
export const afstandUitLiniaal = (hoogte: number, mm: number, arm = 0.65) => (hoogte * arm) / (mm / 1000);
/** Afstand tot iets met een bekende hoogte onder een gemeten hoek tussen voet en top. */
export const afstandUitHoek = (hoogte: number, hoek: number) => hoogte / (2 * Math.tan((hoek * RAD) / 2));

/** Hoogte van een boom of gebouw: afstand, hoek naar de top en hoek naar de voet (negatief als de voet lager ligt dan je oog). */
export const hoogteUitHoeken = (afstand: number, top: number, voet: number) => afstand * (Math.tan(top * RAD) - Math.tan(voet * RAD));
/** Hoogte met de schaduw: verhouding tussen een stok en zijn schaduw. */
export const hoogteUitSchaduw = (stok: number, schaduwStok: number, schaduw: number) => (stok * schaduw) / schaduwStok;

/** Helling in procent bij een hoek. */
export const procent = (hoek: number) => Math.tan(hoek * RAD) * 100;

/** Standen uit de hellingsensor (deviceorientation): beta en gamma in graden. */
export function helling(beta: number, gamma: number) {
  const b = beta * RAD, g = gamma * RAD;
  return {
    /** Hoek van de lange zijde met het horizontale vlak: richt de bovenkant van het toestel naar het doel. */
    lang: Math.asin(Math.sin(b)) / RAD,
    /** Hoek van de korte zijde. */
    kort: Math.asin(Math.max(-1, Math.min(1, -Math.sin(g) * Math.cos(b)))) / RAD,
    /** Totale helling van het schermvlak (0 = waterpas). */
    totaal: Math.acos(Math.max(-1, Math.min(1, Math.abs(Math.cos(b) * Math.cos(g))))) / RAD,
    /** Toestel rechtop op een zijkant: hoe scheef die kant staat (0 = waterpas), in graden tussen -45 en 45. */
    kant: (() => { const a = Math.atan2(-Math.cos(b) * Math.sin(g), Math.sin(b)) / RAD; return a - Math.round(a / 90) * 90; })(),
  };
}

/** Bankkaart, ISO/IEC 7810 ID-1: 85,60 bij 53,98 mm. */
export const KAART_MM = { lang: 85.6, kort: 53.98 };

/** Afstand uit passen. `per100`: aantal passen voor 100 meter. */
export const passenNaarMeter = (passen: number, per100: number) => (passen / per100) * 100;

export type Tocht = { km: number; stijgen: number; dalen: number; snelheid: number; terrein: number };
/**
 * Looptijd in uren, zonder pauzes.
 * vlot: Naismith, 1 uur per `snelheid` km plus 1 uur per 600 m stijgen.
 * rustig: rekenwijze van de bergsportverenigingen (300 m stijgen en 500 m dalen per uur, 4 km per uur;
 * de kleinste van beide tijden telt voor de helft). Nooit korter dan vlot.
 * `terrein`: 1 op een pad, 0,6 naast het pad (Tobler): de snelheid over de grond wordt ermee vermenigvuldigd.
 */
export function looptijd({ km, stijgen, dalen, snelheid, terrein }: Tocht): { vlot: number; rustig: number } {
  const vlot = km / (snelheid * terrein) + stijgen / 600;
  const vlak = km / (Math.min(4, snelheid) * terrein), hoogte = stijgen / 300 + dalen / 500;
  return { vlot, rustig: Math.max(vlot, Math.max(vlak, hoogte) + Math.min(vlak, hoogte) / 2) };
}
