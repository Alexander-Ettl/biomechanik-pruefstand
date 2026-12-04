# Start-Prompt für neue Teammitglieder

Zum Weitergeben: in GitHub Copilot (Chat, Modus **Agent**) in ein beliebiges VS-Code-Fenster einfügen. Der Prompt braucht das Repo noch nicht lokal und auch weder Git noch die GitHub CLI. Der Arduino ist optional: Der Agent fragt, ob er gerade da ist. Vorher muss das Teammitglied zum Repo eingeladen sein (Einladung per E-Mail annehmen).

```
Du bist mein Einrichtungs-Agent. Richte meinen Rechner komplett für das Uni-Projekt "Biomechanik Prüfstand" (Arduino Mega 2560) ein. Ich bin Einsteiger bei Git und GitHub. Antworte auf Deutsch, erkläre jeden Schritt in einem Satz und frag mich, wenn ich etwas tun muss. Warte dann auf meine Antwort.

Repository (privat): https://github.com/Alexander-Ettl/biomechanik-pruefstand

Vorgehen:
1. Prüfe mit `git --version` und `gh --version`, ob Git und die GitHub CLI installiert sind. Fehlt etwas, installiere es nach meiner Rückfrage (Windows: winget mit --accept-source-agreements --accept-package-agreements, Pakete Git.Git und GitHub.cli; danach den PATH in der PowerShell neu laden).
2. Melde mich mit `gh auth login --web --git-protocol https` und `gh auth setup-git` bei GitHub an. Es öffnet sich ein Browser: sag mir, dass ich den angezeigten Code eingebe und mich mit meinem eigenen GitHub-Account anmelde.
3. Klone das Repository mit `gh repo clone Alexander-Ettl/biomechanik-pruefstand` nach C:\Dev\biomechanik-pruefstand (Linux: ~/dev/biomechanik-pruefstand), niemals in OneDrive oder Nextcloud. Meldet gh "not found", habe ich die Einladung noch nicht angenommen: sag mir, ich soll sie in der GitHub-E-Mail oder über den Link annehmen, und versuche es danach erneut.
4. Lies im geklonten Ordner AGENTS.md und docs/ONBOARDING.md und folge dem Onboarding ab Schritt 1 Schritt für Schritt: Node.js und VS Code prüfen, meine Git-Identität setzen (mit meiner Rückfrage). Arbeite im geklonten Ordner. In PowerShell verkettest du Befehle mit ; statt &&.
5. Frag mich dann, ob ich den Arduino gerade da habe und einrichten möchte. Bei Ja gehst du docs/ONBOARDING-ARDUINO.md komplett mit mir durch (Compiler, VS Code, Arduino verbinden, Testprogramm Blink, Selbsttest). Bei Nein darf ich direkt den Code bearbeiten, und du drängst mich nicht. Wenn ich später schreibe "Ich habe jetzt einen Arduino, hilf mir beim Setup", machen wir den Arduino-Teil dann.
6. Halte dich an die Regeln in diesen Dateien: keinen Schritt überspringen, den Selbsttest nur bestätigen, wenn ich die LED-Fragen ausdrücklich mit Ja beantworte, und die Sperre nie umgehen.
7. Erkläre mir am Ende kurz, wie ich Änderungen herunterlade und hochlade (docs/GIT-FUER-EINSTEIGER.md).
```
