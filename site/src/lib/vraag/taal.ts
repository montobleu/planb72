// Taalregels voor de zoeklaag van /app/vraag/: woorden splitsen, lichte stemming, stopwoorden.
// Gebruikt door de bouwstap (scripts/vraagindex.mjs) én in de browser: beide kanten moeten hetzelfde doen.
// Alleen wisbare TypeScript en importpaden met extensie, want Node leest dit bestand rechtstreeks.
import type { Taal } from '../../i18n/talen.ts';

/** Kleine letters zonder accenten. */
export const vouw = (s: string) =>
  s.toLowerCase().replace(/ß/g, 'ss').replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ij/g, 'ij').normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Woorden en getallen in volgorde, gevouwen. Een apostrof scheidt (l'eau, foto's), een decimaalteken niet. */
export const woorden = (s: string): string[] => vouw(s).replace(/\bbe-alert/g, 'bealert').match(/\d+(?:[.,]\d+)?|\p{L}+\d*/gu) ?? [];

const lijst = (s: string) => new Set(s.trim().split(/\s+/));

export const STOP: Record<Taal, Set<string>> = {
  nl: lijst(`de het een en of maar want dus als dan dat die dit deze er is ben bent zijn was waren wordt worden werd geworden heb hebt heeft hebben had hadden
    ik je jij jou jouw u uw hij zij ze we wij jullie hen hun hem haar mij me mijn zijn ons onze men iemand iets niets wat wie waar wanneer waarom hoe welk welke
    kan kun kunt kunnen kon mag mogen moet moeten moest zal zullen zou zouden wil willen wilt ga gaat gaan doe doet doen gedaan laat laten kom komt komen krijg krijgt
    in op aan van voor met zonder door bij naar uit over tot om te tegen onder af tussen na per via niet geen wel ook nog al alle alles heel erg veel zeer zo nu toen hier daar
    s t n m d ie eens even toch gewoon best beste goed goede echt weer meer minder ander andere elke elk zelf zich steeds altijd nooit mee buiten moeilijk`),
  fr: lijst(`le la les l un une des du de d et ou mais donc si que qu qui quoi dont ce c cet cette ces ca cela est es suis sommes etes sont etait ete etre a as ai avons avez ont avait avoir
    je j tu il elle on nous vous ils elles me m te t se s moi toi lui leur leurs mon ma mes ton ta tes son sa ses notre nos votre vos y en ne n pas plus rien
    dans sur sous avec sans pour par vers chez entre apres avant au aux comment quand pourquoi ou quel quelle quels quelles combien quelqu quelque quelques
    peut peux pouvez peuvent pouvoir doit dois devez doivent faut faire fait fais faites va vais vont aller tres bien aussi encore tout tous toute toutes trop peu ici la meme comme alors puis chaque`),
  de: lijst(`der die das den dem des ein eine einen einem einer eines und oder aber denn weil wenn als dass ob ist bin bist sind seid war waren wird werden wurde wurden worden hat habe haben hast hatte hatten
    ich du er sie es wir ihr mich mir dich dir ihn ihm ihnen uns euch sich mein meine meinen meinem meiner dein deine sein seine seinen ihre ihren ihrem ihrer unser unsere man jemand etwas nichts was wer wo wann warum wie welche welcher welches wieviel
    kann kannst konnen konnte darf durfen muss mussen soll sollen sollte will wollen mochte gehe geht gehen mache macht machen tun tut lasse lassen komme kommt kommen
    in im an am auf aus von vom vor fur mit ohne durch bei beim nach uber bis um zu zum zur gegen unter ab zwischen pro nicht kein keine keinen auch noch schon alle alles ganz sehr viel viele so jetzt nun dann hier da
    mal doch nur wieder mehr weniger andere anderen jede jeder jedes selbst immer nie ins gehort gibt`),
  en: lijst(`the a an and or but so if then that this these those there is am are was were be been being has have had having do does did done i you he she it we they me him her us them my your his its our their
    someone something nothing what who where when why how which whose can could may might must shall should will would go goes going get gets got getting let lets make come comes coming take takes
    in on at of for with without by from to into out off over up down under against between after before per via not no also still already all any every very much many more less other such just now here there
    s t re ve ll d m don doesn didn isn aren wasn can cannot really please about as than too own same some one`),
};

const KLINKER = /[aeiouy]/;
/** Aantal klinkergroepen: ruwe maat voor het aantal lettergrepen. */
const groepen = (w: string) => (w.match(/[aeiouy]+/g) ?? []).length;

