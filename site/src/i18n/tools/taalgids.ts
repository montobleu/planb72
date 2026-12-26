import type { Taal } from '../talen';
import type { Rubriek } from './taalgids/overzicht';

const nl = {
  titel: 'Taalgids',
  uitleg: 'Zinnen voor noodsituaties in 28 talen. Tik op een zin om ze groot te tonen of voor te lezen.',
  mijn: 'Jouw taal', ander: 'Andere taal', wissel: 'Talen omwisselen', zoek: 'Zoek een zin', geen: 'Geen zin gevonden.',
  rubriek: { hulp: 'Ik heb hulp nodig', medisch: 'Medisch', lichaam: 'Lichaam', vermist: 'Iemand zoeken', weg: 'De weg vragen', water: 'Water en voedsel', opvang: 'Opvang en papieren', gevaar: 'Gevaar', kinderen: 'Tegen een kind', tijd: 'Tijd en aantal' } as Record<Rubriek, string>,
  favorieten: 'Favorieten', favoriet: (z: string) => `Favoriet: ${z}`,
  lees: 'Lees voor', geenStem: 'Dit toestel heeft voor deze taal geen stem die zonder internet werkt. Toon de zin.',
  vorige: 'Vorige', volgende: 'Volgende', antwoord: 'Laat het antwoord aanwijzen', gekozen: (a: string) => `Antwoord: ${a}`,
  ontbreekt: 'Geen zekere vertaling', aantalOntbreekt: (n: number) => `Voor deze taal ontbreken ${n} zinnen: we tonen alleen vertalingen waar we zeker van zijn.`,
  eigen: 'Een getal, naam of adres groot tonen', eigenKnop: 'Groot tonen',
  nalezen: 'De vertalingen zijn nog niet nagelezen door moedertaalsprekers. Controleer of de ander je begrijpt, zeker bij medische vragen.',
  bezig: 'Taal laden', mislukt: 'Deze taal kon niet geladen worden.',
};
export type GidsTekst = typeof nl;
const fr: GidsTekst = {
  titel: 'Guide de conversation',
  uitleg: "Des phrases d'urgence en 28 langues. Touchez une phrase pour l'afficher en grand ou la faire lire.",
  mijn: 'Votre langue', ander: 'Autre langue', wissel: 'Inverser les langues', zoek: 'Chercher une phrase', geen: 'Aucune phrase trouvée.',
  rubriek: { hulp: "J'ai besoin d'aide", medisch: 'Médical', lichaam: 'Corps', vermist: "Chercher quelqu'un", weg: 'Demander son chemin', water: 'Eau et nourriture', opvang: 'Accueil et papiers', gevaar: 'Danger', kinderen: 'À un enfant', tijd: 'Temps et nombre' },
  favorieten: 'Favoris', favoriet: (z) => `Favori : ${z}`,
  lees: 'Lire à voix haute', geenStem: "Cet appareil n'a pas de voix hors ligne pour cette langue. Montrez la phrase.",
  vorige: 'Précédente', volgende: 'Suivante', antwoord: 'Faites montrer la réponse', gekozen: (a) => `Réponse : ${a}`,
  ontbreekt: 'Pas de traduction sûre', aantalOntbreekt: (n) => `Il manque ${n} phrases dans cette langue : seules les traductions dont nous sommes sûrs sont affichées.`,
  eigen: 'Afficher en grand un nombre, un nom ou une adresse', eigenKnop: 'Afficher en grand',
  nalezen: "Les traductions n'ont pas encore été relues par des locuteurs natifs. Vérifiez que l'autre personne vous comprend, surtout pour les questions médicales.",
  bezig: 'Chargement de la langue', mislukt: "Cette langue n'a pas pu être chargée.",
};
const de: GidsTekst = {
  titel: 'Sprachführer',
  uitleg: 'Sätze für Notlagen in 28 Sprachen. Tippen Sie auf einen Satz, um ihn groß zu zeigen oder vorlesen zu lassen.',
  mijn: 'Ihre Sprache', ander: 'Andere Sprache', wissel: 'Sprachen tauschen', zoek: 'Satz suchen', geen: 'Kein Satz gefunden.',
  rubriek: { hulp: 'Ich brauche Hilfe', medisch: 'Medizinisch', lichaam: 'Körper', vermist: 'Jemanden suchen', weg: 'Nach dem Weg fragen', water: 'Wasser und Essen', opvang: 'Unterkunft und Papiere', gevaar: 'Gefahr', kinderen: 'Zu einem Kind', tijd: 'Zeit und Anzahl' },
  favorieten: 'Favoriten', favoriet: (z) => `Favorit: ${z}`,
  lees: 'Vorlesen', geenStem: 'Dieses Gerät hat für diese Sprache keine Stimme, die ohne Internet funktioniert. Zeigen Sie den Satz.',
  vorige: 'Zurück', volgende: 'Weiter', antwoord: 'Lassen Sie auf die Antwort zeigen', gekozen: (a) => `Antwort: ${a}`,
  ontbreekt: 'Keine sichere Übersetzung', aantalOntbreekt: (n) => `In dieser Sprache fehlen ${n} Sätze: Wir zeigen nur Übersetzungen, bei denen wir sicher sind.`,
  eigen: 'Eine Zahl, einen Namen oder eine Adresse groß zeigen', eigenKnop: 'Groß zeigen',
  nalezen: 'Die Übersetzungen wurden noch nicht von Muttersprachlern geprüft. Vergewissern Sie sich, dass die andere Person Sie versteht, vor allem bei medizinischen Fragen.',
  bezig: 'Sprache wird geladen', mislukt: 'Diese Sprache konnte nicht geladen werden.',
};
const en: GidsTekst = {
  titel: 'Phrasebook',
  uitleg: 'Phrases for emergencies in 28 languages. Tap a phrase to show it large or have it read aloud.',
  mijn: 'Your language', ander: 'Other language', wissel: 'Swap languages', zoek: 'Search for a phrase', geen: 'No phrase found.',
  rubriek: { hulp: 'I need help', medisch: 'Medical', lichaam: 'Body', vermist: 'Looking for someone', weg: 'Asking the way', water: 'Water and food', opvang: 'Shelter and papers', gevaar: 'Danger', kinderen: 'To a child', tijd: 'Time and number' },
  favorieten: 'Favourites', favoriet: (z) => `Favourite: ${z}`,
  lees: 'Read aloud', geenStem: 'This device has no voice for this language that works without internet. Show the phrase.',
  vorige: 'Previous', volgende: 'Next', antwoord: 'Ask them to point to the answer', gekozen: (a) => `Answer: ${a}`,
  ontbreekt: 'No reliable translation', aantalOntbreekt: (n) => `${n} phrases are missing in this language: we only show translations we are sure of.`,
  eigen: 'Show a number, name or address in large text', eigenKnop: 'Show large',
  nalezen: 'The translations have not yet been checked by native speakers. Make sure the other person understands you, especially for medical questions.',
  bezig: 'Loading language', mislukt: 'This language could not be loaded.',
};
export const TAALGIDS: Record<Taal, GidsTekst> = { nl, fr, de, en };
