// Teksten van het rekenwerk van de routeplanner (lib/route.ts en lib/route.worker.ts): aanwijzingen,
// soorten wegen en plaatsen, foutmeldingen. Apart van route.ts, want dit zit in de Web Worker.
import type { Taal } from '../talen';

/** Een weg in een aanwijzing: een straatnaam, een soort weg zonder naam of een richtingbord. */
export type Weg = { vorm: 'straat' | 'soort' | 'bord'; naam: string };
export type Bocht = 'rechtdoor' | 'flauw-links' | 'flauw-rechts' | 'links' | 'rechts' | 'scherp-links' | 'scherp-rechts';
/** Wegen zonder naam, met lidwoord zoals het na "naar" of "via" komt. */
type Wegsoort = 'weg' | 'fietspad' | 'voetpad' | 'pad' | 'trap' | 'veldweg' | 'toegangsweg' | 'voetgangerszone' | 'ruiterpad' | 'woonerf' | 'afrit' | 'verbindingsweg' | 'autosnelweg';

const nl = {
  wegen: {
    weg: 'de weg', fietspad: 'het fietspad', voetpad: 'het voetpad', pad: 'het pad', trap: 'de trap', veldweg: 'de veldweg', toegangsweg: 'de toegangsweg',
    voetgangerszone: 'de voetgangerszone', ruiterpad: 'het ruiterpad', woonerf: 'het woonerf', afrit: 'de op- of afrit', verbindingsweg: 'de verbindingsweg', autosnelweg: 'de autosnelweg',
  } as Record<Wegsoort, string>,
  /** Van noord met de klok mee. */
  windstreken: ['het noorden', 'het noordoosten', 'het oosten', 'het zuidoosten', 'het zuiden', 'het zuidwesten', 'het westen', 'het noordwesten'],
  vertrek: (via: string, windstreek: string) => `Vertrek via ${via} richting ${windstreek}`,
  bocht: (b: Bocht, weg: Weg) => {
    const doe = { rechtdoor: 'Ga rechtdoor', 'flauw-links': 'Houd links aan', 'flauw-rechts': 'Houd rechts aan', links: 'Sla linksaf', rechts: 'Sla rechtsaf', 'scherp-links': 'Sla scherp linksaf', 'scherp-rechts': 'Sla scherp rechtsaf' }[b];
    return `${doe} ${weg.vorm === 'bord' ? 'richting' : b === 'rechtdoor' ? 'op' : 'naar'} ${weg.naam}`;
  },
  afrit: (weg: Weg | null) => `Neem de op- of afrit${weg ? ` ${weg.vorm === 'bord' ? 'richting ' : ''}${weg.naam}` : ''}`,
  rotonde: (n: number, weg: Weg | null) => `Neem op de rotonde de ${n}e afslag${weg ? ` ${weg.vorm === 'bord' ? 'richting' : 'naar'} ${weg.naam}` : ''}`,
  aankomst: 'Aankomst bij B',
  fout: {
    geenWeg: (punt: 'A' | 'B') => `Punt ${punt} ligt niet in de buurt van een weg voor deze vervoerswijze, of buiten de routepakketten op dit toestel.`,
    geenRoute: 'Geen route gevonden tussen A en B met deze vervoerswijze in de routepakketten op dit toestel.',
    geenPakket: 'Er staat geen routepakket op dit toestel. Download een regio via Instellingen.',
    buiten: (punt: 'A' | 'B') => `Punt ${punt} ligt buiten de routepakketten op dit toestel. Download de regio via Instellingen.`,
    beschadigd: 'Een routepakket op dit toestel is niet leesbaar. Verwijder het en download het opnieuw via Instellingen.',
    versie: 'Een routepakket op dit toestel is van een andere versie. Werk de app en het pakket bij.',
  },
  laden: (n: number) => `Netwerk laden (${n} ${n === 1 ? 'regio' : "regio's"})`,
  /** Soorten in de zoekindex, in de volgorde van pipeline/routegraaf.py. */
  plaatsen: ['straat', 'stad', 'gemeente', 'dorp', 'gehucht', 'wijk', 'buurt'],
  plaats: 'plaats',
  /** Algemene naam per kaartlaag. */
  lagen: {
    ziekenhuizen: 'ziekenhuis', schuilplekken: 'mogelijke schuilplek', drinkwater: 'drinkwater', politie: 'politie', brandweer: 'brandweer',
    apotheken: 'apotheek', medisch: 'medische post', overheid: 'gemeentehuis', aed: 'AED',
  },
  /** De waarden van 'soort' in de kaartlagen; ontbreekt er een, dan geldt de waarde uit de data. */
  soorten: {} as Record<string, string>,
};
export type AanwijzingTekst = typeof nl;

