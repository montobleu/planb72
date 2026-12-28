// Filter boven een lange lijst: toont tijdens het typen alleen de regels waarin alle woorden voorkomen
// (naam en uitleg, zonder accenten). Lege groepen verdwijnen; dichte onderwerpen gaan open.
const plat = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function startFilter() {
  const veld = document.querySelector<HTMLInputElement>('[data-filter]');
  if (!veld) return;
  const leeg = document.querySelector<HTMLElement>('[data-filter-leeg]')!;
  const groepen = [...document.querySelectorAll<HTMLElement>('[data-groep]')].map((el) => ({
    el,
    regels: [...el.querySelectorAll<HTMLElement>('.tegel, .tegel-bron')].map((r) => ({ r, tekst: plat(`${r.textContent} ${r.dataset.zoek ?? ''} ${el.dataset.groep}`) })),
  }));
  let open: Element[] | null = null;
  const pas = () => {
    const woorden = plat(veld.value).split(/\s+/).filter(Boolean);
    const onderwerpen = groepen.map((g) => g.el).filter((e): e is HTMLDetailsElement => e instanceof HTMLDetailsElement);
    // Onthoud wat open stond voor het zoeken en herstel dat als het veld weer leeg is.
    if (woorden.length && !open) open = onderwerpen.filter((d) => d.open);
    let totaal = 0;
    for (const { el, regels } of groepen) {
      let n = 0;
      for (const { r, tekst } of regels) { r.hidden = !woorden.every((w) => tekst.includes(w)); if (!r.hidden) n++; }
      el.hidden = n === 0;
      totaal += n;
      if (el instanceof HTMLDetailsElement && woorden.length) el.open = n > 0;
    }
    if (!woorden.length && open) { onderwerpen.forEach((d) => (d.open = open!.includes(d))); open = null; }
    leeg.hidden = totaal > 0;
    // Een deel zonder overgebleven groepen (pagina Bronnen) verdwijnt met zijn kop.
    document.querySelectorAll<HTMLElement>('[data-filterdeel]').forEach((d) => { d.hidden = !d.querySelector('[data-groep]:not([hidden])'); });
  };
  veld.addEventListener('input', pas);
  if (veld.value) pas(); // teruggekeerd met de terugknop

  // Een link naar een onderwerp (/app/gidsen/#water) klapt het open.
  const naarHash = () => {
    const d = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (d instanceof HTMLDetailsElement) { d.open = true; d.scrollIntoView({ block: 'start' }); }
  };
  addEventListener('hashchange', naarHash);
  naarHash();
}
