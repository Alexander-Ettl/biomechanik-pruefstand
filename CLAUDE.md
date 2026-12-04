# Hinweise für KI-Agents

Projekt: Arduino-Mega-Prüfstand (Windows und Linux). Antworte dem Team auf Deutsch.

- Umgebung und Versionen stehen ausschließlich in `arduino-deps.txt`. Installiere nie Bibliotheken oder Boardpakete an anderer Stelle (kein `arduino-cli lib install` per Hand, keine Arduino IDE, kein PlatformIO).
- Alle Arbeitsschritte laufen über `node scripts/arduino.mjs <setup|doctor|ports|compile|upload|monitor>`. Der Befehl funktioniert auf Windows und Linux gleich.
- Vor Änderungen an der Firmware: `node scripts/arduino.mjs compile all`. Nach dem Hochladen den Monitor nur kurz lesen, er blockiert sonst.
- Sketch-Ordner heißen wie die `.ino`-Datei darin (`firmware/<Name>/<Name>.ino`).
- Motor: Nie ohne Rückfrage hochladen oder Befehle senden, die den Motor fahren. Der Prüfstand hat keine Endschalter. Das Team muss neben dem Aufbau stehen.
- Pfade ohne OneDrive/Nextcloud. Windows: `C:\Dev`, Linux: `~/dev`.
- Git: Commits unter dem eigenen persönlichen Account, nicht unter „Rebel Builds“. Vor dem ersten Commit `git config user.name` und `user.email` im Repo prüfen.
- Skill: `.claude/skills/pruefstand-umgebung/SKILL.md`.
