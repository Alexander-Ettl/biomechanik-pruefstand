# Onboarding: Rechner einrichten und Selbsttest

Diese Datei ist die Schritt-für-Schritt-Anleitung für den KI-Agent (Copilot, Claude, Codex, Gemini …) und für Menschen. Ziel: Ein neuer Rechner (Windows oder Linux) ist komplett eingerichtet, der Arduino ist verbunden, und das Testprogramm **Blink** läuft nachweislich. Erst danach werden die übrigen Sketches freigeschaltet.

## Regeln für den Agent

- Führe die Schritte **der Reihe nach** aus. Überspringe keinen Schritt und fasse keine zusammen.
- Erkläre dem Nutzer vor jedem Schritt in einem Satz, was passiert. Nutzer ist Einsteiger bei Git und GitHub.
- Wenn ein Schritt eine Handlung des Nutzers braucht (USB-Kabel, Klick in VS Code, LEDs ansehen), sage genau, was er tun soll, und **warte auf seine Antwort**.
- Bestätige den Selbsttest (`selftest --confirm`) **nur**, nachdem der Nutzer die LED-Fragen in Schritt 7 ausdrücklich mit Ja beantwortet hat. Rate nicht, bestätige nie für ihn.
- Keine Gewalt gegen die Sperre: Kein Bearbeiten von `scripts/arduino.mjs`, kein Löschen von `.tools/selftest.json`, kein Hochladen am Skript vorbei.
- Antworte auf Deutsch, kurz, ohne Fachjargon.

## Schritt 0: Git, GitHub-Anmeldung und Repository

Dieser Schritt klappt auf einem Rechner ohne alles. Er gilt auch, wenn der Nutzer nur den Link kennt und das Repo noch nicht lokal hat.

**Git und GitHub CLI installieren** (jeweils zuerst prüfen: `git --version`, `gh --version`; fehlt etwas, nach Rückfrage installieren):

| System | Befehl |
| --- | --- |
| Windows | `winget install --id Git.Git -e --accept-source-agreements --accept-package-agreements` und `winget install --id GitHub.cli -e --accept-source-agreements --accept-package-agreements` |
| Linux | `sudo apt install git gh` (Debian/Ubuntu) bzw. Paketmanager der Distribution, `gh` siehe https://cli.github.com |

Danach kennt das laufende Terminal die neuen Programme noch nicht. Unter Windows den PATH in der aktuellen PowerShell neu laden:

```
$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')
```

Hilft das nicht, den Nutzer bitten, VS Code zu schließen und neu zu öffnen. In PowerShell Befehle mit `;` statt `&&` verketten.

**Bei GitHub anmelden:**

```
gh auth login --web --git-protocol https
gh auth setup-git
```

`gh` zeigt einen Code und öffnet den Browser. Dem Nutzer sagen: Code eingeben, mit dem **eigenen** GitHub-Account anmelden und bestätigen, dann auf den Befehl warten. Mit `gh auth status` prüfen. So kann er später auch selbst pushen.

**Repository holen.** Zielordner `C:\Dev\biomechanik-pruefstand` (Windows) bzw. `~/dev/biomechanik-pruefstand` (Linux), nie in OneDrive oder Nextcloud:

```
gh repo clone Alexander-Ettl/biomechanik-pruefstand C:\Dev\biomechanik-pruefstand
```

- „Could not resolve to a Repository“ oder „not found“: Die **Einladung ist noch nicht angenommen**. Der Nutzer soll sie in der GitHub-E-Mail oder auf https://github.com/Alexander-Ettl/biomechanik-pruefstand annehmen und es erneut versuchen.
- Existiert der Ordner schon, nicht neu klonen, sondern `git -C <Ordner> pull`.

Danach in diesem Ordner weiterarbeiten (`cd` bzw. `git -C`), `AGENTS.md` lesen und mit Schritt 1 weitermachen. Läuft der Chat in einem anderen VS-Code-Fenster als dem Projektordner, ist das in Ordnung: Der Chat bleibt bestehen, der Projektordner wird in Schritt 3 in einem eigenen Fenster geöffnet.

