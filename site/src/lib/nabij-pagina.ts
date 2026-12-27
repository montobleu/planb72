// Bediening van /app/nabij/. De logica zit in nabij-groep, nabij-p2p, nabij-signaal en nabij-berichten.
// Alles wat van een ander toestel komt, gaat via textContent in de pagina, nooit als HTML.
import { webAdres } from './schil';
import { NABIJ } from '../i18n/tools/nabij';
import { locale } from '../i18n/klant';
import { isTaal } from '../i18n/talen';
import { afstandKm, bewaar, bewaardePositie, km, lees, positie, richting } from './app';
import { coordinaten, MAX_BESTAND, MAX_NAAM, MAX_NOTITIE, nieuwId, schoneBestandsnaam, schoon, type Bestand, type Deelbaar } from './nabij-berichten';
import { Groep, status, type Groepsbericht, type Rubriek } from './nabij-groep';
import { GeenNetwerk, Koppeling, Kring, pakUit, SignaalFout, type Ontvanger } from './nabij-p2p';
import { qrSvg } from './qr';
import { cameraMogelijk, leesMetCamera, leesUitFoto, metCamerarecht } from './qr-lezen';

const MAX_PAPIER = 500;
// Hoogstens QR-versie 20 (97 vakjes): fijner leest een telefoon niet vlot van een scherm of papier.
const MAX_PAPIER_BYTES = 660;

