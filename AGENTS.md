# Hinweise für KI-Agents (Copilot, Claude, Codex, Gemini, Cursor, andere)

Projekt: Arduino-Mega-2560-Prüfstand mit HX711-Wägezelle und A4988-Schrittmotortreiber. Das Team arbeitet unter Windows und Linux. Antworte auf Deutsch. Diese Datei ist die einzige Quelle für Agent-Regeln, alle anderen Agent-Dateien verweisen hierher.

## Befehle (Windows, Linux, macOS gleich)

Alles läuft über ein Node-Skript ohne Zusatzpakete. Keine Arduino IDE, kein PlatformIO, keine eigenen `arduino-cli`-Installationen.

| Ziel | Befehl |
| --- | --- |
| Umgebung prüfen | `node scripts/arduino.mjs doctor` |
| Umgebung herstellen | `node scripts/arduino.mjs setup` |
| Board und Port erkennen | `node scripts/arduino.mjs ports` |
| Port/Board für VS Code eintragen | `node scripts/arduino.mjs sync` |
| Selbsttest (Blink hochladen und prüfen, braucht Arduino) | `node scripts/arduino.mjs selftest`, nach Nutzerbestätigung `selftest --confirm` |
| Kompilieren | `node scripts/arduino.mjs compile <Sketch>` oder `compile all` |
| Hochladen (Port automatisch) | `node scripts/arduino.mjs upload <Sketch>` |
| Serielle Ausgabe | `node scripts/arduino.mjs monitor` (115200 Baud, blockiert, nur kurz nutzen) |
| Motor einstellen (Fiepen, Frequenz, Rampe) | `node scripts/arduino.mjs tune`, dann die ausgegebene Adresse im Browser öffnen (Sketch `MotorTune`, Seite `docs/Motor-Tuning.html`) |
| Bandversuch live (Kraft über Weg, CSV in `messungen/`) | `node scripts/arduino.mjs measure`, dann die ausgegebene Adresse öffnen (Sketch `BandTest`, Seite `docs/Bandversuch.html`). Ohne Arduino: `measure --sim` |
| Serielle Sitzung für Agents | `node scripts/arduino.mjs serial --send "r" --until "Regex" --timeout 15000` (Texte senden, Ausgabe läuft fortlaufend, endet bei Muster oder Zeitlimit) |

**Boards:** Mega 2560 und Uno R3 werden am Port erkannt (`ports` zeigt das Board). `upload` und `serial` nehmen automatisch das Board des angeschlossenen Arduinos, `compile` ohne Arduino den Mega. Mit `--board uno` oder `--board mega` erzwingen. Der Build liegt je Board in `.build/<board>/<Sketch>`. Alle Sketches passen auf beide Boards.

**Serieller Port:** Der Arduino-Port kann nur ein Programm halten. Agents lesen und senden selbst über `serial`, deshalb den Serial Monitor in VS Code nicht öffnen. Ist er offen, melden `upload`, `monitor` und `serial` den Halter (Name, PID); der Nutzer klickt „Stop Monitoring“. Prozesse des Editors nie beenden. Der Mega startet beim Öffnen des Ports neu, Sketches dürfen sich also nicht auf RAM-Zustand aus früheren Sitzungen verlassen. `serial` in langen Abläufen mit `run_in_background` starten und die Ausgabedatei mitlesen.

Sketches liegen in `firmware/<Name>/<Name>.ino`, der Ordner heißt wie die Datei. Bei mehreren Boards `--port COM5` bzw. `--port /dev/ttyACM0` anhängen. In PowerShell Befehle mit `;` statt `&&` verketten.

## Einrichten: ohne und mit Arduino

Der Arduino ist **optional**. Er wandert im Team zwischen den Rechnern, nicht jeder hat ihn immer da.

- **Neuer Rechner:** `docs/ONBOARDING.md` Schritt für Schritt (Git, GitHub, Repo, Node.js, Identität). Danach einmal fragen, ob der Nutzer den Arduino da hat und einrichten will. **Nein** ist völlig in Ordnung: Er bearbeitet den Code, committet und pusht ganz normal. Nicht erneut drängen.
- **Später:** Sagt der Nutzer „Ich habe jetzt einen Arduino“, „hilf mir beim Setup“ oder Ähnliches, führe `docs/ONBOARDING-ARDUINO.md` aus. Starte mit `node scripts/arduino.mjs doctor` und beginne beim ersten offenen Punkt. Frage nicht noch einmal, ob er einen Arduino möchte.
- **Sperre:** Ohne bestandenen Selbsttest sperrt das Skript den Upload aller Sketches außer `Blink`. Kompilieren ist nie gesperrt. Der Nutzer beantwortet die LED-Fragen, erst dann `selftest --confirm`. Die Sperre nie umgehen. Ist der Selbsttest bestanden, gilt er für diesen Rechner und bleibt beim Weiterreichen des Arduinos gültig.
- Fragt ein Nutzer ohne Arduino nach Hochladen oder Serial Monitor, erkläre freundlich, dass dafür der Arduino-Setup nötig ist, und biete ihn an.

## Ablauf bei Problemen mit der Umgebung

1. `doctor` ausführen und die Ausgabe lesen.
2. `FEHLT` bei CLI, Board-Paket oder Bibliothek: `setup`, danach erneut `doctor`.
3. Linux, Gruppe `dialout` fehlt: dem Nutzer `sudo usermod -aG dialout $USER` nennen, danach neu starten. Nicht selbst ausführen.
4. Kein Port: Datenkabel statt Ladekabel prüfen, anderen USB-Anschluss testen, unter Windows ggf. Treiber.
5. Zum Abschluss `compile all`.

## Abhängigkeiten

- Alle Versionen stehen in `arduino-deps.txt` (arduino-cli, Board-Paket, Bibliotheken). Nur dort ändern.
- Neue Bibliothek: Name und Version mit `.tools/arduino-cli lib search <Name>` ermitteln, Zeile `lib  Name@x.y.z` eintragen (immer mit Version), `setup`, `compile all`, committen. Dem Team sagen: `git pull` und `setup`.
- Die Bibliothek heißt `HX711` von Rob Tillaart, nicht „HX711 Arduino Library“ (bogde).

## Sicherheit am Prüfstand

- Nie ohne Rückfrage den Motorsketch (`MotorJogTest`, `MotorTune`, `LoadCellMotorTest`, `BenchRig`, `BandTest`) hochladen oder Befehle senden, die den Motor fahren. Der Prüfstand hat keine Endschalter, jemand muss daneben stehen.
- Lesende Sketches (`LoadCellTest`, `LoadCellCalibration`) dürfen nach Absprache hochgeladen werden.
- Aufbau, Verdrahtung und Kalibrierung: `docs/Aufbau-und-Tests.md`.

## Repository

- Repo in `C:\Dev` bzw. `~/dev` halten, nie in OneDrive oder Nextcloud. Keine Abhängigkeitsordner dorthin.
- Nicht committen: `.tools/`, `.build/`, `.vscode/arduino.json`, Zugangsdaten.
- Git-Identität: eigener persönlicher Account. Vor dem ersten Commit `git config user.name` und `user.email` prüfen.
- Kleine Änderungen direkt auf `main`, größere über Branch und Pull Request. Vor der Arbeit `git pull`, danach committen und `git push`. Einsteigerhilfe: `docs/GIT-FUER-EINSTEIGER.md`. Hilf dem Nutzer beim Pushen und bei Konflikten, rate nie bei Konflikten und erzwinge nichts (`--force` nur nach ausdrücklicher Zustimmung).
