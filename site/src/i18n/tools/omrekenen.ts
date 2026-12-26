import type { Taal } from '../talen';
import type { Grootheid, Ingredient } from '../../lib/omrekenen';

const nl = {
  titel: 'Omrekenen',
  uitleg: 'Zet maten en gewichten om, en meet af zonder weegschaal.',
  soort: 'Wat wil je omrekenen?', waarde: 'Waarde', van: 'Van', naar: 'Naar', wissel: 'Omwisselen', alles: 'In alle eenheden', fout: 'Vul een getal in.', kanNiet: 'Deze waarde kan niet.',
  grootheden: { lengte: 'Lengte', oppervlakte: 'Oppervlakte', volume: 'Volume', gewicht: 'Gewicht', temperatuur: 'Temperatuur', druk: 'Druk', energie: 'Energie', snelheid: 'Snelheid', verbruik: 'Brandstofverbruik' } as Record<Grootheid, string>,
  /** Namen van eenheden; wat hier niet staat, heeft alleen een symbool. */
  eenheden: { mm: 'millimeter', cm: 'centimeter', m: 'meter', km: 'kilometer', in: 'inch', ft: 'voet', yd: 'yard', mi: 'mijl', zeemijl: 'zeemijl', 'cm²': 'vierkante centimeter', 'm²': 'vierkante meter', are: 'are', ha: 'hectare', 'km²': 'vierkante kilometer', 'ft²': 'vierkante voet', acre: 'acre', ml: 'milliliter', cl: 'centiliter', dl: 'deciliter', l: 'liter', 'm³': 'kubieke meter', pintUK: 'Britse pint', galUK: 'Britse gallon', flozUS: 'Amerikaanse fluid ounce', galUS: 'Amerikaanse gallon', mg: 'milligram', g: 'gram', kg: 'kilogram', t: 'ton', oz: 'ounce', lb: 'pound', stone: 'stone', '°C': 'graden Celsius', '°F': 'graden Fahrenheit', K: 'kelvin', Pa: 'pascal', hPa: 'hectopascal of millibar', kPa: 'kilopascal', bar: 'bar', atm: 'atmosfeer', psi: 'psi', mmHg: 'millimeter kwik', 'mH₂O': 'meter waterkolom', kJ: 'kilojoule', MJ: 'megajoule', Wh: 'wattuur', kWh: 'kilowattuur', kcal: 'kilocalorie', BTU: 'BTU', 'km/h': 'kilometer per uur', 'm/s': 'meter per seconde', knoop: 'knopen', mph: 'mijl per uur', 'l/100 km': 'liter per 100 km', 'km/l': 'kilometer per liter', mpgUK: 'mijl per Britse gallon', mpgUS: 'mijl per Amerikaanse gallon' } as Record<string, string>,
  keukenTitel: 'Afmeten zonder weegschaal', ingredient: 'Wat meet je af?', hoeveel: 'Hoeveel?',
  ingredienten: { water: 'Water of melk', bloem: 'Bloem', rijst: 'Rijst (droog)', suiker: 'Suiker', zout: 'Zout (fijn)' } as Record<Ingredient, string>,
  maten: { g: 'gram', ml: 'milliliter', tl: 'theelepels', el: 'eetlepels', kop: 'koppen' } as Record<string, string>,
  keukenTabel: 'Gewicht van gewone maten', keukenKop: ['', 'Theelepel (5 ml)', 'Eetlepel (15 ml)', 'Kop (250 ml)'],
  keukenUitleg: 'De waarden gelden voor afgestreken maten, los geschept. Aangedrukte bloem weegt tot een vijfde meer. Reken op 10 % verschil.',
  bestek: 'Gewoon bestek is kleiner dan een maatlepel: een eetlepel uit de la bevat ongeveer 12 ml, een theelepel 2 tot 5 ml. Een koffiekopje is ongeveer 125 ml, een waterglas 200 ml, een beker 250 ml.',
  baby: 'Meet babyvoeding en oplossingen om uitdroging te behandelen nooit op het gevoel af. Volg de aanwijzingen op de verpakking.',
  zonder: 'Geen maatbeker', zonderTips: ['Een leeg blikje frisdrank is 330 ml, een klein flesje 500 ml. Zet er streepjes op en je hebt een maatbeker.', 'Een liter water weegt 1 kilogram. Met een lat en twee gelijke emmers maak je een balans.'],
};
export type OmrekenTekst = typeof nl;

