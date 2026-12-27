---
titel: "Solarmodule und Batterien"
module: energie
volgorde: 2
kort: "Warum gewöhnliche Solaranlagen bei Stromausfall stillstehen, wie Sie ein kleines tragbares Set aufbauen, Reihen- und Parallelschaltung, Kabelquerschnitt und Sicherung, sicherer Umgang mit Blei und Lithium, ein Heimspeicher mit Notstrom und das Auto als Stromquelle."
status: concept
datum: "2026-12-26"
vertaling: machine
origineel_datum: "2026-12-26"
bronnen:
  - naam: "Nationales Krisenzentrum: Störung der Stromversorgung"
    url: "https://krisenzentrum.be/de/risiken-belgien/maatschappelijke-risicos/ausfall-der-elektrizitaetsversorgung"
  - naam: "Victron Energy: Wiring Unlimited, DC wiring"
    url: "https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/dc-wiring.html"
  - naam: "U.S. Department of Energy: The Road to Resilience with Rooftop Solar"
    url: "https://www.energy.gov/cmei/systems/articles/road-resilience-rooftop-solar"
  - naam: "U.S. Department of Energy: Solar and Resilience Basics"
    url: "https://www.energy.gov/cmei/systems/solar-and-resilience-basics"
  - naam: "Vlaanderen.be: Thuisbatterij"
    url: "https://www.vlaanderen.be/bouwen-wonen-en-energie/groene-energie/zonnepanelen/thuisbatterij"
  - naam: "Vlaanderen.be: Stekkerzonnepanelen en stekkerbatterijen"
    url: "https://www.vlaanderen.be/bouwen-wonen-en-energie/groene-energie/zonnepanelen/stekkerzonnepanelen-en-stekkerbatterijen-in-vlaanderen"
  - naam: "Solease: Welke maanden meeste opbrengst zonnepanelen"
    url: "https://www.solease.nl/veelgestelde-vragen/welke-maanden-meeste-opbrengst-zonnepanelen/"
  - naam: "Victron Energy: Wiring Unlimited, Battery bank wiring"
    url: "https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/battery-bank-wiring.html"
  - naam: "Parked in Paradise: Camper van electrical wiring"
    url: "https://www.parkedinparadise.com/wiring/"
  - naam: "HSE: Using electric storage batteries safely"
    url: "https://www.hse.gov.uk/PUBNS/indg139.pdf"
  - naam: "Practical Sailor: LFP Battery Temperature Limits"
    url: "https://www.practical-sailor.com/systems-propulsion/electrical/lfp-battery-temperature-limits/"
  - naam: "NIPV: Thuisbatterijen en brandveiligheid"
    url: "https://nipv.nl/wp-content/uploads/2025/02/20241210-NIPV-Thuisbatterijen-en-brandveiligheid.pdf"
  - naam: "Vlaanderen.be: Uw elektrische wagen als thuisbatterij"
    url: "https://www.vlaanderen.be/mobiliteit-en-openbare-werken/auto-en-motor/milieuvriendelijke-voertuigen/een-elektrische-wagen-laden/uw-elektrische-wagen-als-thuisbatterij"
  - naam: "CPSC: Portable Generator Hazards"
    url: "https://www.cpsc.gov/s3fs-public/5123_SafetyAlert_PortableGenerators_102021_0.pdf"
---

Für Licht, Telefon und Radio reicht eine Powerbank mit einem kleinen Solarpanel. Siehe [Licht und Energie](/de/app/gids/licht-en-energie/). Dieser Leitfaden ist für alle, die einen Schritt weiter wollen: ein Set mit größerer Batterie oder Notstrom aus vorhandenen Modulen.