const fr: AanwijzingTekst = {
  wegen: {
    weg: 'la route', fietspad: 'la piste cyclable', voetpad: 'le chemin piéton', pad: 'le sentier', trap: 'l’escalier', veldweg: 'le chemin de campagne', toegangsweg: 'la voie d’accès',
    voetgangerszone: 'la zone piétonne', ruiterpad: 'la piste cavalière', woonerf: 'la zone résidentielle', afrit: 'la bretelle', verbindingsweg: 'la voie de liaison', autosnelweg: 'l’autoroute',
  },
  windstreken: ['le nord', 'le nord-est', 'l’est', 'le sud-est', 'le sud', 'le sud-ouest', 'l’ouest', 'le nord-ouest'],
  vertrek: (via, windstreek) => `Partez par ${via} vers ${windstreek}`,
  bocht: (b, weg) => {
    const doe = { rechtdoor: 'Continuez tout droit', 'flauw-links': 'Serrez à gauche', 'flauw-rechts': 'Serrez à droite', links: 'Tournez à gauche', rechts: 'Tournez à droite', 'scherp-links': 'Tournez fortement à gauche', 'scherp-rechts': 'Tournez fortement à droite' }[b];
    return `${doe} ${weg.vorm === 'bord' ? 'direction' : 'sur'} ${weg.naam}`;
  },
  afrit: (weg) => `Prenez la bretelle${weg ? ` ${weg.vorm === 'bord' ? 'direction ' : ''}${weg.naam}` : ''}`,
  rotonde: (n, weg) => `Au rond-point, prenez la ${n}${n === 1 ? 're' : 'e'} sortie${weg ? ` ${weg.vorm === 'bord' ? 'direction' : 'vers'} ${weg.naam}` : ''}`,
  aankomst: 'Arrivée au point B',
  fout: {
    geenWeg: (punt) => `Le point ${punt} n’est pas proche d’une voie adaptée à ce mode de déplacement, ou se trouve hors des paquets d’itinéraires de cet appareil.`,
    geenRoute: 'Aucun itinéraire trouvé entre A et B avec ce mode de déplacement dans les paquets d’itinéraires de cet appareil.',
    geenPakket: 'Aucun paquet d’itinéraires sur cet appareil. Téléchargez une région dans les Réglages.',
    buiten: (punt) => `Le point ${punt} se trouve hors des paquets d’itinéraires de cet appareil. Téléchargez la région dans les Réglages.`,
    beschadigd: 'Un paquet d’itinéraires de cet appareil est illisible. Supprimez-le et téléchargez-le à nouveau dans les Réglages.',
    versie: 'Un paquet d’itinéraires de cet appareil est d’une autre version. Mettez à jour l’application et le paquet.',
  },
  laden: (n) => `Chargement du réseau (${n} ${n === 1 ? 'région' : 'régions'})`,
  plaatsen: ['rue', 'ville', 'commune', 'village', 'hameau', 'quartier', 'voisinage'],
  plaats: 'lieu',
  lagen: {
    ziekenhuizen: 'hôpital', schuilplekken: 'abri possible', drinkwater: 'eau potable', politie: 'police', brandweer: 'pompiers',
    apotheken: 'pharmacie', medisch: 'poste médical', overheid: 'maison communale', aed: 'DEA',
  },
  soorten: {
    ziekenhuis: 'hôpital', 'psychiatrisch ziekenhuis': 'hôpital psychiatrique', voetgangerstunnel: 'tunnel piéton', 'historische bunker': 'bunker historique', spoortunnel: 'tunnel ferroviaire',
    'ondergrondse parking': 'parking souterrain', wegtunnel: 'tunnel routier', metrostation: 'station de métro', 'ondergronds station': 'gare souterraine', 'gebouw met ondergrondse verdiepingen': 'bâtiment avec sous-sols',
    drinkwaterpunt: 'point d’eau potable', waterkraan: 'robinet', 'drinkwater binnen': 'eau potable à l’intérieur', politie: 'police', brandweer: 'pompiers', apotheek: 'pharmacie',
    'huisarts of praktijk': 'médecin ou cabinet', kliniek: 'clinique', gezondheidscentrum: 'centre de santé', gemeentehuis: 'maison communale', stadhuis: 'hôtel de ville', districtshuis: 'maison de district', AED: 'DEA',
  },
};

