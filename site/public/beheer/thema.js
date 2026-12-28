// Kleurschema vóór het tekenen (zelfde sleutel als de site, zie src/lib/kleurschema.ts).
// Als extern script omdat de beheeromgeving geen inline scripts toelaat (Content-Security-Policy).
try {
  // Komt iemand van de andere hostnaam (planb72.org en beheer.planb72.org), dan staat de keuze in de link.
  var u = new URL(location.href), s = u.searchParams.get('schema');
  if (s === 'light') localStorage.setItem('pb72-kleurschema', 'light');
  if (s === 'dark') localStorage.removeItem('pb72-kleurschema');
  if (s) { u.searchParams.delete('schema'); history.replaceState(history.state, '', u); }
} catch (e) {}
try {
  if (localStorage.getItem('pb72-kleurschema') === 'light') document.querySelector('meta[name="color-scheme"]').content = 'light';
} catch (e) {}
