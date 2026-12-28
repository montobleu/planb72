// Kader per land, voor voorstellen over kaartpunten (worker/bijdragen/plekken.js en public/bijdragen/plek-scherm.js).
import { landen } from '../../lib/data';

export function GET() {
  return new Response(JSON.stringify(Object.fromEntries(landen.map((l) => [l.code.toLowerCase(), { bbox: l.bbox, centrum: l.centrum }]))), { headers: { 'Content-Type': 'application/json' } });
}
