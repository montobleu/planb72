// Een kaartpakket openen, waar het ook staat: in de browser (OPFS), in de opslag van de iOS- of Android-app,
// of op een adres dat Range-aanvragen kent (de website, de cache of het startprogramma).
import { PMTiles, FileSource, type Source } from 'pmtiles';
import { onderData, schil } from './schil';
import { appDeel, SchijfBlob, type SchijfDeel } from './schijf';

function deelBron(d: SchijfDeel): Source {
  const blob = new SchijfBlob(d);
  return {
    getKey: () => d.url,
    getBytes: async (begin, lengte) => ({ data: await blob.slice(begin, begin + lengte).arrayBuffer() }),
  };
}

export function openPmtiles(p: { pad: string; bytes: number }, bestand: File | SchijfDeel | 'cache' | undefined): PMTiles {
  if (bestand instanceof File) return new PMTiles(new FileSource(bestand));
  if (typeof bestand === 'object') return new PMTiles(deelBron(bestand));
  return new PMTiles(schil() ? deelBron(appDeel(onderData(p.pad), p.bytes)) : `${location.origin}${p.pad}`);
}
