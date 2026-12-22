# Ausfälle der Motortreiber (A4988), Stand 22.12.2026

Am 22.12.2026 ist ein weiterer A4988 ausgefallen. Von sechs Treibern (der erste und fünf nachgekaufte) sind fast alle defekt. Laut Team fiel jeder defekte Treiber durch dieselbe erhöhte Leerlaufleistung auf. **Die Ursache ist nicht geklärt.** Die Hypothesen unten sind nach Plausibilität sortiert und nicht bewiesen.

## Beobachtungen

| Thema | Beobachtung | Quelle |
| --- | --- | --- |
| Leerlauf intakt | etwa 0,02 bis 0,05 W | Team, Anzeige des USB-C-PD-Moduls |
| Leerlauf intakt, Einzelwert | 12,092 V, 0,0015 A, 0,0181 W | Foto vom 22.12.2026, 16:54 Uhr |
| Leerlauf defekt | etwa 0,76 W, bei jedem defekten Treiber | Team |
| Letzter Ausfall | Das 12-V-Kabel hatte sich gelöst. Es könnte einen anderen Pin oder den Kühlkörper berührt haben | Team, Vermutung |
| Andere Ausfälle | Ein gelöstes 12-V-Kabel ist dort nicht bekannt | Team |

Die Obergrenze 0,05 W wurde im Diktat als „9,05 W“ erfasst und hier sinngemäß korrigiert.

### Dokumentierte Ausfälle

| Datum | Was bekannt ist |
| --- | --- |
| bis 10.12.2026 | 12 V lagen versehentlich auf der 5-V-Schiene. Der erste Arduino Mega war danach defekt ([Kalibrierprotokoll](../calibration/waegezelle.md)). Der erste Treiber wurde in der Folge ersetzt |
| 17.12.2026 | Schrittpulse wurden ausgegeben, der Motor drehte nicht. Mit neuem Treiber lief er wieder ([Protokoll](2026-12-17_aufbau-protokoll.md)) |
| 22.12.2026, mittags | Treiber erneut beschädigt, Auslöser unbekannt |
| 22.12.2026, später | Ausfall nach gelöstem 12-V-Kabel, Uhrzeit nicht notiert |

Weitere Ausfälle sind nicht einzeln protokolliert.

## Was die 0,76 W bedeuten

