# Onboarding testen (Reinraum)

Prüft, ob ein Agent (z. B. GitHub Copilot) den Rechner von null an einrichten kann, so wie bei einem neuen Teammitglied.

```
node scripts/cleanroom.mjs start    # frischer Klon aus GitHub + frisches VS Code in eigenem Profil
node scripts/cleanroom.mjs check    # nach dem Lauf: PASS/FAIL je Punkt
node scripts/cleanroom.mjs clean    # Reinraum löschen
```

Der Reinraum liegt unter `~/dev/cleanroom` (Windows `C:\Dev\cleanroom`). VS Code läuft mit eigenem `--user-data-dir` und `--extensions-dir`, die Arduino-Pakete landen in eigenen Ordnern (`ARDUINO_DIRECTORIES_*`). Dein Alltags-VS-Code bleibt unberührt.

**Nicht abgedeckt:** Installation von Git, Node.js und VS Code selbst (sind im Test schon da), Windows-Treiber, ein anderer Arduino als der angesteckte.
