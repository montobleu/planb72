// @ts-check
// Ingang van alle schermen onder /bijdragen/: haalt de toestand op en laadt het juiste scherm.
import { $, ApiFout, h, meldVanVorige, start, t, vervang } from './gemeen.js';

/** @type {Record<string, () => Promise<any>>} */
const SCHERMEN = {
  start: () => import('./schermen.js').then((m) => m.startscherm),
  aanmelden: () => import('./account.js').then((m) => m.aanmelden),
  profiel: () => import('./account.js').then((m) => m.profiel),
  teksten: () => import('./schermen.js').then((m) => m.teksten),
  rangen: () => import('./schermen.js').then((m) => m.rangen),
  dank: () => import('./schermen.js').then((m) => m.dank),
  bewerken: () => import('./bewerken.js').then((m) => m.bewerken),
  plekken: () => import('./plekken.js').then((m) => m.plekken),
  plek: () => import('./plekvorm.js').then((m) => m.plekvorm),
  voorstellen: () => import('./voorstel.js').then((m) => m.voorstellen),
  voorstel: () => import('./voorstel.js').then((m) => m.voorstel),
  geschiedenis: () => import('./geschiedenis.js').then((m) => m.geschiedenis),
  beheer: () => import('./beheer.js').then((m) => m.beheer),
};

const doel = $('[data-doel]');
try {
  const [scherm, toestand] = await Promise.all([SCHERMEN[document.body.dataset.pagina ?? 'start'](), start()]);
  meldVanVorige();
  await scherm(doel, toestand);
} catch (e) {
  const code = e instanceof ApiFout ? e.code : 'storing';
  vervang(doel, h('div', { class: 'melding' + (code === 'niet_ingesteld' || code === 'aanmelden' ? '' : ' gevaar') },
    h('p', null, e instanceof ApiFout ? e.message : t('fout_storing')),
    code === 'aanmelden' ? h('p', null, h('a', { class: 'knop hoofd', href: $('[data-wie]').getAttribute('href') }, t('aanmelden'))) : null));
} finally {
  doel.removeAttribute('aria-busy');
}
