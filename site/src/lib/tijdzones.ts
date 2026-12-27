// Tijdzone van het toestel -> land. De tijdzone zegt waar een toestel is; de taalinstelling niet
// altijd (nl-NL is ook in België gewoon). Vertrekpunt voor de landkeuze; de gebruiker kan het wijzigen.
export const ZONELAND: Record<string, string> = {
  'Europe/Brussels': 'be', 'Europe/Amsterdam': 'nl', 'Europe/Luxembourg': 'lu', 'Europe/Paris': 'fr', 'Europe/Berlin': 'de', 'Europe/Busingen': 'de',
  'Europe/London': 'gb', 'Europe/Belfast': 'gb', 'Europe/Jersey': 'gb', 'Europe/Guernsey': 'gb', 'Europe/Isle_of_Man': 'gb', 'Europe/Dublin': 'ie',
  'Atlantic/Reykjavik': 'is', 'Europe/Oslo': 'no', 'Arctic/Longyearbyen': 'no', 'Europe/Stockholm': 'se', 'Europe/Helsinki': 'fi', 'Europe/Mariehamn': 'fi',
  'Europe/Copenhagen': 'dk', 'Atlantic/Faroe': 'fo', 'Atlantic/Faeroe': 'fo', 'Europe/Madrid': 'es', 'Africa/Ceuta': 'es', 'Atlantic/Canary': 'es',
  'Europe/Lisbon': 'pt', 'Atlantic/Azores': 'pt', 'Atlantic/Madeira': 'pt', 'Europe/Rome': 'it', 'Europe/Malta': 'mt', 'Europe/Andorra': 'ad',
  'Europe/Monaco': 'mc', 'Europe/San_Marino': 'sm', 'Europe/Vatican': 'va', 'Europe/Gibraltar': 'gi', 'Europe/Zurich': 'ch', 'Europe/Vienna': 'at',
  'Europe/Vaduz': 'li', 'Europe/Prague': 'cz', 'Europe/Bratislava': 'sk', 'Europe/Budapest': 'hu', 'Europe/Ljubljana': 'si', 'Europe/Warsaw': 'pl',
  'Europe/Vilnius': 'lt', 'Europe/Riga': 'lv', 'Europe/Tallinn': 'ee', 'Europe/Kyiv': 'ua', 'Europe/Kiev': 'ua', 'Europe/Uzhgorod': 'ua', 'Europe/Zaporozhye': 'ua',
  'Europe/Minsk': 'by', 'Europe/Chisinau': 'md', 'Europe/Tiraspol': 'md', 'Europe/Moscow': 'ru', 'Europe/Kaliningrad': 'ru', 'Europe/Samara': 'ru',
  'Europe/Saratov': 'ru', 'Europe/Volgograd': 'ru', 'Europe/Astrakhan': 'ru', 'Europe/Ulyanovsk': 'ru', 'Europe/Kirov': 'ru', 'Asia/Yekaterinburg': 'ru',
  'Europe/Zagreb': 'hr', 'Europe/Sarajevo': 'ba', 'Europe/Belgrade': 'rs', 'Europe/Podgorica': 'me', 'Europe/Skopje': 'mk', 'Europe/Tirane': 'al',
  'Europe/Athens': 'gr', 'Europe/Sofia': 'bg', 'Europe/Bucharest': 'ro', 'Asia/Nicosia': 'cy', 'Europe/Nicosia': 'cy', 'Asia/Famagusta': 'cy',
  'Europe/Istanbul': 'tr', 'Asia/Istanbul': 'tr', 'Asia/Tbilisi': 'ge', 'Asia/Yerevan': 'am', 'Asia/Baku': 'az',
  'Asia/Almaty': 'kz', 'Asia/Qyzylorda': 'kz', 'Asia/Qostanay': 'kz', 'Asia/Aqtobe': 'kz', 'Asia/Aqtau': 'kz', 'Asia/Atyrau': 'kz', 'Asia/Oral': 'kz',
  'Africa/Casablanca': 'ma', 'Africa/Algiers': 'dz', 'Africa/Tunis': 'tn',
};
