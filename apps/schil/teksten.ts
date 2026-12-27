// Uitleg vóór het toestel om toestemming vraagt. Op iOS staat dezelfde uitleg in het venster van het systeem
// zelf (ios/App/App/<taal>.lproj/InfoPlist.strings): houd ze gelijk. Android toont daar geen eigen tekst.
export type Taal = 'nl' | 'fr' | 'de' | 'en';
type Tekst = { locatie: [string, string]; camera: [string, string]; netwerk: [string, string]; verder: string };

export const TEKSTEN: Record<Taal, Tekst> = {
  nl: {
    locatie: ['Je locatie gebruiken', 'PlanB72 gebruikt je locatie om je op de kaart te tonen en om afstanden, richtingen en routes te berekenen. Je locatie blijft op dit toestel. Je kunt ook zonder verder: kies dan zelf een plaats.'],
    camera: ['De camera gebruiken', 'PlanB72 gebruikt de camera om een QR-code te lezen of om de lamp van dit toestel te laten knipperen. Er worden geen beelden bewaard of verstuurd.'],
    netwerk: ['Toestellen in de buurt', 'PlanB72 zoekt toestellen op hetzelfde netwerk om berichten en bestanden rechtstreeks uit te wisselen, zonder internet. Android vraagt daarvoor toestemming.'],
    verder: 'Verder',
  },
  fr: {
    locatie: ['Utiliser votre position', 'PlanB72 utilise votre position pour vous situer sur la carte et calculer des distances, des directions et des itinéraires. Votre position reste sur cet appareil. Vous pouvez aussi continuer sans : choisissez alors un lieu vous-même.'],
    camera: ['Utiliser l’appareil photo', 'PlanB72 utilise l’appareil photo pour lire un code QR ou faire clignoter la lampe de cet appareil. Aucune image n’est conservée ni envoyée.'],
    netwerk: ['Appareils à proximité', 'PlanB72 cherche des appareils sur le même réseau pour échanger directement des messages et des fichiers, sans internet. Android demande une autorisation pour cela.'],
    verder: 'Continuer',
  },
  de: {
    locatie: ['Ihren Standort verwenden', 'PlanB72 verwendet Ihren Standort, um Sie auf der Karte anzuzeigen und Entfernungen, Richtungen und Routen zu berechnen. Ihr Standort bleibt auf diesem Gerät. Es geht auch ohne: Wählen Sie dann selbst einen Ort.'],
    camera: ['Die Kamera verwenden', 'PlanB72 verwendet die Kamera, um einen QR-Code zu lesen oder die Lampe dieses Geräts blinken zu lassen. Es werden keine Bilder gespeichert oder gesendet.'],
    netwerk: ['Geräte in der Nähe', 'PlanB72 sucht Geräte im selben Netzwerk, um Nachrichten und Dateien direkt auszutauschen, ohne Internet. Android fragt dafür um Erlaubnis.'],
    verder: 'Weiter',
  },
  en: {
    locatie: ['Using your location', 'PlanB72 uses your location to show you on the map and to calculate distances, directions and routes. Your location stays on this device. You can also continue without it: choose a place yourself.'],
    camera: ['Using the camera', 'PlanB72 uses the camera to read a QR code or to flash the light of this device. No images are stored or sent.'],
    netwerk: ['Nearby devices', 'PlanB72 looks for devices on the same network to exchange messages and files directly, without internet. Android asks for permission for this.'],
    verder: 'Continue',
  },
};
