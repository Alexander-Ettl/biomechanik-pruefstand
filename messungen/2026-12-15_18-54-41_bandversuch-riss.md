# Rissversuch & Funktionsnachweis Riss- und Knick-Erkennung (2026-12-15, 18:54)

Absichtlich bis zum Riss gefahrenes überdehntes Gummiband (Arduino Mega 2560, `BandTest`, `3,0 mm/s`, Auto-Knick `0,6 mm/s`, HX711-Verzögerungsausgleich `τ = 0,190 s`).

![Rissversuch](2026-12-15_18-54-41_bandversuch-riss.png)

## Ablauf in den letzten Messpunkten

| Zeit (s) | Weg korr. (mm) | Kraft relativ zur Tara (N) | Tempo (mm/s) | Ereignis |
| ---: | ---: | ---: | ---: | --- |
| 5,468 | 15,62 | +29,12 | 3,00 | Höchstkraft (real ~47,5 N inkl. ~18,4 N Start-Vorspannung) |
| 5,563 | 15,90 | +28,94 | 3,00 | Einsetzen des Risses |
| 5,659 | 16,19 | +15,43 | 3,00 → **0,60** | **Auto-Knick-Erkennung** bremst auf 0,6 mm/s ab |
| 5,756 | 16,49 | −12,25 | 0,60 → **0** | **Riss-Erkennung** stoppt Motor und Ablauf sofort (`STOP Riss erkannt pos=6734`) |

## Wichtige Bestätigung zur Wägezelle

Nach dem Riss (komplett lastfrei) fiel die Anzeige auf `−18,41 N` zurück, was exakt der beim Start wegtarierten Vorspannung entspricht (`raw ≈ −268 685` am Start → zurück auf unbelasteten Leerlaufwert `raw ≈ −68 700` bis `−71 000`). Die Wägezelle hat den 80-N-Versuch und den Riss **ohne Nullpunktverschiebung oder Beschädigung** überstanden.

## Dateien

- Rohdaten: [`2026-12-15_18-54-41_bandversuch.csv`](2026-12-15_18-54-41_bandversuch.csv)
- Excel-Fassung: [`2026-12-15_18-54-41_bandversuch_excel.csv`](2026-12-15_18-54-41_bandversuch_excel.csv)
- Screenshot: [`2026-12-15_18-54-41_bandversuch-riss.png`](2026-12-15_18-54-41_bandversuch-riss.png)
