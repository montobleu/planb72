// Teksten van de bibliotheek (/app/bibliotheek/), voor server en browser samen.
import type { Taal } from '../talen';
import type { Pakket, Soort } from '../../lib/bibliotheek';
import type { Foutcode } from '../../lib/bibliotheek-download.worker';

type Tekst = {
  titel: string; lead: string; zonderScript: string;
  toestel: string; toestelLeeg: string;
  catalogus: string; catalogusUitleg: string; taalVeld: string;
  aanbevolen: string; andere: string;
  ruimte: (vrij: string) => string;
  eigen: string; eigenUitleg: string; eigenKnop: string; eigenKiwix: string;
  herkomst: string; herkomstUitleg: string;
  soort: Record<Soort, [kop: string, uitleg: string]>;
  omvang: Record<Pakket['omvang'], string>;
  beeld: Record<Pakket['beeld'], string>;
  versie: (datum: string) => string; licentie: string;
  downloaden: string; hervatten: string; pauzeren: string; annuleren: string; bijwerken: (datum: string) => string;
  openen: string; verwijderen: string; kopieren: string; sluiten: string;
  inWachtrij: string; opnieuw: string; nakijken: string; bezig: (binnen: string, van: string, procent: string) => string; rest: (tijd: string) => string;
  minuten: (n: number) => string; uren: (n: number) => string;
  onvolledig: (binnen: string, van: string) => string;
  klaar: (naam: string) => string; extern: string; externUitleg: string;
  vanSchijf: string; gekopieerd: string;
  geenRuimte: (nodig: string, vrij: string) => string; nietBlijvend: string; geenOpslag: string;
  fouten: Record<Foutcode, string>;
  zimFouten: Record<'geen-zim' | 'afgekapt' | 'versie' | 'beschadigd' | 'weg', string>;
  verwijderVraag: (naam: string) => string; komtVrij: (grootte: string) => string; alleenOnline: string; behouden: string;
  lezer: {
    alle: string; terug: string; vooruit: string; hoofdpagina: string; willekeurig: string;
    zoek: string; zoekIn: (naam: string) => string; geen: string; aantal: (n: number) => string; bezig: string; synoniem: (titel: string) => string;
    bewaar: string; bewaard: string; kleiner: string; groter: string; lijsten: string; bladwijzers: string; geschiedenis: string;
    geenBladwijzers: string; geenGeschiedenis: string; wisGeschiedenis: string; wis: (titel: string) => string; sluit: string;
    laden: string; nietGevonden: string; nietGevondenUitleg: string; nietOpToestel: string; opnieuwOpenen: string;
    uit: (pak: string, datum: string) => string; licentieVan: string; licentieOnbekend: string; origineel: string; beeldlicentie: string; extern: string;
    documenten: string; pdf: string; pdfOpenen: string; pdfBewaren: string; geenWeergave: string;
  };
};

