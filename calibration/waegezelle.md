# Kalibrierung Wägezelle (HX711, 20-kg-Balken)

Gemessen am 2026-12-10 mit `LoadCellCalibration` (Automatik `a 2356`) und `LoadCellTest`. Rohdaten liegen in diesem Ordner.

## Ergebnis

| Größe | Wert |
| --- | --- |
| Kalibriermasse | 2356 g (Schnur vernachlässigt) = 23,10 N |
| Rohwert nach Tara | −250 986 Counts |
| **Counts pro Gramm** | **−106,53** |
| **`COUNTS_PER_NEWTON`** | **−10 863,1** (negativ: Zug in Messrichtung); seit 2026-12-17 in `BandTest`/`BenchRig` **+10 863,1**, weil die Zelle im fertigen Prüfstand andersherum eingebaut ist (Betrag unverändert) |
| Nullpunkt nach Entlasten | −78 Counts = 0,7 g (liegt im Rauschen) |
| HX711 | Gain 128, ca. 10 Werte/s, DT D6, SCK D7, Bibliothek Tillaart 0.6.6 |
| Aufbau | Zelle an der Wand, Masse hängt senkrecht am freien Ende, Messachse = Zugrichtung, ohne Umlenkrolle |

## Rauschen (je 630 bzw. 460 Werte, ca. 10 Werte/s)

| Größe | unbelastet | belastet (2356 g) |
| --- | --- | --- |
| Mittelwert (Counts) | −71 345 | −322 283 |
| σ je Einzelwert (Counts) | 34,9 | 37,1 |
| σ je Einzelwert (g / N) | 0,33 / 0,0032 | 0,35 / 0,0034 |
| σ des 16er-Mittels (wie BenchRig), Counts | 14,9 | 15,6 |
| σ des 16er-Mittels in N | 0,0014 | 0,0014 |
| Min bis Max, Einzelwerte (Counts) | 188 | 213 |
| Drift erstes zu letztes Drittel (Counts) | 17,6 | 1,5 |

Kontrolle: Der belastete Mittelwert ergibt (−322 283 − (−71 345)) / −10 863,1 = 23,10 N, passend zu 2356 g × 9,80665 = 23,10 N.

Das Rauschen steigt unter Last kaum (etwa 6 %). Für BenchRig gelten die belasteten Werte. Die Aufnahme ist 60 s lang. Kriechen über Minuten und Pendeln eines Bandes sind damit nicht erfasst.

Praktische Auflösung: Kraftunterschiede unter etwa 0,005 N (3σ des 16er-Mittels) sind nicht von Rauschen zu trennen. Die „Spanne“ im Kalibrier-Sketch ist nur Max−Min weniger Werte und überschätzt das Rauschen.

## Toleranz (Stand 2026-12-10)

Wiederholgenauigkeit, nur aus dem Rauschen (belastet, 16er-Mittel wie BenchRig, σ = 0,0014 N):

| Konfidenz | ± Kraft | in % von 23,1 N | in % von 5 N | in % von 1 N |
| --- | --- | --- | --- | --- |
| 1σ (68 %) | 0,0014 N | 0,006 % | 0,03 % | 0,14 % |
| 3σ (99,7 %) | 0,0042 N | 0,018 % | 0,08 % | 0,42 % |

Für einen einzelnen Messwert ohne Mittelung: σ = 0,0034 N, 3σ = 0,010 N (0,044 % von 23,1 N).

Der Fehler ist absolut ungefähr konstant. Je kleiner die Kraft, desto größer der Prozentwert.

Kalibrierfaktor: Tara und Lastwert haben je ±15,6 Counts, daraus folgt etwa ±22 Counts auf 250 986, also ±0,009 % (1σ).

Dazu kommt die Unsicherheit der Masse. Gewogen wurde mit der **Amazon Basics Digital Kitchen Scale (B06X9NQ8GX, EK3211)**. Anleitung und Produktseiten nennen Bereich 5000 g, Anzeige in 1-g-Schritten (Rundung ±0,5 g) und eine Mindestlast von 2 g. **Eine Toleranz des Herstellers ist nirgends angegeben.** Die Waage ist nicht geprüft. Deshalb werden zwei Annahmen gerechnet:

| Annahme für die Masse (2356 g) | Fehler der Masse | Kalibrierfaktor gesamt |
| --- | --- | --- |
| ±1 g (optimistisch, Schätzung des Bedieners) | ±0,042 % | ±0,043 % |
| **±2 g (vorsichtig, als Referenz verwendet)** | ±0,085 % | **±0,085 %** |

