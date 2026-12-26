---
titel: "Funk und Radio in der Praxis"
module: communicatie
volgorde: 11
kort: "Einen Empfänger wählen und den Empfang verbessern, eine Antenne improvisieren und mit Handfunkgeräten, CB, Amateurfunk oder Meshtastic Absprachen treffen, kurz sprechen, Nachrichten weitergeben und Batterien sparen, innerhalb der belgischen Regeln."
status: concept
datum: "2026-12-26"
vertaling: machine
origineel_datum: "2026-12-26"
bronnen:
  - naam: "Nationales Krisenzentrum: Störung der Stromversorgung"
    url: "https://krisenzentrum.be/de/risiken-belgien/maatschappelijke-risicos/ausfall-der-elektrizitaetsversorgung"
  - naam: "BIPT: Freie Funknutzung"
    url: "https://www.bipt.be/gebruikers/radiofrequenties/privegebruik-hobby/vrij-radiogebruik"
  - naam: "VRT NWS: 1 januari 2031 richtdatum einde FM"
    url: "https://www.vrt.be/vrtnws/nl/2024/05/19/1-januari-2031-wordt-richtdatum-om-radio-uitzendingen-via-de-fm/"
  - naam: "Bureau of Meteorology: Introduction to HF Radio Propagation"
    url: "https://www.sws.bom.gov.au/Educational/5/2/2"
  - naam: "C. Crane: AM Reception Tips"
    url: "https://news.ccrane.com/2013/08/27/am-reception-tips-part-2-how-to-improve-am-reception-and-boost-the-signal-by-dan-van-hoy-k7dan/"
  - naam: "U.S. Army FM 24-19: Radio Operator's Handbook, Antennas"
    url: "https://www.globalsecurity.org/military/library/policy/army/fm/24-19/Ch32.HTM"
  - naam: "RSGB: Your first antenna, the half-wave dipole"
    url: "https://rsgb.org/main/?p=3606"
  - naam: "BIPT: Radioamateurs"
    url: "https://www.bipt.be/consumers/radioamateurs"
  - naam: "BIPT: Standpunt inzake scanners"
    url: "https://belgiancycling.be/app/uploads/2022/05/Rchtlijnen_Scanners_BIPT_nl_fr.pdf"
  - naam: "Meshtastic: LoRa Configuration"
    url: "https://meshtastic.org/docs/configuration/radio/lora/"
  - naam: "Preparecenter: Radio communication procedures"
    url: "https://preparecenter.org/wp-content/uploads/2021/03/Session-07-Radios-handout.pdf"
  - naam: "Meshtastic: Introduction"
    url: "https://meshtastic.org/docs/introduction/"
  - naam: "PD1E: PMR446, frequenties en bereik"
    url: "https://www.qsl.net/p/pd1e//PMR%20freqs.htm"
  - naam: "Nationales Krisenzentrum: Ein Plan für Ihr Zuhause"
    url: "https://krisenzentrum.be/de/was-koennen-sie-tun/make-plan/ein-notfallplan-zu-hause"
  - naam: "Meshtastic: FAQs"
    url: "https://meshtastic.org/docs/faq/"
---

Die Frequenzen der öffentlichen Sender, Sirenen und BE-Alert stehen in [Kommunikation und Alarmierung](/de/app/gids/communicatie-en-alarmering/). Hier lesen Sie, wie Sie mit Funk arbeiten: zuerst hören, dann senden.

