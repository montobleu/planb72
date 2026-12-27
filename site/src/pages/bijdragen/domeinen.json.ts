// Websites uit het bronnenregister, voor de automatische controle van voorstellen (worker/bijdragen/voorstellen.js).
// Alleen de domeinen: het hele register is te groot voor de Worker.
import register from '../../../../data/bronnen/register.json';

export function GET() {
  const domeinen = new Set<string>();
  for (const b of register as { url?: string }[]) {
    try { if (b.url) domeinen.add(new URL(b.url).hostname.replace(/^www\./, '')); } catch { /* geen webadres */ }
  }
  return new Response(JSON.stringify([...domeinen].sort()), { headers: { 'Content-Type': 'application/json' } });
}
