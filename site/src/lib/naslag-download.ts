// Een naslagwerk (Wikipedia) downloaden vanuit de keuzehulp, met dezelfde worker als de bibliotheek:
// hervatbaar, met controlesom, en daarna meteen leesbaar in /app/bibliotheek/.
import type { Bericht, Opdracht } from './bibliotheek-download.worker';
import type { Bestand } from './selectie';

export function haalNaslag(f: Bestand, voortgang: (bytes: number) => void, signaal?: AbortSignal): Promise<void> {
  return new Promise((klaar, mis) => {
    const w = new Worker(new URL('./bibliotheek-download.worker.ts', import.meta.url), { type: 'module' });
    const stop = () => w.postMessage({ soort: 'stop' } satisfies Opdracht);
    const af = (fout?: Error) => { w.terminate(); signaal?.removeEventListener('abort', stop); if (fout) mis(fout); else klaar(); };
    w.onmessage = (e: MessageEvent<Bericht>) => {
      const b = e.data;
      if (b.soort === 'voortgang') voortgang(b.binnen);
      else if (b.soort === 'klaar') af();
      else af(new Error(b.soort === 'fout' ? `${b.code}: ${b.detail}` : 'gestopt'));
    };
    w.onerror = (e) => af(new Error(e.message));
    if (signaal?.aborted) return af(new Error('gestopt'));
    signaal?.addEventListener('abort', stop);
    w.postMessage({ soort: 'haal', pakket: f.id!, versie: { bestand: f.pad.split('/').pop()!, bytes: f.bytes, sha256: f.sha256! } } satisfies Opdracht);
  });
}
