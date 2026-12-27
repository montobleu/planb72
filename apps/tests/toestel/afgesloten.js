// Test op een toestel of simulator, met verbinding: de app afsluiten midden in een download.
// Eerste start: begint te downloaden (daarna zelf de app afsluiten). Tweede start: kijkt of alles verdergaat en klaar raakt.
(async () => {
  if (location.pathname === '/' || sessionStorage.proef) return;
  sessionStorage.proef = '1';
  const zeg = (naam, goed, bij = '') => console.log(`PROEF ${goed ? 'goed' : 'FOUT'} ${naam} ${bij}`);
  const s = globalThis.pb72Schil;
  try {
    const cat = await (await fetch('/data/catalogus.json')).json();
    const b = ['routes-be', 'be-overzicht'].flatMap((id) => cat.blokken.find((x) => x.id === id)?.bestanden ?? []).map((x) => ({ pad: x.pad.replace('/data/', ''), bytes: x.bytes, sha256: x.sha256 }));
    const stand = async () => { const l = await s.lijst(); return b.reduce((n, x) => n + (l.get(x.pad)?.binnen ?? 0), 0); };
    const totaal = b.reduce((n, x) => n + x.bytes, 0);
    if (!localStorage.proefBegonnen) {
      for (const x of b) await s.weg(x.pad);
      localStorage.proefBegonnen = '1';
      await s.klaarzetten(b);
      while ((await stand()) < totaal * 0.15) await new Promise((r) => setTimeout(r, 50));
      return console.log(`PROEF sluit nu af bij ${await stand()} van ${totaal}`);
    }
    delete localStorage.proefBegonnen;
    const bij = await stand();
    zeg('stand bewaard', bij > 0, `${bij} van ${totaal}, bezig: ${(await s.lopend()).length}`);
    await Promise.all(b.map((x) => s.haal(x, () => {})));
    zeg('alles binnen', (await stand()) === totaal, `${b.length} bestanden`);
  } catch (e) { zeg('afgebroken', false, `${e?.code ?? ''} ${e?.stack ?? e}`); }
  console.log('PROEF einde');
})();
