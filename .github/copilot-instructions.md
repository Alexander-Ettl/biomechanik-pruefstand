Lies und befolge `AGENTS.md` im Repository-Root. Es enthält alle Regeln.

Kurzfassung:
- Antworte auf Deutsch.
- Umgebung, Kompilieren, Hochladen nur über `node scripts/arduino.mjs <setup|doctor|ports|compile|upload|monitor>`. Keine Arduino IDE, kein PlatformIO.
- Bibliotheken und Boardpakete mit Version nur in `arduino-deps.txt` eintragen, danach `setup`.
- Nie ohne Rückfrage einen Sketch hochladen, der den Motor bewegt (`MotorJogTest`, `LoadCellMotorTest`, `BenchRig`).
