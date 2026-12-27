// Zet één groot bestand klaar (Wikipedia, 122 MB) en doet verder niets: om met de hand de app naar de achtergrond te
// sturen, het scherm uit te zetten of het netwerk te onderbreken.
(async () => {
  if (location.pathname === '/' || sessionStorage.proef) return;
  sessionStorage.proef = '1';
  const cat = await (await fetch('/data/catalogus.json')).json();
  const [b] = cat.blokken.find((x) => x.id === 'wikipedia-nl-kort').bestanden;
  const pad = b.pad.replace('/data/', '');
  await pb72Schil.weg(pad);
  await pb72Schil.klaarzetten([{ pad, bytes: b.bytes, sha256: b.sha256 }]);
  console.log('PROEF einde');
})();
