import { TALEN, type Taal } from '../talen';

/** De rubrieken van de kaart, in de volgorde waarin een hulpverlener ze nodig heeft. */
export const VELDEN = ['naam', 'geboortejaar', 'bloedgroep', 'allergieen', 'aandoeningen', 'medicatie', 'implantaten', 'contacten', 'huisarts', 'wilsverklaring', 'talen'] as const;
export type Veld = (typeof VELDEN)[number];

/** Labels in de vier talen: op de getoonde kaart staan ze naast elkaar. */
export const LABELS: Record<Veld, Record<Taal, string>> = {
  naam: { nl: 'Naam', fr: 'Nom', de: 'Name', en: 'Name' },
  geboortejaar: { nl: 'Geboortejaar', fr: 'Année de naissance', de: 'Geburtsjahr', en: 'Year of birth' },
  bloedgroep: { nl: 'Bloedgroep', fr: 'Groupe sanguin', de: 'Blutgruppe', en: 'Blood group' },
  allergieen: { nl: 'Allergieën', fr: 'Allergies', de: 'Allergien', en: 'Allergies' },
  aandoeningen: { nl: 'Aandoeningen', fr: 'Affections', de: 'Erkrankungen', en: 'Conditions' },
  medicatie: { nl: 'Medicatie', fr: 'Médicaments', de: 'Medikamente', en: 'Medication' },
  implantaten: { nl: 'Hulpmiddelen en implantaten', fr: 'Dispositifs et implants', de: 'Hilfsmittel und Implantate', en: 'Devices and implants' },
  contacten: { nl: 'Contactpersonen', fr: 'Personnes de contact', de: 'Kontaktpersonen', en: 'Emergency contacts' },
  huisarts: { nl: 'Huisarts', fr: 'Médecin traitant', de: 'Hausarzt', en: 'General practitioner' },
  wilsverklaring: { nl: 'Wilsverklaring', fr: 'Directive anticipée', de: 'Patientenverfügung', en: 'Advance directive' },
  talen: { nl: 'Talen', fr: 'Langues', de: 'Sprachen', en: 'Languages' },
};
export const KAARTTITEL: Record<Taal, string> = { nl: 'Medische kaart', fr: 'Fiche médicale', de: 'Medizinische Karte', en: 'Medical card' };

/** Label met de gekozen taal eerst en de andere erachter, zonder dubbels: "Naam · Nom · Name". */
export function viertalig(l: Record<Taal, string>, eerst: Taal): string {
  return [...new Set([eerst, ...TALEN].map((t) => l[t]))].join(' · ');
}

