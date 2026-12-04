# Biomechanik: Wundverschluss-Prüfstand

Firmware und Werkzeug für den Prüfstand (Arduino Mega 2560, HX711-Wägezelle, A4988-Schrittmotortreiber). Läuft unter Windows und Linux mit denselben Versionen.

## Schnellstart für neue Teammitglieder

1. [Git](https://git-scm.com), [Node.js](https://nodejs.org) (ab Version 18) und [VS Code](https://code.visualstudio.com) installieren. Die Arduino-App brauchst du nicht.
2. Terminal öffnen, Repo klonen (GitHub fragt einmal nach dem Login) und in VS Code öffnen:

   ```
   git clone https://github.com/Alexander-Ettl/biomechanik-pruefstand.git C:\Dev\biomechanik-pruefstand
   code C:\Dev\biomechanik-pruefstand
   ```

   Unter Linux: `~/dev/biomechanik-pruefstand`.
3. Arduino Mega per USB anstecken, den Chat öffnen (Strg+Alt+I, Modus **Agent**) und diesen Text einfügen:

   ```
   Richte meinen Rechner für den Prüfstand ein. Folge Schritt für Schritt docs/ONBOARDING.md:
   Umgebung installieren, VS Code einrichten, Arduino verbinden, das Testprogramm Blink
   hochladen und mit mir den Selbsttest durchgehen. Frag mich, wenn ich etwas tun muss.
   ```

Der Agent installiert alles, verbindet den Arduino, richtet VS Code ein und lädt das Testprogramm hoch. Danach sagt er dir, was du an den LEDs prüfen sollst. **Erst wenn du den Selbsttest bestanden hast, sind die übrigen Sketches freigeschaltet.** Ohne Agent geht es von Hand mit [docs/ONBOARDING.md](docs/ONBOARDING.md).

## Einmalig einrichten

Voraussetzungen: [Git](https://git-scm.com), [Node.js](https://nodejs.org) ab Version 18 und VS Code. Die Arduino-App brauchst du nicht.

```
git clone https://github.com/Alexander-Ettl/biomechanik-pruefstand.git
cd biomechanik-pruefstand
node scripts/arduino.mjs setup
node scripts/arduino.mjs doctor
```

`setup` lädt arduino-cli, das AVR-Paket und die Bibliotheken in exakt den Versionen aus [`arduino-deps.txt`](arduino-deps.txt). Den Ordner `.tools/` und die Build-Ausgabe legt es lokal an, beides ist nicht im Repository.

**Pfad:** Klone das Repository nach `C:\Dev` (Windows) bzw. `~/dev` (Linux), nicht in OneDrive oder Nextcloud.

**Nur Linux:** Damit der Upload Zugriff auf den Port hat, einmalig `sudo usermod -aG dialout $USER` ausführen und danach den Rechner neu starten (Abmelden reicht oft nicht).

## In VS Code

![Arduino in VS Code: Port, Prüfen, Hochladen, Monitor, Chat](docs/arduino-bedienung.png)

Öffne den Ordner in VS Code und installiere die empfohlene Erweiterung **Arduino Community Edition**. Falls „VS Arduino“ (HiTECH) installiert ist, deinstalliere es, sonst kollidieren die Tastenkürzel.

Beim ersten Öffnen zustimmen: **„Ja, ich vertraue den Autoren“** (sonst bleibt die Erweiterung aus) und **„Automatische Aufgaben zulassen“** (trägt den Port selbst ein). Board und Programmer sind schon eingestellt, `setup` legt sie in `.vscode/arduino.json` an.

**Mit mehreren Projekten in einem Workspace:** Das Repo als Ordner hinzufügen. Die Erweiterung nimmt den ersten Ordner, in dem `.vscode/arduino.json` liegt. Weil Ordner-Einstellungen im Multi-Root-Workspace für Erweiterungen nicht gelten, einmal in die Benutzereinstellungen: `"arduino.useArduinoCli": true`, `"arduino.followActiveEditorSketch": true`.

## Ohne Editor (auch für KI-Agents)

Die Agent-Regeln stehen in [`AGENTS.md`](AGENTS.md). Sie gelten für GitHub Copilot, Claude, Codex, Gemini und andere gleichermaßen. Copilot liest zusätzlich `.github/copilot-instructions.md` und den Skill in `.claude/skills/`. In VS Code gibt es außerdem Aufgaben unter *Terminal → Aufgabe ausführen* (Umgebung prüfen, alles kompilieren, Sketch hochladen).

```
node scripts/arduino.mjs ports                 # Board erkennen
node scripts/arduino.mjs compile LoadCellTest  # oder: all
node scripts/arduino.mjs upload  LoadCellTest  # Port wird automatisch erkannt
node scripts/arduino.mjs monitor               # serielle Ausgabe, 115200 Baud
node scripts/arduino.mjs selftest              # Blink hochladen und prüfen (schaltet die übrigen Sketches frei)
```

## Sketches

| Ordner | Zweck |
| --- | --- |
| `firmware/Blink` | Funktionstest: Onboard-LED blinkt, Serial-Echo (prüft Upload und Verbindung) |
| `firmware/LoadCellTest` | Rohwerte der Wägezelle lesen |
| `firmware/LoadCellCalibration` | Kraft kalibrieren |
| `firmware/MotorJogTest` | Motor in kleinen Schritten bewegen |
| `firmware/LoadCellMotorTest` | Wägezelle und Motor zusammen |
| `firmware/BenchRig` | Kombinierter Prüfstandssketch |

Verdrahtung, Kalibrierung und Ablauf: [docs/Aufbau-und-Tests.md](docs/Aufbau-und-Tests.md) und [docs/Bench-Guide.html](docs/Bench-Guide.html).

## Zusammenarbeit

- Kleine Änderungen direkt auf `main`, größere über einen Branch und Pull Request.
- Neue Bibliothek: in `arduino-deps.txt` eintragen, `setup` ausführen, committen. Nie nur lokal installieren.
- Nicht ins Repository: Zugangsdaten, Messdaten-Rohdateien in großer Menge, `.tools/`, `.build/`.