export function startNabij() {
  const taal = document.documentElement.lang;
  const t = NABIJ[isTaal(taal) ? taal : 'nl'];
  const op = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

  /** Element maken; tekst altijd als tekst. */
  function el<K extends keyof HTMLElementTagNameMap>(soort: K, klasse = '', ...inhoud: (Node | string)[]): HTMLElementTagNameMap[K] {
    const e = document.createElement(soort);
    if (klasse) e.className = klasse;
    e.append(...inhoud);
    return e;
  }
  const knop = (tekst: string, doe: () => void, klasse = 'knop') => {
    const k = el('button', klasse, tekst);
    k.type = 'button';
    k.addEventListener('click', doe);
    return k;
  };
  const tijd = (ms: number) => {
    const d = new Date(ms), vandaag = new Date().toDateString() === d.toDateString();
    return d.toLocaleString(locale(), vandaag ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  };
  const toonQr = (vak: HTMLElement, tekst: string, titel: string, niveau: 'L' | 'M' = 'M') => { vak.innerHTML = qrSvg(tekst, { niveau, titel, klasse: 'qr' }); };
  /** Onderaan blijven als je daar al was. */
  function voegToe(lijst: HTMLElement, ...rijen: HTMLElement[]) {
    const onderaan = lijst.scrollHeight - lijst.scrollTop - lijst.clientHeight < 60;
    lijst.append(...rijen);
    if (onderaan) lijst.scrollTop = lijst.scrollHeight;
  }

  // ---------- Naam ----------

  const naamveld = op<HTMLInputElement>('naam');
  naamveld.value = lees('nabij-naam', '');
  const naam = () => schoon(naamveld.value, MAX_NAAM);
  function metNaam(): boolean {
    const ok = !!naam();
    op('naam-fout').textContent = ok ? '' : t.naamNodig;
    naamveld.setAttribute('aria-invalid', String(!ok));
    if (!ok) naamveld.focus();
    return ok;
  }
  naamveld.addEventListener('input', () => { if (naam()) { op('naam-fout').textContent = ''; naamveld.removeAttribute('aria-invalid'); } });
  naamveld.addEventListener('change', () => { bewaar('nabij-naam', naam()); groep?.zetNaam(naam()); });

  // ---------- Notities ----------

  function naarNotities(tekst: string): boolean {
    const n = lees<{ t: number; tekst: string }[]>('notities', []);
    let nu = Date.now();
    while (n.some((x) => x.t === nu)) nu++;
    return bewaar('notities', [...n, { t: nu, tekst }]);
  }
  function bewaarKnop(tekst: string) {
    const k = knop(t.direct.bewaarNotitie, () => { k.replaceWith(el('span', 'klein', naarNotities(tekst) ? t.direct.bewaard : t.direct.nietBewaard)); });
    return k;
  }

  // ---------- Groep via het baken ----------

  let groep: Groep | null = null;
  let baas = false;

  function berichtRij(b: Groepsbericht, eigen: boolean): HTMLLIElement {
    const kop = el('p', 'klein', el('strong', '', b.naam), ` ${tijd(b.t)} `);
    if (b.beheer) kop.append(el('span', 'label', t.groep.merk));
    const li = el('li', eigen ? 'eigen' : '', kop, el('p', 'vrij', b.tekst));
    if (b.plaats) li.append(el('p', 'klein', `${t.groep.waar}: ${b.plaats}`));
    if (eigen || baas) {
      const k = knop(t.groep.wissen, async () => {
        if (confirm(t.groep.wisVraag) && !(await groep!.wis(b.id))) op('groep-fout').textContent = t.groep.fouten.anders;
      });
      k.setAttribute('aria-label', `${t.groep.wissen}: ${b.naam}, ${tijd(b.t)}`);
      li.append(el('div', 'knoppen', k));
    }
    return li;
  }

  function tekenGroep(nieuw?: Groepsbericht) {
    const g = groep!, eigen = g.eigen();
    const chat = op('chat');
    if (!nieuw || (!nieuw.rubriek && g.chat.length <= chat.childElementCount)) {
      chat.setAttribute('aria-live', 'off'); // een volledige hertekening niet voorlezen
      chat.replaceChildren(...(g.chat.length ? g.chat.map((b) => berichtRij(b, eigen.has(b.id))) : [el('li', 'systeem', t.groep.chatLeeg)]));
      chat.scrollTop = chat.scrollHeight;
      requestAnimationFrame(() => chat.setAttribute('aria-live', 'polite'));
    } else if (!nieuw.rubriek) voegToe(chat, berichtRij(nieuw, eigen.has(nieuw.id)));
    if (nieuw && !nieuw.rubriek) return;
    const vakken = (Object.entries(t.groep.rubrieken) as [Rubriek, string][]).flatMap(([r, kop]) => {
      const lijst = g.bord.filter((b) => b.rubriek === r).toReversed();
      if (!lijst.length) return [];
      return [el('h4', 'sectiekop', kop), el('ul', 'briefjes', ...lijst.map((b) => { const li = berichtRij(b, eigen.has(b.id)); li.classList.add('briefje'); return li; }))];
    });
    op('bord').replaceChildren(...(vakken.length ? vakken : [el('p', 'dempen', t.groep.bordLeeg)]));
  }

  async function startGroep() {
    const s = await status();
    const staat = op('groep-staat');
    if (!s) return; // gewone website of app: de uitleg staat er al
    if (!s.aan) { staat.textContent = t.groep.uit; op<HTMLDetailsElement>('baken').open = true; return; }
    baas = !!s.beheerder;
    op('groep-aan').hidden = false;
    op('alles-wissen').hidden = !baas;
    op('baas-uitleg').hidden = !baas;
    op('bewaard-uitleg').textContent = s.bewaard ? t.groep.bewaard : t.groep.nietBewaard;

    const poort = location.port ? `:${location.port}` : '';
    const adressen = (baas ? s.adressen ?? [] : [location.hostname]).map((a) => `http://${a}${poort}/app/nabij/`);
    const vak = op('adressen');
    if (!adressen.length) vak.append(el('p', 'fout', t.groep.geenAdres));
    else {
      const qr = el('div'), tekst = el('p', 'vrij');
      const kies = (a: string) => { toonQr(qr, a, t.groep.qr); tekst.replaceChildren(el('strong', '', a)); };
      vak.append(tekst, qr);
      if (adressen.length > 1) {
        const lijst = el('select');
        lijst.id = 'adreskeuze';
        lijst.append(...adressen.map((a) => new Option(a, a)));
        lijst.addEventListener('change', () => kies(lijst.value));
        const label = el('label', '', t.groep.adres);
        label.htmlFor = lijst.id;
        vak.prepend(label, lijst);
      }
      kies(adressen[0]);
      if (baas) op<HTMLDetailsElement>('uitnodigen').open = true;
    }

    groep = new Groep(naam(), (wat, nieuw) => {
      const g = groep!;
      if (wat === 'verbinding') staat.textContent = g.verbonden ? t.groep.verbonden : t.groep.verbroken;
      else if (wat === 'stand') tekenGroep(nieuw);
      else {
        const zonder = g.aantal - g.namen.length;
        op('aanwezig').textContent = `${t.groep.aanwezig(g.aantal)}${g.namen.length ? `: ${g.namen.join(', ')}` : ''}${zonder && g.namen.length ? `, ${t.groep.zonderNaam(zonder)}` : ''}.`;
      }
    });
    groep.open();
  }

  async function plaats(form: HTMLFormElement, veld: HTMLInputElement | HTMLTextAreaElement, rubriek?: Rubriek, waar?: string) {
    const tekst = veld.value.trim();
    if (!tekst || !metNaam()) return;
    const verzend = form.querySelector<HTMLButtonElement>('[type=submit]')!;
    verzend.disabled = true;
    const reden = await groep!.plaats(tekst, rubriek, waar);
    verzend.disabled = false;
    const fouten: Record<string, string> = t.groep.fouten;
    form.querySelector('.fout')!.textContent = reden === null ? '' : fouten[reden] ?? fouten.anders;
    if (reden === null) form.reset();
    if (!rubriek) veld.focus();
  }
  op('chat-form').addEventListener('submit', (e) => { e.preventDefault(); void plaats(e.target as HTMLFormElement, op<HTMLInputElement>('chat-tekst')); });
  op('bord-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target as HTMLFormElement;
    void plaats(f, op<HTMLTextAreaElement>('bord-tekst'), new FormData(f).get('rubriek') as Rubriek, op<HTMLInputElement>('bord-plaats').value);
  });
  op('alles-wissen').addEventListener('click', async () => {
    if (confirm(t.groep.allesVraag) && !(await groep!.leeg())) op('groep-fout').textContent = t.groep.fouten.anders;
  });

  // ---------- QR-code lezen (dialoog) ----------

  /** Opent de lezer. stop() zet de camera uit; tot dan kent de browser het echte netwerkadres. */
  async function leesCode(): Promise<{ tekst: string; stop: () => void } | null> {
    const dialoog = op<HTMLDialogElement>('lezer'), beeld = op<HTMLVideoElement>('lezer-beeld'), uitleg = op('lezer-uitleg'), foto = op<HTMLInputElement>('lezer-foto');
    const stopper = new AbortController();
    foto.value = '';
    beeld.hidden = true;
    dialoog.showModal();
    return new Promise((klaar) => {
      let uit: { tekst: string; stop: () => void } | null = null;
      const sluit = () => { stopper.abort(); foto.onchange = null; klaar(uit); };
      dialoog.addEventListener('close', sluit, { once: true });
      foto.onchange = async () => {
        const f = foto.files?.[0];
        if (!f) return;
        const tekst = await leesUitFoto(f);
        if (tekst) { uit = { tekst, stop: () => {} }; dialoog.close(); } else uitleg.textContent = t.lezer.geenCode;
      };
      if (!cameraMogelijk()) { uitleg.textContent = t.lezer.geenCamera; return; }
      uitleg.textContent = t.lezer.richt;
      beeld.hidden = false;
      leesMetCamera(beeld, stopper.signal).then(
        (r) => { if (r) { uit = r; dialoog.close(); } },
        () => { beeld.hidden = true; uitleg.textContent = t.lezer.geweigerd; },
      );
    });
  }

  // ---------- Rechtstreeks koppelen ----------

  const kring = new Kring();
  let wachtend: Koppeling | null = null;
  let klok: ReturnType<typeof setTimeout> | undefined;
  let aanbodTekst = '';
  const STAPPEN = ['stap-start', 'stap-vraag', 'stap-code'];
  const staat = (s: string) => { op('direct-staat').textContent = s; };
  const fout = (s: string) => { op('direct-fout').textContent = s; };

  function toonStap(id: string) {
    for (const s of STAPPEN) op(s).hidden = s !== id;
    op('plak-form').hidden = id === 'stap-vraag' || (id === 'stap-code' && op('stap-antwoord').hidden);
  }
  function stopWachten() {
    clearTimeout(klok);
    const k = wachtend;
    wachtend = null;
    aanbodTekst = '';
    k?.sluit();
    staat('');
    op<HTMLTextAreaElement>('plak').value = '';
    toonStap('stap-start');
  }
  const foutTekst = (e: unknown) => {
    if (e instanceof GeenNetwerk) return t.direct.fouten.netwerk;
    if (e instanceof SignaalFout) return t.direct.fouten[e.message] ?? t.direct.fouten.anders;
    return t.direct.fouten.anders;
  };

  function toonCode(code: string, soort: 'aanbod' | 'antwoord') {
    // Een link: wie hem met de gewone camera leest, komt op deze pagina uit, ook offline als PlanB72 bewaard is.
    const link = `${webAdres()}/app/nabij/#${code}`;
    op('code-kop').textContent = soort === 'aanbod' ? t.direct.stap1 : t.direct.antwoord;
    op('code-uitleg').textContent = soort === 'aanbod' ? t.direct.stap1Uitleg : t.direct.antwoordUitleg;
    toonQr(op('code-qr'), link, t.direct.qr, 'L');
    op<HTMLTextAreaElement>('code-tekst').value = link;
    op('gekopieerd').textContent = '';
    op('stap-antwoord').hidden = soort === 'antwoord';
    toonStap('stap-code');
    staat(t.direct.wachten);
    op('code-kop').focus();
  }

  async function nodigUit(stop?: () => void) {
    fout('');
    if (!metNaam()) return stop?.();
    if (!('RTCPeerConnection' in window)) { stop?.(); return fout(t.direct.fouten.webrtc); }
    stopWachten();
    staat(t.direct.bezig);
    try {
      const { koppeling, code } = await Koppeling.nodigUit(naam(), ontvanger);
      wachtend = koppeling;
      toonCode(code, 'aanbod');
    } catch (e) { stopWachten(); fout(foutTekst(e)); } finally { stop?.(); }
  }

  /** Verwerkt een gelezen of geplakte code: een uitnodiging of een antwoord. */
  async function verwerkCode(tekst: string, stop: () => void = () => {}) {
    fout('');
    try {
      const s = pakUit(tekst);
      if (!s) return fout(t.direct.fouten.geenCode);
      if (!('RTCPeerConnection' in window)) return fout(t.direct.fouten.webrtc);
      if (s.soort === 'antwoord') {
        if (!wachtend) return fout(t.direct.fouten.verlopen);
        await wachtend.rondAf(s);
        op('stap-code').hidden = true;
        op('plak-form').hidden = true;
        staat(t.direct.verbindt);
        clearTimeout(klok);
        klok = setTimeout(() => { stopWachten(); fout(t.direct.fouten.mislukt); op<HTMLDetailsElement>('hulp').open = true; }, 60000);
        return;
      }
      if (wachtend) return fout(t.direct.fouten.verwachtAntwoord);
      if (!metNaam()) { aanbodTekst = tekst; toonStap('stap-vraag'); return; }
      staat(t.direct.bezig);
      const { koppeling, code } = await Koppeling.antwoord(s, naam(), ontvanger);
      wachtend = koppeling;
      toonCode(code, 'antwoord');
    } catch (e) {
      staat('');
      fout(foutTekst(e));
    } finally { stop(); }
  }

  op('maak').addEventListener('click', () => void nodigUit());
  op('lees').addEventListener('click', async () => {
    if (!metNaam()) return;
    const r = await leesCode();
    if (r) await verwerkCode(r.tekst, r.stop);
  });
  op('lees-antwoord').addEventListener('click', async () => { const r = await leesCode(); if (r) await verwerkCode(r.tekst, r.stop); });
  op('plak-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const veld = op<HTMLTextAreaElement>('plak'), tekst = veld.value;
    await verwerkCode(tekst);
    if (!op('direct-fout').textContent) veld.value = '';
  });
  op('aanvaard').addEventListener('click', () => { if (metNaam()) { const a = aanbodTekst; aanbodTekst = ''; void verwerkCode(a); } });
  document.querySelectorAll('[data-stop]').forEach((k) => k.addEventListener('click', () => { fout(''); stopWachten(); }));
  op('met-camera').addEventListener('click', async () => {
    const stop = cameraMogelijk() ? await metCamerarecht() : null;
    if (!stop) return fout(t.direct.cameraNee);
    await nodigUit(stop);
  });
  op('kopieer').addEventListener('click', async () => {
    const veld = op<HTMLTextAreaElement>('code-tekst');
    let ok = false;
    // Op een gewoon http-adres bestaat navigator.clipboard niet; dan de oude weg.
    try { await navigator.clipboard.writeText(veld.value); ok = true; } catch { veld.select(); ok = document.execCommand('copy'); }
    op('gekopieerd').textContent = ok ? t.gekopieerd : t.nietGekopieerd;
  });

  // ---------- Gesprek ----------

  const gesprek = op('gesprek-lijst');
  const systeem = (tekst: string) => voegToe(gesprek, el('li', 'systeem', tekst));
  const rij = (van: string, eigen: boolean, ...inhoud: Node[]) => {
    const li = el('li', eigen ? 'eigen' : '', el('p', 'klein', el('strong', '', van), ` ${tijd(Date.now())}`), ...inhoud);
    voegToe(gesprek, li);
    while (gesprek.childElementCount > 500) gesprek.firstElementChild!.remove();
    return li;
  };

  function toonBericht(b: Deelbaar, eigen: boolean) {
    const van = eigen ? t.direct.ik : b.naam || '?';
    if (b.s === 'tekst') return rij(van, eigen, el('p', 'vrij', b.tekst));
    if (b.s === 'notitie') {
      const li = rij(van, eigen, el('p', '', el('strong', '', b.titel)), el('p', 'vrij', b.tekst));
      if (!eigen) li.append(el('div', 'knoppen', bewaarKnop(`${van}, ${b.titel}\n${b.tekst}`)));
      return li;
    }
    const regel = `${t.direct.positieIs}: ${coordinaten(b.lat, b.lon)}${b.straal === null ? '' : `, ${t.direct.straal(b.straal)}`}`;
    const li = rij(van, eigen, el('p', 'vrij', regel));
    if (!eigen) {
      const hier = bewaardePositie();
      if (hier) li.append(el('p', 'klein', t.direct.vanHier(km(afstandKm(hier.lat, hier.lon, b.lat, b.lon)), richting(hier.lat, hier.lon, b.lat, b.lon).windstreek)));
      li.append(el('div', 'knoppen', bewaarKnop(`${van}\n${regel}`)));
    }
    return li;
  }

  function tekenKring() {
    const n = kring.koppelingen.size;
    op('verbonden').hidden = n === 0;
    op('gesprek').hidden = n === 0 && !gesprek.childElementCount;
    op('gesprek-form').hidden = op('deelknoppen').hidden = n === 0;
    op('nog-een').hidden = op('meer-uitleg').hidden = n === 0;
    op('toestellen').replaceChildren(...[...kring.koppelingen].map((k) => {
      const weg = knop(t.direct.verbreken, () => k.sluit());
      weg.setAttribute('aria-label', `${t.direct.verbreken}: ${k.naam}`);
      return el('li', '', el('span', '', k.naam), weg);
    }));
    void schermAan();
  }

  const voortgang = new Map<string, HTMLElement>();
  const grootte = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} kB` : `${(n / 1024 / 1024).toLocaleString(locale(), { maximumFractionDigits: 1 })} MB`);

  const ontvanger: Ontvanger = {
    open(k) {
      kring.koppelingen.add(k);
      if (wachtend === k) wachtend = null;
      stopWachten();
      fout('');
      staat(t.direct.verbonden(k.naam));
      systeem(t.direct.verbonden(k.naam));
      tekenKring();
      op('gesprek-tekst').focus();
    },
    dicht(k) {
      if (kring.koppelingen.delete(k)) {
        staat('');
        systeem(t.direct.weg(k.naam));
        voortgang.forEach((vak, sleutel) => { if (sleutel.startsWith(`${k.nummer} `)) { vak.replaceChildren(t.direct.afgebroken); voortgang.delete(sleutel); } });
        tekenKring();
      } else if (wachtend === k) { stopWachten(); fout(t.direct.fouten.mislukt); }
    },
    bericht(k, b) { if (kring.ontvangen(k, b)) toonBericht(b, false); },
    aanbod(k, b: Bestand) {
      const vak = el('div', 'knoppen');
      voortgang.set(`${k.nummer} ${b.id}`, vak);
      bestandsnamen.set(b.id, b.bestand);
      vak.append(
        knop(t.direct.ontvangen, () => { k.antwoordOpBestand(b.id, true); vak.replaceChildren(t.direct.bezig); }, 'knop hoofd'),
        knop(t.direct.weigeren, () => { k.antwoordOpBestand(b.id, false); vak.replaceChildren(t.direct.geweigerd); }),
      );
      rij(k.naam, false, el('p', 'vrij', t.direct.wil(k.naam, b.bestand, grootte(b.grootte))), el('p', 'klein', t.direct.letOp), vak);
    },
    voortgang(k, id, deel, blob) {
      const vak = voortgang.get(`${k.nummer} ${id}`);
      if (!vak) return;
      if (blob) {
        const link = el('a', 'knop hoofd', t.direct.opslaan);
        link.href = URL.createObjectURL(blob);
        link.download = bestandsnamen.get(id) ?? 'bestand';
        return vak.replaceChildren(link);
      }
      if (deel === 1) return vak.replaceChildren(t.direct.verzonden);
      let balk = vak.querySelector('progress');
      if (!balk) { balk = el('progress'); vak.replaceChildren(balk); }
      balk.value = deel;
    },
    afgebroken(k, id, reden) { voortgang.get(`${k.nummer} ${id}`)?.replaceChildren(reden === 'nee' ? t.direct.geweigerd : t.direct.afgebroken); },
  };
  const bestandsnamen = new Map<string, string>();

  op('gesprek-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const veld = op<HTMLInputElement>('gesprek-tekst'), tekst = veld.value.trim();
    if (!tekst) return;
    const b: Deelbaar = { s: 'tekst', id: nieuwId(), naam: naam() || '?', tekst };
    if (!kring.deel(b)) return systeem(t.direct.niemand);
    toonBericht(b, true);
    veld.value = '';
  });

  // ---------- Delen, altijd na bevestiging van de inhoud ----------

  async function bevestig(...inhoud: Node[]): Promise<boolean> {
    const d = op<HTMLDialogElement>('bevestig');
    op('bevestig-inhoud').replaceChildren(...inhoud);
    op('bevestig-naar').textContent = `${t.direct.naarAantal(kring.koppelingen.size)}`;
    d.returnValue = '';
    d.showModal();
    await new Promise((ok) => d.addEventListener('close', ok, { once: true }));
    const ja = d.returnValue === 'ja';
    d.returnValue = '';
    return ja;
  }
  function stuur(b: Deelbaar) {
    if (kring.deel(b)) toonBericht(b, true);
    else systeem(t.direct.niemand);
  }
  const doorNaar = () => el('p', 'klein', t.direct.doorNaar);

  const DELEN: Record<string, () => Promise<void> | void> = {
    async positie() {
      staat(t.direct.positieZoeken);
      const p = await positie();
      staat('');
      if (!p) return fout(t.direct.geenPositie);
      fout('');
      const { latitude: lat, longitude: lon, accuracy } = p.coords;
      const straal = Math.round(accuracy);
      if (await bevestig(el('p', 'voorbeeld vrij', `${t.direct.positieIs}: ${coordinaten(lat, lon)}, ${t.direct.straal(straal)}`), doorNaar())) {
        stuur({ s: 'positie', id: nieuwId(), naam: naam() || '?', lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)), straal });
      }
    },
    async notitie() {
      const n = lees<{ t: number; tekst: string }[]>('notities', []).toReversed();
      if (!n.length) return fout(t.direct.geenNotities);
      fout('');
      const keuze = el('select');
      keuze.id = 'notitiekeuze';
      keuze.append(...n.map((x, i) => new Option(`${tijd(x.t)}: ${x.tekst.slice(0, 50)}`, String(i))));
      const label = el('label', '', t.direct.kiesNotitie);
      label.htmlFor = keuze.id;
      const voorbeeld = el('p', 'voorbeeld vrij', n[0].tekst);
      keuze.addEventListener('change', () => { voorbeeld.textContent = n[Number(keuze.value)].tekst; });
      if (!(await bevestig(label, keuze, voorbeeld, doorNaar()))) return;
      const x = n[Number(keuze.value)];
      stuur({ s: 'notitie', id: nieuwId(), naam: naam() || '?', titel: tijd(x.t), tekst: x.tekst.slice(0, MAX_NOTITIE) });
    },
    async plan() {
      const velden: Record<string, string> = JSON.parse(op('plan-velden').textContent!);
      const plan = Object.entries(lees<Record<string, string>>('noodplan', {})).filter(([k, v]) => velden[k] && v?.trim());
      if (!plan.length) return fout(t.direct.geenPlan);
      fout('');
      const vinken = plan.map(([k, v]) => {
        const vink = el('input');
        vink.type = 'checkbox'; vink.checked = true; vink.value = `${velden[k]}\n${v.trim()}`;
        return { vink, rij: el('label', 'keuze', vink, el('span', 'vrij', el('strong', '', velden[k]), `\n${v.trim()}`)) };
      });
      if (!(await bevestig(el('p', '', t.direct.planKies), el('div', 'voorbeeld', ...vinken.map((x) => x.rij)), doorNaar()))) return;
      const tekst = vinken.filter((x) => x.vink.checked).map((x) => x.vink.value).join('\n\n').slice(0, MAX_NOTITIE);
      if (tekst) stuur({ s: 'notitie', id: nieuwId(), naam: naam() || '?', titel: t.direct.planTitel, tekst });
    },
    bestand() { op<HTMLInputElement>('bestand').click(); },
  };
  document.querySelectorAll<HTMLButtonElement>('[data-deel]').forEach((k) => k.addEventListener('click', () => void DELEN[k.dataset.deel!]()));

  op('bestand').addEventListener('change', async (e) => {
    const veld = e.target as HTMLInputElement, f = veld.files?.[0];
    if (!f) return;
    if (!f.size || f.size > MAX_BESTAND) { veld.value = ''; return fout(t.direct.teGroot); }
    fout('');
    const naamF = schoneBestandsnaam(f.name);
    const ja = await bevestig(el('p', 'voorbeeld vrij', `${naamF} (${grootte(f.size)})`));
    veld.value = '';
    if (!ja) return;
    if (!kring.koppelingen.size) return systeem(t.direct.niemand);
    for (const k of kring.koppelingen) {
      const id = nieuwId(), vak = el('div', 'knoppen', t.direct.aangeboden);
      voortgang.set(`${k.nummer} ${id}`, vak);
      rij(t.direct.ik, true, el('p', 'vrij', `${naamF} (${grootte(f.size)}) → ${k.naam}`), vak);
      k.biedAan(id, naam() || '?', f);
    }
  });

  // ---------- Scherm aan, pagina verlaten ----------

  let slot: WakeLockSentinel | null = null;
  async function schermAan() {
    const nodig = kring.koppelingen.size > 0 && op<HTMLInputElement>('scherm-aan').checked && !document.hidden;
    if (!nodig) { await slot?.release().catch(() => {}); slot = null; return; }
    if (slot && !slot.released) return;
    try { slot = await navigator.wakeLock.request('screen'); } catch { slot = null; }
  }
  op('scherm-aan').addEventListener('change', () => void schermAan());
  document.addEventListener('visibilitychange', () => void schermAan());
  addEventListener('beforeunload', (e) => { if (kring.koppelingen.size) e.preventDefault(); });

  // ---------- Bericht als QR-code ----------

  const papier = op<HTMLTextAreaElement>('papier-tekst');
  const papierFout = (s: string) => { op('papier-fout').textContent = s; };
  const teller = () => { op('papier-teller').textContent = t.papier.teller(papier.value.length, MAX_PAPIER); };
  papier.addEventListener('input', teller);
  teller();
  op('papier-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const tekst = papier.value.trim();
    if (!tekst) return papierFout(t.papier.leeg);
    if (tekst.length > MAX_PAPIER || new TextEncoder().encode(tekst).length > MAX_PAPIER_BYTES) return papierFout(t.papier.teLang);
    papierFout('');
    toonQr(op('papier-qr'), tekst, t.papier.qr);
    op('papier-inhoud').textContent = tekst;
    op('papier-uit').hidden = false;
    op('papier-uit').scrollIntoView({ block: 'nearest' });
  });
  op('papier-positie').addEventListener('click', async () => {
    papierFout('');
    op('papier-teller').textContent = t.direct.positieZoeken;
    const p = await positie();
    teller();
    if (!p) return papierFout(t.direct.geenPositie);
    const regel = `${t.direct.positieIs} ${new Date().toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short' })}: ${coordinaten(p.coords.latitude, p.coords.longitude)} (${t.direct.straal(Math.round(p.coords.accuracy))})`;
    papier.value = papier.value.trim() ? `${papier.value.trim()}\n${regel}` : regel;
    teller();
  });
  op('papier-druk').addEventListener('click', () => print());
  op('papier-lees').addEventListener('click', async () => {
    papierFout('');
    const r = await leesCode();
    if (!r) return;
    if (/pb1\./.test(r.tekst)) { op('direct').scrollIntoView(); return verwerkCode(r.tekst, r.stop); }
    r.stop();
    op('gelezen').hidden = false;
    op('gelezen-tekst').textContent = r.tekst;
    op('gelezen-staat').textContent = '';
    op('gelezen').querySelector('h3')!.focus();
  });
  op('gelezen-bewaar').addEventListener('click', () => { op('gelezen-staat').textContent = naarNotities(op('gelezen-tekst').textContent!) ? t.direct.bewaard : t.direct.nietBewaard; });

  // ---------- Geopend via een link of met de gewone camera ----------

  const kanaal = 'BroadcastChannel' in window ? new BroadcastChannel('pb72-nabij') : null;
  kanaal?.addEventListener('message', (e) => {
    const { antwoord, nummer } = e.data ?? {};
    if (typeof antwoord !== 'string' || !wachtend || wachtend.nummer !== nummer) return;
    kanaal.postMessage({ klaar: nummer });
    void verwerkCode(antwoord);
  });
  async function uitAdres() {
    if (!location.hash.includes('pb1.')) return;
    const tekst = location.hash;
    history.replaceState(null, '', location.pathname + location.search);
    op('direct').scrollIntoView();
    try {
      const s = pakUit(tekst)!;
      if (s.soort === 'aanbod') { stopWachten(); aanbodTekst = tekst; toonStap('stap-vraag'); return; }
      if (wachtend?.nummer === s.nummer) return void verwerkCode(tekst);
      // Een antwoord hoort bij het tabblad dat de uitnodiging maakte.
      const aangenomen = kanaal && (await new Promise<boolean>((ok) => {
        const luister = (e: MessageEvent) => { if (e.data?.klaar === s.nummer) { kanaal.removeEventListener('message', luister); ok(true); } };
        kanaal.addEventListener('message', luister);
        kanaal.postMessage({ antwoord: tekst, nummer: s.nummer });
        setTimeout(() => ok(false), 1500);
      }));
      staat(aangenomen ? t.direct.doorgegeven : t.direct.geenTabblad);
    } catch (e) { fout(foutTekst(e)); }
  }
  addEventListener('hashchange', () => void uitAdres());

  toonStap('stap-start');
  void startGroep();
  void uitAdres();
}
