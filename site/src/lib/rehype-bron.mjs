// Bronnen uit de lopende tekst halen.
// In de Markdown sluit elke sectie af met een regel "Bron: [naam](url) · [naam](url)"
// (of "Source :", "Quelle:", "Source:"). Die regel blijft in het bronbestand staan, zodat de
// inhoudscontrole en de nakijkers elke bewering aan een bron kunnen koppelen. Bij het bouwen verdwijnen
// die regels, en in tabellen de kolom "Bron"/"Source"/"Quelle". Er komt geen lijst onder de tekst:
// alle bronnen staan samen op de pagina Bronnen (lib/alle-bronnen.ts).

const BRONREGEL = /^\s*(Bron(nen)?|Sources?|Quellen?)\s*:\s*/;

const isElement = (n, tag) => n && n.type === 'element' && (!tag || n.tagName === tag);

function isBronregel(n) {
  if (!isElement(n, 'p')) return false;
  const eerste = n.children?.[0];
  return eerste?.type === 'text' && BRONREGEL.test(eerste.value) && n.children.some((c) => isElement(c, 'a'));
}

function tekstVan(n) {
  if (n.type === 'text') return n.value;
  return (n.children || []).map(tekstVan).join('');
}

const BRONKOP = /^\s*(Bron(nen)?|Sources?|Quellen?)\s*$/i;

/** Verwijdert in elke tabel de kolom waarvan de kop "Bron" (of Source, Quelle) is. */
function verwijderBronkolommen(n) {
  if (isElement(n, 'table')) {
    const rijen = [];
    const zoek = (x) => { if (isElement(x, 'tr')) rijen.push(x); (x.children || []).forEach(zoek); };
    zoek(n);
    const cellen = (rij) => rij.children.filter((c) => isElement(c, 'th') || isElement(c, 'td'));
    const kop = rijen[0] ? cellen(rijen[0]) : [];
    const index = kop.findIndex((c) => BRONKOP.test(tekstVan(c)));
    if (index >= 0) {
      for (const rij of rijen) {
        const c = cellen(rij)[index];
        if (c) rij.children.splice(rij.children.indexOf(c), 1);
      }
    }
    return;
  }
  (n.children || []).forEach(verwijderBronkolommen);
}

/** De bronnen in een Markdown-tekst: links in de bronregels en in tabellen met een kolom "Bron". Voor lib/alle-bronnen.ts. */
export function bronnenUitTekst(md) {
  const uit = [];
  let kolom = -1;
  const pak = (s) => { for (const m of s.matchAll(/\[([^\]]+)\]\(<?(https?:\/\/(?:[^\s()<>]|\([^\s()]*\))+)>?\)/g)) uit.push({ naam: m[1].trim(), url: m[2] }); };
  for (const regel of md.split('\n')) {
    if (BRONREGEL.test(regel)) pak(regel);
    if (!regel.trimStart().startsWith('|')) { kolom = -1; continue; }
    const cellen = regel.trim().replace(/^\||\|$/g, '').split('|');
    const kop = cellen.findIndex((c) => BRONKOP.test(c));
    if (kop >= 0) kolom = kop;
    else if (kolom >= 0) pak(cellen[kolom] ?? '');
  }
  return uit;
}

export default function rehypeBron() {
  return (tree) => {
    const verwerk = (ouder) => {
      if (!ouder.children) return;
      ouder.children = ouder.children.filter((n) => !isBronregel(n));
      ouder.children.forEach(verwerk);
    };
    verwerk(tree);
    verwijderBronkolommen(tree);
  };
}