const nl = {
  uitleg: 'Vul per persoon in wat een hulpverlener moet weten. De kaart staat alleen op dit toestel. Druk ze ook af en steek ze in je portefeuille.',
  personen: 'Personen', nieuw: 'Persoon toevoegen', naamloos: 'Zonder naam', wissen: 'Deze persoon wissen',
  wisVraag: (n: string) => `De kaart van ${n} wissen?`,
  tonen: 'Tonen aan hulpverlener', afdrukken: 'Deze kaart afdrukken', alleAfdrukken: 'Alle kaarten afdrukken', qr: 'Als QR-code',
  qrUitleg: 'Wie deze code scant, leest de kaart als gewone tekst. Er is geen internet nodig. Toon ze alleen aan wie je vertrouwt.',
  qrTeLang: 'Er staat te veel tekst op de kaart voor een QR-code. Druk de kaart af of toon ze op het scherm.',
  onbekend: 'Onbekend', leeg: 'Nog niets ingevuld.', opgesteld: 'Bijgewerkt',
  vouw: 'Knip langs de rand en vouw twee keer: zo past de kaart bij je bankkaarten.',
  hulp: {
    allergieen: 'Geneesmiddelen, voeding, insectensteken, latex. Schrijf "geen bekend" als er geen zijn.',
    aandoeningen: 'Bijvoorbeeld suikerziekte, epilepsie, hartziekte, astma, zwangerschap.',
    medicatie: 'Schrijf over wat op het voorschrift of de verpakking staat: naam, sterkte en wanneer.',
    implantaten: 'Bijvoorbeeld pacemaker, insulinepomp, hoorapparaat, prothese, contactlenzen, zuurstof.',
    contacten: 'Naam, band en telefoonnummer, één per regel.',
    huisarts: 'Naam, gemeente en telefoonnummer.',
    wilsverklaring: 'Bestaat er een verklaring? Waar ligt ze en wie kent ze?',
    talen: 'Welke talen spreekt of begrijpt deze persoon?',
  } as Partial<Record<Veld, string>>,
  privacy: 'Iedereen die dit toestel kan openen, kan de kaart lezen. Wis je de gegevens van je browser, dan is de kaart weg: bewaar altijd een afdruk.',
};
export type MedischeKaart = typeof nl;
const fr: MedischeKaart = {
  uitleg: "Indiquez pour chaque personne ce qu'un secouriste doit savoir. La fiche reste uniquement sur cet appareil. Imprimez-la aussi et glissez-la dans votre portefeuille.",
  personen: 'Personnes', nieuw: 'Ajouter une personne', naamloos: 'Sans nom', wissen: 'Effacer cette personne',
  wisVraag: (n) => `Effacer la fiche de ${n} ?`,
  tonen: 'Montrer à un secouriste', afdrukken: 'Imprimer cette fiche', alleAfdrukken: 'Imprimer toutes les fiches', qr: 'En code QR',
  qrUitleg: "La personne qui scanne ce code lit la fiche en texte simple, sans internet. Ne le montrez qu'à des personnes de confiance.",
  qrTeLang: 'La fiche contient trop de texte pour un code QR. Imprimez-la ou montrez-la à l’écran.',
  onbekend: 'Inconnu', leeg: 'Rien encore de rempli.', opgesteld: 'Mise à jour',
  vouw: 'Découpez le long du bord et pliez deux fois : la fiche se range avec vos cartes bancaires.',
  hulp: {
    allergieen: 'Médicaments, aliments, piqûres d’insectes, latex. Écrivez « aucune connue » s’il n’y en a pas.',
    aandoeningen: 'Par exemple diabète, épilepsie, maladie cardiaque, asthme, grossesse.',
    medicatie: "Recopiez l'ordonnance ou l'emballage : nom, dosage et moment de la prise.",
    implantaten: 'Par exemple pacemaker, pompe à insuline, appareil auditif, prothèse, lentilles, oxygène.',
    contacten: 'Nom, lien et numéro de téléphone, un par ligne.',
    huisarts: 'Nom, commune et numéro de téléphone.',
    wilsverklaring: 'Existe-t-il une déclaration ? Où se trouve-t-elle et qui la connaît ?',
    talen: 'Quelles langues cette personne parle-t-elle ou comprend-elle ?',
  },
  privacy: 'Toute personne qui peut ouvrir cet appareil peut lire la fiche. Si vous effacez les données du navigateur, la fiche disparaît : gardez toujours une version imprimée.',
};
const de: MedischeKaart = {
  uitleg: 'Tragen Sie für jede Person ein, was Helfer wissen müssen. Die Karte bleibt nur auf diesem Gerät. Drucken Sie sie auch aus und stecken Sie sie in die Brieftasche.',
  personen: 'Personen', nieuw: 'Person hinzufügen', naamloos: 'Ohne Namen', wissen: 'Diese Person löschen',
  wisVraag: (n) => `Die Karte von ${n} löschen?`,
  tonen: 'Helfern zeigen', afdrukken: 'Diese Karte drucken', alleAfdrukken: 'Alle Karten drucken', qr: 'Als QR-Code',
  qrUitleg: 'Wer diesen Code scannt, liest die Karte als einfachen Text, ohne Internet. Zeigen Sie ihn nur Personen, denen Sie vertrauen.',
  qrTeLang: 'Die Karte enthält zu viel Text für einen QR-Code. Drucken Sie sie aus oder zeigen Sie sie auf dem Bildschirm.',
  onbekend: 'Unbekannt', leeg: 'Noch nichts ausgefüllt.', opgesteld: 'Aktualisiert',
  vouw: 'Entlang des Randes ausschneiden und zweimal falten: So passt die Karte zu Ihren Bankkarten.',
  hulp: {
    allergieen: 'Arzneimittel, Lebensmittel, Insektenstiche, Latex. Schreiben Sie „keine bekannt“, wenn es keine gibt.',
    aandoeningen: 'Zum Beispiel Diabetes, Epilepsie, Herzkrankheit, Asthma, Schwangerschaft.',
    medicatie: 'Schreiben Sie ab, was auf dem Rezept oder der Packung steht: Name, Stärke und Einnahmezeit.',
    implantaten: 'Zum Beispiel Herzschrittmacher, Insulinpumpe, Hörgerät, Prothese, Kontaktlinsen, Sauerstoff.',
    contacten: 'Name, Beziehung und Telefonnummer, eine Person pro Zeile.',
    huisarts: 'Name, Gemeinde und Telefonnummer.',
    wilsverklaring: 'Gibt es eine Verfügung? Wo liegt sie und wer kennt sie?',
    talen: 'Welche Sprachen spricht oder versteht diese Person?',
  },
  privacy: 'Wer dieses Gerät öffnen kann, kann die Karte lesen. Löschen Sie die Browserdaten, ist die Karte weg: Bewahren Sie immer einen Ausdruck auf.',
};
const en: MedischeKaart = {
  uitleg: 'Enter for each person what a responder needs to know. The card stays on this device only. Print it as well and keep it in your wallet.',
  personen: 'People', nieuw: 'Add a person', naamloos: 'No name', wissen: 'Delete this person',
  wisVraag: (n) => `Delete the card of ${n}?`,
  tonen: 'Show to a responder', afdrukken: 'Print this card', alleAfdrukken: 'Print all cards', qr: 'As a QR code',
  qrUitleg: 'Anyone who scans this code reads the card as plain text, without internet. Show it only to people you trust.',
  qrTeLang: 'The card contains too much text for a QR code. Print it or show it on the screen.',
  onbekend: 'Unknown', leeg: 'Nothing filled in yet.', opgesteld: 'Updated',
  vouw: 'Cut along the edge and fold twice: the card then fits with your bank cards.',
  hulp: {
    allergieen: 'Medicines, food, insect stings, latex. Write "none known" if there are none.',
    aandoeningen: 'For example diabetes, epilepsy, heart disease, asthma, pregnancy.',
    medicatie: 'Copy what is on the prescription or packaging: name, strength and when to take it.',
    implantaten: 'For example pacemaker, insulin pump, hearing aid, prosthesis, contact lenses, oxygen.',
    contacten: 'Name, relationship and phone number, one per line.',
    huisarts: 'Name, town and phone number.',
    wilsverklaring: 'Is there a directive? Where is it kept and who knows about it?',
    talen: 'Which languages does this person speak or understand?',
  },
  privacy: 'Anyone who can open this device can read the card. If you clear your browser data, the card is gone: always keep a printed copy.',
};
export const MEDISCH: Record<Taal, MedischeKaart> = { nl, fr, de, en };
