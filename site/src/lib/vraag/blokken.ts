// Welke blokken van een inhoudspagina de passages vormen. De bouwstap telt ze in de HTML, de browser in de DOM:
// beide volgen deze afspraak. Verandert de opbouw van InhoudPagina.astro, dan moet dat hier mee.
//
//   #tekst > p.lead, .eerste-stappen, en alle kinderen van article.inhoud

/** In de browser: de blokken van een opgehaalde pagina, in dezelfde volgorde als bij het bouwen. */
export function blokkenVan(doc: ParentNode): Element[] {
  const tekst = doc.querySelector('#tekst');
  if (!tekst) return [];
  const uit: Element[] = [];
  for (const kind of tekst.children) {
    if (kind.matches('p.lead, .eerste-stappen')) uit.push(kind);
    else if (kind.matches('article.inhoud')) {
      uit.push(...kind.children);
    }
  }
  return uit;
}
