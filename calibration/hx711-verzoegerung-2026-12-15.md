# HX711-Verzögerung τ (2026-12-15)

Gemessen am echten Prüfstand (Arduino Mega 2560, `BandTest`, 1/16-Mikroschritt, HX711 bei ca. 10 Werten/s) über die automatische Routine im Reiter **Verzögerung** von `docs/Bandversuch.html`. Der Wert liegt maschinenlesbar in [`hx711-verzoegerung.json`](hx711-verzoegerung.json) und wird beim Start von `node scripts/arduino.mjs measure` automatisch geladen.

![HX711-Verzögerungsmessung](hx711-verzoegerung-2026-12-15.png)

## Ergebnis

Es wurden am 2026-12-15 zwei unabhängige Durchläufe mit je 16 Sprüngen gemessen; beide bestätigen `τ ≈ 189–190 ms`:

| Messung | Median τ | Standardabweichung σ | Spannweite (16 Sprünge) | Status |
| --- | ---: | ---: | --- | --- |
| Erstmessung 18:11 (Screenshot oben) | **189,8 ms** (`0,1898 s`) | ± 3,4 ms | 184,0 bis 195,8 ms | dokumentiert |
| Kontrollmessung 18:50 | **188,8 ms** (`0,1888 s`) | ± 7,3 ms | 167,5 bis 196,5 ms | **aktiv in [`hx711-verzoegerung.json`](hx711-verzoegerung.json)** |

Methode: 50-%-Durchgang der Kraftantwort minus Mitte der Sprungfahrt (8× +0,5 mm, 8× −0,5 mm bei 10 mm/s = 4000 Pulse/s, ab ca. 1,1 N Vorspannung).

## Einzelwerte (ms)

- **18:11:** `184,0 · 186,3 · 185,8 · 190,2 · 192,8 · 189,1 · 187,0 · 190,5 · 193,6 · 193,0 · 186,1 · 189,1 · 194,4 · 195,8 · 189,8 · 189,5`
- **18:50 (aktiv):** `167,5 · 180,3 · 183,6 · 196,5 · 195,3 · 180,6 · 184,4 · 190,6 · 188,0 · 188,8 · 186,7 · 190,5 · 190,0 · 189,5 · 182,3 · 189,9`

## Einordnung

Der gemessene Zeitversatz von 190 ms passt gut zur Einschwingzeit des internen HX711-Digitalfilters bei 10 Werten/s (ca. 400 ms Einschwingdauer → Gruppenlaufzeit ≈ halbe Filterdauer). Bei 3,0 mm/s entspricht das einem Wegversatz von **0,57 mm**, der durch den automatischen Ausgleich (`weg_korr_mm = s(t − τ)`) aus allen Messungen und CSV-Dateien herausgerechnet wird.
