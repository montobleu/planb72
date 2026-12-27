// Gedeelde basiskaart voor alle kaartpagina's van de app.
// De tegels komen uit alle kaartpakketten samen, eerst van het toestel (lib/kaartbron.ts).

import * as maplibregl from 'maplibre-gl';
// De worker als eigen bestand meeleveren; MapLibre zoekt hem anders naast een bestand dat niet bestaat.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { smaakVan } from './kaartstijl';
import { maakKaartbron } from './kaartbron';
import { overzicht, opToestel, lokaleNamen } from './kaarten';
import { gekozenLanden } from './landkeuze';
import { getekendSchema, volgWijzigingen } from './kleurschema';
import { klant } from '../i18n/klant';

export type Basiskaart = {
  stijl: maplibregl.StyleSpecification;
  /** Aantal pakketten op dit toestel. */
  lokaal: number;
  licht: boolean;
  /** Korte uitleg voor de gebruiker, of leeg. */
  melding: string;
};

/** Bouw de stijl van de basiskaart. Roept u één keer per pagina op. */
export async function basiskaart(taal = 'nl'): Promise<Basiskaart> {
  maplibregl.setWorkerUrl(workerUrl);
  const licht = getekendSchema() === 'light';
  const pakketten = await overzicht();
  const lokaal = await opToestel();
  const basis = maakKaartbron(pakketten, lokaal, licht, taal);
  const tekst = klant().kaart;
  const melding =
    !basis.iets
      ? tekst.geenKaart
      : !navigator.onLine
        ? tekst.offline(lokaleNamen(basis.lokaal, gekozenLanden()))
        : '';
  return {
    stijl: {
      version: 8,
      glyphs: `${location.origin}/kaart/fonts/{fontstack}/{range}.pbf`,
      sprite: `${location.origin}/kaart/sprites/${licht ? 'light' : 'dark'}`,
      sources: basis.bronnen,
      layers: [{ id: 'achtergrond', type: 'background', paint: { 'background-color': licht ? '#e9ecef' : smaakVan(false).earth } }, ...basis.lagen],
    },
    lokaal: lokaal.size,
    licht,
    melding,
  };
}

/** Een andere kleurstijl vraagt een nieuwe kaart; herladen is eenvoudig en betrouwbaar. */
export function herlaadBijKleurwissel() {
  document.addEventListener('pb72-kleurschema', () => location.reload());
  volgWijzigingen();
}

/** Uitleg bij een kaartfout: een onbereikbaar online pakket is geen probleem als er een lokale kaart is. */
export function kaartfoutTekst(fout: unknown, lokaal: number) {
  const netwerk = /fetch|network|load/i.test(String((fout as Error)?.message ?? ''));
  const tekst = klant().kaart;
  if (!netwerk) return tekst.onvolledig;
  return lokaal ? tekst.serverWeg : tekst.niets;
}