Quelle: [Nationales Krisenzentrum: Störung der Stromversorgung](https://krisenzentrum.be/de/risiken-belgien/maatschappelijke-risicos/ausfall-der-elektrizitaetsversorgung) · [BIPT: Freie Funknutzung](https://www.bipt.be/gebruikers/radiofrequenties/privegebruik-hobby/vrij-radiogebruik)

## Einen Empfänger wählen

- **Beste Wahl:** ein tragbares Radio mit UKW (FM) und DAB+, mit gewöhnlichen Batterien (AA) und einer zweiten Quelle wie Kurbel, Solarzelle oder USB.
- **Gute Wahl:** ein einfaches UKW-Radio mit Batterien. UKW verbraucht wenig, ein Satz Batterien hält also lange.
- **Notlösung:** das Autoradio oder ein alter Radiowecker mit Batteriefach.
- **Zusätzlich:** ein Weltempfänger mit Mittelwelle und Kurzwelle (SSB, um Funkamateure zu verstehen).

| Band | Was Sie hören | Stark | Schwach |
| --- | --- | --- | --- |
| UKW (FM) | lokale und nationale Sender | geringer Verbrauch, trotz Rauschen verständlich | einige Dutzend km; endet auf Dauer (Flandern peilt 2031 an) |
| DAB+ | dieselben Sender, digital | klarer Ton, keine Frequenz nötig | fällt bei schwachem Signal ganz aus, höherer Verbrauch |
| Mittelwelle (AM) | ausländische Sender, vor allem nachts | Hunderte km nach Sonnenuntergang | Störungen durch Geräte, nur noch wenige Sender |
| Kurzwelle | internationale Sender, Funkamateure | Tausende km, unabhängig von lokalen Sendern | wechselt mit Uhrzeit und Jahreszeit |

Speichern Sie die Sender vorher ein und schreiben Sie sie auf einen Aufkleber am Radio. Bewahren Sie Batterien getrennt vom Gerät auf.

Quelle: [VRT NWS: 1 januari 2031 richtdatum einde FM](https://www.vrt.be/vrtnws/nl/2024/05/19/1-januari-2031-wordt-richtdatum-om-radio-uitzendingen-via-de-fm/) · [Nationales Krisenzentrum: Störung der Stromversorgung](https://krisenzentrum.be/de/risiken-belgien/maatschappelijke-risicos/ausfall-der-elektrizitaetsversorgung) · [Bureau of Meteorology: Introduction to HF Radio Propagation](https://www.sws.bom.gov.au/Educational/5/2/2)

## Besser empfangen

1. Gehen Sie ans Fenster oder nach draußen, so hoch wie möglich. Beton und Metall halten Signale ab.
2. Schalten Sie Ladegeräte, LED-Lampen, Wechselrichter und Bildschirme aus: Sie stören, vor allem auf Mittelwelle und Kurzwelle.
3. **UKW und DAB+:** Ziehen Sie die Antenne ganz aus und drehen Sie sie. Für DAB+ steht sie senkrecht.
4. **Mittelwelle:** Die Antenne sitzt im Gerät. Drehen Sie das ganze Radio um eine Vierteldrehung, bis der Ton am stärksten ist. Die Teleskopantenne hilft hier nicht.
5. **Kurzwelle:** Ziehen Sie die Antenne aus und verlängern Sie sie mit einem Draht.
6. **Uhrzeit auf Kurzwelle wählen:** tagsüber die höheren Frequenzen (über 10 MHz), nachts die niedrigeren (unter 10 MHz).

Quelle: [Bureau of Meteorology: Introduction to HF Radio Propagation](https://www.sws.bom.gov.au/Educational/5/2/2) · [C. Crane: AM Reception Tips](https://news.ccrane.com/2013/08/27/am-reception-tips-part-2-how-to-improve-am-reception-and-boost-the-signal-by-dan-van-hoy-k7dan/) · [U.S. Army FM 24-19: Radio Operator's Handbook, Antennas](https://www.globalsecurity.org/military/library/policy/army/fm/24-19/Ch32.HTM)

## Eine Antenne improvisieren

**Zum Empfangen, auf UKW oder Kurzwelle**

1. Nehmen Sie einen isolierten Draht: 1,5 m für UKW, 5 bis 10 m für Kurzwelle.
2. Isolieren Sie am Ende 3 cm ab und klemmen Sie sie mit einer Wäsche- oder Krokodilklemme an die Teleskopantenne.
3. Hängen Sie den Draht so hoch und frei wie möglich auf, weg von Stromkabeln. Ein Baum oder Fenster ist gut.
4. Ist das Radio übersteuert und hören Sie alles durcheinander, kürzen Sie den Draht.

Nehmen Sie den Draht bei Gewitter ab und werfen Sie nie einen Draht über eine Stromleitung oder in ihre Nähe.

**Abgebrochene Antenne:** Binden Sie einen Draht in der Länge des abgebrochenen Stücks an einen Stock und befestigen Sie ihn gut am Stumpf.

**Für Funkamateure, ein Halbwellendipol:** Die Gesamtlänge in Metern ist 143 geteilt durch die Frequenz in MHz, in der Mitte für das Speisekabel durchgeschnitten. Für 7,1 MHz sind das 20,1 m, also zwei Stücke von 10,1 m. Schneiden Sie etwas länger und kürzen Sie danach. Die Antenne strahlt am stärksten quer zum Draht.

Handfunkgeräte vom Typ PMR446 dürfen nur mit ihrer festen Antenne arbeiten. Verlängern oder Austauschen ist verboten.

Quelle: [U.S. Army FM 24-19: Radio Operator's Handbook, Antennas](https://www.globalsecurity.org/military/library/policy/army/fm/24-19/Ch32.HTM) · [RSGB: Your first antenna, the half-wave dipole](https://rsgb.org/main/?p=3606) · [BIPT: Freie Funknutzung](https://www.bipt.be/gebruikers/radiofrequenties/privegebruik-hobby/vrij-radiogebruik)

## Was in Belgien erlaubt ist

| System | Genehmigung | Wichtigste Regeln |
| --- | --- | --- |
| Hören von Rundfunk, CB, PMR446 und Funkamateuren | nein | die Kommunikation von Polizei, Rettungsdiensten oder anderen abzuhören ist nicht erlaubt |
| PMR446 | nein | höchstens 0,5 W, feste Antenne, CE-Zeichen |
| CB (27 MHz) | nein | 40 Kanäle, FM und AM bis 4 W, SSB bis 12 W, CE-Zeichen, keine Richtantenne und keine Datenübertragung |
| Funkamateur | ja | Prüfung, Zeugnis und Genehmigung für Ihre Station |
| Meshtastic auf 868 MHz | nein | Leistung und Sendezeit begrenzt |

Billige Geräte, die auf allen Frequenzen senden können, sind keine PMR446-Geräte. Senden ohne Genehmigung ist damit verboten. Das BIPT rät von PMR446 und CB als einzigem Mittel für Ihre Sicherheit ab: Alle teilen sich die Kanäle und niemand garantiert, dass Ihre Nachricht ankommt.

Quelle: [BIPT: Freie Funknutzung](https://www.bipt.be/gebruikers/radiofrequenties/privegebruik-hobby/vrij-radiogebruik) · [BIPT: Radioamateurs](https://www.bipt.be/consumers/radioamateurs) · [BIPT: Standpunt inzake scanners](https://belgiancycling.be/app/uploads/2022/05/Rchtlijnen_Scanners_BIPT_nl_fr.pdf) · [Meshtastic: LoRa Configuration](https://meshtastic.org/docs/configuration/radio/lora/)

## Wie weit Sie kommen

| Mittel | In der Stadt | Offenes Gelände | Von einem hohen Punkt |
| --- | --- | --- | --- |
| PMR446 | einige hundert Meter | 2 bis 3 km | weiter als 5 km |
| Meshtastic, pro Sprung | weniger als 1 bis 2 km | einige km | einige Dutzend km |
| Funkamateur | hängt von Band und Relais ab | hängt von Band und Relais ab | bis weltweit auf Kurzwelle |

CB reicht mit einer guten Antenne auf dem Auto weiter als ein PMR446-Gerät, funktioniert in Gebäuden aber schlechter.

Die Zahlen auf der Verpackung gelten nur ohne Hindernisse. Höhe hilft mehr als Leistung: Gehen Sie auf einen Dachboden, ein Dach mit Geländer oder einen Hügel. Testen Sie vorher an den Orten, an denen Sie wirklich sein werden, und zeichnen Sie auf einer Karte ein, wo es klappt.

**Relais durch Menschen.** Hört A zwar B, aber nicht C, gibt B die Nachricht Wort für Wort weiter. Vereinbaren Sie vorher, wer am hohen Punkt sitzt.

Quelle: [Preparecenter: Radio communication procedures](https://preparecenter.org/wp-content/uploads/2021/03/Session-07-Radios-handout.pdf) · [Meshtastic: Introduction](https://meshtastic.org/docs/introduction/) · [PD1E: PMR446, frequenties en bereik](https://www.qsl.net/p/pd1e//PMR%20freqs.htm) · [U.S. Army FM 24-19: Radio Operator's Handbook, Antennas](https://www.globalsecurity.org/military/library/policy/army/fm/24-19/Ch32.HTM)

## Absprachen auf Papier

1. **Kanal und Code:** ein fester Kanal und ein Ersatzkanal. Ein Untercode (CTCSS) filtert nur, was Sie hören. Andere hören Sie trotzdem.
2. **Hörzeiten:** die ersten 5 Minuten jeder Stunde oder um 8, 12, 16 und 20 Uhr. Danach wird das Gerät ausgeschaltet. Stellen Sie alle Uhren gleich.
3. **Rufnamen:** kurze Namen, kein Familienname und keine Adresse.
4. **Wenn niemand antwortet:** drei Mal versuchen, dann bis zur nächsten Hörzeit warten. Was gilt nach zwei verpassten Terminen? Vereinbaren Sie einen Treffpunkt.
5. **Wer leitet:** Eine Person ruft alle der Reihe nach auf.
6. **Logbuch:** Uhrzeit, von wem, Nachricht.

So hält ein Satz Batterien Tage statt Stunden.

Quelle: [Preparecenter: Radio communication procedures](https://preparecenter.org/wp-content/uploads/2021/03/Session-07-Radios-handout.pdf) · [Nationales Krisenzentrum: Ein Plan für Ihr Zuhause](https://krisenzentrum.be/de/was-koennen-sie-tun/make-plan/ein-notfallplan-zu-hause)

## So führen Sie ein Gespräch

1. Denken Sie nach und fassen Sie in einem Satz zusammen: wer, wo, was, was Sie brauchen.
2. Hören Sie zuerst, ob der Kanal frei ist.
3. Drücken Sie die Taste, warten Sie 1 Sekunde und sprechen Sie dann. Halten Sie das Mikrofon eine Handbreit vom Mund entfernt.
4. Sprechen Sie ruhig und normal laut. Rufen macht Sie unverständlich.
5. Nennen Sie zuerst, wen Sie rufen, dann sich selbst.
6. Enden Sie mit „kommen“, wenn Sie eine Antwort erwarten, mit „Ende“, wenn Sie fertig sind.
7. Lassen Sie Wichtiges wiederholen: Zahlen Ziffer für Ziffer, Namen buchstabiert.

**Beispiel**

- „Dachboden, hier Fahrrad. Nachricht. Kommen.“
- „Fahrrad, hier Dachboden. Sprechen Sie. Kommen.“
- „Brücke in der Kirchstraße ist gesperrt. Ich kehre über den Bahnhof zurück. Ankunft 15.30 Uhr. Wiederholen. Kommen.“
- „Brücke Kirchstraße gesperrt, zurück über den Bahnhof, 15.30 Uhr. Kommen.“
- „Richtig. Fahrrad, Ende.“

Sagen Sie nichts, was Dieben helfen kann, etwa über ein leeres Haus oder einen Vorrat: Alle hören mit. Hören Sie einen Notruf, schweigen Sie, notieren Sie alles und geben Sie es an die Rettungsdienste weiter. Das Buchstabieralphabet steht bei [Signale und Notzeichen](/de/app/gids/signalen-en-noodcodes/).

Quelle: [Preparecenter: Radio communication procedures](https://preparecenter.org/wp-content/uploads/2021/03/Session-07-Radios-handout.pdf) · [BIPT: Freie Funknutzung](https://www.bipt.be/gebruikers/radiofrequenties/privegebruik-hobby/vrij-radiogebruik)

## Meshtastic

Meshtastic sendet kurze Textnachrichten über kleine Funkgeräte, die ihre Nachrichten gegenseitig weitergeben.

1. Kaufen Sie Geräte für 868 MHz und schließen Sie immer zuerst die Antenne an. Senden ohne Antenne kann das Funkgerät beschädigen.
2. Stellen Sie die Region auf EU_868. Ohne Region sendet das Gerät nicht.
3. Verwenden Sie auf allen Geräten dieselbe Einstellung für Region und Geschwindigkeit.
4. Legen Sie einen eigenen Kanal mit Schlüssel für Ihre Gruppe an und teilen Sie ihn vorher über den Code auf dem Bildschirm.
5. Stellen Sie ein Gerät hoch und frei auf, etwa auf dem Dachboden am Fenster, mit Solarlader. Das vergrößert die Reichweite für alle.
6. Senden Sie wenig: In diesem Band darf ein Gerät höchstens 10 % der Zeit senden. Stellen Sie Positionen und Messwerte auf lange Abstände.
7. Laden Sie App und Anleitung vorher auf Ihr Handy. Die Verbindung funktioniert danach ohne Internet.

Testen Sie jeden Monat. Gibt es in Ihrer Umgebung zu wenige Geräte, funktioniert das Netz nicht.

Quelle: [Meshtastic: Introduction](https://meshtastic.org/docs/introduction/) · [Meshtastic: LoRa Configuration](https://meshtastic.org/docs/configuration/radio/lora/) · [Meshtastic: FAQs](https://meshtastic.org/docs/faq/)

## Funkamateur werden

Wer wirklich über größere Entfernungen senden will, legt eine Prüfung beim BIPT ab. Danach brauchen Sie ein Zeugnis und eine Genehmigung für Ihre Station. Ein örtlicher Funkclub hilft mit Kursen und Material. Funkamateuren zuhören dürfen Sie schon jetzt, mit einem Weltempfänger mit SSB. In einer Katastrophe hören Sie mit, halten aber die Notfrequenzen frei.

Quelle: [BIPT: Radioamateurs](https://www.bipt.be/consumers/radioamateurs) · [BIPT: Standpunt inzake scanners](https://belgiancycling.be/app/uploads/2022/05/Rchtlijnen_Scanners_BIPT_nl_fr.pdf)

## Checkliste

- [ ] Radio mit Batterien, Sender auf einem Aufkleber, Ersatzbatterien.
- [ ] Draht von 5 bis 10 m mit Klemme.
- [ ] Zwei oder mehr PMR446-Geräte mit CE-Zeichen, an echten Orten getestet.
- [ ] Blatt mit Kanal, Ersatzkanal, Hörzeiten, Rufnamen und Treffpunkt.
- [ ] Karte mit Stellen, an denen die Reichweite gut ist.
- [ ] Bleistift und Logbuch.
- [ ] Übung alle 3 Monate, mit ausgeschalteten Handys.

Quelle: [Preparecenter: Radio communication procedures](https://preparecenter.org/wp-content/uploads/2021/03/Session-07-Radios-handout.pdf) · [BIPT: Freie Funknutzung](https://www.bipt.be/gebruikers/radiofrequenties/privegebruik-hobby/vrij-radiogebruik) · [Nationales Krisenzentrum: Ein Plan für Ihr Zuhause](https://krisenzentrum.be/de/was-koennen-sie-tun/make-plan/ein-notfallplan-zu-hause)
