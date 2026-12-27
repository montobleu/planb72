// Test op een toestel of simulator, met verbinding: downloads, pauzeren, hervatten en in stukken lezen.
// Zie docs/apps.md. De uitkomst staat in de console, regels met PROEF.
(async () => {
  if (location.pathname === '/' || sessionStorage.proef) return;
  sessionStorage.proef = '1';
  const zeg = (naam, goed, bij = '') => console.log(`PROEF ${goed ? 'goed' : 'FOUT'} ${naam} ${bij}`);
  const s = globalThis.pb72Schil;
  try {
    await s.vernieuw();
    const cat = await (await fetch('/data/catalogus.json')).json();
    zeg('catalogus', cat.blokken.length > 200, `${cat.blokken.length} blokken, ${cat.gemaakt}`);
    const blok = (id) => cat.blokken.find((b) => b.id === id).bestanden.map((b) => ({ pad: b.pad.replace('/data/', ''), bytes: b.bytes, sha256: b.sha256 }));
    zeg('ruimte', (await s.ruimte()).vrij > 1e8, JSON.stringify(await s.ruimte()));

    const klein = [...blok('eu-z6'), ...blok('lagen-be')];
    await Promise.all(klein.map((b) => s.haal(b, () => {})));
    let l = await s.lijst();
    zeg('kleine bestanden binnen', klein.every((b) => l.get(b.pad)?.binnen === b.bytes), `${klein.length} bestanden`);

    // Een groot bestand: pauzeren na 10 MB en hervatten.
    const [groot] = blok('wikipedia-nl-kort');
    await s.weg(groot.pad);
    const stop = new AbortController();
    let top = 0;
    const naam = await s.haal(groot, (n) => { top = Math.max(top, n); if (n > 10e6) stop.abort(); }, stop.signal).then(() => 'klaar', (e) => e.name);
    await new Promise((r) => setTimeout(r, 1500));
    const na = (await s.lijst()).get(groot.pad);
    zeg('pauze', naam === 'AbortError' && na?.binnen > 5e6 && na.binnen < groot.bytes && !(await s.lopend()).length, `${naam}, ${na?.binnen} van ${groot.bytes}`);
    let eerste = null;
    const t = performance.now();
    await s.haal(groot, (n) => { eerste ??= n; });
    l = await s.lijst();
    zeg('hervat', eerste > 5e6 && l.get(groot.pad)?.binnen === groot.bytes, `verder vanaf ${eerste}, ${Math.round(performance.now() - t)} ms, controlesom klopt`);

    // In stukken lezen, ook aan het einde van het bestand.
    const stuk = async (van, tot) => new Uint8Array(await (await fetch(`/data/${groot.pad}?van=${van}&tot=${tot}`)).arrayBuffer());
    const a = await stuk(0, 4), z = await stuk(groot.bytes - 10, groot.bytes);
    zeg('in stukken lezen', a.join() === '90,73,77,4' && z.length === 10, `${a.join()} / ${z.length}`);
    const buiten = await fetch(`/data/${groot.pad}?van=${groot.bytes + 5}&tot=${groot.bytes + 9}`);
    zeg('buiten het bestand', buiten.status === 416, String(buiten.status));

    const fout = await s.haal({ ...groot, pad: 'zim/bestaat-niet.zim' }, () => {}).then(() => '', (e) => e.code);
    zeg('bestaat niet', fout === 'weg', fout);
    const som = await s.haal({ ...klein[0], pad: 'be/drinkwater.geojson', bytes: 3, sha256: null }, () => {}).then(() => '', (e) => e.code);
    zeg('verkeerde grootte', som === 'som' || som === 'server', som);
    // Hierboven werd een bestaand bestand als kapot gemeld; het goede hoort er nog te staan.
    zeg('goede bestand blijft', (await s.lijst()).get('be/drinkwater.geojson')?.bytes > 3);
  } catch (e) { zeg('afgebroken', false, `${e?.code ?? ''} ${e?.stack ?? e}`); }
  console.log('PROEF einde');
})();
