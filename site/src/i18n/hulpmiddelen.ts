import type { Taal } from './talen';

// Overzicht van alle hulpmiddelen (/app/hulpmiddelen/). Een hulpmiddel toevoegen = hier één regel per taal,
// een pagina onder src/pages/[...taal]/app/<pad>/ en de teksten van dat hulpmiddel in src/i18n/tools/<naam>.ts.

type Tegel = [pad: string, naam: string, uitleg: string];
type Overzicht = { titel: string; lead: string; groepen: [titel: string, tegels: Tegel[]][] };

const PADEN = [
  ['medische-kaart', 'metronoom', 'verloop', 'wachtrooster'],
  ['signalen', 'fluit', 'nabij', 'taalgids', 'notities'],
  ['kompas', 'sterren', 'zon-en-maan', 'coordinaten', 'meten', 'onweer', 'gevoelstemperatuur'],
  ['water-zuiveren', 'omrekenen'],
  ['bibliotheek', 'vraag', 'zoeken', 'gidsen'],
] as const;

// Planners en lijsten staan niet los in het overzicht: eerst de uitleg, daar kies je de planner of lijst (BIJ_GIDS in menu.ts).
export const BIJ_UITLEG = ['voorraad', 'voedsel', 'energie', 'checklists', 'noodplan'] as const;

type Sleutel = (typeof PADEN)[number][number] | (typeof BIJ_UITLEG)[number];
type Vertaling = { titel: string; lead: string; groepen: [string, string, string, string, string]; tegels: Record<Sleutel, [string, string]> };

