# Kalibrierung Wägezelle (HX711, 20-kg-Balken)

Gemessen am 2026-12-10 mit `LoadCellCalibration` (Automatik `a 2356`) und `LoadCellTest`. Rohdaten liegen in diesem Ordner.

## Ergebnis

| Größe | Wert |
| --- | --- |
| Kalibriermasse | 2356 g (Schnur vernachlässigt) = 23,10 N |
| Rohwert nach Tara | −250 986 Counts |
| **Counts pro Gramm** | **−106,53** |
| **`COUNTS_PER_NEWTON`** | **−10 863,1** (negativ: Zug in Messrichtung) |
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

Kalibrierfaktor: Tara und Lastwert haben je ±15,6 Counts, daraus folgt etwa ±22 Counts auf 250 986, also ±0,009 % (1σ). Dazu kommt die Unsicherheit der Masse. Wie genau die 2356 g gewogen wurden, ist hier nicht dokumentiert. Bei ±1 g (Küchenwaage) wären es ±0,04 %.

**Nicht belegt:** Linearität, Hysterese und Kriechen sind nicht gemessen, weil nur ein Punkt vorliegt. Das Datenblatt der Zelle (typisch 0,03 bis 0,05 % vom Endwert, also etwa ±0,06 bis 0,1 N bei 20 kg) ist nicht geprüft. Die Genauigkeit über den ganzen Bereich ist deshalb **nicht** durch diese Messung bewiesen. Belegt ist nur: Bei 23,1 N stimmt die Anzeige mit der Masse überein (Kalibrierpunkt, daher keine unabhängige Kontrolle), und das Rauschen liegt bei ±0,004 N (3σ).

## Grenzen

- Nur **ein** Messpunkt (23,1 N). Linearität, Kriechen und Hysterese sind nicht geprüft. Vor ernsten Messungen: weitere Massen (zum Beispiel 0,5 / 1 / 2 kg), Belasten und Entlasten, eine Kontrollmasse, die nicht in die Berechnung einging.
- Kalibriert ist der Bereich bis 23 N. Darüber ist nichts belegt, die Nennlast (196 N) ist keine Kalibrierung.
- Gilt für die Zelle bei Krafteinleitung am freien Ende in Messrichtung. Im Prüfstand die Zelle hochkant montieren und mit schlaffem Band tarieren (`z`).
- Neu kalibrieren, wenn Zelle, HX711, Verstärkung oder Versorgung wechseln.

## Dateien

- `waegezelle-2026-12-10-ablauf.txt`: Ausgabe des automatischen Ablaufs (Tara, Last, Entlasten).
- `waegezelle-2026-12-10-rauschen-unbelastet.txt`: Rohwerte unbelastet.
- `waegezelle-2026-12-10-rauschen-belastet.txt`: Rohwerte mit 2356 g.
