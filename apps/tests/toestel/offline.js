// Test op een toestel of simulator, zonder verbinding, na online.js en afgesloten.js (die halen de bestanden op).
// Loopt langs de echte pagina's en kijkt of er inhoud staat. De uitkomst staat in de console, regels met PROEF.
(() => {
  const zeg = (naam, goed, bij = '') => console.log(`PROEF ${goed ? 'goed' : 'FOUT'} ${naam} ${String(bij).replace(/\s+/g, ' ').slice(0, 160)}`);
  const wacht = async (f, s = 20) => { const tot = Date.now() + s * 1000; for (;;) { const x = await f(); if (x || Date.now() > tot) return x; await new Promise((r) => setTimeout(r, 100)); } };
  const $ = (k) => document.querySelector(k);
  const tekst = (k) => $(k)?.innerText.trim() ?? '';
  const typ = (k, w) => { const v = $(k); v.value = w; v.dispatchEvent(new Event('input', { bubbles: true })); };
  const klopt = (naam, x, bij = x) => zeg(naam, !!x, bij);
  const zoek = async (woord) => { typ('main [data-zoekveld]', woord); klopt(`zoeken "${woord}"`, await wacht(() => tekst('main [data-zoeklijst]')), tekst('main [data-zoeklijst]')); };
  const vraag = async (woord) => { typ('#vraag', woord); $('#vraagformulier').requestSubmit(); klopt(`vraag "${woord}"`, await wacht(() => tekst('#antwoord')), tekst('#antwoord')); };

  const stappen = [
    ['/app/', async () => {
      zeg('offline', !navigator.onLine);
      const net = await fetch('https://planb72.bram-664.workers.dev/').then((r) => r.status, () => 0);
      zeg('geen aanvraag buiten de app', net === 0, net);
      klopt('start', tekst('h1'));
    }],
    ['/app/noodnummers/', async () => klopt('noodnummers', /112/.test(tekst('main')), tekst('main'))],
    ['/app/gidsen/', async () => {
      const links = [...document.querySelectorAll('main a[href*="/gids/"]')].map((a) => a.getAttribute('href'));
      const antwoorden = await Promise.all([...new Set(links)].map(async (l) => (await fetch(l)).status));
      zeg('alle gidsen', antwoorden.length > 20 && antwoorden.every((s) => s === 200), `${antwoorden.length} pagina's`);
    }],
    ['/app/zoeken/', () => zoek('water zuiveren')],
    ['/app/vraag/', () => vraag('hoe maak ik water drinkbaar')],
    ['/fr/app/zoeken/', () => zoek('eau potable')],
    ['/de/app/zoeken/', () => zoek('Trinkwasser')],
    ['/en/app/zoeken/', () => zoek('drinking water')],
    ['/app/kaart/?laag=ziekenhuizen,aed&dichtstbij=1', async () => {
      klopt('kaart', await wacht(() => $('#kaart canvas')?.width > 0), $('#kaart canvas')?.width);
      const [begin, laag] = await Promise.all([fetch('/data/eu-z6.pmtiles?van=0&tot=7').then((r) => r.text()), fetch('/data/be/ziekenhuizen.geojson').then((r) => r.json())]);
      zeg('kaartpakket en laag', begin === 'PMTiles' && laag.features.length > 50, `${begin}, ${laag.features.length} ziekenhuizen`);
      await new Promise((r) => setTimeout(r, 1500));
      zeg('kaartmelding', !/fout|mislukt|niet gelukt/i.test(tekst('#kaart-status')), tekst('#kaart-status') || 'geen');
    }],
    ['/app/route/?van=51.2100,4.4200&vannaam=Antwerpen&naar=51.1312,4.5701&naam=Lier&modus=fiets', async () => {
      klopt('route', await wacht(() => !$('#uitkomst').hidden && tekst('#uitkomst'), 40), `${tekst('#status-titel')} ${tekst('#status-tekst')} ${tekst('#uitkomst')}`);
    }],
    ['/app/bibliotheek/', async () => {
      klopt('Wikipedia staat klaar', await wacht(() => /Wikipedia/.test(tekst('#bib-toestel'))), tekst('#bib-toestel'));
      [...document.querySelectorAll('#bib-toestel button')].find((k) => /^Openen: Wikipedia/.test(k.ariaLabel)).click();
      const artikel = () => { const a = $('#bib-artikel'), w = a.shadowRoot ?? a.querySelector('*')?.shadowRoot ?? a; return w.textContent.trim(); };
      klopt('Wikipedia openen', await wacht(() => artikel().length > 100 && tekst('#bib-naam')), artikel());
      typ('#bib-vraag', 'Belgi');
      klopt('Wikipedia zoeken', await wacht(() => $('#bib-treffers a') && tekst('#bib-treffers')), tekst('#bib-treffers'));
    }],
    ['/app/hulpmiddelen/', async () => {
      const p = await new Promise((r) => navigator.geolocation.getCurrentPosition(r, (e) => r(e), { timeout: 15000 }));
      klopt('locatie', p.coords, p.coords ? `${p.coords.latitude}, ${p.coords.longitude}` : `code ${p.code} ${p.message}`);
    }],
    ['/app/pakket/', async () => klopt('pakket kiezen', await wacht(() => /MB|GB/.test(tekst('main'))), tekst('main'))],
    ['/app/offline/', async () => klopt('offline-pagina', tekst('main'))],
  ];

  addEventListener('unhandledrejection', (e) => zeg('fout op de pagina', false, `${location.pathname} ${e.reason?.message ?? e.reason}`));
  addEventListener('error', (e) => zeg('fout op de pagina', false, `${location.pathname} ${e.message}`));
  if (location.pathname === '/' || !globalThis.pb72Schil) return;
  const nr = Number(sessionStorage.proef ?? -1);
  if (nr >= stappen.length) return;
  const ga = (n) => { sessionStorage.proef = String(n); if (n >= stappen.length) return console.log('PROEF einde'); location.href = stappen[n][0]; };
  if (nr < 0) return ga(0);
  const [doel, kijk] = stappen[nr];
  Promise.resolve().then(kijk).catch((e) => zeg('afgebroken', false, `${doel} ${e.message}`)).then(() => ga(nr + 1));
})();
