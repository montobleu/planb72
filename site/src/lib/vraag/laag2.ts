// Laag 2 van /app/vraag/: een taalmodel op het toestel dat de gevonden passages samenvat. UITGESCHAKELD.
// Zie docs/vraag.md: waarom, wat er getest is en wat er nodig is om het aan te zetten.
// Zolang LAAG2 in pagina.ts false is, laat de bundelaar dit bestand, het paneel en de teksten weg uit de app.
import lijst from '../../../../pipeline/model.json';
import type { Taal } from '../../i18n/talen.ts';
import { keur, type Oordeel, type Stuk } from './controle.ts';

export const MODEL = { naam: lijst.naam, bytes: lijst.bytes };
const { basis, bibliotheek, webllm } = lijst;
/** Vaste namen: WebLLM zoekt zijn bestanden in deze caches, op adres. De bibliotheek zelf serveert de service worker. */
const cacheVan = (sleutel: string) =>
  sleutel.endsWith('/index.js') ? 'pb72-pakket-model'
    : sleutel.endsWith('.wasm') ? 'webllm/wasm'
      : /mlc-chat-config\.json$|mlc-model-manifest\.json$/.test(sleutel) ? 'webllm/config' : 'webllm/model';
const adres = (sleutel: string) => new URL(`/data/${sleutel}`, location.origin).href;

/** Kan dit toestel het model draaien? Zonder WebGPU met halve precisie: nee, dan blijven het de passages. */
export async function kanModel(): Promise<boolean> {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<{ features: Set<string>; limits: { maxStorageBufferBindingSize: number } } | null> } }).gpu;
  const a = await gpu?.requestAdapter().catch(() => null);
  return !!a?.features.has('shader-f16') && a.limits.maxStorageBufferBindingSize >= webllm.buffer;
}

/** De bestanden die nog ontbreken. */
export async function ontbreekt() {
  const uit = [];
  for (const b of lijst.bestanden) if (!(await (await caches.open(cacheVan(b.sleutel))).match(adres(b.sleutel)))) uit.push(b);
  return uit;
}

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

/** Downloaden per bestand, elk gecontroleerd op sha256. Na een onderbreking gaat het verder met wat ontbreekt. */
export async function download(voortgang: (bytes: number) => void, signaal: AbortSignal) {
  const nog = await ontbreekt();
  let klaar = lijst.bytes - nog.reduce((s, b) => s + b.bytes, 0);
  voortgang(klaar);
  for (const b of nog) {
    const r = await fetch(adres(b.sleutel), { signal: signaal, cache: 'no-store' });
    if (!r.ok) throw new Error(`${b.sleutel}: ${r.status}`);
    const inhoud = await r.arrayBuffer();
    if (hex(await crypto.subtle.digest('SHA-256', inhoud)) !== b.sha256) throw new Error(`${b.sleutel}: controle mislukt`);
    await (await caches.open(cacheVan(b.sleutel))).put(adres(b.sleutel), new Response(inhoud, {
      headers: { 'Content-Type': r.headers.get('Content-Type') ?? 'application/octet-stream', 'Content-Length': String(b.bytes) },
    }));
    klaar += b.bytes;
    voortgang(klaar);
  }
}

export async function verwijder() {
  await stop();
  for (const naam of ['pb72-pakket-model', 'webllm/model', 'webllm/config', 'webllm/wasm']) await caches.delete(naam);
}

type Motor = {
  chat: { completions: { create(v: object): Promise<{ choices: { message: { content: string | null }; finish_reason: string }[] }> } };
  unload(): Promise<void>;
};
let motor: Promise<Motor> | null = null;
function start(): Promise<Motor> {
  motor ??= (async () => {
    const W = await import(/* @vite-ignore */ adres(bibliotheek));
    const url = new URL(basis, location.origin).href;
    const record = { model: url, model_id: lijst.id, model_lib: `${url}model.wasm`, ...webllm.record };
    return W.CreateMLCEngine(lijst.id, { appConfig: { model_list: [record], cacheBackend: 'cache' }, logLevel: 'WARN' }) as Promise<Motor>;
  })().catch((e) => { motor = null; throw e; });
  return motor;
}
/** Het model uit het geheugen halen: het neemt enkele gigabytes in. */
export async function stop() {
  const m = motor;
  motor = null;
  await (await m?.catch(() => null))?.unload();
}

const OPDRACHT: Record<Taal, string> = {
  nl: 'Je vat passages uit een noodgids samen als antwoord op een vraag. Regels: gebruik alleen wat letterlijk in de passages staat; voeg niets toe, geen eigen kennis, geen getallen die er niet staan. Schrijf 1 tot 4 korte zinnen in correct Nederlands, spreek de lezer aan met "je". Zet achter elke zin het nummer van de passage tussen vierkante haken, bijvoorbeeld [1]. Staat het antwoord niet in de passages, schrijf dan alleen: NIET GEVONDEN.',
  fr: 'Vous résumez des passages d’un guide d’urgence pour répondre à une question. Règles : utilisez uniquement ce qui figure littéralement dans les passages ; n’ajoutez rien. Écrivez 1 à 4 phrases courtes en français, avec « vous ». Mettez après chaque phrase le numéro du passage entre crochets, par exemple [1]. Si la réponse ne figure pas dans les passages, écrivez seulement : NON TROUVÉ.',
  de: 'Sie fassen Passagen aus einem Notfallratgeber als Antwort auf eine Frage zusammen. Regeln: Verwenden Sie nur, was wörtlich in den Passagen steht; fügen Sie nichts hinzu. Schreiben Sie 1 bis 4 kurze Sätze auf Deutsch, mit „Sie“. Setzen Sie hinter jeden Satz die Nummer der Passage in eckige Klammern, zum Beispiel [1]. Steht die Antwort nicht in den Passagen, schreiben Sie nur: NICHT GEFUNDEN.',
  en: 'You summarise passages from an emergency guide to answer a question. Rules: use only what is literally in the passages; add nothing. Write 1 to 4 short sentences in British English. After each sentence put the passage number in square brackets, for example [1]. If the answer is not in the passages, write only: NOT FOUND.',
};
const VRAAG: Record<Taal, string> = { nl: 'Vraag', fr: 'Question', de: 'Frage', en: 'Question' };

/** Laat het model samenvatten en keur het resultaat. Alleen aanroepen met passages die magSamenvatten toeliet. */
export async function vatSamen(vraag: string, stukken: Stuk[], taal: Taal): Promise<Oordeel> {
  const m = await start();
  const passages = stukken.map((s, i) => `[${i + 1}] ${s.titel} › ${s.kop}\n${s.tekst.split(' ').slice(0, 230).join(' ')}`).join('\n\n');
  const r = await m.chat.completions.create({
    messages: [{ role: 'system', content: OPDRACHT[taal] }, { role: 'user', content: `${passages}\n\n${VRAAG[taal]}: ${vraag}` }],
    temperature: 0, max_tokens: 220, ...webllm.verzoek,
  });
  const { message, finish_reason } = r.choices[0];
  return finish_reason === 'stop' ? keur(message.content ?? '', stukken, taal) : { goed: false, reden: 'afgebroken' };
}