Quelle: [Nationales Krisenzentrum: Störung der Stromversorgung](https://krisenzentrum.be/de/risiken-belgien/maatschappelijke-risicos/ausfall-der-elektrizitaetsversorgung) · [Victron Energy: Wiring Unlimited, DC wiring](https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/dc-wiring.html)

## Warum Ihre Module bei Stromausfall stillstehen

Ein gewöhnlicher Wechselrichter folgt dem Netz. Fällt das Netz weg, schaltet er ab. Das muss so sein: Sonst käme Ihr Strom auf die Kabel in der Straße, an denen vielleicht jemand arbeitet. Auch Steckersolargeräte stehen dann still.

Strom vom Dach bekommen Sie bei einem Ausfall nur, wenn sich die Anlage vom Netz trennen und selbst ein eigenes Netz bilden kann. Dafür brauchen Sie:

1. einen Heimspeicher;
2. einen Wechselrichter, der Notstrom liefern kann (fragen Sie nach Notstrom, Back-up oder Inselbetrieb);
3. eine automatische Trennung vom Netz;
4. einen Installateur, der das einbaut, und eine Abnahme.

**Fragen Sie Ihren Installateur**

- Funktioniert das ganze Haus oder nur eine Steckdose oder ein Stromkreis?
- Wie viel Watt darf gleichzeitig laufen?
- Laden die Module den Speicher auch während eines Ausfalls?
- Startet das System wieder, wenn der Speicher ganz leer war?
- Wie schalte ich es sicher aus?

Testen Sie es einmal im Jahr: Schalten Sie den Hauptschalter aus und sehen Sie, was weiter funktioniert.

Quelle: [U.S. Department of Energy: The Road to Resilience with Rooftop Solar](https://www.energy.gov/cmei/systems/articles/road-resilience-rooftop-solar) · [U.S. Department of Energy: Solar and Resilience Basics](https://www.energy.gov/cmei/systems/solar-and-resilience-basics) · [Vlaanderen.be: Thuisbatterij](https://www.vlaanderen.be/bouwen-wonen-en-energie/groene-energie/zonnepanelen/thuisbatterij) · [Vlaanderen.be: Stekkerzonnepanelen en stekkerbatterijen](https://www.vlaanderen.be/bouwen-wonen-en-energie/groene-energie/zonnepanelen/stekkerzonnepanelen-en-stekkerbatterijen-in-vlaanderen)

## Rechnen Sie zuerst aus, was Sie brauchen

Watt × Stunden = Wattstunden (Wh). Volt × Amperestunden (Ah) = ebenfalls Wattstunden.

| Gerät | Leistung | Nutzung pro Tag | Energie |
| --- | --- | --- | --- |
| Handy laden | | 1 Mal | 15 Wh |
| LED-Lampe | 5 W | 5 Stunden | 25 Wh |
| Radio | 2 W | 5 Stunden | 10 Wh |
| Router | 10 W | 24 Stunden | 240 Wh |
| Laptop | 40 W | 3 Stunden | 120 Wh |
| Kleine Kühlbox mit 12 V | 45 W | 8 Stunden Laufzeit | 360 Wh |

Eine Batterie mit 12 V und 100 Ah enthält 1.200 Wh. Von einer Bleibatterie nutzen Sie am besten nur die Hälfte: 600 Wh. Von einer Lithiumbatterie (LFP) können Sie den größten Teil nutzen.

**Sommer und Winter.** Ein Modul mit 100 W, das an einem Sommertag 400 Wh liefert, schafft an einem dunklen Wintertag manchmal weniger als 50 Wh. Der Dezember liefert etwa 2 % eines Jahres, der Juni etwa 13 %. Das gilt für fest montierte Dachmodule. Ein loses Modul, das Sie im Winter steil nach Süden aufstellen, erreicht im Dezember fast den doppelten Anteil. Rechnen Sie im Winter also mit der Batterie und laden Sie sie vorher voll.

Alles, was heizt (Wasserkocher, Kochplatte, elektrischer Heizer), ist zu schwer für ein kleines Set.

Quelle: [Solease: Welke maanden meeste opbrengst zonnepanelen](https://www.solease.nl/veelgestelde-vragen/welke-maanden-meeste-opbrengst-zonnepanelen/) · [Victron Energy: Wiring Unlimited, Battery bank wiring](https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/battery-bank-wiring.html) · [Victron Energy: Wiring Unlimited, DC wiring](https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/dc-wiring.html)

## Ein tragbares Set aufbauen

**Beste Wahl ohne Erfahrung:** eine fertige tragbare Powerstation mit passendem Modul. Alles steckt in einem Gehäuse mit Schutz. Achten Sie auf die Wh, die Leistung der Steckdose und darauf, ob sie während des Ladens Strom abgeben kann.

**Selbst bauen mit 12 V** geht mit fünf Teilen: Modul, Laderegler, Batterie, Sicherungen und Verbraucher. Ein kleiner Wechselrichter auf 230 V ist ein sechstes Teil, nur wenn es wirklich sein muss.

<svg viewBox="0 0 360 130" role="img" aria-label="Schema: vom Modul zum Laderegler, zur Sicherung, zur Batterie, und von der Batterie über eine Sicherung zu den Geräten" style="max-width:32rem;width:100%;height:auto" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="15" width="70" height="40"/><rect x="110" y="15" width="80" height="40"/><rect x="265" y="15" width="85" height="40"/><rect x="215" y="28" width="25" height="14"/><rect x="295" y="68" width="25" height="14"/><rect x="265" y="95" width="85" height="28"/><path d="M75 35H110 M190 35H215 M240 35H265 M307 55V68 M307 82V95"/><g fill="currentColor" stroke="none" font-size="11" text-anchor="middle"><text x="40" y="39">Modul</text><text x="150" y="39">Laderegler</text><text x="307" y="39">Batterie</text><text x="307" y="113">Geräte</text><text x="227" y="60">Sicherung</text><text x="265" y="79">Sicherung</text></g></svg>

**In dieser Reihenfolge anschließen**

1. Legen Sie alles bereit, ohne eingesetzte Sicherungen. Legen Sie Ringe und Uhr ab.
2. Verbinden Sie die Batterie mit dem Laderegler, Plus auf Plus und Minus auf Minus, mit einer Sicherung im Pluskabel nahe der Batterie.
3. Setzen Sie die Sicherung ein. Der Regler muss angehen und die richtige Spannung zeigen.
4. Stellen Sie am Regler den Batterietyp ein.
5. Verbinden Sie das Modul zuletzt. Decken Sie es beim Anschließen mit einem Tuch ab.
6. Verbinden Sie die Geräte, jedes mit eigener Sicherung.

**Trennen** Sie in umgekehrter Reihenfolge: zuerst das Modul, dann die Geräte, dann die Batterie. Ein Regler mit angeschlossenem Modul, aber ohne Batterie kann kaputtgehen.

Stellen Sie das Modul in die Sonne, ohne Schatten, schräg nach Süden. Schon ein kleiner Schatten kostet viel. Sichern Sie es gegen Wind.

Quelle: [Parked in Paradise: Camper van electrical wiring](https://www.parkedinparadise.com/wiring/) · [Victron Energy: Wiring Unlimited, DC wiring](https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/dc-wiring.html) · [HSE: Using electric storage batteries safely](https://www.hse.gov.uk/PUBNS/indg139.pdf)

## Reihe und Parallel

| Schaltung | Wie | Was sich ändert | Beispiel mit 2 Batterien von 12 V, 100 Ah |
| --- | --- | --- | --- |
| Reihe | Plus der einen an Minus der anderen | Spannung addiert sich | 24 V, 100 Ah |
| Parallel | Plus an Plus, Minus an Minus | Kapazität addiert sich | 12 V, 200 Ah |

- Verbinden Sie nur Batterien desselben Typs, derselben Größe und desselben Alters, die gleich voll geladen sind.
- Nehmen Sie bei Parallelschaltung das Plus der ersten und das Minus der letzten Batterie, damit beide gleich viel arbeiten.
- Für Module gilt dasselbe. In Reihe steigt die Spannung: Bleiben Sie unter dem Maximum des Reglers, auch bei Frost, denn dann liefert ein Modul mehr Spannung.
- Mehrere Module in Reihe können eine gefährliche Gleichspannung ergeben. Bleiben Sie bei einem eigenen Set unter 60 V und ziehen Sie nie einen Stecker, während Strom fließt.
- Eine Lithiumbatterie darf nur in Reihe, wenn der Hersteller es erlaubt.

Quelle: [Victron Energy: Wiring Unlimited, Battery bank wiring](https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/battery-bank-wiring.html) · [Victron Energy: Wiring Unlimited, DC wiring](https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/dc-wiring.html)

## Kabelquerschnitt und Sicherung

Bei 12 V fließt schnell viel Strom: Watt geteilt durch Volt ist Ampere. Ein Gerät mit 120 W zieht 10 A. Zu dünne Kabel werden heiß und verursachen Brände.

**Faustregel** bis 5 m Kabel, hin und zurück zusammen: Ampere geteilt durch 3 ist der Querschnitt in mm². Runden Sie auf.

| Strom | Kabel | Sicherung |
| --- | --- | --- |
| 10 A | 4 mm² | 15 A |
| 20 A | 10 mm² | 25 A |
| 30 A | 10 mm² | 40 A |
| 60 A | 25 mm² | 80 A |
| 100 A | 35 mm² | 125 A |

- Die Sicherung schützt das Kabel. Nehmen Sie nie einen höheren Wert, als das Kabel verträgt, und ersetzen Sie eine Sicherung nie durch Draht oder Folie.
- Setzen Sie sie in das Pluskabel, so nah wie möglich an der Batterie.
- Verwenden Sie flexibles Kupferkabel mit gepressten Kabelschuhen. Lose Schrauben und verdrillte Drähte werden warm.
- Fühlen Sie nach einer Viertelstunde Betrieb an Kabeln und Steckern. Sind sie heiß, schalten Sie ab.

Quelle: [Victron Energy: Wiring Unlimited, DC wiring](https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/dc-wiring.html) · [Parked in Paradise: Camper van electrical wiring](https://www.parkedinparadise.com/wiring/)

## Bleibatterie und Lithiumbatterie

| | Blei (Auto, AGM, Gel) | Lithium (LFP) |
| --- | --- | --- |
| Vorteil | billig, überall zu finden | leicht, viel nutzbare Energie, hält lange |
| Nachteil | schwer, zur Hälfte nutzbar | teurer, braucht Schutzelektronik |
| Gefahr | Wasserstoffgas beim Laden, ätzende Säure, heftiger Kurzschluss | Brand mit giftigem Rauch bei Schaden oder falschem Laden |
| Frost | voll lagern, eine leere gefriert | nicht unter 0 °C laden |
| Lagern | immer voll, alle 3 Monate nachladen | halb voll, trocken und frostfrei |

**Blei sicher laden:** in einem Raum mit frischer Luft, ohne Feuer, Funken oder Zigarette. Tragen Sie Schutzbrille und Handschuhe. Legen Sie kein Werkzeug auf die Batterie: Ein Schlüssel über beiden Polen schmilzt und spritzt. Säure in den Augen oder auf der Haut: Spülen Sie sofort lange mit Wasser und lassen Sie einen Arzt schauen. Halten Sie die Batterie aufrecht.

**Lithium sicher laden:** nur mit einem Ladegerät oder Regler für diesen Typ und mit eingebautem Schutzsystem (BMS). Öffnen Sie das Gehäuse nicht und bauen Sie kein Paket aus losen oder alten Zellen. Was Sie bei Rauch oder Aufblähen tun, lesen Sie in [Brände verhüten und löschen](/de/app/gids/brandpreventie-en-blussen/).

Quelle: [HSE: Using electric storage batteries safely](https://www.hse.gov.uk/PUBNS/indg139.pdf) · [Practical Sailor: LFP Battery Temperature Limits](https://www.practical-sailor.com/systems-propulsion/electrical/lfp-battery-temperature-limits/) · [NIPV: Thuisbatterijen en brandveiligheid](https://nipv.nl/wp-content/uploads/2025/02/20241210-NIPV-Thuisbatterijen-en-brandveiligheid.pdf) · [Victron Energy: Wiring Unlimited, Battery bank wiring](https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/battery-bank-wiring.html)

## Das Auto als Stromquelle

- **Zigarettenanzünder:** gut für Handys, ein Radio und kleine Ladegeräte. Der maximale Strom steht in der Anleitung und auf der Sicherung.
- **Kleiner Wechselrichter von 12 auf 230 V:** bis etwa 150 W über den Zigarettenanzünder. Einen stärkeren schließen Sie direkt an die Batterie an, mit Sicherung.
- **Lassen Sie die Starterbatterie nicht leerlaufen.** Laden Sie lieber, während Sie ohnehin fahren, und hören Sie auf, wenn die Batterie halb leer ist. Lassen Sie den Motor doch kurz laufen, tun Sie das nur im Freien, nie in einer Garage: Abgase töten.
- **Elektroauto mit Steckdose (V2L):** eine der besten Notquellen, oft ausreichend für einen Kühlschrank, Licht und Ladegeräte über Tage. Verbinden Sie Geräte direkt oder mit einem Verlängerungskabel mit dem Auto. Behalten Sie genug übrig, um wegfahren zu können.

Eine Verbindung zwischen dem Auto und der festen Installation Ihres Hauses ist verboten.

Quelle: [Vlaanderen.be: Uw elektrische wagen als thuisbatterij](https://www.vlaanderen.be/mobiliteit-en-openbare-werken/auto-en-motor/milieuvriendelijke-voertuigen/een-elektrische-wagen-laden/uw-elektrische-wagen-als-thuisbatterij) · [CPSC: Portable Generator Hazards](https://www.cpsc.gov/s3fs-public/5123_SafetyAlert_PortableGenerators_102021_0.pdf) · [HSE: Using electric storage batteries safely](https://www.hse.gov.uk/PUBNS/indg139.pdf)

## Nie Strom in das Hausnetz einspeisen

Stecken Sie nie einen Generator, Wechselrichter, eine Batterie oder ein Auto mit einem Stecker in eine Steckdose des Hauses, um so das Haus zu versorgen.

- Der Strom fließt bis in die Straße und kann einen Techniker oder Nachbarn töten.
- Der Schutz in Ihrem Sicherungskasten funktioniert dann nicht mehr richtig.
- Kommt der Netzstrom zurück, kann Ihre Quelle explodieren oder in Brand geraten.

**Beste Wahl:** ein Umschalter, den ein Elektriker einbaut und abnehmen lässt. **Gute Wahl ohne Umbau:** Schließen Sie Geräte direkt an die Quelle an, mit einem vollständig abgerollten Verlängerungskabel.

Steckersolargeräte und Steckerspeicher sind in Flandern erlaubt, wenn sie auf der Liste der geprüften Geräte stehen. Stecken Sie sie direkt in eine feste Steckdose, ohne Verlängerungskabel oder Mehrfachsteckdose. Bei einem Stromausfall liefern sie nichts, es sei denn, das Gerät hat eine eigene Notstromsteckdose.

Quelle: [CPSC: Portable Generator Hazards](https://www.cpsc.gov/s3fs-public/5123_SafetyAlert_PortableGenerators_102021_0.pdf) · [Vlaanderen.be: Stekkerzonnepanelen en stekkerbatterijen](https://www.vlaanderen.be/bouwen-wonen-en-energie/groene-energie/zonnepanelen/stekkerzonnepanelen-en-stekkerbatterijen-in-vlaanderen) · [Vlaanderen.be: Uw elektrische wagen als thuisbatterij](https://www.vlaanderen.be/mobiliteit-en-openbare-werken/auto-en-motor/milieuvriendelijke-voertuigen/een-elektrische-wagen-laden/uw-elektrische-wagen-als-thuisbatterij)

## Checkliste

- [ ] Verbrauch in Wh pro Tag auf Papier.
- [ ] Beim Installateur gefragt, was bei einem Ausfall weiter funktioniert, und getestet.
- [ ] Batterie, Regler, Modul, Kabel und Sicherungen, die zusammenpassen.
- [ ] Ersatzsicherungen jedes Werts.
- [ ] Ladeplatz mit Luft und Rauchmelder, nicht auf dem Fluchtweg.
- [ ] Batterie alle 3 Monate geprüft.
- [ ] Abschaltreihenfolge neben der Anlage.

Quelle: [Victron Energy: Wiring Unlimited, DC wiring](https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/dc-wiring.html) · [HSE: Using electric storage batteries safely](https://www.hse.gov.uk/PUBNS/indg139.pdf) · [U.S. Department of Energy: The Road to Resilience with Rooftop Solar](https://www.energy.gov/cmei/systems/articles/road-resilience-rooftop-solar)
