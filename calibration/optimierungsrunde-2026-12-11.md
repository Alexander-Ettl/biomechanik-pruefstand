# Prüfstand (Arduino) · Kalibrierstand vom 11. Dezember 2026

Arbeitsstand für die finale Prüfstandssoftware nach dem gemeinsamen Aufbau. Die Optimierungsrunde am provisorischen Aufbau ist abgeschlossen.

## Wägezelle

- 20-kg-Balken mit HX711, Verstärkung 128, ca. 10 Werte/s, DT an D6, SCK an D7. `COUNTS_PER_NEWTON = -10863.1f`, Mittelung über 16 Werte und Tara bei unbelasteter Zelle beziehungsweise schlaffem Band. Der aktuelle BenchRig-Sketch hat eine Kraftabschaltung bei 20 N.
- Einpunktabgleich am 10.12.2026 mit 2356 g (23,10 N). Die Masse hing am freien Ende in Messrichtung. Rohwert nach Tara: −250 986 Counts. Eine Kontrolle nach dem Boardwechsel verwendete dieselbe Masse.
- Im ruhigen Aufbau betrug das Rauschen des 16er-Mittels ca. 0,0014 N (1σ) beziehungsweise ±0,0042 N (3σ). Unter der Annahme ±2 g für die ungeprüfte Küchenwaage ergibt sich als Rechenwert ±(0,085 % · F + 0,0042 N), also etwa ±0,0085 N bei 5 N und ±0,024 N bei 23,1 N. Linearität, Hysterese und Kriechen wurden nicht bestimmt.
- [Details und Rohdaten](waegezelle.md)

## Motor und Weg

- A4988 mit 12 V im Vollschritt. Das Live-Auto-Tuning am 11.12.2026 übernahm **350 Pulse/s**, **15 000 Pulse/s²** und **100 Pulse/s Startfrequenz**. Der abschließende Arduino-Status bestätigt `f=350 a=15000 v0=100 ms=1 hold=0`. Das entspricht nominal 14 mm/s bei Fahrt. Der Treiber schaltet im Stand ab.
- Das Mikrofon nahm zuerst den Hintergrund auf. Die Software verglich Fahrfrequenzen und Rampen im Hin-und-zurück-Lauf, wiederholte die besten Kandidaten und bewertete den A-bewerteten Pegel mit einem Zuschlag für ausgeprägte Pfeiftöne. Oberhalb von 800 Pulse/s fuhr der Schlitten im Versuch kaum noch. Auto-Tuning und Sweep enden daher bei 800 Pulse/s. Die Pulszählung erfasst keine tatsächlich verlorenen Schritte.
- Messschieber: 384 Pulse ergaben 15,4 mm. Bei 200 Pulsen/Umdrehung entspricht das rund 8,02 mm/Umdrehung. Für die Software gilt der Nennwert **8 mm/Umdrehung**, also `MM_PER_PULSE = 0.04f` im Vollschritt. Der Messwert liegt 0,04 mm über dem mit dem Nennwert berechneten Weg von 15,36 mm. Aus einer Fahrt mit 0,1 mm Ableseschritt folgt keine allgemeine Wegtoleranz. Umkehrspiel und Wegwiederholbarkeit sind offen.
- `+` bewegt den Schlitten Richtung Motor und von der Wägezelle weg. So wird das Band gespannt.

## Beim endgültigen Aufbau

Die Werte als Ausgangspunkt für die finale Software übernehmen. Nach der Montage bei Bedarf mit mehreren Referenzmassen in Belastung und Entlastung nachmessen, Weg in beiden Richtungen prüfen und das Motor-Tuning bei verändertem Resonanzverhalten wiederholen.

## Verdrahtung für den Aufbau

[Editierbarer KiCad-Schaltplan](../docs/wiring/Pruefstand.kicad_sch) mit den verwendeten Modulanschlüssen. Die KiCad-ERC und der Anschlussabgleich der exportierten Netzliste wurden durchgeführt.

- Arduino D3 → STEP, D4 → DIR, D5 → EN am A4988. 5 V → VDD. RESET und SLEEP miteinander verbinden und an VDD legen. MS1, MS2 und MS3 an GND legen.
- USB-C-PD-Board auf gemessene 12 V. OUT+ führt über den zweistufigen An/Aus-Schalter S1 zu VMOT. Im Versuchsaufbau sitzt der **100-µF-Elko C1** parallel zu OUT+/OUT− vor S1. Für den finalen Aufbau den Elko als lokale Abblockung hinter S1 möglichst nah zwischen VMOT und Motor-GND platzieren, mit Pluspol an VMOT und passender Spannungsfestigkeit. Pololu empfiehlt hierfür mindestens 47 µF. OUT− hat eine eigene Rückleitung zu Motor-GND; Arduino, HX711 und A4988 teilen die Masse. [A4988-Anschlusshinweise](https://www.pololu.com/product/1182)
- StepperOnline 17HS24-0644S nach Projektbelegung: Schwarz → 2B, Grün → 2A, Blau → 1A, Rot → 1B. Spulenpaare am konkreten Motor prüfen.
- 20-kg-Wägezelle → HX711 nach Projektbelegung: Rot → E+, Schwarz → E−, Grün → A+, Weiß → A−. HX711 DT/DOUT → D6, SCK/CLK → D7, VCC → 5 V und GND → GND. B+ und B− bleiben frei. Aderfarben am vorhandenen Bauteil abgleichen.
