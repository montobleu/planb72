import type { Taal } from '../talen';

const nl = {
  titel: 'Plaats', gps: 'Mijn positie', stad: 'Kies een stad', kiesStad: 'Stad in de buurt', hand: 'Coördinaten ingeven', handVeld: 'Breedte en lengte',
  handVoorbeeld: 'bijvoorbeeld 50,85 4,35', toepassen: 'Toepassen', zoeken: 'Positie zoeken…', geenGps: 'Geen positie beschikbaar. Kies een stad of geef coördinaten in.',
  fout: 'Dit is geen positie. Schrijf bijvoorbeeld 50,85 4,35.', gpsNaam: 'Positie van dit toestel', handNaam: 'Ingegeven positie',
  tijden: (tz: string) => `Tijden in de tijdzone ${tz}`, andere: 'Andere plaats kiezen',
};
export type PlaatsTekst = typeof nl;

export const PLAATS: Record<Taal, PlaatsTekst> = {
  nl,
  fr: {
    titel: 'Lieu', gps: 'Ma position', stad: 'Choisir une ville', kiesStad: 'Ville proche', hand: 'Saisir des coordonnées', handVeld: 'Latitude et longitude',
    handVoorbeeld: 'par exemple 50,85 4,35', toepassen: 'Appliquer', zoeken: 'Recherche de la position…', geenGps: 'Aucune position disponible. Choisissez une ville ou saisissez des coordonnées.',
    fout: "Ce n'est pas une position. Écrivez par exemple 50,85 4,35.", gpsNaam: 'Position de cet appareil', handNaam: 'Position saisie',
    tijden: (tz) => `Heures dans le fuseau horaire ${tz}`, andere: 'Choisir un autre lieu',
  },
  de: {
    titel: 'Ort', gps: 'Mein Standort', stad: 'Stadt wählen', kiesStad: 'Stadt in der Nähe', hand: 'Koordinaten eingeben', handVeld: 'Breite und Länge',
    handVoorbeeld: 'zum Beispiel 50,85 4,35', toepassen: 'Übernehmen', zoeken: 'Standort wird gesucht…', geenGps: 'Kein Standort verfügbar. Wählen Sie eine Stadt oder geben Sie Koordinaten ein.',
    fout: 'Das ist keine Position. Schreiben Sie zum Beispiel 50,85 4,35.', gpsNaam: 'Standort dieses Geräts', handNaam: 'Eingegebene Position',
    tijden: (tz) => `Zeiten in der Zeitzone ${tz}`, andere: 'Anderen Ort wählen',
  },
  en: {
    titel: 'Location', gps: 'My position', stad: 'Choose a city', kiesStad: 'Nearby city', hand: 'Enter coordinates', handVeld: 'Latitude and longitude',
    handVoorbeeld: 'for example 50.85 4.35', toepassen: 'Apply', zoeken: 'Finding position…', geenGps: 'No position available. Choose a city or enter coordinates.',
    fout: 'This is not a position. Write for example 50.85 4.35.', gpsNaam: 'Position of this device', handNaam: 'Entered position',
    tijden: (tz) => `Times in the time zone ${tz}`, andere: 'Choose another location',
  },
};
