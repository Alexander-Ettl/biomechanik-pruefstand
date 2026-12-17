# To-Do – Prüfstand (Arduino)

## Nächste Hardware- & Software-Erweiterung: Video-Synchronisations-LED

Ziel: Zug- und Rissversuche auf Video aufnehmen (Rissbild-Analyse mit vorhandener Videosoftware) und Video-Frames exakt mit den Kraft-Weg-Daten aus der CSV synchronisieren.

- [ ] **Hardware verkabeln:** Helle LED im Kamerabild (gut sichtbar neben der Probe) an einen freien Digitalpin des Arduino Mega anschließen, z. B. **D8 → Vorwiderstand (220–330 Ω) → LED-Anode (+), LED-Kathode (−) → GND** (beim nächsten Aufbau mitverkabeln und im KiCad-Schaltplan ergänzen).
- [ ] **Firmware (`BandTest.ino`):**
  - Beim Versuchsstart (`run`) LED kurz und definiert aufblinken lassen (z. B. 100–200 ms, damit das Signal auch bei 30–60 fps über mehrere Frames eindeutig sichtbar ist) und den genauen `millis()`-Zeitstempel der steigenden Flanke ausgeben (`SYNC,<ms>,start`).
  - Optional: zweiter kurzer Puls beim Versuchsende / Riss-Stopp (`SYNC,<ms>,stop`), damit sich auch leichte Abweichungen der Kamera-Framerate (Clock-Drift) über längere Versuche korrigieren lassen.
- [ ] **CSV-Export (`scripts/arduino.mjs`):**
  - Im CSV-Header den exakten Zeitversatz bzw. Bezugspunkt zur LED festhalten (`# sync_led_start_s=...`, idealerweise `t_s = 0,000` direkt auf die LED-Flanke legen oder das zeitliche Delta `dt_sync_s` explizit ausweisen) und optional eine Spalte `sync_led` (`0`/`1`) mitschreiben.

## Weitere offene Punkte für den finalen Prüfstand

- [ ] **Firmware mit gedrehtem Kraft-Vorzeichen hochladen:** `BandTest` (Motorsketch, nur mit jemandem am Prüfstand). Danach bei freier Zelle neu tarieren und prüfen: Zug = positive Kraft.
- [ ] **Rollen neu drucken:** Sie sind beim Zusammenbau bzw. unter Zug gebrochen (Protokoll `messungen/2026-12-17_aufbau-protokoll.md`, Fotos).
- [ ] **Elektronik-Box drucken:** Einfaches Gehäuse für Arduino, A4988 und HX711.
- [ ] **Versuchsreihe:** Isomatte als erster Probekörper (≥ 300 mm), drei Nahtarten im Vergleich.

- [ ] **Wägezelle über 23 N prüfen:** Zweites, schwereres bekanntes Prüfgewicht (5–10 kg) zur Absicherung der Linearität im Bereich bis 100 N messen.
- [ ] **KiCad-Schaltplan aktualisieren:** `MS1–MS3` am A4988 von GND auf VDD (1/16-Mikroschritt) und künftige Sync-LED nachtragen.
- [ ] **Schutz bei hohen Kräften (50–100 N):** Mechanische Abdeckung gegen zurückschnellende Bänder/Nähte sowie bei Bedarf Endschalter nachrüsten.
- [x] **Einmalige Frei-Tara ausführen** (2026-12-17; nach dem Firmware-Update neu tarieren): Ohne eingehängtes Band einmal auf **„Tara (Zelle frei)“** klicken, damit `calibration/hx711-tara.json` angelegt wird.