export const OMREKEN: Record<Taal, OmrekenTekst> = {
  nl,
  fr: {
    titel: 'Conversions',
    uitleg: 'Convertissez des mesures et des poids, et dosez sans balance.',
    soort: 'Que voulez-vous convertir ?', waarde: 'Valeur', van: 'De', naar: 'Vers', wissel: 'Inverser', alles: 'Dans toutes les unités', fout: 'Saisissez un nombre.', kanNiet: "Cette valeur n'est pas possible.",
    grootheden: { lengte: 'Longueur', oppervlakte: 'Surface', volume: 'Volume', gewicht: 'Poids', temperatuur: 'Température', druk: 'Pression', energie: 'Énergie', snelheid: 'Vitesse', verbruik: 'Consommation de carburant' },
    eenheden: { mm: 'millimètres', cm: 'centimètres', m: 'mètres', km: 'kilomètres', in: 'pouces', ft: 'pieds', yd: 'yards', mi: 'miles', zeemijl: 'milles marins', 'cm²': 'centimètres carrés', 'm²': 'mètres carrés', are: 'ares', ha: 'hectares', 'km²': 'kilomètres carrés', 'ft²': 'pieds carrés', acre: 'acres', ml: 'millilitres', cl: 'centilitres', dl: 'décilitres', l: 'litres', 'm³': 'mètres cubes', pintUK: 'pintes britanniques', galUK: 'gallons britanniques', flozUS: 'onces liquides américaines', galUS: 'gallons américains', mg: 'milligrammes', g: 'grammes', kg: 'kilogrammes', t: 'tonnes', oz: 'onces', lb: 'livres anglaises', stone: 'stones', '°C': 'degrés Celsius', '°F': 'degrés Fahrenheit', K: 'kelvins', Pa: 'pascals', hPa: 'hectopascals ou millibars', kPa: 'kilopascals', bar: 'bars', atm: 'atmosphères', psi: 'psi', mmHg: 'millimètres de mercure', 'mH₂O': "mètres de colonne d'eau", kJ: 'kilojoules', MJ: 'mégajoules', Wh: 'wattheures', kWh: 'kilowattheures', kcal: 'kilocalories', BTU: 'BTU', 'km/h': 'kilomètres par heure', 'm/s': 'mètres par seconde', knoop: 'nœuds', mph: 'miles par heure', 'l/100 km': 'litres aux 100 km', 'km/l': 'kilomètres par litre', mpgUK: 'miles par gallon britannique', mpgUS: 'miles par gallon américain' },
    keukenTitel: 'Doser sans balance', ingredient: 'Que mesurez-vous ?', hoeveel: 'Combien ?',
    ingredienten: { water: 'Eau ou lait', bloem: 'Farine', rijst: 'Riz (sec)', suiker: 'Sucre', zout: 'Sel (fin)' },
    maten: { g: 'grammes', ml: 'millilitres', tl: 'cuillères à café', el: 'cuillères à soupe', kop: 'tasses' },
    keukenTabel: 'Poids des mesures courantes', keukenKop: ['', 'Cuillère à café (5 ml)', 'Cuillère à soupe (15 ml)', 'Tasse (250 ml)'],
    keukenUitleg: "Les valeurs valent pour des mesures rases, remplies sans tasser. Une farine tassée pèse jusqu'à un cinquième de plus. Comptez 10 % d'écart.",
    bestek: "Les couverts ordinaires sont plus petits qu'une cuillère doseuse : une cuillère à soupe de table contient environ 12 ml, une cuillère à café 2 à 5 ml. Une tasse à café fait environ 125 ml, un verre d'eau 200 ml, un mug 250 ml.",
    baby: "Ne dosez jamais au jugé le lait pour bébé ni les solutions contre la déshydratation. Suivez les indications de l'emballage.",
    zonder: 'Pas de verre doseur', zonderTips: ["Une canette vide contient 330 ml, une petite bouteille 500 ml. Tracez-y des repères et vous avez un verre doseur.", "Un litre d'eau pèse 1 kilogramme. Avec une latte et deux seaux identiques, vous fabriquez une balance."],
  },
  de: {
    titel: 'Umrechnen',
    uitleg: 'Rechnen Sie Maße und Gewichte um und messen Sie ohne Waage ab.',
    soort: 'Was möchten Sie umrechnen?', waarde: 'Wert', van: 'Von', naar: 'Nach', wissel: 'Tauschen', alles: 'In allen Einheiten', fout: 'Geben Sie eine Zahl ein.', kanNiet: 'Dieser Wert ist nicht möglich.',
    grootheden: { lengte: 'Länge', oppervlakte: 'Fläche', volume: 'Volumen', gewicht: 'Gewicht', temperatuur: 'Temperatur', druk: 'Druck', energie: 'Energie', snelheid: 'Geschwindigkeit', verbruik: 'Kraftstoffverbrauch' },
    eenheden: { mm: 'Millimeter', cm: 'Zentimeter', m: 'Meter', km: 'Kilometer', in: 'Zoll', ft: 'Fuß', yd: 'Yard', mi: 'Meilen', zeemijl: 'Seemeilen', 'cm²': 'Quadratzentimeter', 'm²': 'Quadratmeter', are: 'Ar', ha: 'Hektar', 'km²': 'Quadratkilometer', 'ft²': 'Quadratfuß', acre: 'Acre', ml: 'Milliliter', cl: 'Zentiliter', dl: 'Deziliter', l: 'Liter', 'm³': 'Kubikmeter', pintUK: 'britische Pint', galUK: 'britische Gallonen', flozUS: 'amerikanische Flüssigunzen', galUS: 'amerikanische Gallonen', mg: 'Milligramm', g: 'Gramm', kg: 'Kilogramm', t: 'Tonnen', oz: 'Unzen', lb: 'englische Pfund', stone: 'Stone', '°C': 'Grad Celsius', '°F': 'Grad Fahrenheit', K: 'Kelvin', Pa: 'Pascal', hPa: 'Hektopascal oder Millibar', kPa: 'Kilopascal', bar: 'Bar', atm: 'Atmosphären', psi: 'psi', mmHg: 'Millimeter Quecksilber', 'mH₂O': 'Meter Wassersäule', kJ: 'Kilojoule', MJ: 'Megajoule', Wh: 'Wattstunden', kWh: 'Kilowattstunden', kcal: 'Kilokalorien', BTU: 'BTU', 'km/h': 'Kilometer pro Stunde', 'm/s': 'Meter pro Sekunde', knoop: 'Knoten', mph: 'Meilen pro Stunde', 'l/100 km': 'Liter auf 100 km', 'km/l': 'Kilometer pro Liter', mpgUK: 'Meilen pro britische Gallone', mpgUS: 'Meilen pro amerikanische Gallone' },
    keukenTitel: 'Abmessen ohne Waage', ingredient: 'Was messen Sie ab?', hoeveel: 'Wie viel?',
    ingredienten: { water: 'Wasser oder Milch', bloem: 'Mehl', rijst: 'Reis (trocken)', suiker: 'Zucker', zout: 'Salz (fein)' },
    maten: { g: 'Gramm', ml: 'Milliliter', tl: 'Teelöffel', el: 'Esslöffel', kop: 'Tassen' },
    keukenTabel: 'Gewicht üblicher Maße', keukenKop: ['', 'Teelöffel (5 ml)', 'Esslöffel (15 ml)', 'Tasse (250 ml)'],
    keukenUitleg: 'Die Werte gelten für gestrichene, locker gefüllte Maße. Festgedrücktes Mehl wiegt bis zu einem Fünftel mehr. Rechnen Sie mit 10 % Abweichung.',
    bestek: 'Gewöhnliches Besteck ist kleiner als ein Messlöffel: Ein Esslöffel aus der Schublade fasst etwa 12 ml, ein Teelöffel 2 bis 5 ml. Eine Kaffeetasse fasst etwa 125 ml, ein Wasserglas 200 ml, ein Becher 250 ml.',
    baby: 'Messen Sie Säuglingsnahrung und Lösungen gegen Austrocknung nie nach Gefühl ab. Folgen Sie den Angaben auf der Packung.',
    zonder: 'Kein Messbecher', zonderTips: ['Eine leere Getränkedose fasst 330 ml, eine kleine Flasche 500 ml. Mit Strichen darauf haben Sie einen Messbecher.', 'Ein Liter Wasser wiegt 1 Kilogramm. Mit einer Latte und zwei gleichen Eimern bauen Sie eine Balkenwaage.'],
  },
  en: {
    titel: 'Convert units',
    uitleg: 'Convert measures and weights, and measure out without scales.',
    soort: 'What do you want to convert?', waarde: 'Value', van: 'From', naar: 'To', wissel: 'Swap', alles: 'In all units', fout: 'Enter a number.', kanNiet: 'This value is not possible.',
    grootheden: { lengte: 'Length', oppervlakte: 'Area', volume: 'Volume', gewicht: 'Weight', temperatuur: 'Temperature', druk: 'Pressure', energie: 'Energy', snelheid: 'Speed', verbruik: 'Fuel consumption' },
    eenheden: { mm: 'millimetres', cm: 'centimetres', m: 'metres', km: 'kilometres', in: 'inches', ft: 'feet', yd: 'yards', mi: 'miles', zeemijl: 'nautical miles', 'cm²': 'square centimetres', 'm²': 'square metres', are: 'ares', ha: 'hectares', 'km²': 'square kilometres', 'ft²': 'square feet', acre: 'acres', ml: 'millilitres', cl: 'centilitres', dl: 'decilitres', l: 'litres', 'm³': 'cubic metres', pintUK: 'UK pints', galUK: 'UK gallons', flozUS: 'US fluid ounces', galUS: 'US gallons', mg: 'milligrams', g: 'grams', kg: 'kilograms', t: 'tonnes', oz: 'ounces', lb: 'pounds', stone: 'stone', '°C': 'degrees Celsius', '°F': 'degrees Fahrenheit', K: 'kelvin', Pa: 'pascals', hPa: 'hectopascals or millibars', kPa: 'kilopascals', bar: 'bar', atm: 'atmospheres', psi: 'psi', mmHg: 'millimetres of mercury', 'mH₂O': 'metres of water', kJ: 'kilojoules', MJ: 'megajoules', Wh: 'watt-hours', kWh: 'kilowatt-hours', kcal: 'kilocalories', BTU: 'BTU', 'km/h': 'kilometres per hour', 'm/s': 'metres per second', knoop: 'knots', mph: 'miles per hour', 'l/100 km': 'litres per 100 km', 'km/l': 'kilometres per litre', mpgUK: 'miles per UK gallon', mpgUS: 'miles per US gallon' },
    keukenTitel: 'Measuring without scales', ingredient: 'What are you measuring?', hoeveel: 'How much?',
    ingredienten: { water: 'Water or milk', bloem: 'Flour', rijst: 'Rice (dry)', suiker: 'Sugar', zout: 'Salt (fine)' },
    maten: { g: 'grams', ml: 'millilitres', tl: 'teaspoons', el: 'tablespoons', kop: 'cups' },
    keukenTabel: 'Weight of common measures', keukenKop: ['', 'Teaspoon (5 ml)', 'Tablespoon (15 ml)', 'Cup (250 ml)'],
    keukenUitleg: 'The values are for level measures, filled loosely. Packed flour weighs up to a fifth more. Allow for a 10% difference.',
    bestek: 'Ordinary cutlery is smaller than a measuring spoon: a tablespoon from the drawer holds about 12 ml, a teaspoon 2 to 5 ml. A coffee cup holds about 125 ml, a water glass 200 ml, a mug 250 ml.',
    baby: 'Never measure infant formula or rehydration solutions by feel. Follow the instructions on the packaging.',
    zonder: 'No measuring jug', zonderTips: ['An empty drinks can holds 330 ml, a small bottle 500 ml. Mark lines on it and you have a measuring jug.', 'A litre of water weighs 1 kilogram. With a batten and two identical buckets you can make a balance.'],
  },
};