## Schritt 1: Node.js, VS Code und Git-Identität

```
node --version      # mindestens 18
code --version
```

Fehlt etwas, nach Rückfrage installieren:

| System | Befehl |
| --- | --- |
| Windows | `winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements` und `winget install --id Microsoft.VisualStudioCode -e --accept-source-agreements --accept-package-agreements` |
| Linux | Node.js über nvm oder Paketmanager, VS Code von code.visualstudio.com |

Danach wieder den PATH neu laden (siehe Schritt 0).

**Git-Identität setzen**, damit Änderungen unter dem Namen des Nutzers laufen. Nie die Identität eines anderen verwenden. Prüfen: `git config --global user.name` und `user.email`. Fehlen sie:

```
gh api user --jq '.name, .login, "\(.id)+\(.login)@users.noreply.github.com"'
```

Den Namen und die GitHub-E-Mail aus der Ausgabe dem Nutzer zeigen und fragen, ob das passt (ist `name` leer, nach dem Namen fragen). Nach seinem Ja:

```
git config --global user.name "<Name>"
git config --global user.email "<ID+login@users.noreply.github.com>"
```

Die noreply-Adresse hält die private E-Mail aus den Commits heraus.

Das Repo gehört nach `C:\Dev` bzw. `~/dev`, nie in OneDrive oder Nextcloud.

## Schritt 2: Umgebung herstellen

```
node scripts/arduino.mjs setup
node scripts/arduino.mjs doctor
```

`setup` lädt arduino-cli, das AVR-Paket und die Bibliotheken in den Versionen aus `arduino-deps.txt` (einige Minuten). `doctor` muss bei Node, arduino-cli, Board-Paket und Bibliothek `OK` zeigen. Unter Windows legt `setup` die Bibliotheken nach `C:\Dev\arduino-user`.

**Nur Linux:** Zeigt `doctor` bei `dialout` ein `FEHLT`, dem Nutzer `sudo usermod -aG dialout $USER` nennen (nicht selbst ausführen) und **neu starten** lassen, Abmelden reicht oft nicht. Danach ab Schritt 2 weitermachen.

## Schritt 3: VS Code einrichten

```
code --install-extension vscode-arduino.vscode-arduino-community
code --uninstall-extension hitech-corporation.vs-arduino
code --uninstall-extension vsciot-vscode.vscode-arduino
```

Die beiden `uninstall`-Befehle melden „not installed“, wenn die Erweiterung fehlt. Das ist in Ordnung. Ist `llvm-vs-code-extensions.vscode-clangd` installiert, den Nutzer fragen, ob er sie braucht. Sie kollidiert mit der C/C++-Erweiterung und löst Popups aus.

Dann den Ordner **direkt** öffnen (kein übergeordneter Ordner, kein Multi-Root-Workspace):

```
code .
```

Dem Nutzer sagen: Bei der Frage **„Ja, ich vertraue den Autoren“** klicken, und bei **„Automatische Aufgaben zulassen“** ebenfalls Ja. Beim Anstecken fragt die Erweiterung „Detected board … switch?“: **Yes**.

Danach `node scripts/arduino.mjs sync` ausführen. Es trägt Board (Arduino Mega 2560), Programmer und den erkannten Port in `.vscode/arduino.json` ein.

## Schritt 4: Arduino anschließen

Den Nutzer bitten, den Arduino Mega mit einem **Datenkabel** (nicht nur Ladekabel) anzustecken, und danach:

```
node scripts/arduino.mjs ports
```

Erwartet: `Arduino erkannt: Arduino Mega or Mega 2560 an COM5` (oder `/dev/ttyACM0`). Kein Port: Kabel tauschen, anderen USB-Anschluss testen, unter Windows im Geräte-Manager unter „Anschlüsse (COM & LPT)“ nachsehen. Ein Nachbau mit CH340-Chip braucht dessen Treiber.