const de: AanwijzingTekst = {
  // Vierde naamval: "über den Radweg", "auf den Radweg".
  wegen: {
    weg: 'die Straße', fietspad: 'den Radweg', voetpad: 'den Fußweg', pad: 'den Pfad', trap: 'die Treppe', veldweg: 'den Feldweg', toegangsweg: 'die Zufahrt',
    voetgangerszone: 'die Fußgängerstraße', ruiterpad: 'den Reitweg', woonerf: 'die Wohnstraße', afrit: 'die Auf- oder Ausfahrt', verbindingsweg: 'die Verbindungsstraße', autosnelweg: 'die Autobahn',
  },
  windstreken: ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'],
  vertrek: (via, windstreek) => `Start über ${via} in Richtung ${windstreek}`,
  bocht: (b, weg) => {
    const doe = { rechtdoor: 'Geradeaus weiter', 'flauw-links': 'Links halten', 'flauw-rechts': 'Rechts halten', links: 'Links abbiegen', rechts: 'Rechts abbiegen', 'scherp-links': 'Scharf links abbiegen', 'scherp-rechts': 'Scharf rechts abbiegen' }[b];
    return `${doe} ${weg.vorm === 'bord' ? 'in Richtung' : 'auf'} ${weg.naam}`;
  },
  afrit: (weg) => `Die Auf- oder Ausfahrt${weg ? ` ${weg.vorm === 'bord' ? 'in Richtung ' : ''}${weg.naam}` : ''} nehmen`,
  rotonde: (n, weg) => `Im Kreisverkehr die ${n}. Ausfahrt${weg ? ` ${weg.vorm === 'bord' ? 'in Richtung' : 'auf'} ${weg.naam}` : ''} nehmen`,
  aankomst: 'Ankunft bei B',
  fout: {
    geenWeg: (punt) => `Punkt ${punt} liegt nicht in der Nähe eines Weges für dieses Verkehrsmittel oder außerhalb der Routenpakete auf diesem Gerät.`,
    geenRoute: 'Keine Route zwischen A und B mit diesem Verkehrsmittel in den Routenpaketen auf diesem Gerät gefunden.',
    geenPakket: 'Auf diesem Gerät ist kein Routenpaket. Laden Sie eine Region über die Einstellungen herunter.',
    buiten: (punt) => `Punkt ${punt} liegt außerhalb der Routenpakete auf diesem Gerät. Laden Sie die Region über die Einstellungen herunter.`,
    beschadigd: 'Ein Routenpaket auf diesem Gerät ist nicht lesbar. Löschen Sie es und laden Sie es über die Einstellungen erneut herunter.',
    versie: 'Ein Routenpaket auf diesem Gerät hat eine andere Version. Aktualisieren Sie die App und das Paket.',
  },
  laden: (n) => `Netz wird geladen (${n} ${n === 1 ? 'Region' : 'Regionen'})`,
  plaatsen: ['Straße', 'Stadt', 'Gemeinde', 'Dorf', 'Weiler', 'Stadtteil', 'Viertel'],
  plaats: 'Ort',
  lagen: {
    ziekenhuizen: 'Krankenhaus', schuilplekken: 'möglicher Schutzort', drinkwater: 'Trinkwasser', politie: 'Polizei', brandweer: 'Feuerwehr',
    apotheken: 'Apotheke', medisch: 'medizinische Stelle', overheid: 'Gemeindehaus', aed: 'AED',
  },
  soorten: {
    ziekenhuis: 'Krankenhaus', 'psychiatrisch ziekenhuis': 'psychiatrisches Krankenhaus', voetgangerstunnel: 'Fußgängertunnel', 'historische bunker': 'historischer Bunker', spoortunnel: 'Eisenbahntunnel',
    'ondergrondse parking': 'Tiefgarage', wegtunnel: 'Straßentunnel', metrostation: 'U-Bahn-Station', 'ondergronds station': 'unterirdischer Bahnhof', 'gebouw met ondergrondse verdiepingen': 'Gebäude mit Untergeschossen',
    drinkwaterpunt: 'Trinkwasserstelle', waterkraan: 'Wasserhahn', 'drinkwater binnen': 'Trinkwasser im Gebäude', politie: 'Polizei', brandweer: 'Feuerwehr', apotheek: 'Apotheke',
    'huisarts of praktijk': 'Hausarzt oder Praxis', kliniek: 'Klinik', gezondheidscentrum: 'Gesundheitszentrum', gemeentehuis: 'Gemeindehaus', stadhuis: 'Rathaus', districtshuis: 'Bezirkshaus', AED: 'AED',
  },
};

