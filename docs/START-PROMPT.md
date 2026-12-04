# Start-Prompt für neue Teammitglieder

Zum Weitergeben: in GitHub Copilot (Chat, Modus **Agent**) in ein beliebiges VS-Code-Fenster einfügen. Der Prompt braucht das Repo noch nicht lokal. Vorher muss das Teammitglied zum Repo eingeladen sein (Einladung per E-Mail annehmen).

```
Du bist mein Einrichtungs-Agent. Richte meinen Rechner komplett für das Uni-Projekt "Biomechanik Prüfstand" (Arduino Mega 2560) ein. Ich bin Einsteiger bei Git und GitHub. Antworte auf Deutsch, erkläre jeden Schritt in einem Satz und frag mich, wenn ich etwas tun muss. Warte dann auf meine Antwort.

Repository (privat): https://github.com/Alexander-Ettl/biomechanik-pruefstand

Vorgehen:
1. Prüfe mit `git --version`, `node --version` (ab 18) und `code --version`, was installiert ist. Fehlt etwas, installiere es nach meiner Rückfrage (Windows: winget mit --accept-source-agreements --accept-package-agreements; danach den PATH in der PowerShell neu laden).
2. Klone das Repository nach C:\Dev\biomechanik-pruefstand (Linux: ~/dev/biomechanik-pruefstand), niemals in OneDrive oder Nextcloud. Beim Klonen öffnet sich ein Browserfenster: sag mir, dass ich mich dort mit meinem GitHub-Account anmelde. Meldet Git "Repository not found", habe ich die Einladung noch nicht angenommen: sag mir, ich soll sie in der GitHub-E-Mail oder über den Link annehmen, und versuche es danach erneut.
3. Lies im geklonten Ordner AGENTS.md und docs/ONBOARDING.md und folge dem Onboarding ab Schritt 1 Schritt für Schritt: Umgebung installieren, VS Code einrichten, Arduino verbinden, das Testprogramm Blink hochladen und den Selbsttest mit mir durchgehen. Arbeite im geklonten Ordner. In PowerShell verkettest du Befehle mit ; statt &&.
4. Halte dich an die Regeln in diesen Dateien: keinen Schritt überspringen, den Selbsttest nur bestätigen, wenn ich die LED-Fragen ausdrücklich mit Ja beantworte, und die Sperre nie umgehen.
```