function stamNl(w: string): string {
  if (w.length < 4) return w;
  if (/[^aeiou]tjes?$/.test(w) && w.length > 6) w = w.replace(/e?tjes?$/, '');
  else if (/jes?$/.test(w) && w.length > 6) w = w.replace(/jes?$/, '');
  // Meervoud op -s: tekens, batterijtjes. Niet bij woorden die op -s eindigen (kaars, gids, koorts).
  if ((w.length > 4 && /(e[lmnr]|ing)s$/.test(w)) || (w.length > 7 && /(aar|oor|eur|ier)s$/.test(w))) w = w.slice(0, -1);
  else if (w.length > 6 && /es$/.test(w)) w = w.slice(0, -1);
  const m = /^(.*[a-z])(en|e)$/.exec(w);
  if (m && m[1].length >= 3 && KLINKER.test(m[1])) {
    let s = m[1];
    if (/([bdfgklmnprst])\1$/.test(s)) s = s.slice(0, -1);
    // Open lettergreep: ramen -> raam, bomen -> boom. Bij een doffe e (kinderen) niet.
    else if (/(^|[^aeiouy])([aou])[bdfgklmnprstvz]$/.test(s) || (groepen(s) === 1 && /(^|[^aeiouy])e[bdfgklmnprstvz]$/.test(s)))
      s = s.slice(0, -1) + s.at(-2) + s.at(-1);
    if (s.endsWith('v')) s = s.slice(0, -1) + 'f';
    else if (s.endsWith('z')) s = s.slice(0, -1) + 's';
    w = s;
  }
  if (w.length > 4 && /(d|[^aeiounhc])t$/.test(w)) w = w.slice(0, -1);
  return w;
}

function stamDe(w: string): string {
  if (w.length < 5) return w;
  const zonder = w.replace(/(ern|ens|em|er|en|es|e|n|s)$/, '');
  if (zonder.length >= 4 && KLINKER.test(zonder)) w = zonder;
  if (w.length > 5) w = w.replace(/([bdfgklmnpr])\1$/, '$1');
  if (w.length > 5) w = w.replace(/([^s])t$/, '$1');
  return w;
}

function stamFr(w: string): string {
  if (w.length < 4) return w;
  if (/[^s]s$|x$/.test(w)) w = w.replace(/eaux$/, 'eau').replace(/aux$/, 'al').replace(/[sx]$/, '');
  if (w.length < 5) return w.replace(/([^aeiou])e$/, '$1');
  const zonder = w.replace(/(issements?|ements?|ments?|ations?|itions?|ures?|antes?|ant|ees?|ez|er|ir|ent|ait|e)$/, '');
  // courant is niet cours, moment niet mom: een lang achtervoegsel alleen als er een echt woord overblijft.
  if (zonder.length >= (/(ant|ent)e?$/.test(w) ? 5 : 4) && KLINKER.test(zonder)) w = zonder;
  return w.length > 4 ? w.replace(/([bcdfglmnprst])\1$/, '$1') : w;
}

function stamEn(w: string): string {
  if (w.length < 4) return w;
  if (/ies$/.test(w) && w.length > 4) w = w.slice(0, -3) + 'y';
  else if (/(ss|sh|ch|x|z)es$/.test(w)) w = w.slice(0, -2);
  else if (/[^sui]s$/.test(w)) w = w.slice(0, -1);
  const zonder = w.replace(/(ingly|edly|ing|(?<!e)ed|ly)$/, '');
  if (zonder !== w && zonder.length >= 3 && KLINKER.test(zonder)) w = zonder.replace(/([bdfgmnprt])\1$/, '$1');
  if (w.length > 3 && /[^aeiou]e$/.test(w)) w = w.slice(0, -1);
  return w.length > 3 ? w.replace(/([^aeiou])y$/, '$1i') : w;
}

const STAMMERS: Record<Taal, (w: string) => string> = { nl: stamNl, fr: stamFr, de: stamDe, en: stamEn };
export const stam = (w: string, taal: Taal) => (/^\d/.test(w) ? w.replace(',', '.') : STAMMERS[taal](w));

/** Nederlands en Duits schrijven samenstellingen aaneen. */
export const SAMENGESTELD: Record<Taal, boolean> = { nl: true, de: true, fr: false, en: false };

/**
 * Een samenstelling in twee bekende woorden (drinkwater -> drink + water), met een tussenletter als dat moet.
 * `bekend` zegt of een deel op zichzelf voorkomt. De verdeling met het langste kortste deel wint.
 */
export function splits(w: string, bekend: (deel: string) => boolean): [string, string] | null {
  if (w.length < 6) return null;
  let beste: [string, string] | null = null;
  for (let i = 3; i <= w.length - 3; i++) {
    const rechts = w.slice(i);
    if (!bekend(rechts)) continue;
    for (const tussen of ['', 's', 'en', 'e', 'n', 'es']) {
      if (tussen && !w.slice(0, i).endsWith(tussen)) continue;
      const links = w.slice(0, i - tussen.length);
      if (links.length < 3 || !bekend(links)) continue;
      if (!beste || Math.min(links.length, rechts.length) > Math.min(beste[0].length, beste[1].length)) beste = [links, rechts];
      break;
    }
  }
  return beste;
}

/** Bewerkingsafstand met verwisselde buren (Damerau), afgekapt boven `max`. */
export function afstand(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let vorige2: number[] = [];
  let vorige = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const rij = [i];
    let laagste = i;
    for (let j = 1; j <= b.length; j++) {
      let d = Math.min(vorige[j] + 1, rij[j - 1] + 1, vorige[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, vorige2[j - 2] + 1);
      rij.push(d);
      if (d < laagste) laagste = d;
    }
    if (laagste > max) return max + 1;
    vorige2 = vorige;
    vorige = rij;
  }
  return vorige[b.length];
}