Das [Datenblatt des A4988](https://www.allegromicro.com/-/media/files/datasheets/a4988-datasheet.pdf) nennt bei abgeschalteten Ausgängen höchstens 2 mA Strom aus der Motorversorgung. Bei 12 V sind das 0,024 W. Der gemessene Normalwert passt dazu.

0,76 W entsprechen rund 63 mA, also etwa dem 30-Fachen dieser Grenze. Das spricht für einen **bleibenden Schaden auf der 12-V-Seite des Chips**. Welcher Teil betroffen ist, zeigt der Wert nicht.

**Schnelltest nach jedem Einschalten**, Motor steht und Treiber ist freigegeben (EN high):

- bis etwa 0,05 W: unauffällig
- deutlich darüber, um 0,76 W: Motorversorgung ausschalten, Treiber tauschen

Hält der Treiber den Schlitten, sind mehrere Watt normal. Dann ist der Test nicht aussagekräftig.

## Hypothesen

### 1. Spannungsspitze an VMOT durch Unterbrechung der 12-V-Leitung (am plausibelsten)

Der A4988 verträgt an VMOT höchstens 35 V. Es gibt zwei Wege zu höheren Spannungen:

- **Beim Verbinden:** Leitungsinduktivität und Keramikkondensatoren auf der Platine schwingen. [Pololu hat bei 12 V, 10 µF Keramik und 36 Zoll Leitung fast 40 V gemessen](https://www.pololu.com/docs/0J16/all).
- **Beim Trennen unter Strom:** Der Motor gibt seine gespeicherte Energie an VMOT zurück. Mit [35 mH](https://www.omc-stepperonline.com/hybrid-stepper-motor/nema-17-bipolar-18deg-60ncm-85ozin-064a-10v-42x42x60mm-4-wires-17hs24-0644s.html) und 0,6 A sind das rund 6,3 mJ. Rechnerische Obergrenze ohne Verluste: etwa 16 V mit 100 µF am Treiber, 38 V mit 10 µF, 53 V mit 4,7 µF. Die Kapazität auf unseren Platinen ist nicht bekannt.

**Bezug zum Aufbau:** Bis zum 22.12.2026 mittags saß der 100-µF-Elko laut Schaltplan vor dem Schalter S1. Auf dem Foto von 16:54 Uhr sitzt er dahinter, aber beim PD-Modul. Zwischen Elko und Treiber liegen eine Dupont-Verbindung und das Steckbrett. Löst sich dort ein Kontakt, ist der Treiber vom Elko getrennt. Ein Wackelkontakt kann beide Vorgänge mehrfach auslösen, ohne dass jemand es bemerkt. Das könnte auch die Ausfälle ohne sichtbar gelöstes Kabel erklären.

### 2. 12 V auf einem Nachbarpin (für den letzten Ausfall plausibel)

Logikeingänge und VDD vertragen höchstens 5,5 V. Eine kurze Berührung mit 12 V kann den Chip zerstören und über die 5-V-Schiene auch Arduino und HX711 treffen. Eine Berührung des Kühlkörpers allein ist vermutlich weniger kritisch, solange er keine Pins oder Bauteile überbrückt. Der eingebaute Kurzschlussschutz ist für Motorleitungen untereinander und gegen Masse beschrieben, nicht für 12 V auf Logikpins.

### 3. Unterbrochene Motorleitung im Betrieb (plausibel)

[Pololu warnt](https://www.pololu.com/product/1182), dass An- oder Abstecken des Motors unter Spannung den Treiber zerstören kann. Die Motorleitung ist mit Dupont-Steckern verlängert. Während eines Versuchs ist der Motor durchgehend bestromt, ein Wackelkontakt träfe ihn also immer unter Strom.

### 4. Falsche Stromgrenze (prüfen)

Früher wurden 0,48 V Vref bei Messwiderständen R100 eingestellt, das ergibt 0,6 A. Mit R068 wären es 0,88 A, mit R050 1,2 A. Der Motor ist für 0,6 A ausgelegt. Eine Übertemperaturabschaltung ist vorhanden, deshalb erklärt das allein die Ausfälle eher nicht.

### 5. Fehlerhafte Charge (offen)

Die nachgekauften Module könnten aus derselben Charge stammen oder schlechte Nachbauten sein. Prüfbar mit einem Treiber aus anderer Quelle bei sonst gleichem Aufbau.

## Maßnahmen vor dem nächsten Versuch

Alles stromlos umbauen: 12 V aus, USB ab.

1. 100-µF-Elko (mindestens 35 V) **direkt an VMOT und Motor-GND des Treibers** setzen, ohne Stecker dazwischen. Polung beachten.
2. 12-V-Leitung löten oder verschrauben, isolieren und zugentlasten. Keine Dupont-Verbindung.
3. Motorstecker gegen Herausrutschen sichern.
4. Zum normalen Abschalten zuerst entspannen und **Treiber aus** drücken, erst danach S1 öffnen. **Im Notfall immer sofort S1.**
5. Aufdruck der Messwiderstände ablesen und Vref für 0,6 A einstellen: 0,24 V (R050), 0,33 V (R068), 0,48 V (R100).
6. Optional eine TVS-Diode (z. B. P6KE18A) zwischen VMOT und GND, Kathode an VMOT.

## So lässt sich die Ursache eingrenzen

- **Defekte Treiber aufheben und nummerieren.** Ausgebaut VMOT, VDD und die vier Motorausgänge jeweils gegen GND messen und mit einem intakten Treiber vergleichen. Auffälliges VDD oder ein auffälliger Logikpin spricht eher für Hypothese 2, auffälliges VMOT oder ein Motorausgang eher für 1 oder 3.
- **Bei jedem Ausfall notieren:** Uhrzeit, letzte Handlung (Einschalten, Fahrt, Halten, Abschalten), Leerlaufleistung davor und danach, lose Kabel.
- **Treiber mit Einbaudatum führen**, damit die Zahl der Ausfälle belegt ist.