export const BIBLIOTHEEK: Record<Taal, Tekst> = {
  nl: {
    titel: 'Bibliotheek',
    lead: 'Zet Wikipedia en andere naslagwerken op dit toestel. Daarna zoek en lees je zonder internet.',
    zonderScript: 'De bibliotheek heeft JavaScript nodig.',
    toestel: 'Op dit toestel', toestelLeeg: 'Er staat nog geen naslagwerk op dit toestel. Begin met het aanbevolen pakket hieronder, zolang je internet hebt.',
    catalogus: 'Downloaden', catalogusUitleg: 'Download via wifi. Je kunt onderbreken en later verdergaan. Houd de pagina open tot de download klaar is.',
    taalVeld: 'Taal van de naslagwerken',
    aanbevolen: 'Aanbevolen', andere: 'Andere naslagwerken',
    ruimte: (v) => `Vrije ruimte voor deze app: ongeveer ${v}.`,
    eigen: 'Eigen bestand openen', eigenUitleg: 'Heb je een ZIM-bestand op je schijf of op een USB-stick, dan lees je het hier rechtstreeks. Het bestand blijft staan waar het staat. Is het in delen geknipt (.zimaa, .zimab, ...), kies dan alle delen tegelijk.',
    eigenKnop: 'Bestand kiezen', eigenKiwix: 'Meer dan duizend andere ZIM-bestanden vind je in de bibliotheek van Kiwix. Kijk daar zelf na wat je ermee mag doen.',
    herkomst: 'Waar de naslagwerken vandaan komen', herkomstUitleg: 'De bestanden zijn gemaakt door Kiwix en openZIM. Ze komen via onze eigen server naar dit toestel, dus Kiwix ziet niet wie ze ophaalt. Wat je opzoekt en leest, blijft op dit toestel. Na de download wordt het hele bestand gecontroleerd. De teksten zijn niet door PlanB72 nagelezen. Volg bij eerste hulp en gevaar de gidsen van PlanB72.',
    soort: {
      wikipedia: ['Wikipedia', 'Algemene encyclopedie'],
      geneeskunde: ['Geneeskunde', 'De medische artikels van Wikipedia'],
      boeken: ['Wikibooks', 'Handboeken en handleidingen'],
      reizen: ['Wikivoyage', 'Reisgids met plaatsen, vervoer en taalgidsen'],
      scouting: ['Scoutpedia', 'Knopen, vuur, kamperen, tochten en spel'],
      herstellen: ['iFixit', 'Handleidingen om toestellen te herstellen, met foto’s'],
      kinderen: ['Voor kinderen', 'Encyclopedie in eenvoudige taal'],
      koken: ['Koken', 'Recepten en kooktechnieken'],
      zelfbouw: ['Appropedia', 'Zelf bouwen: water, energie, sanitair, landbouw'],
      energie: ['energypedia', 'Zonne-energie, koken en stroom buiten het net'],
      inmaken: ['Voedsel inmaken', 'Fruit in bokalen; groenten en vlees alleen met een drukketel voor inmaak'],
    },
    omvang: { top: 'De belangrijkste artikels', alles: 'Alles' },
    beeld: { mini: 'alleen de inleiding van elk artikel', nopic: 'volledige tekst, zonder foto’s', maxi: 'volledige tekst met foto’s' },
    versie: (d) => `Versie ${d}`, licentie: 'Licentie',
    downloaden: 'Downloaden', hervatten: 'Verdergaan', pauzeren: 'Onderbreken', annuleren: 'Annuleren', bijwerken: (d) => `Bijwerken naar ${d}`,
    openen: 'Openen', verwijderen: 'Verwijderen', kopieren: 'Naar dit toestel kopiëren', sluiten: 'Sluiten',
    inWachtrij: 'Wacht op de vorige download', opnieuw: 'Geen verbinding. De download gaat vanzelf verder.', nakijken: 'Bestand controleren',
    bezig: (b, v, p) => `${b} van ${v} (${p})`, rest: (t) => `nog ongeveer ${t}`,
    minuten: (n) => (n === 1 ? '1 minuut' : `${n} minuten`), uren: (n) => `${n} uur`,
    onvolledig: (b, v) => `Onderbroken: ${b} van ${v} staat al op dit toestel.`,
    klaar: (n) => `${n} staat op dit toestel en werkt zonder internet.`, extern: 'Bij Kiwix ophalen',
    externUitleg: 'Te groot om hier te downloaden. Haal het bestand zelf op bij Kiwix en open het daarna onder Eigen bestand openen.',
    vanSchijf: 'Geopend van schijf, tot je deze pagina sluit.', gekopieerd: 'Eigen bestand',
    geenRuimte: (n, v) => `Er is niet genoeg ruimte. Nodig: ${n}. Vrij: ongeveer ${v}. Maak ruimte of kies een kleiner pakket.`,
    nietBlijvend: 'De browser belooft niet dat hij het bestand bewaart als de schijf vol raakt. Installeer PlanB72 als app om dat te voorkomen.',
    geenOpslag: 'Deze browser kan geen grote bestanden bewaren. In een privévenster lukt het nooit. Een eigen bestand openen kan wel.',
    fouten: {
      verbinding: 'De verbinding viel weg. Wat al binnen is, blijft bewaard. Kies Verdergaan als je weer internet hebt.',
      server: 'De server met naslagwerken antwoordt niet. Probeer het later opnieuw.',
      weg: 'Dit bestand is hier niet te krijgen. Mogelijk is er een nieuwere versie: laad de pagina opnieuw met internet.',
      vol: 'De schijf is vol. Maak ruimte en kies dan Verdergaan.',
      bezet: 'Dit bestand is in gebruik in een ander tabblad. Sluit dat eerst.',
      som: 'De controle van het bestand mislukte. Het is verwijderd. Download het opnieuw.',
      opslag: 'Bewaren op dit toestel lukte niet.',
    },
    zimFouten: {
      'geen-zim': 'Dit is geen ZIM-bestand.', afgekapt: 'Het bestand is niet volledig. Bij een geknipt bestand kies je alle delen tegelijk.',
      versie: 'Deze soort ZIM-bestand wordt niet ondersteund.', beschadigd: 'Het bestand is beschadigd of niet leesbaar.', weg: 'Het bestand is niet meer bereikbaar. Zit de USB-stick er nog in? Kies het bestand opnieuw.',
    },
    verwijderVraag: (n) => `${n} verwijderen?`, komtVrij: (g) => `Er komt ${g} vrij.`, alleenOnline: 'Opnieuw downloaden kan alleen met internet.', behouden: 'Behouden',
    lezer: {
      alle: 'Alle naslagwerken', terug: 'Terug', vooruit: 'Vooruit', hoofdpagina: 'Hoofdpagina', willekeurig: 'Willekeurig artikel',
      zoek: 'Zoek een titel', zoekIn: (n) => `Zoek een titel in ${n}`, geen: 'Geen titel gevonden. Probeer een ander of korter woord. De tekst van de artikels wordt niet doorzocht.', aantal: (n) => (n === 1 ? '1 titel' : `${n} titels`), bezig: 'Zoeken', synoniem: (t) => `zie ${t}`,
      bewaar: 'Bladwijzer toevoegen', bewaard: 'Bladwijzer verwijderen', kleiner: 'Kleinere letters', groter: 'Grotere letters', lijsten: 'Bladwijzers en geschiedenis', bladwijzers: 'Bladwijzers', geschiedenis: 'Geschiedenis',
      geenBladwijzers: 'Nog geen bladwijzers.', geenGeschiedenis: 'Nog niets gelezen.', wisGeschiedenis: 'Geschiedenis wissen', wis: (t) => `${t} verwijderen`, sluit: 'Sluiten',
      laden: 'Artikel openen', nietGevonden: 'Dit artikel zit niet in dit naslagwerk', nietGevondenUitleg: 'Kleinere pakketten bevatten niet alle artikels waar ze naar verwijzen. Zoek een verwant onderwerp.',
      nietOpToestel: 'Dit naslagwerk staat niet op dit toestel.', opnieuwOpenen: 'Dit artikel komt uit een eigen bestand. Open dat bestand eerst opnieuw.',
      uit: (p, d) => `Uit ${p}${d ? `, versie ${d}` : ''}.`, licentieVan: 'Licentie van de tekst', licentieOnbekend: 'Het bestand vermeldt geen licentie.', origineel: 'Oorspronkelijk artikel, met de auteurs', beeldlicentie: 'Afbeeldingen kunnen een eigen licentie hebben. Die staat op de pagina van het oorspronkelijke artikel.', extern: 'Externe link, heeft internet nodig',
      documenten: 'Documenten', pdf: 'Pdf-document', pdfOpenen: 'Openen in een nieuw tabblad', pdfBewaren: 'Bewaren als bestand', geenWeergave: 'Dit onderdeel kan de app niet tonen.',
    },
  },
  fr: {
    titel: 'Bibliothèque',
    lead: 'Installez Wikipédia et d’autres ouvrages de référence sur cet appareil. Vous pourrez ensuite chercher et lire sans internet.',
    zonderScript: 'La bibliothèque a besoin de JavaScript.',
    toestel: 'Sur cet appareil', toestelLeeg: 'Aucun ouvrage n’est encore installé sur cet appareil. Commencez par le paquet recommandé ci-dessous tant que vous avez internet.',
    catalogus: 'Télécharger', catalogusUitleg: 'Téléchargez en wifi. Vous pouvez interrompre et reprendre plus tard. Gardez la page ouverte jusqu’à la fin.',
    taalVeld: 'Langue des ouvrages',
    aanbevolen: 'Recommandé', andere: 'Autres ouvrages',
    ruimte: (v) => `Espace libre pour cette application : environ ${v}.`,
    eigen: 'Ouvrir votre propre fichier', eigenUitleg: 'Si vous avez un fichier ZIM sur votre disque ou sur une clé USB, vous pouvez le lire directement ici. Le fichier reste où il est. S’il est découpé (.zimaa, .zimab, ...), choisissez toutes les parties en même temps.',
    eigenKnop: 'Choisir un fichier', eigenKiwix: 'La bibliothèque de Kiwix propose plus de mille autres fichiers ZIM. Vérifiez-y vous-même ce que vous pouvez en faire.',
    herkomst: 'Origine des ouvrages', herkomstUitleg: 'Les fichiers sont produits par Kiwix et openZIM. Ils arrivent sur cet appareil par notre propre serveur : Kiwix ne voit donc pas qui les télécharge. Ce que vous cherchez et lisez reste sur cet appareil. Après le téléchargement, le fichier entier est vérifié. PlanB72 n’a pas relu ces textes. Pour les premiers secours et en cas de danger, suivez les guides de PlanB72.',
    soort: {
      wikipedia: ['Wikipédia', 'Encyclopédie générale'],
      geneeskunde: ['Médecine', 'Les articles médicaux de Wikipédia'],
      boeken: ['Wikilivres', 'Manuels et modes d’emploi'],
      reizen: ['Wikivoyage', 'Guide de voyage : lieux, transports et guides de conversation'],
      scouting: ['Scoutisme', 'Nœuds, feu, camp, randonnées et jeux'],
      herstellen: ['iFixit', 'Guides de réparation d’appareils, avec photos'],
      kinderen: ['Pour les enfants', 'Encyclopédie en langage simple'],
      koken: ['Cuisine', 'Recettes et techniques'],
      zelfbouw: ['Appropedia', 'Construire soi-même : eau, énergie, sanitaires, agriculture'],
      energie: ['energypedia', 'Énergie solaire, cuisson et électricité hors réseau'],
      inmaken: ['Conserves', 'Fruits en bocaux ; légumes et viande uniquement avec un stérilisateur à pression'],
    },
    omvang: { top: 'Les articles les plus importants', alles: 'Tout' },
    beeld: { mini: 'uniquement l’introduction de chaque article', nopic: 'texte complet, sans photos', maxi: 'texte complet avec photos' },
    versie: (d) => `Version ${d}`, licentie: 'Licence',
    downloaden: 'Télécharger', hervatten: 'Reprendre', pauzeren: 'Interrompre', annuleren: 'Annuler', bijwerken: (d) => `Mettre à jour vers ${d}`,
    openen: 'Ouvrir', verwijderen: 'Supprimer', kopieren: 'Copier sur cet appareil', sluiten: 'Fermer',
    inWachtrij: 'En attente du téléchargement précédent', opnieuw: 'Pas de connexion. Le téléchargement reprendra de lui-même.', nakijken: 'Vérification du fichier',
    bezig: (b, v, p) => `${b} sur ${v} (${p})`, rest: (t) => `encore environ ${t}`,
    minuten: (n) => (n === 1 ? '1 minute' : `${n} minutes`), uren: (n) => (n === 1 ? '1 heure' : `${n} heures`),
    onvolledig: (b, v) => `Interrompu : ${b} sur ${v} se trouvent déjà sur cet appareil.`,
    klaar: (n) => `${n} est sur cet appareil et fonctionne sans internet.`, extern: 'Télécharger chez Kiwix',
    externUitleg: 'Trop volumineux pour être téléchargé ici. Téléchargez le fichier chez Kiwix, puis ouvrez-le sous Ouvrir votre propre fichier.',
    vanSchijf: 'Ouvert depuis le disque, jusqu’à la fermeture de cette page.', gekopieerd: 'Fichier personnel',
    geenRuimte: (n, v) => `L’espace est insuffisant. Nécessaire : ${n}. Libre : environ ${v}. Libérez de l’espace ou choisissez un paquet plus petit.`,
    nietBlijvend: 'Le navigateur ne garantit pas de conserver le fichier si le disque se remplit. Installez PlanB72 comme application pour l’éviter.',
    geenOpslag: 'Ce navigateur ne peut pas conserver de gros fichiers. En navigation privée, c’est toujours impossible. Vous pouvez quand même ouvrir votre propre fichier.',
    fouten: {
      verbinding: 'La connexion a été coupée. Ce qui est déjà reçu est conservé. Choisissez Reprendre quand internet est revenu.',
      server: 'Le serveur des ouvrages ne répond pas. Réessayez plus tard.',
      weg: 'Ce fichier n’est pas disponible ici. Il existe peut-être une version plus récente : rechargez la page avec internet.',
      vol: 'Le disque est plein. Libérez de l’espace, puis choisissez Reprendre.',
      bezet: 'Ce fichier est utilisé dans un autre onglet. Fermez-le d’abord.',
      som: 'La vérification du fichier a échoué. Il a été supprimé. Téléchargez-le à nouveau.',
      opslag: 'L’enregistrement sur cet appareil a échoué.',
    },
    zimFouten: {
      'geen-zim': 'Ce n’est pas un fichier ZIM.', afgekapt: 'Le fichier est incomplet. Pour un fichier découpé, choisissez toutes les parties en même temps.',
      versie: 'Ce type de fichier ZIM n’est pas pris en charge.', beschadigd: 'Le fichier est endommagé ou illisible.', weg: 'Le fichier n’est plus accessible. La clé USB est-elle toujours branchée ? Choisissez à nouveau le fichier.',
    },
    verwijderVraag: (n) => `Supprimer ${n} ?`, komtVrij: (g) => `Cela libère ${g}.`, alleenOnline: 'Un nouveau téléchargement n’est possible qu’avec internet.', behouden: 'Conserver',
    lezer: {
      alle: 'Tous les ouvrages', terug: 'Précédent', vooruit: 'Suivant', hoofdpagina: 'Page d’accueil', willekeurig: 'Article au hasard',
      zoek: 'Chercher un titre', zoekIn: (n) => `Chercher un titre dans ${n}`, geen: 'Aucun titre trouvé. Essayez un autre mot ou un mot plus court. La recherche ne porte pas sur le texte des articles.', aantal: (n) => (n === 1 ? '1 titre' : `${n} titres`), bezig: 'Recherche', synoniem: (t) => `voir ${t}`,
      bewaar: 'Ajouter un signet', bewaard: 'Supprimer le signet', kleiner: 'Texte plus petit', groter: 'Texte plus grand', lijsten: 'Signets et historique', bladwijzers: 'Signets', geschiedenis: 'Historique',
      geenBladwijzers: 'Aucun signet.', geenGeschiedenis: 'Rien n’a encore été lu.', wisGeschiedenis: 'Effacer l’historique', wis: (t) => `Supprimer ${t}`, sluit: 'Fermer',
      laden: 'Ouverture de l’article', nietGevonden: 'Cet article ne figure pas dans cet ouvrage', nietGevondenUitleg: 'Les petits paquets ne contiennent pas tous les articles vers lesquels ils renvoient. Cherchez un sujet voisin.',
      nietOpToestel: 'Cet ouvrage n’est pas sur cet appareil.', opnieuwOpenen: 'Cet article provient de votre propre fichier. Ouvrez d’abord ce fichier à nouveau.',
      uit: (p, d) => `Extrait de ${p}${d ? `, version ${d}` : ''}.`, licentieVan: 'Licence du texte', licentieOnbekend: 'Le fichier n’indique pas de licence.', origineel: 'Article d’origine, avec les auteurs', beeldlicentie: 'Les images peuvent avoir leur propre licence, indiquée sur la page de l’article d’origine.', extern: 'Lien externe, internet nécessaire',
      documenten: 'Documents', pdf: 'Document PDF', pdfOpenen: 'Ouvrir dans un nouvel onglet', pdfBewaren: 'Enregistrer comme fichier', geenWeergave: 'L’application ne peut pas afficher cet élément.',
    },
  },
  de: {
    titel: 'Bibliothek',
    lead: 'Speichern Sie Wikipedia und andere Nachschlagewerke auf diesem Gerät. Danach suchen und lesen Sie ohne Internet.',
    zonderScript: 'Die Bibliothek benötigt JavaScript.',
    toestel: 'Auf diesem Gerät', toestelLeeg: 'Auf diesem Gerät ist noch kein Nachschlagewerk. Beginnen Sie mit dem empfohlenen Paket unten, solange Sie Internet haben.',
    catalogus: 'Herunterladen', catalogusUitleg: 'Laden Sie über WLAN herunter. Sie können unterbrechen und später fortfahren. Lassen Sie die Seite geöffnet, bis der Download fertig ist.',
    taalVeld: 'Sprache der Nachschlagewerke',
    aanbevolen: 'Empfohlen', andere: 'Weitere Nachschlagewerke',
    ruimte: (v) => `Freier Speicher für diese App: ungefähr ${v}.`,
    eigen: 'Eigene Datei öffnen', eigenUitleg: 'Wenn Sie eine ZIM-Datei auf der Festplatte oder einem USB-Stick haben, lesen Sie sie hier direkt. Die Datei bleibt, wo sie ist. Ist sie in Teile geteilt (.zimaa, .zimab, ...), wählen Sie alle Teile gleichzeitig.',
    eigenKnop: 'Datei wählen', eigenKiwix: 'Mehr als tausend weitere ZIM-Dateien finden Sie in der Bibliothek von Kiwix. Prüfen Sie dort selbst, was Sie damit tun dürfen.',
    herkomst: 'Herkunft der Nachschlagewerke', herkomstUitleg: 'Die Dateien stammen von Kiwix und openZIM. Sie kommen über unseren eigenen Server auf dieses Gerät. Kiwix sieht also nicht, wer sie abruft. Was Sie suchen und lesen, bleibt auf diesem Gerät. Nach dem Download wird die ganze Datei geprüft. PlanB72 hat die Texte nicht geprüft. Folgen Sie bei Erster Hilfe und Gefahr den Ratgebern von PlanB72.',
    soort: {
      wikipedia: ['Wikipedia', 'Allgemeine Enzyklopädie'],
      geneeskunde: ['Medizin', 'Die medizinischen Artikel der Wikipedia'],
      boeken: ['Wikibooks', 'Lehrbücher und Anleitungen'],
      reizen: ['Wikivoyage', 'Reiseführer mit Orten, Verkehr und Sprachführern'],
      scouting: ['Pfadfinder', 'Knoten, Feuer, Zelten, Touren und Spiele'],
      herstellen: ['iFixit', 'Reparaturanleitungen für Geräte, mit Fotos'],
      kinderen: ['Für Kinder', 'Enzyklopädie in einfacher Sprache'],
      koken: ['Kochen', 'Rezepte und Kochtechniken'],
      zelfbouw: ['Appropedia', 'Selbst bauen: Wasser, Energie, Sanitär, Landwirtschaft'],
      energie: ['energypedia', 'Solarenergie, Kochen und Strom ohne Netz'],
      inmaken: ['Einkochen', 'Obst in Gläsern; Gemüse und Fleisch nur mit einem Druckeinkochtopf'],
    },
    omvang: { top: 'Die wichtigsten Artikel', alles: 'Alles' },
    beeld: { mini: 'nur die Einleitung jedes Artikels', nopic: 'vollständiger Text, ohne Fotos', maxi: 'vollständiger Text mit Fotos' },
    versie: (d) => `Version ${d}`, licentie: 'Lizenz',
    downloaden: 'Herunterladen', hervatten: 'Fortfahren', pauzeren: 'Unterbrechen', annuleren: 'Abbrechen', bijwerken: (d) => `Aktualisieren auf ${d}`,
    openen: 'Öffnen', verwijderen: 'Löschen', kopieren: 'Auf dieses Gerät kopieren', sluiten: 'Schließen',
    inWachtrij: 'Wartet auf den vorigen Download', opnieuw: 'Keine Verbindung. Der Download geht von selbst weiter.', nakijken: 'Datei wird geprüft',
    bezig: (b, v, p) => `${b} von ${v} (${p})`, rest: (t) => `noch etwa ${t}`,
    minuten: (n) => (n === 1 ? '1 Minute' : `${n} Minuten`), uren: (n) => (n === 1 ? '1 Stunde' : `${n} Stunden`),
    onvolledig: (b, v) => `Unterbrochen: ${b} von ${v} sind schon auf diesem Gerät.`,
    klaar: (n) => `${n} ist auf diesem Gerät und funktioniert ohne Internet.`, extern: 'Bei Kiwix herunterladen',
    externUitleg: 'Zu groß, um hier herunterzuladen. Laden Sie die Datei bei Kiwix herunter und öffnen Sie sie danach unter Eigene Datei öffnen.',
    vanSchijf: 'Von der Festplatte geöffnet, bis Sie diese Seite schließen.', gekopieerd: 'Eigene Datei',
    geenRuimte: (n, v) => `Der Speicher reicht nicht. Nötig: ${n}. Frei: ungefähr ${v}. Schaffen Sie Platz oder wählen Sie ein kleineres Paket.`,
    nietBlijvend: 'Der Browser garantiert nicht, dass er die Datei behält, wenn der Speicher voll wird. Installieren Sie PlanB72 als App, um das zu vermeiden.',
    geenOpslag: 'Dieser Browser kann keine großen Dateien speichern. In einem privaten Fenster ist das nie möglich. Eine eigene Datei können Sie trotzdem öffnen.',
    fouten: {
      verbinding: 'Die Verbindung wurde getrennt. Was schon da ist, bleibt gespeichert. Wählen Sie Fortfahren, sobald Sie wieder Internet haben.',
      server: 'Der Server mit den Nachschlagewerken antwortet nicht. Versuchen Sie es später erneut.',
      weg: 'Diese Datei ist hier nicht verfügbar. Vielleicht gibt es eine neuere Version: Laden Sie die Seite mit Internet neu.',
      vol: 'Der Speicher ist voll. Schaffen Sie Platz und wählen Sie dann Fortfahren.',
      bezet: 'Diese Datei wird in einem anderen Tab verwendet. Schließen Sie ihn zuerst.',
      som: 'Die Prüfung der Datei ist fehlgeschlagen. Sie wurde gelöscht. Laden Sie sie erneut herunter.',
      opslag: 'Das Speichern auf diesem Gerät ist fehlgeschlagen.',
    },
    zimFouten: {
      'geen-zim': 'Das ist keine ZIM-Datei.', afgekapt: 'Die Datei ist unvollständig. Wählen Sie bei einer geteilten Datei alle Teile gleichzeitig.',
      versie: 'Diese Art von ZIM-Datei wird nicht unterstützt.', beschadigd: 'Die Datei ist beschädigt oder nicht lesbar.', weg: 'Die Datei ist nicht mehr erreichbar. Steckt der USB-Stick noch? Wählen Sie die Datei erneut.',
    },
    verwijderVraag: (n) => `${n} löschen?`, komtVrij: (g) => `Dadurch werden ${g} frei.`, alleenOnline: 'Erneut herunterladen können Sie nur mit Internet.', behouden: 'Behalten',
    lezer: {
      alle: 'Alle Nachschlagewerke', terug: 'Zurück', vooruit: 'Vor', hoofdpagina: 'Hauptseite', willekeurig: 'Zufälliger Artikel',
      zoek: 'Titel suchen', zoekIn: (n) => `Titel suchen in ${n}`, geen: 'Kein Titel gefunden. Versuchen Sie ein anderes oder kürzeres Wort. Der Text der Artikel wird nicht durchsucht.', aantal: (n) => `${n} Titel`, bezig: 'Suche läuft', synoniem: (t) => `siehe ${t}`,
      bewaar: 'Lesezeichen hinzufügen', bewaard: 'Lesezeichen entfernen', kleiner: 'Kleinere Schrift', groter: 'Größere Schrift', lijsten: 'Lesezeichen und Verlauf', bladwijzers: 'Lesezeichen', geschiedenis: 'Verlauf',
      geenBladwijzers: 'Noch keine Lesezeichen.', geenGeschiedenis: 'Noch nichts gelesen.', wisGeschiedenis: 'Verlauf löschen', wis: (t) => `${t} entfernen`, sluit: 'Schließen',
      laden: 'Artikel wird geöffnet', nietGevonden: 'Dieser Artikel ist in diesem Nachschlagewerk nicht enthalten', nietGevondenUitleg: 'Kleinere Pakete enthalten nicht alle Artikel, auf die sie verweisen. Suchen Sie ein verwandtes Thema.',
      nietOpToestel: 'Dieses Nachschlagewerk ist nicht auf diesem Gerät.', opnieuwOpenen: 'Dieser Artikel stammt aus einer eigenen Datei. Öffnen Sie diese Datei zuerst erneut.',
      uit: (p, d) => `Aus ${p}${d ? `, Version ${d}` : ''}.`, licentieVan: 'Lizenz des Textes', licentieOnbekend: 'Die Datei nennt keine Lizenz.', origineel: 'Ursprünglicher Artikel, mit den Autoren', beeldlicentie: 'Bilder können eine eigene Lizenz haben. Sie steht auf der Seite des ursprünglichen Artikels.', extern: 'Externer Link, benötigt Internet',
      documenten: 'Dokumente', pdf: 'PDF-Dokument', pdfOpenen: 'In einem neuen Tab öffnen', pdfBewaren: 'Als Datei speichern', geenWeergave: 'Diesen Inhalt kann die App nicht anzeigen.',
    },
  },
  en: {
    titel: 'Library',
    lead: 'Put Wikipedia and other reference works on this device. You can then search and read without internet.',
    zonderScript: 'The library needs JavaScript.',
    toestel: 'On this device', toestelLeeg: 'There is no reference work on this device yet. Start with the recommended package below while you have internet.',
    catalogus: 'Download', catalogusUitleg: 'Download over wifi. You can pause and continue later. Keep the page open until the download has finished.',
    taalVeld: 'Language of the reference works',
    aanbevolen: 'Recommended', andere: 'Other reference works',
    ruimte: (v) => `Free space for this app: about ${v}.`,
    eigen: 'Open your own file', eigenUitleg: 'If you have a ZIM file on your drive or on a USB stick, you can read it here directly. The file stays where it is. If it is split into parts (.zimaa, .zimab, ...), choose all parts at once.',
    eigenKnop: 'Choose a file', eigenKiwix: 'The Kiwix library has more than a thousand other ZIM files. Check there what you may do with them.',
    herkomst: 'Where the reference works come from', herkomstUitleg: 'The files are made by Kiwix and openZIM. They reach this device through our own server, so Kiwix does not see who fetches them. What you search for and read stays on this device. After the download the whole file is checked. PlanB72 has not reviewed the texts. For first aid and danger, follow the PlanB72 guides.',
    soort: {
      wikipedia: ['Wikipedia', 'General encyclopaedia'],
      geneeskunde: ['Medicine', 'The medical articles of Wikipedia'],
      boeken: ['Wikibooks', 'Textbooks and manuals'],
      reizen: ['Wikivoyage', 'Travel guide with places, transport and phrasebooks'],
      scouting: ['Scouting', 'Knots, fire, camping, hikes and games'],
      herstellen: ['iFixit', 'Repair guides for devices, with photos'],
      kinderen: ['For children', 'Encyclopaedia in simple language'],
      koken: ['Cooking', 'Recipes and cooking techniques'],
      zelfbouw: ['Appropedia', 'Build it yourself: water, energy, sanitation, farming'],
      energie: ['energypedia', 'Solar energy, cooking and electricity off the grid'],
      inmaken: ['Home canning', 'Fruit in jars; vegetables and meat only with a pressure canner'],
    },
    omvang: { top: 'The most important articles', alles: 'Everything' },
    beeld: { mini: 'only the introduction of each article', nopic: 'full text, without photos', maxi: 'full text with photos' },
    versie: (d) => `Version ${d}`, licentie: 'Licence',
    downloaden: 'Download', hervatten: 'Continue', pauzeren: 'Pause', annuleren: 'Cancel', bijwerken: (d) => `Update to ${d}`,
    openen: 'Open', verwijderen: 'Delete', kopieren: 'Copy to this device', sluiten: 'Close',
    inWachtrij: 'Waiting for the previous download', opnieuw: 'No connection. The download will continue by itself.', nakijken: 'Checking the file',
    bezig: (b, v, p) => `${b} of ${v} (${p})`, rest: (t) => `about ${t} left`,
    minuten: (n) => (n === 1 ? '1 minute' : `${n} minutes`), uren: (n) => (n === 1 ? '1 hour' : `${n} hours`),
    onvolledig: (b, v) => `Paused: ${b} of ${v} is already on this device.`,
    klaar: (n) => `${n} is on this device and works without internet.`, extern: 'Get it from Kiwix',
    externUitleg: 'Too large to download here. Get the file from Kiwix yourself and then open it under Open your own file.',
    vanSchijf: 'Opened from disk, until you close this page.', gekopieerd: 'Your own file',
    geenRuimte: (n, v) => `There is not enough space. Needed: ${n}. Free: about ${v}. Make room or choose a smaller package.`,
    nietBlijvend: 'The browser does not promise to keep the file if the disk fills up. Install PlanB72 as an app to prevent that.',
    geenOpslag: 'This browser cannot store large files. In a private window it never works. You can still open your own file.',
    fouten: {
      verbinding: 'The connection was lost. What has arrived is kept. Choose Continue when you have internet again.',
      server: 'The server with the reference works is not responding. Try again later.',
      weg: 'This file is not available here. There may be a newer version: reload the page with internet.',
      vol: 'The disk is full. Make room, then choose Continue.',
      bezet: 'This file is in use in another tab. Close that one first.',
      som: 'The file failed its check and was deleted. Download it again.',
      opslag: 'Saving to this device failed.',
    },
    zimFouten: {
      'geen-zim': 'This is not a ZIM file.', afgekapt: 'The file is incomplete. For a split file, choose all parts at once.',
      versie: 'This kind of ZIM file is not supported.', beschadigd: 'The file is damaged or cannot be read.', weg: 'The file can no longer be reached. Is the USB stick still plugged in? Choose the file again.',
    },
    verwijderVraag: (n) => `Delete ${n}?`, komtVrij: (g) => `This frees ${g}.`, alleenOnline: 'You can only download it again with internet.', behouden: 'Keep',
    lezer: {
      alle: 'All reference works', terug: 'Back', vooruit: 'Forward', hoofdpagina: 'Main page', willekeurig: 'Random article',
      zoek: 'Search for a title', zoekIn: (n) => `Search for a title in ${n}`, geen: 'No title found. Try another or a shorter word. The text of the articles is not searched.', aantal: (n) => (n === 1 ? '1 title' : `${n} titles`), bezig: 'Searching', synoniem: (t) => `see ${t}`,
      bewaar: 'Add bookmark', bewaard: 'Remove bookmark', kleiner: 'Smaller text', groter: 'Larger text', lijsten: 'Bookmarks and history', bladwijzers: 'Bookmarks', geschiedenis: 'History',
      geenBladwijzers: 'No bookmarks yet.', geenGeschiedenis: 'Nothing read yet.', wisGeschiedenis: 'Clear history', wis: (t) => `Remove ${t}`, sluit: 'Close',
      laden: 'Opening article', nietGevonden: 'This article is not in this reference work', nietGevondenUitleg: 'Smaller packages do not contain every article they refer to. Search for a related topic.',
      nietOpToestel: 'This reference work is not on this device.', opnieuwOpenen: 'This article comes from your own file. Open that file again first.',
      uit: (p, d) => `From ${p}${d ? `, version ${d}` : ''}.`, licentieVan: 'Licence of the text', licentieOnbekend: 'The file does not state a licence.', origineel: 'Original article, with the authors', beeldlicentie: 'Images may have their own licence, shown on the page of the original article.', extern: 'External link, needs internet',
      documenten: 'Documents', pdf: 'PDF document', pdfOpenen: 'Open in a new tab', pdfBewaren: 'Save as a file', geenWeergave: 'The app cannot show this item.',
    },
  },
};

/** 'Wikipedia', of 'Wikipedia: Geneeskunde' als de naam alleen niet genoeg zegt. */
export function pakketNaam(t: Tekst, p: Pakket): string {
  const soort = t.soort[p.soort][0];
  return ['geneeskunde', 'kinderen'].includes(p.soort) ? `${p.naam}: ${soort}` : p.naam;
}
/** De tweede regel: wat er in dit pakket zit. */
export function pakketInhoud(t: Tekst, p: Pakket): string {
  // Naslagwerken die maar in één vorm bestaan, hebben genoeg aan hun uitleg.
  if (!['wikipedia', 'geneeskunde', 'boeken', 'reizen'].includes(p.soort)) return t.soort[p.soort][1];
  const beeld = t.beeld[p.beeld];
  return p.soort === 'wikipedia' ? `${t.omvang[p.omvang]}, ${beeld}` : beeld[0].toUpperCase() + beeld.slice(1);
}
