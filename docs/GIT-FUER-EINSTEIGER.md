# Git für Einsteiger: Änderungen holen und hochladen

Das Repo liegt auf GitHub, jeder hat eine Kopie auf dem eigenen Rechner. Der Ablauf ist immer derselbe: **holen, ändern, speichern, hochladen.**

| Schritt | Befehl | In VS Code |
| --- | --- | --- |
| 1. Neueste Änderungen holen | `git pull` | Quellcodeverwaltung (Strg+Shift+G), Symbol „…“, **Pull** |
| 2. Dateien ändern | | |
| 3. Prüfen, was sich geändert hat | `git status` | Liste in der Quellcodeverwaltung |
| 4. Änderung speichern (Commit) | `git add -A` und `git commit -m "Kurze Beschreibung"` | Nachricht eintippen, **Commit** |
| 5. Hochladen | `git push` | **Sync Changes** bzw. **Push** |

## Regeln

- **Immer zuerst `git pull`**, bevor du anfängst. So arbeitest du auf dem neuesten Stand.
- **Kleine Commits** mit einer Zeile auf Deutsch, die sagt, was sich ändert („Motor-Geschwindigkeit auf 2 mm/s gesenkt“).
- Kleine Änderungen direkt auf `main`. Größere Umbauten in einem eigenen Zweig (`git switch -c mein-zweig`), dann `git push -u origin mein-zweig` und auf GitHub einen Pull Request öffnen.
- Neue Bibliothek? In `arduino-deps.txt` eintragen, `node scripts/arduino.mjs setup` ausführen, dann committen. Nie nur lokal installieren.
- Bevor ein Motor-Sketch hochgeladen wird, muss jemand am Prüfstand stehen.

## Wenn etwas schiefgeht

- **`git push` wird abgelehnt:** Jemand war schneller. Erst `git pull`, dann erneut `git push`.
- **Konflikt beim Pull** (zwei haben dieselbe Zeile geändert): nicht raten. Den Agenten fragen: „Löse den Git-Konflikt mit mir“.
- **Falscher Name bei den Commits:** `git config user.name` und `git config user.email` prüfen. Die Identität sollte dein eigener GitHub-Account sein.
- **Nicht bei GitHub angemeldet:** `gh auth login --web --git-protocol https`, danach `gh auth setup-git`.
- **Alles prüfen:** `node scripts/arduino.mjs doctor` zeigt Git, GitHub-Anmeldung und Identität.