Der Masse-Fehler wirkt als Verstärkungsfehler: Er wächst proportional mit der Kraft.

**Gesamtunsicherheit** einer Kraftmessung bei Kraft F (Worst-Case-Summe aus Kalibrierung und Rauschen 0,0042 N):

| Kraft F | ± absolut (±1 g) | ± absolut (±2 g, Referenz) | ± in % von F (±2 g) |
| --- | --- | --- | --- |
| 23,1 N | 0,014 N | 0,024 N | 0,10 % |
| 10 N | 0,0085 N | 0,013 N | 0,13 % |
| 5 N | 0,0064 N | 0,0085 N | 0,17 % |
| 1 N | 0,0046 N | 0,0051 N | 0,51 % |
| 0,1 N | 0,0042 N | 0,0043 N | 4,3 % |

Formel (±2 g): `± (0,085 % · F + 0,0042 N)`. Der Wert ist eine Obergrenze unter Annahme. Er wird belastbar, wenn die Masse gegen eine Referenz geprüft ist.

Genauigkeit der Zelle selbst (Linearität, Hysterese) ist darin **nicht** enthalten.

**Nicht belegt:** Linearität, Hysterese und Kriechen sind nicht gemessen, weil nur ein Punkt vorliegt. Das Datenblatt der Zelle (typisch 0,03 bis 0,05 % vom Endwert, also etwa ±0,06 bis 0,1 N bei 20 kg) ist nicht geprüft. Die Genauigkeit über den ganzen Bereich ist deshalb **nicht** durch diese Messung bewiesen. Belegt ist nur das Rauschen (±0,004 N bei 3σ) und, dass die Kalibrierung selbst auf ±0,043 % (±1 g) bis ±0,085 % (±2 g) genau ist, sofern die Waage das hält. Bei 23,1 N stimmt die Anzeige per Definition mit der Masse überein (Kalibrierpunkt, keine unabhängige Kontrolle).

## Kontrollmessung nach dem Umbau (2026-12-10)

Nach einem Kurzschluss am ersten Arduino (12 V auf der 5-V-Schiene, Mega defekt) wurde ein Elegoo Uno R3 (ATmega328P) angeschlossen. HX711 und Zelle blieben unverändert. Prüfstand von Hand gehalten (nicht an der Wand), 2356 g aufgehängt, `LoadCellTest`, je ca. 14 s:

| | Mittelwert (Counts) | σ |
| --- | --- | --- |
| mit 2356 g | −321 827 | 269 (von Hand gehalten) |
| ohne Last | −70 815 | 31 |
| Differenz | −251 012 | |

Mit −10 863,1 Counts/N: **23,107 N = 2356,2 g**, Abweichung +0,2 g (0,01 %, Messunsicherheit der Aufnahme etwa ±0,2 g). Der Faktor gilt also unverändert mit dem Uno und nach dem Unfall. Es ist dieselbe Masse wie bei der Kalibrierung: Das prüft nur, dass sich nichts verschoben hat, nicht die Linearität. Das Rauschen von Hand gehalten (σ 269 Counts) ist rund 7-mal größer als im ruhigen Aufbau (37 Counts).

## Grenzen

- Nur **ein** Messpunkt (23,1 N). Linearität, Kriechen und Hysterese sind nicht geprüft. Vor ernsten Messungen: weitere Massen (zum Beispiel 0,5 / 1 / 2 kg), Belasten und Entlasten, eine Kontrollmasse, die nicht in die Berechnung einging.
- Kalibriert ist der Bereich bis 23 N. Darüber ist nichts belegt, die Nennlast (196 N) ist keine Kalibrierung.
- Gilt für die Zelle bei Krafteinleitung am freien Ende in Messrichtung. Im Prüfstand die Zelle hochkant montieren und mit schlaffem Band tarieren (`z`).
- Neu kalibrieren, wenn Zelle, HX711, Verstärkung oder Versorgung wechseln.

## Dateien

- `waegezelle-2026-12-10-ablauf.txt`: Ausgabe des automatischen Ablaufs (Tara, Last, Entlasten).
- `waegezelle-2026-12-10-rauschen-unbelastet.txt`: Rohwerte unbelastet.
- `waegezelle-2026-12-10-rauschen-belastet.txt`: Rohwerte mit 2356 g.
