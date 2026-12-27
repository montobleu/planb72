// Voert een testscript uit deze map uit in de debugversie op een Android-toestel of -emulator:
//   node tests/toestel/android.mjs online.js [hoogstens zoveel seconden]
// Werkt via adb en het foutopsporingskanaal van de WebView; de app moet geïnstalleerd zijn. Zie docs/apps.md.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';

const APP = 'org.planb72.app', POORT = 9272;
const adb = (...a) => execFileSync(process.env.ADB ?? `${homedir()}/Library/Android/sdk/platform-tools/adb`, a, { encoding: 'utf8' }).trim();
const wacht = (ms) => new Promise((r) => setTimeout(r, ms));
const [bestand, seconden = '60'] = process.argv.slice(2);
const script = readFileSync(new URL(bestand, import.meta.url), 'utf8');

adb('shell', 'am', 'force-stop', APP);
adb('shell', 'am', 'start', '-W', '-n', `${APP}/.MainActivity`);
let pagina;
for (let i = 0; i < 40 && !pagina; i++) {
  await wacht(250);
  try {
    adb('forward', `tcp:${POORT}`, `localabstract:webview_devtools_remote_${adb('shell', 'pidof', APP)}`);
    pagina = (await (await fetch(`http://127.0.0.1:${POORT}/json`)).json()).find((p) => p.type === 'page' && p.url.includes('/app/'));
  } catch { /* de WebView is er nog niet */ }
}
if (!pagina) throw new Error('Geen WebView gevonden: is dit de debugversie?');
const ws = new WebSocket(pagina.webSocketDebuggerUrl);
await new Promise((ok, mis) => { ws.onopen = ok; ws.onerror = mis; });
let nr = 0;
const stuur = (method, params = {}) => ws.send(JSON.stringify({ id: ++nr, method, params }));
const antwoorden = new Map();
const vraag = (expression) => new Promise((ok) => { antwoorden.set(nr + 1, ok); stuur('Runtime.evaluate', { expression }); });
const einde = new Promise((ok) => {
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    antwoorden.get(m.id)?.(m.result?.result?.value);
    if (m.method === 'Runtime.exceptionThrown') console.log('FOUT', m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') console.log('LOG', m.params.entry.text, m.params.entry.url ?? '');
    if (m.method !== 'Runtime.consoleAPICalled') return;
    const tekst = m.params.args.map((a) => a.value ?? a.description).join(' ');
    if (tekst.startsWith('PROEF')) console.log(tekst);
    if (/^PROEF (einde|sluit)/.test(tekst)) ok();
  };
});
// Eerst moet de startpagina klaar zijn met doorverwijzen, anders laadt de testpagina twee keer.
while (!String(await vraag('location.pathname + document.readyState')).endsWith('/app/complete')) await wacht(100);
stuur('Runtime.enable');
stuur('Log.enable');
stuur('Page.enable');
stuur('Page.addScriptToEvaluateOnNewDocument', { source: `addEventListener('DOMContentLoaded', () => {\n${script}\n});` });
stuur('Page.navigate', { url: 'https://localhost/app/' });
await Promise.race([einde, wacht(Number(seconden) * 1000).then(() => console.log('Tijd om'))]);
process.exit();
