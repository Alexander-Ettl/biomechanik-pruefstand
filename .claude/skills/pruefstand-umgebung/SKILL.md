---
name: pruefstand-umgebung
description: Richtet die Arduino-Entwicklungsumgebung des Biomechanik-Prüfstands ein oder prüft sie (Windows und Linux), kompiliert und lädt Sketches hoch. Verwenden bei "Umgebung einrichten", "Abhängigkeiten", "kompilieren", "hochladen", "Arduino erkannt?", "Bibliothek hinzufügen" oder wenn ein Build auf einem Rechner anders ausfällt als auf dem anderen.
---

# Prüfstand-Umgebung

Ziel: Alle im Team bauen mit denselben Versionen. Die Quelle der Wahrheit ist `arduino-deps.txt` im Repo-Root (arduino-cli, Boardpaket, Bibliotheken).

## Ablauf

1. `node scripts/arduino.mjs doctor` ausführen und die Ausgabe lesen.
2. Steht dort `FEHLT` bei CLI, Boardpaket oder Bibliothek: `node scripts/arduino.mjs setup`, danach erneut `doctor`.
3. Linux, `dialout` fehlt: dem Nutzer den Befehl `sudo usermod -aG dialout $USER` nennen und um Abmelden/Anmelden bitten. Selbst nicht ausführen.
4. Kein Port gefunden: USB-Kabel (Datenkabel), anderer Anschluss, auf Windows ggf. Treiber. Danach `ports`.
5. Prüfen mit `compile all`. Hochladen nur auf Wunsch: `upload <Sketch>`.

## Neue Bibliothek oder neues Boardpaket

1. Name und Version mit `arduino-cli lib search <Name>` bzw. `core search` ermitteln (`.tools/arduino-cli`).
2. Eine Zeile in `arduino-deps.txt` ergänzen, z. B. `lib  Name@1.2.3`. Immer Version angeben.
3. `node scripts/arduino.mjs setup`, `compile all`, dann committen.
4. Im Team mitteilen, dass alle `git pull` und `setup` ausführen.

## Regeln

- Keine Arduino IDE, kein PlatformIO, keine globalen Installationen.
- Keine Abhängigkeiten in Nextcloud oder OneDrive. Repo liegt in `~/dev` bzw. `C:\Dev`.
- Beim Hochladen und beim Motorsketch nie unbeaufsichtigt arbeiten: Der Prüfstand hat keine Endschalter.
- Verwechslungsgefahr: Die Bibliothek heißt `HX711` von Rob Tillaart, nicht „HX711 Arduino Library“ (bogde).
