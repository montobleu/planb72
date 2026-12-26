// Straatniveau met verbinding: laadt de regiopakketten die in beeld komen.
// De gewone straatnamen staan alleen in de regiopakketten (zoomniveau 14 of 15) en worden vanaf
// zoomniveau 15 getoond. Staat een regio niet op het toestel, dan halen we ze online op zodra je
// inzoomt (vanaf zoomniveau 12), zodat straten en straatnamen altijd verschijnen.
// Zonder verbinding gelden alleen de gedownloade regio's.

import type * as maplibregl from 'maplibre-gl';
import { pakketLagen } from './kaartstijl';
import type { Kaartpakket } from './kaarten';

const VANAF_ZOOM = 12;
const MAX_ONLINE = 4;

type Opties = {
  pakketten: Kaartpakket[];
  /** Id's van pakketten die al in de stijl zitten (lokaal of online). */
  aanwezig: Set<string>;
  licht: boolean;
  taal: string;
  /** Na het toevoegen of weghalen van een regio (voor de namen over een satellietbeeld). */
  gewijzigd?: (id: string, erbij: boolean) => void;
};

const snijdt = (a: [number, number, number, number], b: maplibregl.LngLatBounds) =>
  a[0] <= b.getEast() && a[2] >= b.getWest() && a[1] <= b.getNorth() && a[3] >= b.getSouth();

export function volgStraatniveau(kaart: maplibregl.Map, { pakketten, aanwezig, licht, taal, gewijzigd }: Opties) {
  const regios = pakketten.filter((p) => p.groep === 'regio');
  const online: string[] = []; // volgorde van toevoegen, oudste eerst

  // Nieuwe basislagen komen onder de eigen lagen (punten, zones, route), boven de basiskaart.
  // Heeft de stijl een anker (lib/beeldlagen.ts), dan komen ze daaronder: ook onder het satellietbeeld.
  const eersteEigenLaag = () => {
    if (kaart.getLayer('anker-beeld')) return 'anker-beeld';
    const stijl = kaart.getStyle();
    const bronnen = stijl.sources ?? {};
    return stijl.layers?.find((l) => 'source' in l && l.source && (bronnen as Record<string, maplibregl.SourceSpecification>)[l.source as string]?.type !== 'vector')?.id;
  };

  function voegToe(p: Kaartpakket) {
    kaart.addSource(p.id, {
      type: 'vector',
      url: `pmtiles://${location.origin}${p.pad}`,
      bounds: p.bbox,
      attribution: '© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://protomaps.com">Protomaps</a>',
    });
    const voor = eersteEigenLaag();
    for (const laag of pakketLagen(p.id, licht, taal)) kaart.addLayer(laag, voor);
    online.push(p.id);
    aanwezig.add(p.id);
    gewijzigd?.(p.id, true);
  }

  function verwijder(id: string) {
    for (const l of kaart.getStyle().layers ?? []) if (l.id.startsWith(`${id}-`)) kaart.removeLayer(l.id);
    if (kaart.getSource(id)) kaart.removeSource(id);
    online.splice(online.indexOf(id), 1);
    aanwezig.delete(id);
    gewijzigd?.(id, false);
  }

  function bijwerken() {
    if (!navigator.onLine || kaart.getZoom() < VANAF_ZOOM) return;
    // De kaart kan al bewegen (bv. inzoomen op een route) voor de stijl geladen is; dan nog niets toevoegen.
    if (!kaart.getStyle()) return;
    const beeld = kaart.getBounds();
    const nodig = regios.filter((p) => snijdt(p.bbox, beeld) && !aanwezig.has(p.id));
    for (const p of nodig) {
      // Hou het aantal online regio's beperkt; ruim de oudste op die niet meer in beeld is.
      while (online.length >= MAX_ONLINE) {
        const weg = online.find((id) => !snijdt(regios.find((r) => r.id === id)!.bbox, beeld)) ?? online[0];
        verwijder(weg);
      }
      voegToe(p);
    }
  }

  kaart.on('moveend', bijwerken);
  // 'style.load' en niet 'load': dat laatste blijft uit zolang er één tegel niet binnenkomt.
  if (kaart.isStyleLoaded()) bijwerken();
  else kaart.once('style.load', bijwerken);
}
