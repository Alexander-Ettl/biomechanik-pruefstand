---
name: pruefstand-umgebung
description: Richtet den Rechner (Git, GitHub, Repo) und optional die Arduino-Entwicklungsumgebung des Biomechanik-Prüfstands ein oder prüft sie (Windows und Linux), kompiliert und lädt Sketches hoch. Verwenden bei "Umgebung einrichten", "Abhängigkeiten", "kompilieren", "hochladen", "Arduino erkannt?", "Bibliothek hinzufügen" oder wenn ein Build auf einem Rechner anders ausfällt als auf dem anderen.
---

# Prüfstand-Umgebung

Neuer Rechner, Einrichten, "Onboarding": `docs/ONBOARDING.md`. "Ich habe jetzt einen Arduino", Arduino einrichten, Selbsttest: `docs/ONBOARDING-ARDUINO.md`. Beide Schritt für Schritt befolgen. Die Regeln und Befehle stehen in `AGENTS.md` im Repo-Root (einzige Quelle, gilt für alle Agents). Lies sie und folge dem Abschnitt „Ablauf bei Problemen mit der Umgebung“ bzw. „Abhängigkeiten“.

Kurz: `node scripts/arduino.mjs doctor`, bei `FEHLT` `setup`, zum Schluss `compile all`. Versionen nur in `arduino-deps.txt` ändern.

Serielle Kommunikation machst du selbst mit `node scripts/arduino.mjs serial --send "<Text>" --until "<Regex>" --timeout <ms>` (Details und Port-Regeln in `AGENTS.md`). Den Serial Monitor des Editors nicht öffnen, er hält den Port. Meldet das Skript einen Port-Halter, bitte den Nutzer um „Stop Monitoring“ und beende nie Editor-Prozesse. Findet die Shell `node` nicht (nvm), zuerst `~/.nvm/versions/node/<Version>/bin` in den `PATH` setzen.
