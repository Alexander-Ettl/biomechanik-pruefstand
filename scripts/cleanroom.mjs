#!/usr/bin/env node
// Reinraum-Test für das Onboarding: Ein frisches VS Code ohne unsere Erweiterungen und Einstellungen,
// ein frischer Klon aus GitHub, eigene Arduino-Ordner. So erlebt der Agent den Rechner wie Luca.
//
//   node scripts/cleanroom.mjs start     neuen Reinraum anlegen und VS Code darin öffnen
//   node scripts/cleanroom.mjs check     Ergebnis prüfen (nach dem Lauf des Agents)
//   node scripts/cleanroom.mjs clean     Reinraum löschen
//
// Der Reinraum liegt unter ~/dev/cleanroom (Windows: C:\Dev\cleanroom), nie in Nextcloud oder OneDrive.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, platform } from 'node:os';
import { join } from 'node:path';

const isWin = platform() === 'win32';
const base = join(isWin ? 'C:\\Dev' : join(homedir(), 'dev'), 'cleanroom');
const pointer = join(base, 'latest.txt');
const PROMPT = `Richte meinen Rechner für den Prüfstand ein. Folge Schritt für Schritt docs/ONBOARDING.md:
Umgebung installieren, VS Code einrichten, Arduino verbinden, das Testprogramm Blink
hochladen und mit mir den Selbsttest durchgehen. Frag mich, wenn ich etwas tun muss.`;

function sh(cmd, args, opts = {}) {
  return spawnSync(cmd, args, { encoding: 'utf8', shell: isWin, ...opts });
}

function layout(dir) {
  return {
    dir,
    repo: join(dir, 'biomechanik-pruefstand'),
    userData: join(dir, 'vscode-data'),
    ext: join(dir, 'vscode-extensions'),
    arduino: join(dir, 'arduino'),
  };
}

function envFor(l) {
  const a = l.arduino;
  return {
    ...process.env,
    ARDUINO_DIRECTORIES_DATA: join(a, 'data'),
    ARDUINO_DIRECTORIES_USER: join(a, 'user'),
    ARDUINO_DIRECTORIES_DOWNLOADS: join(a, 'data', 'staging'),
    VSCODE_EXTENSIONS: l.ext,
  };
}

function current() {
  if (!existsSync(pointer)) { console.error('Kein Reinraum vorhanden. Zuerst: node scripts/cleanroom.mjs start'); process.exit(1); }
  return layout(readFileSync(pointer, 'utf8').trim());
}

function start() {
  const origin = sh('git', ['remote', 'get-url', 'origin']).stdout.trim();
  if (!origin) { console.error('Kein git-Remote "origin" gefunden.'); process.exit(1); }
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const l = layout(join(base, stamp));
  mkdirSync(l.dir, { recursive: true });
  console.log(`Klone ${origin} ...`);
  const c = sh('git', ['clone', '--quiet', origin, l.repo], { stdio: 'inherit' });
  if (c.status !== 0) { console.error('Klonen fehlgeschlagen.'); process.exit(1); }
  writeFileSync(pointer, l.dir + '\n');
  const child = spawn('code', ['--new-window', '--user-data-dir', l.userData, '--extensions-dir', l.ext, l.repo], {
    env: envFor(l), detached: true, stdio: 'ignore', shell: isWin,
  });
  child.unref();
  console.log(`
Reinraum bereit: ${l.dir}
Es öffnet sich ein frisches VS Code ohne Erweiterungen, Einstellungen und Arduino-Pakete.

  1. "Ja, ich vertraue den Autoren" klicken.
  2. Im Chat bei GitHub Copilot anmelden (Strg+Alt+I), Modus "Agent" wählen.
  3. Diesen Text einfügen und senden:

${PROMPT.split('\n').map((x) => '     ' + x).join('\n')}

  4. Dem Agent bei Rückfragen antworten. Arduino per USB angesteckt lassen.
  5. Zum Schluss auswerten: node scripts/cleanroom.mjs check`);
}

function check() {
  const l = current();
  const env = envFor(l);
  const rows = [];
  const add = (ok, what, detail = '') => rows.push({ ok, what, detail });
  const read = (p) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return undefined; } };

  const exts = sh('code', ['--list-extensions', '--extensions-dir', l.ext, '--user-data-dir', l.userData], { env }).stdout.split(/\r?\n/);
  add(exts.includes('vscode-arduino.vscode-arduino-community'), 'Arduino-Erweiterung im Reinraum installiert');
  add(!exts.includes('hitech-corporation.vs-arduino'), 'VS Arduino (HiTECH) nicht installiert');
  add(!exts.includes('llvm-vs-code-extensions.vscode-clangd'), 'Clangd nicht installiert');

  add(existsSync(join(l.repo, '.tools', process.platform === 'win32' ? 'arduino-cli.exe' : 'arduino-cli')), 'arduino-cli im Klon (setup gelaufen)');
  const cores = sh('node', ['scripts/arduino.mjs', 'doctor'], { cwd: l.repo, env }).stdout;
  add(!/FEHLT/.test(cores.replace(/Selbsttest bestanden[^\n]*/, '')), 'doctor ohne FEHLT (CLI, Paket, Bibliothek)', cores.split('\n').filter((x) => /FEHLT/.test(x)).join(' | '));
  add(existsSync(join(l.arduino, 'data', 'packages', 'arduino')), 'Board-Paket in den frischen Arduino-Ordnern installiert (nicht aus dem Alltags-Profil)');
  add(existsSync(join(l.arduino, 'user', 'libraries', 'HX711')), 'HX711 in den frischen Arduino-Ordnern installiert');

  const cfg = read(join(l.repo, '.vscode', 'arduino.json'));
  add(cfg?.board === 'arduino:avr:mega' && Boolean(cfg?.port), '.vscode/arduino.json mit Board und Port', cfg ? `Port ${cfg.port ?? 'fehlt'}` : 'Datei fehlt');
  const st = read(join(l.repo, '.tools', 'selftest.json'));
  add(Boolean(st?.auto?.ok), 'Selbsttest automatisch bestanden (Blink hochgeladen, Echo)');
  add(Boolean(st?.confirmed), 'Selbsttest vom Nutzer bestätigt (LEDs gesehen)');

  for (const r of rows) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.what}${r.detail ? `  (${r.detail})` : ''}`);
  const failed = rows.filter((r) => !r.ok).length;
  console.log(failed ? `\n${failed} Punkt(e) offen.` : '\nAlles bestanden: Das Onboarding funktioniert von null an.');
  process.exit(failed ? 1 : 0);
}

function clean() {
  if (!existsSync(base)) return console.log('Nichts zu löschen.');
  rmSync(base, { recursive: true, force: true });
  console.log(`${base} gelöscht.`);
}

const cmd = process.argv[2];
if (cmd === 'start') start();
else if (cmd === 'check') check();
else if (cmd === 'clean') clean();
else console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter((x) => x.startsWith('//')).map((x) => x.slice(3)).join('\n'));