const T: Record<Taal, Vertaling> = {
  nl: {
    titel: 'Hulpmiddelen',
    lead: 'Alle hulpmiddelen werken zonder internet. Wat je invult, blijft op dit toestel.',
    groepen: ['Zorg en toezicht', 'Contact en signalen', 'Richting, tijd en weer', 'Water en maten', 'Opzoeken'],
    tegels: {
      'medische-kaart': ['Medische kaart', 'Allergieën, aandoeningen en contactpersonen per persoon'],
      metronoom: ['Reanimatieritme', 'Tempo voor borstcompressies en beademingen'],
      verloop: ['Verloop bijhouden', 'Tijdstippen en toestand van een slachtoffer'],
      wachtrooster: ['Wachtrooster en timers', 'Beurten verdelen, herinneringen en aftellen'],
      signalen: ['Signalen', 'SOS met licht, morse, radio'],
      fluit: ['Noodsignaal met geluid', 'Fluittoon en alarm via de luidspreker'],
      nabij: ['Nabij', 'Berichten en delen zonder internet, via wifi of hotspot'],
      taalgids: ['Taalgids', 'Noodzinnen in veel talen, om te tonen'],
      notities: ['Notities', 'Logboek op dit toestel'],
      kompas: ['Kompas', 'Richting zonder netwerk'],
      sterren: ['Sterrenkaart', 'De hemel boven je plaats, met het noorden'],
      'zon-en-maan': ['Zon en maan', 'Opkomst, ondergang, schemering en maanstand'],
      coordinaten: ['Coördinaten', 'Positie omzetten en doorgeven'],
      meten: ['Meten en schatten', 'Afstand, hoogte, helling en lengte'],
      onweer: ['Afstand van onweer', 'Tijd tussen bliksem en donder'],
      gevoelstemperatuur: ['Gevoelstemperatuur', 'Risico bij wind, kou en hitte'],
      voorraad: ['Voorraadplanner', 'Water, eten en brandstof'],
      'water-zuiveren': ['Water zuiveren', 'Methode kiezen, tijden en hoeveelheden'],
      voedsel: ['Voedselplanner', 'Hoelang je voorraad meegaat'],
      energie: ['Energieplanner', 'Hoelang batterij, powerbank en zonnepaneel volstaan'],
      omrekenen: ['Omrekenen', 'Maten, gewichten, temperatuur en huishoudmaten'],
      checklists: ['Checklists', 'Noodpakket, vluchttas, auto'],
      noodplan: ['Gezinsnoodplan', 'Invullen en afdrukken'],
      bibliotheek: ['Bibliotheek', 'Wikipedia en naslagwerken offline'],
      vraag: ['Vraag het de gidsen', 'Stel een vraag, krijg de passages'],
      zoeken: ['Zoeken', 'In alle teksten'],
      gidsen: ['Gidsen', 'Uitgebreide naslag per onderwerp'],
    },
  },
  fr: {
    titel: 'Outils',
    lead: 'Tous les outils fonctionnent sans internet. Ce que vous saisissez reste sur cet appareil.',
    groepen: ['Soins et surveillance', 'Contact et signaux', 'Direction, heure et météo', 'Eau et mesures', 'Rechercher'],
    tegels: {
      'medische-kaart': ['Fiche médicale', 'Allergies, affections et contacts par personne'],
      metronoom: ['Rythme de réanimation', 'Cadence des compressions et des insufflations'],
      verloop: ["Suivi d'une victime", "Heures et état d'une victime"],
      wachtrooster: ['Tours de garde et minuteurs', 'Répartir les tours, rappels et compte à rebours'],
      signalen: ['Signaux', 'SOS lumineux, morse, radio'],
      fluit: ['Signal sonore de détresse', 'Sifflement et alarme par le haut-parleur'],
      nabij: ['À proximité', 'Messages et partage sans internet, par wifi ou point d’accès'],
      taalgids: ['Guide de conversation', "Phrases d'urgence en plusieurs langues, à montrer"],
      notities: ['Notes', 'Journal sur cet appareil'],
      kompas: ['Boussole', 'Direction sans réseau'],
      sterren: ['Carte du ciel', 'Le ciel au-dessus de vous, avec le nord'],
      'zon-en-maan': ['Soleil et lune', 'Lever, coucher, crépuscule et phase lunaire'],
      coordinaten: ['Coordonnées', 'Convertir et transmettre une position'],
      meten: ['Mesurer et estimer', 'Distance, hauteur, pente et longueur'],
      onweer: ["Distance de l'orage", "Temps entre l'éclair et le tonnerre"],
      gevoelstemperatuur: ['Température ressentie', 'Risque par vent, froid et chaleur'],
      voorraad: ['Planificateur de réserves', 'Eau, nourriture et combustible'],
      'water-zuiveren': ["Purifier l'eau", 'Choisir la méthode, durées et quantités'],
      voedsel: ['Planificateur alimentaire', 'Combien de temps durent vos réserves'],
      energie: ["Planificateur d'énergie", 'Autonomie de la batterie, de la powerbank et du panneau solaire'],
      omrekenen: ['Conversions', 'Mesures, poids, température et mesures de cuisine'],
      checklists: ['Listes de contrôle', "Kit d'urgence, sac d'évacuation, voiture"],
      noodplan: ["Plan d'urgence familial", 'À remplir et à imprimer'],
      bibliotheek: ['Bibliothèque', 'Wikipédia et ouvrages de référence hors ligne'],
      vraag: ['Interroger les guides', 'Posez une question, obtenez les passages'],
      zoeken: ['Rechercher', 'Dans tous les textes'],
      gidsen: ['Guides', 'Informations détaillées par sujet'],
    },
  },
  de: {
    titel: 'Werkzeuge',
    lead: 'Alle Werkzeuge funktionieren ohne Internet. Ihre Eingaben bleiben auf diesem Gerät.',
    groepen: ['Versorgung und Überwachung', 'Kontakt und Signale', 'Richtung, Zeit und Wetter', 'Wasser und Maße', 'Nachschlagen'],
    tegels: {
      'medische-kaart': ['Medizinische Karte', 'Allergien, Erkrankungen und Kontakte je Person'],
      metronoom: ['Reanimationstakt', 'Tempo für Herzdruckmassage und Beatmung'],
      verloop: ['Verlauf festhalten', 'Zeitpunkte und Zustand eines Opfers'],
      wachtrooster: ['Wachplan und Timer', 'Schichten einteilen, Erinnerungen und Countdown'],
      signalen: ['Signale', 'SOS mit Licht, Morsezeichen, Funk'],
      fluit: ['Akustisches Notsignal', 'Pfeifton und Alarm über den Lautsprecher'],
      nabij: ['In der Nähe', 'Nachrichten und Teilen ohne Internet, über WLAN oder Hotspot'],
      taalgids: ['Sprachführer', 'Notfallsätze in vielen Sprachen zum Zeigen'],
      notities: ['Notizen', 'Protokoll auf diesem Gerät'],
      kompas: ['Kompass', 'Richtung ohne Netz'],
      sterren: ['Sternkarte', 'Der Himmel über Ihrem Standort, mit Norden'],
      'zon-en-maan': ['Sonne und Mond', 'Aufgang, Untergang, Dämmerung und Mondphase'],
      coordinaten: ['Koordinaten', 'Position umrechnen und weitergeben'],
      meten: ['Messen und schätzen', 'Entfernung, Höhe, Neigung und Länge'],
      onweer: ['Entfernung des Gewitters', 'Zeit zwischen Blitz und Donner'],
      gevoelstemperatuur: ['Gefühlte Temperatur', 'Risiko bei Wind, Kälte und Hitze'],
      voorraad: ['Vorratsplaner', 'Wasser, Essen und Brennstoff'],
      'water-zuiveren': ['Wasser aufbereiten', 'Methode wählen, Zeiten und Mengen'],
      voedsel: ['Lebensmittelplaner', 'Wie lange Ihr Vorrat reicht'],
      energie: ['Energieplaner', 'Wie lange Akku, Powerbank und Solarmodul reichen'],
      omrekenen: ['Umrechnen', 'Maße, Gewichte, Temperatur und Küchenmaße'],
      checklists: ['Checklisten', 'Notfallpaket, Notgepäck, Auto'],
      noodplan: ['Familien-Notfallplan', 'Ausfüllen und ausdrucken'],
      bibliotheek: ['Bibliothek', 'Wikipedia und Nachschlagewerke offline'],
      vraag: ['Die Ratgeber fragen', 'Frage stellen, passende Abschnitte erhalten'],
      zoeken: ['Suchen', 'In allen Texten'],
      gidsen: ['Ratgeber', 'Ausführliche Informationen je Thema'],
    },
  },
  en: {
    titel: 'Tools',
    lead: 'All tools work without internet. What you enter stays on this device.',
    groepen: ['Care and monitoring', 'Contact and signals', 'Direction, time and weather', 'Water and units', 'Look up'],
    tegels: {
      'medische-kaart': ['Medical card', 'Allergies, conditions and contacts per person'],
      metronoom: ['CPR rhythm', 'Pace for chest compressions and rescue breaths'],
      verloop: ['Casualty log', "Times and condition of a casualty"],
      wachtrooster: ['Watch rota and timers', 'Share out shifts, reminders and countdown'],
      signalen: ['Signals', 'SOS by light, Morse code, radio'],
      fluit: ['Sound distress signal', 'Whistle tone and alarm through the loudspeaker'],
      nabij: ['Nearby', 'Messages and sharing without internet, over wifi or hotspot'],
      taalgids: ['Phrasebook', 'Emergency phrases in many languages, to show'],
      notities: ['Notes', 'Log on this device'],
      kompas: ['Compass', 'Direction without a network'],
      sterren: ['Star map', 'The sky above your location, with north'],
      'zon-en-maan': ['Sun and moon', 'Rise, set, twilight and moon phase'],
      coordinaten: ['Coordinates', 'Convert and pass on a position'],
      meten: ['Measure and estimate', 'Distance, height, slope and length'],
      onweer: ['Thunderstorm distance', 'Time between lightning and thunder'],
      gevoelstemperatuur: ['Apparent temperature', 'Risk from wind, cold and heat'],
      voorraad: ['Supply planner', 'Water, food and fuel'],
      'water-zuiveren': ['Purify water', 'Choose a method, times and quantities'],
      voedsel: ['Food planner', 'How long your supplies last'],
      energie: ['Energy planner', 'How long battery, power bank and solar panel last'],
      omrekenen: ['Convert units', 'Measures, weights, temperature and kitchen measures'],
      checklists: ['Checklists', 'Emergency kit, go bag, car'],
      noodplan: ['Family emergency plan', 'Fill in and print'],
      bibliotheek: ['Library', 'Wikipedia and reference works offline'],
      vraag: ['Ask the guides', 'Ask a question, get the passages'],
      zoeken: ['Search', 'In all texts'],
      gidsen: ['Guides', 'Detailed reference by topic'],
    },
  },
};

export function hulpmiddelen(taal: Taal): Overzicht {
  const t = T[taal];
  return {
    titel: t.titel,
    lead: t.lead,
    groepen: PADEN.map((sleutels, i) => [t.groepen[i], sleutels.map((s) => [`/app/${s}/`, ...t.tegels[s]] as Tegel)]),
  };
}

/** Tegel van één hulpmiddel, voor de startpagina en het menu Meer. */
export function tegel(taal: Taal, sleutel: Sleutel | 'hulpmiddelen'): Tegel {
  if (sleutel === 'hulpmiddelen') return ['/app/hulpmiddelen/', T[taal].titel, T[taal].lead.split('. ')[0].replace(/\.$/, '')];
  return [`/app/${sleutel}/`, ...T[taal].tegels[sleutel]];
}
