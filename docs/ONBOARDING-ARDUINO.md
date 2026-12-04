# Arduino einrichten (Compiler, VS Code, Selbsttest)

Anleitung für den KI-Agent und für Menschen. Sie wird benutzt, wenn der Nutzer den Arduino einrichten will: direkt nach dem Onboarding (`docs/ONBOARDING.md`, Schritt 2) **oder später**, sobald er einen Arduino zur Hand hat („Ich habe jetzt einen Arduino, hilf mir beim Setup“). Der Arduino wandert im Team zwischen den Rechnern. Jeder Rechner hat seinen eigenen Selbsttest, ein Wechsel des Arduinos braucht keinen neuen.

**Voraussetzung:** Git, GitHub-Anmeldung, Repo und Node.js sind eingerichtet (`docs/ONBOARDING.md`, Schritt 0 und 1). Fehlt etwas davon, zuerst dort nachholen.

**Wo anfangen?** `node scripts/arduino.mjs doctor` ausführen und beim ersten Punkt beginnen, der noch nicht erledigt ist. Wurde der Compiler (Teil A) schon eingerichtet, bei Teil B anfangen. Ist der Selbsttest schon bestanden, nur noch `ports` prüfen.

- **Teil A** braucht keinen Arduino: Compiler, Bibliotheken, Haken „Prüfen“ in VS Code. Damit lässt sich Code prüfen.
- **Teil B** braucht den angesteckten Arduino: Hochladen und Selbsttest. Erst danach sind alle Sketches zum Hochladen freigeschaltet.

## Regeln für den Agent

- Führe die Schritte **der Reihe nach** aus. Überspringe keinen Schritt und fasse keine zusammen.
- Erkläre dem Nutzer vor jedem Schritt in einem Satz, was passiert. Nutzer ist Einsteiger.
- Wenn ein Schritt eine Handlung des Nutzers braucht (USB-Kabel, Klick in VS Code, LEDs ansehen), sage genau, was er tun soll, und **warte auf seine Antwort**.
- Bestätige den Selbsttest (`selftest --confirm`) **nur**, nachdem der Nutzer die LED-Fragen in B4 ausdrücklich mit Ja beantwortet hat. Rate nicht, bestätige nie für ihn.
- Keine Gewalt gegen die Sperre: Kein Bearbeiten von `scripts/arduino.mjs`, kein Löschen von `.tools/selftest.json`, kein Hochladen am Skript vorbei.
- Antworte auf Deutsch, kurz, ohne Fachjargon.

# Teil A: Compiler und Editor (ohne Arduino)

## A1: Compiler und Bibliotheken installieren

```
node scripts/arduino.mjs setup
node scripts/arduino.mjs doctor
```

`setup` lädt arduino-cli, das AVR-Paket und die Bibliotheken in den Versionen aus `arduino-deps.txt` (einige Minuten). `doctor` muss bei Node, arduino-cli, Board-Paket und Bibliothek `OK` zeigen. Unter Windows legt `setup` die Bibliotheken nach `C:\Dev\arduino-user`.

**Nur Linux:** Zeigt `doctor` bei `dialout` ein `FEHLT`, dem Nutzer `sudo usermod -aG dialout $USER` nennen (nicht selbst ausführen) und **neu starten** lassen, Abmelden reicht oft nicht. Danach bei A1 weitermachen.

## A2: VS Code für den Arduino einrichten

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

# Teil B: Arduino anschließen und Selbsttest

## B1: Arduino anschließen

Den Nutzer bitten, den Arduino Mega mit einem **Datenkabel** (nicht nur Ladekabel) anzustecken, und danach:

```
node scripts/arduino.mjs ports
```

Erwartet: `Arduino erkannt: Arduino Mega or Mega 2560 an COM5` (oder `/dev/ttyACM0`). Kein Port: Kabel tauschen, anderen USB-Anschluss testen, unter Windows im Geräte-Manager unter „Anschlüsse (COM & LPT)“ nachsehen. Ein Nachbau mit CH340-Chip braucht dessen Treiber.

## B2: Selbsttest starten

```
node scripts/arduino.mjs selftest
```

Das Skript kompiliert und lädt **Blink** hoch, liest 7 Sekunden die serielle Ausgabe, sendet ein „x“ und prüft, ob die Blink-Zeilen und das Echo ankommen. Beides muss `OK` zeigen. Dabei darf der Serial Monitor in VS Code **nicht** offen sein, sonst bricht der Upload nach 90 Sekunden ab.

## B3: Knöpfe in VS Code kennenlernen

Den Nutzer `firmware/Blink/Blink.ino` öffnen lassen und die Grafik im README zeigen (`docs/arduino-bedienung.png`). Er soll einmal **Prüfen** (Haken oben rechts) und einmal **Hochladen** (Pfeil) drücken. Beides muss ohne Fehler durchlaufen. Unten in der Statusleiste müssen Board und Port stehen. Steht dort `<Select …>`, `node scripts/arduino.mjs sync` ausführen und das Fenster neu laden (Strg+Shift+P, „Reload Window“).

## B4: LEDs prüfen (Nutzer muss antworten)

Dem Nutzer diese Fragen stellen und die Antworten abwarten:

1. Blinkt die Onboard-LED **„L“** (neben der Beschriftung AREF) etwa einmal pro Sekunde?
2. Serial Monitor öffnen (Steckersymbol unten). Zählt „LED an / LED aus #…“ hoch? Flackert die **TX-LED**?
3. Im Monitor **x** senden. Erscheint „Echo: x“? Flackert die **RX-LED**?

Nur wenn alle drei mit **Ja** beantwortet sind, den Monitor schließen lassen und ausführen:

```
node scripts/arduino.mjs selftest --confirm
```

Bei einem **Nein** nicht bestätigen. Stattdessen in die Fehlersuche unten gehen.

## B5: Freischaltung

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
