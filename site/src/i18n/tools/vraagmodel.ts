// Teksten van laag 2 van /app/vraag/ (samenvatting door een taalmodel op het toestel). Uitgeschakeld, zie docs/vraag.md.
import type { Taal } from '../talen';

const nl = {
  titel: 'Samenvatting door een taalmodel',
  uitleg: (naam: string, gb: string) => `Een taalmodel (${naam}) kan de passages hieronder samenvatten op dit toestel. Daarvoor download je eenmalig ${gb} GB. Doe dat via wifi. Je vraag verlaat het toestel niet.`,
  downloaden: 'Model downloaden', verder: 'Verder downloaden', pauze: 'Pauzeren', verwijderen: 'Model verwijderen',
  verwijderVraag: 'Het taalmodel van dit toestel verwijderen?',
  voortgang: (nu: string, van: string) => `${nu} van ${van} GB`, balk: 'Voortgang van de download',
  mislukt: 'De download is gestopt. Wat al binnen is, blijft bewaard.',
  vatSamen: 'Vat de passages samen', bezig: 'Het model leest de passages. Dat kan een minuut duren.',
  label: 'Samengevat door een taalmodel op dit toestel. Dit kan fout zijn. De passages hieronder zijn de tekst van de gids zelf.',
  bron: (n: number) => `passage ${n}`,
  geen: 'Het model gaf geen samenvatting die klopt met de passages. Lees de passages hieronder.',
};
export type Modeltekst = typeof nl;

const fr: Modeltekst = {
  titel: 'Résumé par un modèle de langue',
  uitleg: (naam, gb) => `Un modèle de langue (${naam}) peut résumer les passages ci-dessous sur cet appareil. Il faut pour cela télécharger une seule fois ${gb} Go. Faites-le en wifi. Votre question ne quitte pas l’appareil.`,
  downloaden: 'Télécharger le modèle', verder: 'Reprendre le téléchargement', pauze: 'Mettre en pause', verwijderen: 'Supprimer le modèle',
  verwijderVraag: 'Supprimer le modèle de langue de cet appareil ?',
  voortgang: (nu, van) => `${nu} sur ${van} Go`, balk: 'Progression du téléchargement',
  mislukt: 'Le téléchargement s’est arrêté. Ce qui est déjà téléchargé est conservé.',
  vatSamen: 'Résumer les passages', bezig: 'Le modèle lit les passages. Cela peut prendre une minute.',
  label: 'Résumé par un modèle de langue sur cet appareil. Il peut contenir des erreurs. Les passages ci-dessous sont le texte même du guide.',
  bron: (n) => `passage ${n}`,
  geen: 'Le modèle n’a pas donné de résumé conforme aux passages. Lisez les passages ci-dessous.',
};

const de: Modeltekst = {
  titel: 'Zusammenfassung durch ein Sprachmodell',
  uitleg: (naam, gb) => `Ein Sprachmodell (${naam}) kann die Abschnitte unten auf diesem Gerät zusammenfassen. Dafür laden Sie einmalig ${gb} GB herunter. Nutzen Sie dafür WLAN. Ihre Frage verlässt das Gerät nicht.`,
  downloaden: 'Modell herunterladen', verder: 'Weiter herunterladen', pauze: 'Anhalten', verwijderen: 'Modell löschen',
  verwijderVraag: 'Das Sprachmodell von diesem Gerät löschen?',
  voortgang: (nu, van) => `${nu} von ${van} GB`, balk: 'Fortschritt des Downloads',
  mislukt: 'Der Download wurde angehalten. Was schon geladen ist, bleibt erhalten.',
  vatSamen: 'Abschnitte zusammenfassen', bezig: 'Das Modell liest die Abschnitte. Das kann eine Minute dauern.',
  label: 'Zusammengefasst von einem Sprachmodell auf diesem Gerät. Das kann falsch sein. Die Abschnitte unten sind der Text des Ratgebers selbst.',
  bron: (n) => `Abschnitt ${n}`,
  geen: 'Das Modell lieferte keine Zusammenfassung, die mit den Abschnitten übereinstimmt. Lesen Sie die Abschnitte unten.',
};

const en: Modeltekst = {
  titel: 'Summary by a language model',
  uitleg: (naam, gb) => `A language model (${naam}) can summarise the passages below on this device. This needs a one-time download of ${gb} GB. Use wifi for it. Your question does not leave the device.`,
  downloaden: 'Download the model', verder: 'Resume download', pauze: 'Pause', verwijderen: 'Remove the model',
  verwijderVraag: 'Remove the language model from this device?',
  voortgang: (nu, van) => `${nu} of ${van} GB`, balk: 'Download progress',
  mislukt: 'The download stopped. What has already arrived is kept.',
  vatSamen: 'Summarise the passages', bezig: 'The model is reading the passages. This can take a minute.',
  label: 'Summarised by a language model on this device. It can be wrong. The passages below are the text of the guide itself.',
  bron: (n) => `passage ${n}`,
  geen: 'The model did not give a summary that matches the passages. Read the passages below.',
};

export const VRAAGMODEL: Record<Taal, Modeltekst> = { nl, fr, de, en };
