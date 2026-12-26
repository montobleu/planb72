// Teksten die meerdere hulpmiddelen delen. Klein: komt mee in de JavaScript van die pagina's.
import type { Taal } from '../talen';

const nl = {
  sluiten: 'Sluiten', afdrukken: 'Afdrukken', verwijderen: 'Verwijderen', toevoegen: 'Toevoegen', annuleren: 'Annuleren',
  verwijder: (wat: string) => `${wat} verwijderen`,
  bewaard: 'Bewaard op dit toestel.', nietBewaard: 'Kon niet bewaren (privévenster of volle opslag?).',
  schermAan: 'Het scherm blijft aan.', schermNiet: 'Dit toestel kan het scherm niet aanhouden. Zet de schermvergrendeling zelf langer in de instellingen.',
  rekenvoorbeeld: 'Zo wordt gerekend', dagen: (n: string) => `${n} ${n === '1' ? 'dag' : 'dagen'}`,
};
export type Gemeen = typeof nl;
const fr: Gemeen = {
  sluiten: 'Fermer', afdrukken: 'Imprimer', verwijderen: 'Supprimer', toevoegen: 'Ajouter', annuleren: 'Annuler',
  verwijder: (w) => `Supprimer ${w}`,
  bewaard: 'Enregistré sur cet appareil.', nietBewaard: "Enregistrement impossible (navigation privée ou mémoire pleine ?).",
  schermAan: "L'écran reste allumé.", schermNiet: "Cet appareil ne peut pas garder l'écran allumé. Allongez vous-même le délai de verrouillage dans les réglages.",
  rekenvoorbeeld: 'Méthode de calcul', dagen: (n) => `${n} ${n === '1' || n.startsWith('0') || n.startsWith('1,') ? 'jour' : 'jours'}`,
};
const de: Gemeen = {
  sluiten: 'Schließen', afdrukken: 'Drucken', verwijderen: 'Löschen', toevoegen: 'Hinzufügen', annuleren: 'Abbrechen',
  verwijder: (w) => `${w} löschen`,
  bewaard: 'Auf diesem Gerät gespeichert.', nietBewaard: 'Speichern nicht möglich (privates Fenster oder voller Speicher?).',
  schermAan: 'Der Bildschirm bleibt an.', schermNiet: 'Dieses Gerät kann den Bildschirm nicht anlassen. Verlängern Sie die Bildschirmsperre selbst in den Einstellungen.',
  rekenvoorbeeld: 'So wird gerechnet', dagen: (n) => `${n} ${n === '1' ? 'Tag' : 'Tage'}`,
};
const en: Gemeen = {
  sluiten: 'Close', afdrukken: 'Print', verwijderen: 'Delete', toevoegen: 'Add', annuleren: 'Cancel',
  verwijder: (w) => `Delete ${w}`,
  bewaard: 'Saved on this device.', nietBewaard: 'Could not save (private window or storage full?).',
  schermAan: 'The screen stays on.', schermNiet: 'This device cannot keep the screen on. Set a longer screen lock delay in the settings.',
  rekenvoorbeeld: 'How this is calculated', dagen: (n) => `${n} ${n === '1' ? 'day' : 'days'}`,
};
export const GEMEEN: Record<Taal, Gemeen> = { nl, fr, de, en };
