# Onboarding: Rechner einrichten

Anleitung für den KI-Agent (Copilot, Claude, Codex, Gemini …) und für Menschen. Ziel: Ein neuer Rechner (Windows oder Linux) ist so eingerichtet, dass der Nutzer den Code bearbeiten und über GitHub austauschen kann. **Den Arduino braucht er dafür nicht.** Wer ihn hat, richtet ihn in Schritt 2 mit ein, wer nicht, kann das jederzeit später nachholen.

## Regeln für den Agent

- Führe die Schritte **der Reihe nach** aus. Überspringe keinen Schritt und fasse keine zusammen.
- Erkläre dem Nutzer vor jedem Schritt in einem Satz, was passiert. Nutzer ist Einsteiger bei Git und GitHub.
- Wenn ein Schritt eine Handlung des Nutzers braucht, sage genau, was er tun soll, und **warte auf seine Antwort**.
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

Danach in diesem Ordner weiterarbeiten (`cd` bzw. `git -C`), `AGENTS.md` lesen und mit Schritt 1 weitermachen. Läuft der Chat in einem anderen VS-Code-Fenster als dem Projektordner, ist das in Ordnung: Der Chat bleibt bestehen, der Projektordner wird in einem eigenen Fenster geöffnet (`code <Ordner>`).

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

## Schritt 2: Hast du den Arduino da?

Den Nutzer fragen, am besten mit diesen Worten:

> Hey, hast du den Arduino gerade da und möchtest ihn jetzt einrichten? Das dauert etwa eine Viertelstunde. Du kannst es auch später machen, den Code bearbeiten kannst du schon jetzt.

- **Ja:** `docs/ONBOARDING-ARDUINO.md` komplett durchgehen (Teil A und Teil B, am Ende der Selbsttest).
- **Nein:** Nicht drängen. Den Nutzer **direkt den Code bearbeiten lassen**: Dateien in `firmware/` ändern, `git pull`, committen, pushen (`docs/GIT-FUER-EINSTEIGER.md`). Alles läuft normal, nur das Hochladen auf einen Arduino ist gesperrt. Biete einmal an, **nur den Compiler** einzurichten (Teil A in `docs/ONBOARDING-ARDUINO.md`, kein Arduino nötig), damit er seinen Code prüfen kann. Lehnt er ab, ist das Onboarding fertig.

Dem Nutzer am Ende sagen:

> Wenn du später einen Arduino hast, schreib mir einfach: „Ich habe jetzt einen Arduino, hilf mir beim Setup.“ Dann gehen wir das gemeinsam durch.