/** 1st, 2nd, 3rd, 4th, 11th, 21st. */
const rangEn = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`;

const en: AanwijzingTekst = {
  wegen: {
    weg: 'the road', fietspad: 'the cycle path', voetpad: 'the footpath', pad: 'the path', trap: 'the steps', veldweg: 'the track', toegangsweg: 'the access road',
    voetgangerszone: 'the pedestrian area', ruiterpad: 'the bridleway', woonerf: 'the home zone', afrit: 'the slip road', verbindingsweg: 'the link road', autosnelweg: 'the motorway',
  },
  windstreken: ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'],
  vertrek: (via, windstreek) => `Start on ${via} heading ${windstreek}`,
  bocht: (b, weg) => {
    const doe = { rechtdoor: 'Go straight on', 'flauw-links': 'Keep left', 'flauw-rechts': 'Keep right', links: 'Turn left', rechts: 'Turn right', 'scherp-links': 'Turn sharp left', 'scherp-rechts': 'Turn sharp right' }[b];
    // "Go straight on on ..." leest slecht.
    return `${doe} ${weg.vorm === 'bord' ? 'towards' : b === 'rechtdoor' ? 'along' : 'onto'} ${weg.naam}`;
  },
  afrit: (weg) => `Take the slip road${weg ? ` ${weg.vorm === 'bord' ? 'towards ' : ''}${weg.naam}` : ''}`,
  rotonde: (n, weg) => `At the roundabout, take the ${rangEn(n)} exit${weg ? ` ${weg.vorm === 'bord' ? 'towards' : 'onto'} ${weg.naam}` : ''}`,
  aankomst: 'Arrive at B',
  fout: {
    geenWeg: (punt) => `Point ${punt} is not near a road for this mode of travel, or is outside the route packages on this device.`,
    geenRoute: 'No route found between A and B for this mode of travel in the route packages on this device.',
    geenPakket: 'There is no route package on this device. Download a region in Settings.',
    buiten: (punt) => `Point ${punt} is outside the route packages on this device. Download the region in Settings.`,
    beschadigd: 'A route package on this device cannot be read. Delete it and download it again in Settings.',
    versie: 'A route package on this device has a different version. Update the app and the package.',
  },
  laden: (n) => `Loading the network (${n} ${n === 1 ? 'region' : 'regions'})`,
  plaatsen: ['street', 'city', 'municipality', 'village', 'hamlet', 'district', 'neighbourhood'],
  plaats: 'place',
  lagen: {
    ziekenhuizen: 'hospital', schuilplekken: 'possible shelter', drinkwater: 'drinking water', politie: 'police', brandweer: 'fire service',
    apotheken: 'pharmacy', medisch: 'medical post', overheid: 'town hall', aed: 'AED',
  },
  soorten: {
    ziekenhuis: 'hospital', 'psychiatrisch ziekenhuis': 'psychiatric hospital', voetgangerstunnel: 'pedestrian tunnel', 'historische bunker': 'historic bunker', spoortunnel: 'railway tunnel',
    'ondergrondse parking': 'underground car park', wegtunnel: 'road tunnel', metrostation: 'metro station', 'ondergronds station': 'underground station', 'gebouw met ondergrondse verdiepingen': 'building with basement levels',
    drinkwaterpunt: 'drinking water point', waterkraan: 'water tap', 'drinkwater binnen': 'drinking water indoors', politie: 'police', brandweer: 'fire service', apotheek: 'pharmacy',
    'huisarts of praktijk': 'GP or practice', kliniek: 'clinic', gezondheidscentrum: 'health centre', gemeentehuis: 'town hall', stadhuis: 'city hall', districtshuis: 'district hall', AED: 'AED',
  },
};

export const AANWIJZINGEN: Record<Taal, AanwijzingTekst> = { nl, fr, de, en };
