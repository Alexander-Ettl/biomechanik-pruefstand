# Motor-Tuning mit 1/16-Mikroschritt (2026-12-15)

MS1, MS2 und MS3 am A4988 liegen seit 2026-12-15 fest an VDD: 1/16-Mikroschritt, 3200 Pulse pro Umdrehung, 0,0025 mm/Puls (8-mm-Spindel). Auto-Tuning mit `MotorTune` und `docs/Motor-Tuning.html`, Mikrofon etwa 20 cm vom Motor, Band ausgehängt.

![Ergebnis Auto-Tuning](motortuning-2026-12-15-mikroschritt16.png)

## Ergebnis

| | Wert |
| --- | --- |
| Suchbereich | 200 bis 1200 Pulse/s (0,5 bis 3 mm/s), Beschleunigungen 5000 bis 80 000 Pulse/s² |
| **Bestwert** | **1200 Pulse/s (3,0 mm/s) bei 80 000 Pulse/s²**, Wertung 27,5 (26,3 dB(A) über Hintergrund, 1,2 dB Tonzuschlag, Pfeifton bei 375 Hz) |
| Gut und langsam | 240 Pulse/s (0,6 mm/s), Wertung 30,4 bis 31,0 bei allen Beschleunigungen |
| Laut (Resonanz) | 200 und 300 bis 440 Pulse/s, Wertung 34 bis 37 |
| Stand, Treiber aktiv | 28,3 dB(A) über Hintergrund |

Die Wertungen sind relativ und nur untereinander vergleichbar. Im Bandversuch hält der Treiber den Schlitten während des ganzen Versuchs. Das Stand-Fiepen (28,3 dB(A)) ist deshalb etwa so laut wie die leiseste Fahrt.

## Übernommen in BandTest

Beschleunigung 80 000 Pulse/s² als Standard in der Firmware, Tempo 3,0 mm/s als Vorgabe der Seite `docs/Bandversuch.html`. Das Tempo wird bei jedem Versuch von der Seite gesendet und lässt sich ohne neuen Upload ändern. Zwischen 0,7 und 1,1 mm/s (280 bis 440 Pulse/s) liegt der laute Bereich.
