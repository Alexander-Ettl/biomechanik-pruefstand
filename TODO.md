# To-Do – Prüfstand (Arduino)

## Video-Synchronisations-LED

Software fertig (2026-12-17): Firmware `BandTest` (LED an D8, Blitz bei Start und Ende, `SYNC`-Zeilen), CSV mit `t_s = 0` auf dem Start-Blitz, MP4-Export auf der Seite. Beschreibung: `docs/Aufbau-und-Tests.md`, Abschnitt „Video-Synchronisation“.

- [ ] **Hardware verkabeln:** D8 → 220–330 Ω → LED-Anode, Kathode → GND, LED ins Kamerabild.
- [ ] **Firmware hochladen** (zusammen mit dem gedrehten Kraft-Vorzeichen, nur mit jemandem am Prüfstand), dann „LED testen“.
- [ ] **KiCad-Schaltplan:** Sync-LED nachtragen.

## Weitere offene Punkte für den finalen Prüfstand

- [ ] **Firmware mit gedrehtem Kraft-Vorzeichen hochladen:** `BandTest` (Motorsketch, nur mit jemandem am Prüfstand). Danach bei freier Zelle neu tarieren und prüfen: Zug = positive Kraft.
- [ ] **Rollen neu drucken:** Sie sind beim Zusammenbau bzw. unter Zug gebrochen (Protokoll `messungen/2026-12-17_aufbau-protokoll.md`, Fotos).
- [ ] **Elektronik-Box drucken:** Einfaches Gehäuse für Arduino, A4988 und HX711.
- [ ] **Versuchsreihe:** Isomatte als erster Probekörper (≥ 300 mm), drei Nahtarten im Vergleich.

- [ ] **Wägezelle über 23 N prüfen:** Zweites, schwereres bekanntes Prüfgewicht (5–10 kg) zur Absicherung der Linearität im Bereich bis 100 N messen.
- [ ] **KiCad-Schaltplan aktualisieren:** `MS1–MS3` am A4988 von GND auf VDD (1/16-Mikroschritt) und künftige Sync-LED nachtragen.
- [ ] **Schutz bei hohen Kräften (50–100 N):** Mechanische Abdeckung gegen zurückschnellende Bänder/Nähte sowie bei Bedarf Endschalter nachrüsten.
- [x] **Einmalige Frei-Tara ausführen** (2026-12-17; nach dem Firmware-Update neu tarieren): Ohne eingehängtes Band einmal auf **„Tara (Zelle frei)“** klicken, damit `calibration/hx711-tara.json` angelegt wird.
