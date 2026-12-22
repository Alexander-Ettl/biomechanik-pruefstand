# To-Do – Prüfstand (Arduino)

## Video-Synchronisation mit zwei LEDs

- [x] **Firmware, Messprogramm und MP4** mit Grün für Start und Rot für Ende (2026-12-22). Siehe [Aufbau und Tests](docs/Aufbau-und-Tests.md#video-synchronisation-mit-zwei-leds-und-mp4).
- [x] **KiCad-Schaltplan** mit beiden LEDs, je 220 Ω und MS1–MS3 am A4988 an VDD (1/16-Mikroschritt).
- [ ] **Hardware verkabeln** und beide LEDs ins Kamerabild setzen. D8 über 220 Ω an Grün, D9 über 220 Ω an Rot, beide Kathoden an GND.
- [ ] **Nach dem Firmware-Upload** Messprogramm neu starten und „Beide LEDs testen“ drücken. Start und Ende im Kameravideo mit dem MP4 abgleichen.

## Weitere offene Punkte für den finalen Prüfstand

- [ ] **Firmware mit gedrehtem Kraft-Vorzeichen hochladen:** `BandTest` (Motorsketch, nur mit jemandem am Prüfstand). Danach bei freier Zelle neu tarieren und prüfen: Zug = positive Kraft.
- [ ] **Rollen neu drucken:** Sie sind beim Zusammenbau bzw. unter Zug gebrochen (Protokoll `messungen/2026-12-17_aufbau-protokoll.md`, Fotos).
- [ ] **Treiberausfälle eingrenzen:** Elko direkt an VMOT/GND, 12-V-Leitung ohne Dupont-Stecker, Vref prüfen, defekte Treiber vermessen. [Protokoll](messungen/2026-12-22_treiberausfaelle.md)
- [ ] **Elektronik-Box drucken:** Einfaches Gehäuse für Arduino, A4988 und HX711. Entwurf in [cad/gehaeuse](cad/gehaeuse/README.md).
- [ ] **Versuchsreihe:** Isomatte als erster Probekörper (≥ 300 mm), drei Nahtarten im Vergleich.

- [ ] **Wägezelle über 23 N prüfen:** Zweites, schwereres bekanntes Prüfgewicht (5–10 kg) zur Absicherung der Linearität im Bereich bis 100 N messen.
- [ ] **Schutz bei hohen Kräften (50–100 N):** Mechanische Abdeckung gegen zurückschnellende Bänder/Nähte sowie bei Bedarf Endschalter nachrüsten.
- [x] **Einmalige Frei-Tara ausführen** (2026-12-17; nach dem Firmware-Update neu tarieren): Ohne eingehängtes Band einmal auf **„Tara (Zelle frei)“** klicken, damit `calibration/hx711-tara.json` angelegt wird.
