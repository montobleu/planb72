import type { Taal } from '../talen';

/** Vaste keuzes; de sleutel wordt bewaard, de tekst volgt de taal van de pagina. */
export const BEWUSTZIJN = ['wakker', 'aanspreken', 'pijn', 'niet'] as const;
export const HOUDING = ['rug', 'zij', 'halfzittend', 'zittend', 'benen', 'gedragen'] as const;
export const GEDAAN = ['hulpGevraagd', 'reanimatieStart', 'reanimatieStop', 'aed', 'drukverband', 'wondVerbonden', 'gespalkt', 'gekoeld', 'warm', 'water', 'voedsel', 'braken', 'plassen', 'overgedragen'] as const;
export const PLAATS = ['armL', 'armR', 'beenL', 'beenR'] as const;

const nl = {
  titel: 'Verloop bijhouden',
  uitleg: 'Eén tik noteert wat je ziet of doet, met het tijdstip erbij. De app geeft geen beoordeling en geen advies: ze bewaart alleen wat jij invoert.',
  slachtoffer: (n: number) => `Slachtoffer ${n}`, nieuw: 'Slachtoffer toevoegen', slachtoffers: 'Slachtoffers', naam: 'Naam of kenmerk', wissen: 'Dit slachtoffer wissen',
  wisVraag: (n: string) => `Het hele verloop van ${n} wissen?`,
  bewustzijn: 'Bewustzijn', houding: 'Houding', gedaan: 'Gedaan of gegeven', knelverband: 'Knelverband', notitie: 'Notitie',
  keuze: {
    wakker: 'Wakker', aanspreken: 'Reageert op aanspreken', pijn: 'Reageert op pijn', niet: 'Reageert niet',
    rug: 'Op de rug', zij: 'Stabiele zijligging', halfzittend: 'Halfzittend', zittend: 'Zittend', benen: 'Op de rug, benen omhoog', gedragen: 'Wordt gedragen',
    hulpGevraagd: 'Hulp gevraagd', reanimatieStart: 'Reanimatie gestart', reanimatieStop: 'Reanimatie gestopt', aed: 'AED gebruikt', drukverband: 'Drukverband', wondVerbonden: 'Wonde verbonden', gespalkt: 'Ledemaat gesteund', gekoeld: 'Gekoeld met water', warm: 'Warm gehouden', water: 'Water gedronken', voedsel: 'Gegeten', braken: 'Heeft gebraakt', plassen: 'Heeft geplast', overgedragen: 'Overgedragen aan hulpdienst',
    armL: 'Linkerarm', armR: 'Rechterarm', beenL: 'Linkerbeen', beenR: 'Rechterbeen',
  } as Record<string, string>,
  adem: 'Ademhaling tellen', hart: 'Hartslag tellen',
  tikAdem: 'Tik bij elke inademing', tikHart: 'Tik bij elke slag',
  meting: (n: number, s: number) => `${n} geteld in ${s} s`, perMin: (n: number) => `${n} per minuut`,
  vastleggen: 'Vastleggen', opnieuw: 'Opnieuw', langer: 'Tel minstens 15 seconden.',
  ademhaling: 'Ademhaling', hartslag: 'Hartslag',
  knelNu: 'Nu aangelegd', knelUitleg: 'Tik op de plaats zodra het knelverband vastzit. Schrijf het tijdstip ook op het slachtoffer.', sinds: (d: string) => `${d} geleden`, aangelegdOm: (p: string) => `${p}, aangelegd om`,
  tijdWijzigen: 'Tijdstip aanpassen',
  notitiePlaats: 'Wat je ziet, wat het slachtoffer zegt, wat je gaf', noteer: 'Noteren',
  lijst: 'Verloop', leeg: 'Nog niets genoteerd.',
  overdracht: 'Overdrachtblad tonen', afdruk: 'Overdrachtblad afdrukken', blad: 'Overdrachtblad', opgemaakt: 'Opgemaakt', laatst: 'Laatst genoteerd', alles: 'Alles op volgorde van tijd',
  tijd: 'Tijd', wat: 'Wat', gewist: 'Verwijderd.',
  privacy: 'Alles blijft op dit toestel. Wis het verloop als het niet meer nodig is.',
};
export type Verloop = typeof nl;
const fr: Verloop = {
  titel: "Suivi d'une victime",
  uitleg: "Une touche note ce que vous voyez ou faites, avec l'heure. L'application n'évalue rien et ne donne aucun conseil : elle conserve seulement ce que vous saisissez.",
  slachtoffer: (n) => `Victime ${n}`, nieuw: 'Ajouter une victime', slachtoffers: 'Victimes', naam: 'Nom ou signe distinctif', wissen: 'Effacer cette victime',
  wisVraag: (n) => `Effacer tout le suivi de ${n} ?`,
  bewustzijn: 'Conscience', houding: 'Position', gedaan: 'Fait ou donné', knelverband: 'Garrot', notitie: 'Note',
  keuze: {
    wakker: 'Éveillée', aanspreken: 'Réagit à la voix', pijn: 'Réagit à la douleur', niet: 'Ne réagit pas',
    rug: 'Sur le dos', zij: 'Position latérale de sécurité', halfzittend: 'Demi-assise', zittend: 'Assise', benen: 'Sur le dos, jambes relevées', gedragen: 'Est transportée',
    hulpGevraagd: 'Aide demandée', reanimatieStart: 'Réanimation commencée', reanimatieStop: 'Réanimation arrêtée', aed: 'DEA utilisé', drukverband: 'Pansement compressif', wondVerbonden: 'Plaie pansée', gespalkt: 'Membre soutenu', gekoeld: "Refroidi à l'eau", warm: 'Gardée au chaud', water: "A bu de l'eau", voedsel: 'A mangé', braken: 'A vomi', plassen: 'A uriné', overgedragen: 'Remise aux secours',
    armL: 'Bras gauche', armR: 'Bras droit', beenL: 'Jambe gauche', beenR: 'Jambe droite',
  },
  adem: 'Compter la respiration', hart: 'Compter le pouls',
  tikAdem: 'Touchez à chaque inspiration', tikHart: 'Touchez à chaque battement',
  meting: (n, s) => `${n} en ${s} s`, perMin: (n) => `${n} par minute`,
  vastleggen: 'Enregistrer', opnieuw: 'Recommencer', langer: 'Comptez au moins 15 secondes.',
  ademhaling: 'Respiration', hartslag: 'Pouls',
  knelNu: 'Posé maintenant', knelUitleg: "Touchez l'endroit dès que le garrot est serré. Écrivez aussi l'heure sur la victime.", sinds: (d) => `il y a ${d}`, aangelegdOm: (p) => `${p}, posé à`,
  tijdWijzigen: "Modifier l'heure",
  notitiePlaats: 'Ce que vous voyez, ce que dit la victime, ce que vous avez donné', noteer: 'Noter',
  lijst: 'Déroulement', leeg: 'Rien de noté.',
  overdracht: 'Montrer la fiche de transmission', afdruk: 'Imprimer la fiche de transmission', blad: 'Fiche de transmission', opgemaakt: 'Établie', laatst: 'Dernières observations', alles: 'Tout par ordre chronologique',
  tijd: 'Heure', wat: 'Quoi', gewist: 'Supprimé.',
  privacy: "Tout reste sur cet appareil. Effacez le suivi quand il n'est plus nécessaire.",
};
const de: Verloop = {
  titel: 'Verlauf festhalten',
  uitleg: 'Ein Tipp notiert mit Uhrzeit, was Sie sehen oder tun. Die App bewertet nichts und gibt keinen Rat: Sie speichert nur Ihre Eingaben.',
  slachtoffer: (n) => `Person ${n}`, nieuw: 'Person hinzufügen', slachtoffers: 'Betroffene Personen', naam: 'Name oder Merkmal', wissen: 'Diese Person löschen',
  wisVraag: (n) => `Den gesamten Verlauf von ${n} löschen?`,
  bewustzijn: 'Bewusstsein', houding: 'Lagerung', gedaan: 'Getan oder gegeben', knelverband: 'Tourniquet', notitie: 'Notiz',
  keuze: {
    wakker: 'Wach', aanspreken: 'Reagiert auf Ansprache', pijn: 'Reagiert auf Schmerz', niet: 'Reagiert nicht',
    rug: 'Rückenlage', zij: 'Stabile Seitenlage', halfzittend: 'Halb sitzend', zittend: 'Sitzend', benen: 'Rückenlage, Beine hoch', gedragen: 'Wird getragen',
    hulpGevraagd: 'Hilfe gerufen', reanimatieStart: 'Reanimation begonnen', reanimatieStop: 'Reanimation beendet', aed: 'AED verwendet', drukverband: 'Druckverband', wondVerbonden: 'Wunde verbunden', gespalkt: 'Gliedmaße gestützt', gekoeld: 'Mit Wasser gekühlt', warm: 'Warm gehalten', water: 'Wasser getrunken', voedsel: 'Gegessen', braken: 'Hat erbrochen', plassen: 'Hat uriniert', overgedragen: 'An Rettungsdienst übergeben',
    armL: 'Linker Arm', armR: 'Rechter Arm', beenL: 'Linkes Bein', beenR: 'Rechtes Bein',
  },
  adem: 'Atmung zählen', hart: 'Puls zählen',
  tikAdem: 'Bei jedem Einatmen tippen', tikHart: 'Bei jedem Pulsschlag tippen',
  meting: (n, s) => `${n} in ${s} s gezählt`, perMin: (n) => `${n} pro Minute`,
  vastleggen: 'Festhalten', opnieuw: 'Neu', langer: 'Zählen Sie mindestens 15 Sekunden.',
  ademhaling: 'Atmung', hartslag: 'Puls',
  knelNu: 'Jetzt angelegt', knelUitleg: 'Tippen Sie auf die Stelle, sobald das Tourniquet festsitzt. Schreiben Sie die Uhrzeit auch auf die Person.', sinds: (d) => `vor ${d}`, aangelegdOm: (p) => `${p}, angelegt um`,
  tijdWijzigen: 'Uhrzeit ändern',
  notitiePlaats: 'Was Sie sehen, was die Person sagt, was Sie gegeben haben', noteer: 'Notieren',
  lijst: 'Verlauf', leeg: 'Noch nichts notiert.',
  overdracht: 'Übergabeblatt zeigen', afdruk: 'Übergabeblatt drucken', blad: 'Übergabeblatt', opgemaakt: 'Erstellt', laatst: 'Zuletzt notiert', alles: 'Alles in zeitlicher Reihenfolge',
  tijd: 'Uhrzeit', wat: 'Was', gewist: 'Gelöscht.',
  privacy: 'Alles bleibt auf diesem Gerät. Löschen Sie den Verlauf, wenn er nicht mehr nötig ist.',
};
const en: Verloop = {
  titel: 'Casualty log',
  uitleg: 'One tap records what you see or do, with the time. The app makes no assessment and gives no advice: it only keeps what you enter.',
  slachtoffer: (n) => `Casualty ${n}`, nieuw: 'Add a casualty', slachtoffers: 'Casualties', naam: 'Name or description', wissen: 'Delete this casualty',
  wisVraag: (n) => `Delete the whole log of ${n}?`,
  bewustzijn: 'Consciousness', houding: 'Position', gedaan: 'Done or given', knelverband: 'Tourniquet', notitie: 'Note',
  keuze: {
    wakker: 'Awake', aanspreken: 'Responds to voice', pijn: 'Responds to pain', niet: 'Does not respond',
    rug: 'On the back', zij: 'Recovery position', halfzittend: 'Half sitting', zittend: 'Sitting', benen: 'On the back, legs raised', gedragen: 'Being carried',
    hulpGevraagd: 'Help called', reanimatieStart: 'CPR started', reanimatieStop: 'CPR stopped', aed: 'AED used', drukverband: 'Pressure bandage', wondVerbonden: 'Wound dressed', gespalkt: 'Limb supported', gekoeld: 'Cooled with water', warm: 'Kept warm', water: 'Drank water', voedsel: 'Ate food', braken: 'Vomited', plassen: 'Passed urine', overgedragen: 'Handed over to emergency services',
    armL: 'Left arm', armR: 'Right arm', beenL: 'Left leg', beenR: 'Right leg',
  },
  adem: 'Count breathing', hart: 'Count heartbeat',
  tikAdem: 'Tap at every breath in', tikHart: 'Tap at every beat',
  meting: (n, s) => `${n} counted in ${s} s`, perMin: (n) => `${n} per minute`,
  vastleggen: 'Record', opnieuw: 'Restart', langer: 'Count for at least 15 seconds.',
  ademhaling: 'Breathing', hartslag: 'Heartbeat',
  knelNu: 'Applied now', knelUitleg: 'Tap the place as soon as the tourniquet is tight. Write the time on the casualty as well.', sinds: (d) => `${d} ago`, aangelegdOm: (p) => `${p}, applied at`,
  tijdWijzigen: 'Change the time',
  notitiePlaats: 'What you see, what the casualty says, what you gave', noteer: 'Add note',
  lijst: 'Log', leeg: 'Nothing recorded yet.',
  overdracht: 'Show handover sheet', afdruk: 'Print handover sheet', blad: 'Handover sheet', opgemaakt: 'Prepared', laatst: 'Last recorded', alles: 'Everything in order of time',
  tijd: 'Time', wat: 'What', gewist: 'Deleted.',
  privacy: 'Everything stays on this device. Delete the log when it is no longer needed.',
};
export const VERLOOP: Record<Taal, Verloop> = { nl, fr, de, en };
