import test from 'node:test';
import assert from 'node:assert/strict';
import { metSchema } from '../src/lib/kleurschema.ts';

test('de keuze voor licht of donker gaat mee naar de andere hostnaam, en alleen daarheen', () => {
  const site = new URL('https://planb72.org/fr/app/gids/water/'), beheer = new URL('https://beheer.planb72.org/bijdragen/');
  assert.equal(metSchema('https://planb72.org/bijdragen/bewerken/?tekst=gidsen/water', site, 'light'), 'https://planb72.org/bijdragen/bewerken/?tekst=gidsen%2Fwater&schema=light');
  assert.equal(metSchema('https://planb72.org/fr/bijdragen/#vul=x', site, 'dark'), 'https://planb72.org/fr/bijdragen/?schema=dark#vul=x');
  assert.equal(metSchema('https://planb72.org/', beheer, 'light'), 'https://planb72.org/?schema=light');
  for (const [href, hier] of [['https://planb72.org/app/', site], ['https://beheer.planb72.org/bijdragen/teksten/', beheer], ['https://example.org/bijdragen/', site], ['https://nietplanb72.org/', beheer]] as const) assert.equal(metSchema(href, hier, 'light'), href);
});