## Schritt 5: Selbsttest starten

```
node scripts/arduino.mjs selftest
```

Das Skript kompiliert und lädt **Blink** hoch, liest 7 Sekunden die serielle Ausgabe, sendet ein „x“ und prüft, ob die Blink-Zeilen und das Echo ankommen. Beides muss `OK` zeigen. Dabei darf der Serial Monitor in VS Code **nicht** offen sein, sonst bricht der Upload nach 90 Sekunden ab.

## Schritt 6: Knöpfe in VS Code kennenlernen

Den Nutzer `firmware/Blink/Blink.ino` öffnen lassen und die Grafik im README zeigen (`docs/arduino-bedienung.png`). Er soll einmal **Prüfen** (Haken oben rechts) und einmal **Hochladen** (Pfeil) drücken. Beides muss ohne Fehler durchlaufen. Unten in der Statusleiste müssen Board und Port stehen. Steht dort `<Select …>`, `node scripts/arduino.mjs sync` ausführen und das Fenster neu laden (Strg+Shift+P, „Reload Window“).

## Schritt 7: LEDs prüfen (Nutzer muss antworten)

Dem Nutzer diese Fragen stellen und die Antworten abwarten:

1. Blinkt die Onboard-LED **„L“** (neben der Beschriftung AREF) etwa einmal pro Sekunde?
2. Serial Monitor öffnen (Steckersymbol unten). Zählt „LED an / LED aus #…“ hoch? Flackert die **TX-LED**?
3. Im Monitor **x** senden. Erscheint „Echo: x“? Flackert die **RX-LED**?

Nur wenn alle drei mit **Ja** beantwortet sind, den Monitor schließen lassen und ausführen:

```
node scripts/arduino.mjs selftest --confirm
```

Bei einem **Nein** nicht bestätigen. Stattdessen in die Fehlersuche unten gehen.

## Schritt 8: Freischaltung

`node scripts/arduino.mjs doctor` zeigt jetzt „Selbsttest bestanden“. Ab jetzt lassen sich die übrigen Sketches hochladen. Dem Nutzer sagen:

- Als Nächstes lesen: `docs/Aufbau-und-Tests.md` und `docs/Bench-Guide.html`.
- Änderungen selbst hochladen: `docs/GIT-FUER-EINSTEIGER.md` zeigen (pull, commit, push).
- Der Reihe nach: `LoadCellTest` (nur lesen), dann `LoadCellCalibration`. Motor-Sketches erst mit Aufsicht und freiem Weg, der Prüfstand hat keine Endschalter.

## Fehlersuche

| Problem | Ursache und Lösung |
| --- | --- |
| `node` nicht gefunden | Neues Terminal öffnen. Unter Linux mit nvm startet VS Code Aufgaben ohne nvm, die Aufgaben im Repo nutzen deshalb `bash -ic`. |
| Kein Port in `ports` | Datenkabel, anderer USB-Anschluss, Windows: Geräte-Manager. Board neu einstecken. |
| Linux: „Kein Zugriff auf /dev/ttyACM0“ | `sudo usermod -aG dialout $USER`, danach neu starten. |
| Upload bricht nach 90 s ab | Port belegt. Serial Monitor in VS Code schließen (X-Symbol unten), Arduino-IDE schließen, erneut. |
| Statusleiste zeigt `<Select …>` | `node scripts/arduino.mjs sync`, danach „Reload Window“. Bei Multi-Root-Workspace siehe README. |
| Erweiterung bleibt ohne Haken/Pfeil | Ordner als vertrauenswürdig markieren („Ja, ich vertraue den Autoren“), `.ino`-Datei öffnen. |
| Popup „clangd installieren?“ | Mit X schließen, nicht installieren. Clangd-Erweiterung deinstallieren. |
| Selbsttest „Echo FEHLT“ | Serial Monitor offen, falsche Baudrate oder Kabel. Monitor schließen, `selftest` wiederholen. |
