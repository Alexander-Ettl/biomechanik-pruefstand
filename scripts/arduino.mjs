#!/usr/bin/env node
// Prüfstand-Werkzeug: gleiche Umgebung auf Windows und Linux, ohne Arduino IDE.
// Nur Node.js (>= 18) nötig, keine npm-Pakete.
//
//   node scripts/arduino.mjs setup                 CLI, Board-Paket und Bibliotheken installieren
//   node scripts/arduino.mjs doctor                Umgebung und Arduino-Verbindung prüfen
//   node scripts/arduino.mjs ports                 angeschlossene Boards anzeigen
//   node scripts/arduino.mjs compile <Sketch|all>  kompilieren
//   node scripts/arduino.mjs upload <Sketch>       kompilieren und hochladen (Port wird erkannt)
//   node scripts/arduino.mjs selftest [--confirm]  Blink hochladen und prüfen; --confirm schaltet die übrigen Sketches frei
//   node scripts/arduino.mjs sync                  Port und Board für die VS-Code-Erweiterung eintragen
//   node scripts/arduino.mjs monitor [Baud]        serielle Ausgabe lesen (Standard 115200)
//   node scripts/arduino.mjs tune [Port-Nr]        Motor-Tuning-Seite (docs/Motor-Tuning.html) mit dem Arduino verbinden, Standard 8765
//   node scripts/arduino.mjs measure [Port-Nr] [--sim|--wait]  Bandversuch live (docs/Bandversuch.html, Sketch BandTest), Standard 8766;
//                                                  speichert jeden Versuch als CSV in messungen/. --sim ohne Arduino, --wait verbindet erst per Neustart-Knopf
//   node scripts/arduino.mjs serial [--send Text]... [--until Regex] [--timeout ms]
//                                                  skriptbare Sitzung (für Agents): Texte senden, Ausgabe fortlaufend ausgeben
//
// Optional: --port COM5 oder --port /dev/ttyACM0, wenn mehrere Boards hängen.
// Board: Mega 2560 oder Uno R3 werden am Port erkannt; ohne Arduino gilt Mega (--board uno|mega erzwingt).

import { measureLink } from './measure-link.mjs';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { accessSync, appendFileSync, constants, existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { homedir, platform, arch } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const isWin = platform() === 'win32';
const toolDir = join(root, '.tools');
const cliPath = join(toolDir, isWin ? 'arduino-cli.exe' : 'arduino-cli');
// Unterstützte Boards. Beim Hochladen wird das Board des erkannten Ports genommen, sonst Mega (oder --board uno|mega).
const BOARDS = {
  mega: { fqbn: 'arduino:avr:mega:cpu=atmega2560', prefix: 'arduino:avr:mega', editor: { board: 'arduino:avr:mega', configuration: 'cpu=atmega2560' } },
  uno: { fqbn: 'arduino:avr:uno', prefix: 'arduino:avr:uno', editor: { board: 'arduino:avr:uno', configuration: undefined } },
};
let boardKey = 'mega';
const BOARD_GET = () => BOARDS[boardKey].fqbn;
const buildDir = (name) => join(root, '.build', boardKey, name);

// --- Versionen kommen aus arduino-deps.txt (eine Stelle für alle Rechner) ---
function readDeps() {
  const deps = { cli: '', cores: [], libs: [] };
  for (const raw of readFileSync(join(root, 'arduino-deps.txt'), 'utf8').split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    if (!line) continue;
    const [kind, ...rest] = line.split(/\s+/);
    const value = rest.join(' ');
    if (kind === 'cli') deps.cli = value;
    else if (kind === 'core') deps.cores.push(value);
    else if (kind === 'lib') deps.libs.push(value);
  }
  return deps;
}

function run(args, { quiet = false, timeout } = {}) {
  const r = spawnSync(cliPath, ['--no-color', ...args], { cwd: root, encoding: 'utf8', timeout, stdio: quiet ? 'pipe' : ['inherit', 'inherit', 'inherit'] });
  if (r.error?.code === 'ETIMEDOUT') return { ...r, status: null, timedOut: true };
  if (r.error) throw r.error;
  return r;
}

// avrdude 8 dreht bei belegtem Port mit 100 % CPU endlos weiter. Nach dem Timeout aufräumen.
function killAvrdude() {
  if (isWin) spawnSync('taskkill', ['/IM', 'avrdude.exe', '/F'], { stdio: 'ignore' });
  else spawnSync('pkill', ['-f', 'tools/avrdude'], { stdio: 'ignore' });
}

function needCli() {
  if (!existsSync(cliPath)) die('arduino-cli fehlt. Zuerst ausführen: node scripts/arduino.mjs setup');
}

function die(msg) {
  console.error(`\nFehler: ${msg}`);
  process.exit(1);
}

async function installCli(version) {
  const os = { win32: 'Windows', linux: 'Linux', darwin: 'macOS' }[platform()];
  const cpu = { x64: '64bit', arm64: 'ARM64' }[arch()];
  if (!os || !cpu) die(`Plattform ${platform()}/${arch()} wird nicht unterstützt.`);
  const file = `arduino-cli_${version}_${os}_${cpu}.${isWin ? 'zip' : 'tar.gz'}`;
  const url = `https://github.com/arduino/arduino-cli/releases/download/v${version}/${file}`;
  mkdirSync(toolDir, { recursive: true });
  console.log(`Lade arduino-cli ${version} ...`);
  const res = await fetch(url);
  if (!res.ok) die(`Download fehlgeschlagen (${res.status}): ${url}`);
  const archive = join(toolDir, file);
  writeFileSync(archive, Buffer.from(await res.arrayBuffer()));
  // tar liegt auf Windows 10/11 und Linux bereits vor und entpackt beide Formate.
  const t = spawnSync('tar', ['-xf', archive, '-C', toolDir, isWin ? 'arduino-cli.exe' : 'arduino-cli'], { stdio: 'inherit' });
  rmSync(archive, { force: true });
  if (t.status !== 0) die('Entpacken fehlgeschlagen.');
}

async function setup() {
  const deps = readDeps();
  const have = existsSync(cliPath) && run(['version', '--format', 'json'], { quiet: true }).stdout?.includes(`"VersionString": "${deps.cli}"`);
  if (!have) await installCli(deps.cli);
  if (isWin) {
    // Bibliotheken nicht in Dokumente/OneDrive ablegen.
    const user = 'C:\\Dev\\arduino-user';
    mkdirSync(user, { recursive: true });
    run(['config', 'set', 'directories.user', user]);
  }
  run(['core', 'update-index']);
  for (const core of deps.cores) {
    if (run(['core', 'install', core]).status !== 0) die(`Board-Paket ${core} nicht installiert.`);
  }
  for (const lib of deps.libs) {
    if (run(['lib', 'install', lib]).status !== 0) die(`Bibliothek ${lib} nicht installiert.`);
  }
  syncEditorConfig();
  console.log('\nFertig. Prüfen mit: node scripts/arduino.mjs doctor');
}

// VS-Code-Erweiterung "Arduino Community Edition" liest .vscode/arduino.json (pro Rechner, nicht im Repo).
// Board, Programmer und Sketch werden nur ergänzt, wenn sie fehlen. Der Port wird bei jedem Aufruf
// auf den erkannten Mega gesetzt (COM5 bei Luca, /dev/ttyACM0 bei Alexander) und die Erweiterung zeigt ihn sofort an.
function syncEditorConfig({ quiet = false } = {}) {
  const file = join(root, '.vscode', 'arduino.json');
  let cfg = {};
  if (existsSync(file)) {
    try { cfg = JSON.parse(readFileSync(file, 'utf8')); } catch { cfg = {}; }
  }
  const before = JSON.stringify(cfg);
  cfg.board ??= 'arduino:avr:mega';
  cfg.configuration ??= 'cpu=atmega2560';
  cfg.programmer ??= 'avrispmkii'; // wird nur für "Upload Using Programmer" gebraucht, die Statusleiste braucht einen Wert
  cfg.sketch ??= 'firmware/LoadCellTest/LoadCellTest.ino';
  cfg.output ??= '.build';
  if (existsSync(cliPath)) {
    const { mega } = detect();
    if (mega.length === 1) {
      cfg.port = mega[0].port.address;
      cfg.board = BOARDS[boardKey].editor.board;
      if (BOARDS[boardKey].editor.configuration) cfg.configuration = BOARDS[boardKey].editor.configuration; else delete cfg.configuration;
    }
  }
  if (JSON.stringify(cfg) !== before) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(cfg, null, 2) + '\n');
    if (!quiet) console.log(`.vscode/arduino.json aktualisiert (Board ${cfg.board}, Port ${cfg.port ?? 'noch keiner'}).`);
  }
}

function detect(portArg, fail = die) {
  const r = run(['board', 'list', '--format', 'json'], { quiet: true, timeout: 10000 });
  if (r.status !== 0) fail(`board list fehlgeschlagen: ${r.stderr}`);
  const list = JSON.parse(r.stdout).detected_ports ?? [];
  const serial = list.filter((p) => p.port.protocol === 'serial');
  const mega = serial.filter((p) => p.matching_boards?.some((b) => Object.values(BOARDS).some((x) => b.fqbn?.startsWith(x.prefix))));
  const chosen = portArg ? serial.find((p) => p.port.address === portArg) : mega.length === 1 ? mega[0] : undefined;
  const key = chosen && Object.keys(BOARDS).find((k) => chosen.matching_boards?.some((b) => b.fqbn?.startsWith(BOARDS[k].prefix)));
  if (key && !boardOverride) boardKey = key;
  return { serial, mega, chosen };
}

function ports(portArg) {
  needCli();
  const { serial, mega, chosen } = detect(portArg);
  if (!serial.length) die('Kein serieller Port gefunden. USB-Kabel prüfen (Datenkabel, nicht nur Ladekabel).');
  for (const p of serial) {
    const board = p.matching_boards?.[0]?.name ?? 'unbekanntes Gerät';
    console.log(`${p.port.address}\t${board}`);
  }
  if (chosen) {
    const name = chosen.matching_boards?.[0]?.name ?? 'Gerät';
    console.log(`\nArduino erkannt: ${name} an ${chosen.port.address} (Board ${boardKey})`);
  } else if (mega.length > 1) {
    die('Mehrere Arduinos (Mega/Uno) gefunden. Mit --port angeben.');
  } else {
    console.log('\nKein Arduino Mega oder Uno erkannt.');
  }
  return chosen;
}

// Wer hält den Port gerade? Auf Linux/macOS per fuser/lsof, auf Windows nicht prüfbar.
function portHolders(port) {
  if (isWin) return [];
  const pids = new Set();
  const f = spawnSync('fuser', [port], { encoding: 'utf8' });
  for (const m of `${f.stdout ?? ''} ${f.stderr ?? ''}`.matchAll(/\b(\d+)\b/g)) pids.add(m[1]);
  if (f.error) {
    const l = spawnSync('lsof', ['-t', port], { encoding: 'utf8' });
    for (const m of (l.stdout ?? '').matchAll(/\d+/g)) pids.add(m[0]);
  }
  pids.delete(String(process.pid));
  return [...pids].map((pid) => {
    const c = spawnSync('ps', ['-o', 'comm=', '-p', pid], { encoding: 'utf8' }).stdout.trim();
    return { pid, name: c || '?' };
  });
}

function requirePortFree(port, fail = die) {
  const holders = portHolders(port);
  if (!holders.length) return;
  const list = holders.map((h) => `${h.name} (PID ${h.pid})`).join(', ');
  const editor = holders.some((h) => /^(code|codium|electron|antigravity)/i.test(h.name));
  fail(`${port} ist belegt von ${list}.${editor ? ' Das ist vermutlich der Serial Monitor im Editor: im Monitor-Panel "Stop Monitoring" klicken (oder Panel schließen) und nicht neu öffnen.' : ' Programm beenden, dann erneut.'}`);
}

function sketchDir(name) {
  const dir = join(root, 'firmware', name);
  if (!existsSync(join(dir, `${name}.ino`))) {
    const known = readdirSync(join(root, 'firmware')).join(', ');
    die(`Sketch "${name}" nicht gefunden. Vorhanden: ${known}`);
  }
  return dir;
}

function compile(name) {
  needCli();
  const names = name === 'all' ? readdirSync(join(root, 'firmware')) : [name];
  for (const n of names) {
    console.log(`\n== Kompiliere ${n} (${boardKey})`);
    const r = run(['compile', '--fqbn', BOARD_GET(), '--build-path', buildDir(n), sketchDir(n)]);
    if (r.status !== 0) die(`${n} lässt sich nicht kompilieren.`);
  }
}

function upload(name, portArg) {
  needCli();
  requireSelftest(name);
  const chosen = ports(portArg);
  if (!chosen) die('Kein eindeutiger Arduino-Port. Board anschließen oder --port angeben.');
  const port = chosen.port.address;
  // Ohne Rechte hängt avrdude 8 mit 100 % CPU, statt sauber abzubrechen. Deshalb vorher prüfen.
  if (!isWin) {
    try { accessSync(port, constants.R_OK | constants.W_OK); } catch {
      die(`Kein Zugriff auf ${port}. Einmalig: sudo usermod -aG dialout $USER, danach ab- und anmelden.`);
    }
  }
  requirePortFree(port);
  compile(name);
  console.log(`\n== Lade ${name} auf ${port} hoch`);
  const r = run(['upload', '--fqbn', BOARD_GET(), '--port', port, '--input-dir', buildDir(name), sketchDir(name)], { timeout: 90000 });
  if (r.timedOut) {
    killAvrdude();
    die(`Upload nach 90 s abgebrochen: ${port} ist vermutlich belegt. Serial Monitor in VS Code (Stecker/X-Symbol unten) und andere Programme schließen, dann erneut.`);
  }
  if (r.status !== 0) die(`Upload fehlgeschlagen. ${isWin ? 'Serial Monitor oder Arduino IDE schließen, die den Port belegen.' : 'Zugriff auf den Port? Gruppe dialout nötig (siehe doctor).'}`);
  console.log('\nUpload erfolgreich.');
}

function monitor(baud, portArg) {
  needCli();
  const chosen = ports(portArg);
  if (!chosen) die('Kein Arduino-Port gefunden.');
  requirePortFree(chosen.port.address);
  run(['monitor', '--port', chosen.port.address, '--config', `baudrate=${baud}`]);
}

function doctor(portArg) {
  const deps = readDeps();
  const ok = (c, msg) => console.log(`${c ? 'OK     ' : 'FEHLT  '} ${msg}`);
  ok(Number(process.versions.node.split('.')[0]) >= 18, `Node ${process.versions.node}`);
  const has = (cmd, args) => { try { return spawnSync(cmd, args, { stdio: 'ignore' }).status === 0; } catch { return false; } };
  const out = (cmd, args) => { try { return spawnSync(cmd, args, { encoding: 'utf8' }).stdout.trim(); } catch { return ''; } };
  ok(has('git', ['--version']), 'git');
  ok(has('gh', ['--version']), 'GitHub CLI (gh)');
  ok(has('gh', ['auth', 'status']), 'bei GitHub angemeldet (gh auth login)');
  const gitName = out('git', ['config', 'user.name']);
  const gitMail = out('git', ['config', 'user.email']);
  ok(Boolean(gitName && gitMail), `Git-Identität${gitName ? `: ${gitName} <${gitMail}>` : ' fehlt (git config --global user.name / user.email)'}`);
  const hasCli = existsSync(cliPath);
  ok(hasCli, `arduino-cli ${deps.cli}`);
  if (!hasCli) return console.log('\n-> Nur nötig zum Prüfen und Hochladen von Code: node scripts/arduino.mjs setup (docs/ONBOARDING-ARDUINO.md)');
  const cores = run(['core', 'list', '--format', 'json'], { quiet: true }).stdout;
  for (const c of deps.cores) ok(cores.includes(`"id": "${c.split('@')[0]}"`) && cores.includes(`"installed_version": "${c.split('@')[1]}"`), `Board-Paket ${c}`);
  const libs = run(['lib', 'list', '--format', 'json'], { quiet: true }).stdout;
  for (const l of deps.libs) {
    const [n, v] = l.split('@');
    ok(libs.includes(`"name": "${n}"`) && libs.includes(`"version": "${v}"`), `Bibliothek ${l}`);
  }
  if (platform() === 'linux') {
    const groups = spawnSync('id', ['-nG'], { encoding: 'utf8' }).stdout.split(/\s+/);
    const g = groups.includes('dialout');
    ok(g, 'Benutzer in Gruppe dialout (Zugriff auf /dev/ttyACM0)');
    if (!g) console.log('       -> sudo usermod -aG dialout $USER   (danach ab- und anmelden)');
  }
  const st = readSelftest();
  console.log(`${st.confirmed ? 'OK     ' : 'OFFEN  '} Selbsttest${st.confirmed ? ' bestanden' : ' noch nicht gemacht (nur zum Hochladen nötig, docs/ONBOARDING-ARDUINO.md)'}`);
  console.log('');
  const found = detect(portArg);
  if (found.chosen) console.log(`Arduino erkannt: ${found.chosen.matching_boards?.[0]?.name ?? 'Gerät'} an ${found.chosen.port.address}`);
  else console.log('Arduino: nicht angeschlossen (nur zum Hochladen nötig)');
}

// --- Selbsttest: Blink hochladen, Serial automatisch prüfen, Mensch bestätigt LEDs ---
const SELFTEST_FILE = join(toolDir, 'selftest.json');
const SELFTEST_SKETCH = 'Blink';

function readSelftest() {
  try { return JSON.parse(readFileSync(SELFTEST_FILE, 'utf8')); } catch { return {}; }
}

function writeSelftest(data) {
  mkdirSync(toolDir, { recursive: true });
  writeFileSync(SELFTEST_FILE, JSON.stringify(data, null, 2) + '\n');
}

function requireSelftest(sketch) {
  if (sketch === SELFTEST_SKETCH) return;
  if (!readSelftest().confirmed) {
    die(`Hochladen ist noch gesperrt: Erst den Arduino einrichten und den Selbsttest bestehen (docs/ONBOARDING-ARDUINO.md). Mit einem Agent: "Ich habe jetzt einen Arduino, hilf mir beim Setup."`);
  }
}

// Liest `ms` Millisekunden lang die serielle Ausgabe; schickt optional nach `sendAfter` ms ein Zeichen.
function readSerial(port, ms, send, sendAfter) {
  return new Promise((resolve, reject) => {
    const p = spawn(cliPath, ['--no-color', 'monitor', '--port', port, '--config', 'baudrate=115200', '--quiet', '--raw'], { cwd: root, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', reject);
    if (send) setTimeout(() => { try { p.stdin.write(send); } catch { /* Monitor schon beendet */ } }, sendAfter);
    setTimeout(() => p.kill(), ms);
    p.on('close', () => resolve({ out, err }));
  });
}

// Skriptbare serielle Sitzung für Agents. Der Mega startet beim Öffnen des Ports neu, deshalb
// wartet --send 2,5 s (Bootloader) und schickt dann jeden Text mit Zeilenende. Ausgabe läuft sofort durch.
//   serial --send "r" --until "Rauschen" --timeout 15000
// --boot ms: Wartezeit nach dem Öffnen (Uno braucht etwa 4500), --gap ms: Abstand zwischen mehreren --send (Standard 600).
async function serial(args, portArg) {
  needCli();
  const sends = [];
  let until = null;
  let timeout = 15000;
  let boot = 2500;
  let gap = 600;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--send') sends.push(args[++i] ?? '');
    else if (args[i] === '--until') until = new RegExp(args[++i] ?? '', 'i');
    else if (args[i] === '--timeout') timeout = Number(args[++i]);
    else if (args[i] === '--boot') boot = Number(args[++i]);
    else if (args[i] === '--gap') gap = Number(args[++i]);
    else die(`serial: unbekannte Option ${args[i]}`);
  }
  const chosen = ports(portArg);
  if (!chosen) die('Kein Arduino-Port gefunden.');
  const port = chosen.port.address;
  requirePortFree(port);
  console.log(`== Serial ${port}, Zeitlimit ${timeout} ms${until ? `, Ende bei /${until.source}/` : ''}`);
  await new Promise((done) => {
    const p = spawn(cliPath, ['--no-color', 'monitor', '--port', port, '--config', 'baudrate=115200', '--quiet', '--raw'], { cwd: root, stdio: ['pipe', 'pipe', 'inherit'] });
    let buf = '';
    let finished = false;
    const finish = (why) => { if (finished) return; finished = true; console.log(`\n== Ende: ${why}`); p.kill(); };
    p.stdout.on('data', (d) => {
      process.stdout.write(d);
      buf = (buf + d).slice(-4000);
      if (until && until.test(buf)) setTimeout(() => finish('Muster gefunden'), 300);
    });
    p.on('close', () => done());
    p.on('error', (e) => { console.error(e.message); done(); });
    sends.forEach((text, i) => setTimeout(() => { try { p.stdin.write(`${text}\n`); } catch { /* beendet */ } }, boot + i * gap));
    setTimeout(() => finish('Zeitlimit'), timeout);
  });
}

async function selftest(portArg, confirm) {
  needCli();
  if (confirm) {
    const st = readSelftest();
    if (!st.auto?.ok) die('Erst `selftest` ausführen: Es muss automatisch bestanden sein, bevor du bestätigen kannst.');
    writeSelftest({ ...st, confirmed: true, confirmedAt: new Date().toISOString() });
    console.log('Selbsttest bestätigt. Die übrigen Sketches sind freigeschaltet.');
    return;
  }
  writeSelftest({});
  const chosen = ports(portArg);
  if (!chosen) die('Kein Arduino gefunden. Selbsttest abgebrochen.');
  const port = chosen.port.address;
  upload(SELFTEST_SKETCH, portArg);
  console.log('\n== Lese serielle Ausgabe (7 s) und sende ein "x" ...');
  const { out, err } = await readSerial(port, 7000, 'x', 3000);
  const blink = /LED (an|aus)\s+#\d+/.test(out);
  const echo = /Echo: x/.test(out);
  const lines = out.split(/\r?\n/).filter(Boolean);
  console.log(lines.slice(0, 5).map((l) => `   ${l}`).join('\n') || '   (keine Ausgabe)');
  if (err.trim()) console.log(`   Hinweis: ${err.trim().split('\n')[0]}`);
  console.log(`\nBlink-Zeilen empfangen:  ${blink ? 'OK' : 'FEHLT'}`);
  console.log(`Echo vom Arduino:        ${echo ? 'OK' : 'FEHLT'}`);
  const ok = blink && echo;
  writeSelftest({ auto: { ok, port, at: new Date().toISOString() }, confirmed: false });
  if (!ok) die('Automatischer Teil nicht bestanden. Port belegt (Serial Monitor offen?), Kabel oder Treiber prüfen, dann erneut ausführen.');
  console.log(`
Automatischer Teil bestanden. Jetzt von Hand prüfen:
  1. Die Onboard-LED "L" (neben AREF) blinkt etwa einmal pro Sekunde.
  2. Serial Monitor (Steckersymbol unten): "LED an/aus #n" zählt hoch, die TX-LED flackert.
  3. Im Monitor "x" senden: "Echo: x" erscheint, die RX-LED flackert.
Wenn alles stimmt: node scripts/arduino.mjs selftest --confirm`);
}

// Verbindung zum Arduino über arduino-cli monitor. Liefert Zeilen und nimmt Befehle an.
function serialLink(port, onClose = () => process.exit(0)) {
  const mon = spawn(cliPath, ['--no-color', 'monitor', '--port', port, '--config', 'baudrate=115200', '--quiet', '--raw'], { cwd: root, stdio: ['pipe', 'pipe', 'inherit'] });
  const listeners = [];
  let buf = '';
  mon.stdout.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).replace(/\r$/, '');
      buf = buf.slice(i + 1);
      for (const fn of listeners) fn(line);
    }
  });
  mon.on('error', (err) => console.error(err.message));
  mon.stdin.on('error', () => mon.kill()); // EPIPE beim Abziehen
  const closed = new Promise((resolve) => mon.once('close', () => {
    console.log('arduino-cli monitor beendet.');
    resolve();
    onClose();
  }));
  return {
    label: port,
    onLine: (fn) => listeners.push(fn),
    write: (text) => { try { mon.stdin.write(`${text}\n`); } catch { /* Monitor beendet */ } },
    close: () => { mon.kill(); return closed; },
  };
}

// Lokaler Server: verbindet eine Seite aus docs/ mit dem Arduino (oder dem Simulator).
// Nur 127.0.0.1, Zugriff nur mit Token aus der Adresse, nur erlaubte Befehle werden durchgereicht.
// Schließt die Seite oder endet der Server, geht ein Stopp (x) an den Arduino (er stoppt nicht von selbst).
// keep: welche Zeilen eine neu geöffnete Seite nachgereicht bekommt.
// heartbeat: solange die Seite offen ist, alle 500 ms "ping" senden (BandTest stoppt ohne Lebenszeichen).
function startBridge({ link, pageFile, allowed, httpPort, title, heartbeat = false, keep = (line) => !line.startsWith('D,'), greeting = () => [], routes = {} }) {
  const token = randomBytes(12).toString('hex');
  const clients = new Set();
  const backlog = [];
  const broadcast = (line) => {
    if (/^(OFFLINE |CONNECTING$)/.test(line)) backlog.length = 0;
    if (keep(line)) {
      backlog.push(line);
      if (backlog.length > 200) backlog.shift();
    }
    for (const res of clients) res.write(`data: ${JSON.stringify(line)}\n\n`);
  };
  link.onLine(broadcast);
  const stopAndExit = () => { link.write('x'); setTimeout(() => { link.close(); process.exit(0); }, 400); };
  process.on('SIGINT', stopAndExit);
  process.on('SIGTERM', stopAndExit);
  if (heartbeat) setInterval(() => { if (clients.size) link.write('ping'); }, 500);

  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const hostOk = /^(127\.0\.0\.1|localhost):\d+$/.test(req.headers.host ?? '');
    const origin = req.headers.origin;
    const originOk = !origin || /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin);
    if (!hostOk || !originOk || url.searchParams.get('t') !== token) { res.writeHead(403).end('Zugriff verweigert'); return; }
    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      res.end(readFileSync(pageFile));
    } else if (req.method === 'GET' && url.pathname === '/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
      res.write(`data: ${JSON.stringify(link.connection ?? `BRIDGE verbunden mit ${link.label}`)}\n\n`);
      for (const l of greeting()) res.write(`data: ${JSON.stringify(l)}\n\n`);
      for (const l of backlog) res.write(`data: ${JSON.stringify(l)}\n\n`);
      clients.add(res);
      req.on('close', () => {
        clients.delete(res);
        if (!clients.size) link.write('x'); // Seite zu: Motor anhalten
      });
    } else if (req.method === 'POST' && url.pathname === '/restart' && link.restart) {
      link.restart().then(() => res.writeHead(204).end(), (e) => res.writeHead(409).end(e.message));
    } else if (req.method === 'POST' && routes[url.pathname]) {
      let body = '';
      req.on('data', (d) => { body += d; if (body.length > 4000) req.destroy(); });
      req.on('end', () => {
        try { const out = routes[url.pathname](body); res.writeHead(200, { 'content-type': 'text/plain' }).end(out ?? 'ok'); if (url.pathname === '/lag') for (const c of clients) for (const l of greeting()) c.write(`data: ${JSON.stringify(l)}\n\n`); } catch (e) { res.writeHead(400).end(e.message); }
      });
    } else if (req.method === 'POST' && url.pathname === '/send') {
      let body = '';
      req.on('data', (d) => { body += d; if (body.length > 200) req.destroy(); });
      req.on('end', () => {
        const line = body.trim();
        if (!allowed.test(line)) { res.writeHead(400).end('Befehl nicht erlaubt'); return; }
        if (link.write(line) === false) { res.writeHead(503).end('Arduino nicht verbunden.'); return; }
        res.writeHead(204).end();
      });
    } else {
      res.writeHead(404).end();
    }
  });
  server.on('error', (e) => die(e.code === 'EADDRINUSE' ? `Port ${httpPort} ist belegt. Andere Nummer angeben, z. B. ${httpPort + 1}.` : e.message));
  server.listen(httpPort, '127.0.0.1', () => {
    console.log(`\n${title} bereit (${link.label}). Im Browser öffnen:\n\n  http://127.0.0.1:${httpPort}/?t=${token}\n\nBeenden mit Strg+C (der Motor wird vorher angehalten).`);
  });
}

function openArduinoLink(portArg) {
  needCli();
  const chosen = ports(portArg);
  if (!chosen) die('Kein Arduino gefunden.');
  requirePortFree(chosen.port.address);
  return serialLink(chosen.port.address);
}

// Tuning-Seite: docs/Motor-Tuning.html mit dem Sketch MotorTune.
function tune(args, portArg) {
  const pageFile = join(root, 'docs', 'Motor-Tuning.html');
  if (!existsSync(pageFile)) die('docs/Motor-Tuning.html fehlt.');
  const allowed = /^(status|help|zero|go|loop|fwd|back|e|d|x|!|(f|a|v0|n|pause|ms|hold|inv) -?[0-9.]+|window [0-9]+( free)?|sweep [0-9.]+ [0-9.]+ [0-9]+)$/;
  startBridge({ link: openArduinoLink(portArg), pageFile, allowed, httpPort: Number(args.find((a) => /^\d+$/.test(a)) ?? 8765), title: 'Motor-Tuning' });
}

// Bandversuch: docs/Bandversuch.html mit dem Sketch BandTest. Jeder Versuch (RUN bis DONE/STOP)
// wird ab dem Start Zeile für Zeile als CSV in messungen/ geschrieben (plus Excel-Fassung). --sim: ohne Arduino.
function measure(args, portArg) {
  const pageFile = join(root, 'docs', 'Bandversuch.html');
  if (!existsSync(pageFile)) die('docs/Bandversuch.html fehlt.');
  const sim = args.includes('--sim');
  if (!sim) needCli();
  const link = measureLink((onClose) => {
    if (sim) return simLink();
    const fail = (msg) => { throw new Error(msg); };
    const { chosen, mega } = detect(portArg, fail);
    if (!chosen) fail(portArg ? `Port ${portArg} fehlt. USB prüfen.` : mega.length > 1
      ? 'Mehrere Arduinos erkannt. Nur den Prüfstand anschließen oder --port angeben.'
      : 'Kein Arduino erkannt. USB prüfen und „Neustart“ wählen.');
    requirePortFree(chosen.port.address, fail);
    return serialLink(chosen.port.address, onClose);
  });
  const outDir = join(root, 'messungen', ...(sim ? ['simulation'] : []));
  let status = {};
  let rec = null;
  let lastD = null;
  let syncStartMs = null; // SYNC,<ms>,start kommt direkt vor RUN: t_s = 0 liegt auf der LED-Flanke
  const emitToPage = [];
  // Jede Zeile wird sofort in zwei Dateien geschrieben, damit bei einem Absturz nichts verloren geht:
  //   <Zeit>_bandversuch.csv        Komma/Punkt (Python, Origin, Matlab, "CSV laden" auf der Seite)
  //   <Zeit>_bandversuch_excel.csv  Semikolon/Dezimalkomma mit BOM (Doppelklick im deutschen Excel)
  const PHASE = { L: 'Spannen', H: 'Halten', U: 'Entspannen', J: 'Fahrt', I: 'Stand' };
  // HX711-Verzögerung tau: gemessen auf der Seite (Reiter „Verzögerung“), gespeichert für alle Rechner im Repo.
  // Korrigierter Weg = befohlener Weg zum Zeitpunkt (Messzeit - tau), linear zwischen den Messpunkten interpoliert.
  const lagFile = join(root, 'calibration', 'hx711-verzoegerung.json');
  const tareFile = join(root, 'calibration', 'hx711-tara.json');
  const prefsFile = join(root, 'calibration', 'bandversuch-einstellungen.json');
  let lag = null;
  let tare = null;
  let prefs = null;
  try { lag = JSON.parse(readFileSync(lagFile, 'utf8')); } catch { /* noch nicht gemessen */ }
  try { tare = JSON.parse(readFileSync(tareFile, 'utf8')); } catch { /* noch nicht tariert */ }
  try { prefs = JSON.parse(readFileSync(prefsFile, 'utf8')); } catch { /* noch nicht gespeichert */ }
  const greeting = () => {
    try { prefs = JSON.parse(readFileSync(prefsFile, 'utf8')); } catch { /* noch nicht gespeichert */ }
    return [
      lag ? `LAG tau=${lag.tau_s} sd=${lag.sd_s} n=${lag.n} at=${lag.at}` : 'LAG none',
      tare ? `TARE raw=${tare.zero_raw} at=${tare.at}` : 'TARE none',
      ...(prefs ? [`PREFS ${JSON.stringify(prefs)}`] : []),
    ];
  };
  const history = []; // [ms, pos] der letzten D-Zeilen
  const posAt = (ms) => {
    if (!history.length) return NaN;
    if (ms <= history[0][0]) return history[0][1];
    for (let i = history.length - 1; i > 0; i--) {
      const [m1, p1] = history[i], [m0, p0] = history[i - 1];
      if (ms >= m0 && ms <= m1) return m1 === m0 ? p1 : p0 + (p1 - p0) * (ms - m0) / (m1 - m0);
    }
    return history.at(-1)[1];
  };
  const toExcel = (row) => {
    if (row.startsWith('#')) return row;
    if (row.startsWith('t_s,')) return 'Zeit (s);Weg (mm);Weg korrigiert (mm);Kraft (N);Phase;Zyklus;Tempo (mm/s);Pulse;Rohwert (Counts)';
    const c = row.split(',');
    c[4] = PHASE[c[4]] ?? c[4];
    return c.map((v) => (/^-?\d+\.\d+$/.test(v) ? v.replace('.', ',') : v)).join(';');
  };
  const write = (row) => {
    appendFileSync(rec.file, `${row}\n`);
    appendFileSync(rec.xls, `${toExcel(row)}\r\n`);
  };
  const localStamp = (d) => {
    const z = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}-${z(d.getMinutes())}-${z(d.getSeconds())}`;
  };
  const dataRow = (d, t, phOverride, cycOverride) => {
    const [, ms, pos, raw, f, ph, cyc, pps] = d.split(',');
    const corr = lag ? (posAt(Number(ms) - lag.tau_s * 1000) * rec.mmpp).toFixed(3) : '';
    return [t.toFixed(3), (Number(pos) * rec.mmpp).toFixed(3), corr, f, phOverride ?? ph, cycOverride ?? cyc, (Number(pps || 0) * rec.mmpp).toFixed(3), pos, raw].join(',');
  };
  link.onLine((line) => {
    if (line === 'CONNECTING' || line.startsWith('OFFLINE ')) {
      status = {};
      lastD = null;
      syncStartMs = null;
      history.length = 0;
    }
    if (line.startsWith('STATUS ')) {
      status = Object.fromEntries(line.slice(7).split(' ').map((kv) => kv.split('=')));
      // Gespeicherte Leerlauf-Tara nach Arduino-Neustart automatisch wieder setzen.
      if (status.tared === '0' && tare && Number.isFinite(tare.zero_raw)) link.write(`tare ${tare.zero_raw}`);
    }
    if (line.startsWith('OK tare raw=')) {
      const zero_raw = Number(line.slice(12).trim());
      if (Number.isFinite(zero_raw)) {
        tare = { zero_raw, at: new Date().toISOString().slice(0, 10) };
        if (!sim) {
          mkdirSync(join(root, 'calibration'), { recursive: true });
          writeFileSync(tareFile, JSON.stringify(tare, null, 2) + '\n');
          console.log(`HX711-Tara gespeichert: raw=${zero_raw} -> calibration/hx711-tara.json`);
        }
        emitToPage.push(`TARE raw=${tare.zero_raw} at=${tare.at}`);
      }
    }
    if (line.startsWith('D,')) {
      const [, ms, pos] = line.split(',');
      history.push([Number(ms), Number(pos)]);
      if (history.length > 100) history.shift();
    }
    if (line.startsWith('SYNC,')) {
      const [, ms, tag] = line.split(',');
      if (tag === 'start') syncStartMs = Number(ms);
      if (tag === 'stop' && rec) write(`# sync_led_stop_t_s=${((Number(ms) - rec.t0) / 1000).toFixed(3)} (Endblitz rot an D9, 200 ms)`);
    }
    if (line.startsWith('RUN ')) {
      const p = Object.fromEntries(line.slice(4).split(' ').map((kv) => kv.split('=')));
      const mmpp = Number(status.mmpp ?? 0.0025);
      const stamp = new Date();
      const base = join(outDir, `${localStamp(stamp)}_bandversuch`);
      mkdirSync(outDir, { recursive: true });
      rec = { file: `${base}.csv`, xls: `${base}_excel.csv`, mmpp, t0: null };
      writeFileSync(rec.xls, '\uFEFF');
      const slow = Number(p.slow) > 0 ? ` langsam_mm_s=${(Number(p.slow) * mmpp).toFixed(2)} langsam_ab_N=${p.slowF}${p.slowA === '1' ? ' knick_auto=1' : ''}` : '';
      for (const row of [
        `# Bandversuch ${stamp.toISOString()} quelle=${sim ? 'Simulation' : link.label}`,
        `# ziel_mm=${(Number(p.target) * mmpp).toFixed(2)} v_mm_s=${(Number(p.v) * mmpp).toFixed(2)} halten_s=${Number(p.hold) / 1000} zyklen=${p.cycles} kraftgrenze_N=${p.lim}${slow}`,
        `# mm_pro_puls=${mmpp} counts_pro_N=${status.cpn ?? ''} weg=befohlener Weg aus Pulsen, kraft=tariert`,
        lag ? `# verzoegerung_s=${lag.tau_s} (HX711, gemessen ${lag.at}); weg_korr_mm = Weg zum Zeitpunkt t - verzoegerung` : '# verzoegerung: nicht gemessen, weg_korr_mm leer',
        '# phase: L Spannen, H Halten, U Entspannen',
        syncStartMs !== null ? '# sync_led_start_t_s=0.000 (Startblitz grün an D8, 200 ms)' : '# sync_led: kein Signal (Firmware ohne LED)',
        't_s,weg_mm,weg_korr_mm,kraft_N,phase,zyklus,v_mm_s,pulse,raw',
      ]) write(row);
      // Letzter Wert vor dem Start = Ausgangspunkt bei Weg 0.
      if (lastD) { rec.t0 = syncStartMs ?? Number(lastD.split(',')[1]); write(dataRow(lastD, 0, 'L', 1)); }
      else rec.t0 = syncStartMs;
      syncStartMs = null;
      console.log(`Aufzeichnung läuft: ${rec.file.slice(root.length + 1)}`);
    } else if (line.startsWith('D,') && !rec) {
      lastD = line;
    } else if (rec && line.startsWith('D,')) {
      const ms = Number(line.split(',')[1]);
      rec.t0 ??= ms;
      write(dataRow(line, (ms - rec.t0) / 1000));
    } else if (rec && /^(DONE|STOP|OFFLINE |CONNECTING$)/.test(line)) {
      write(`# Ende: ${/^(DONE|STOP)/.test(line) ? line : 'Abbruch (Verbindung unterbrochen)'}`);
      const rel = rec.file.slice(root.length + 1).replaceAll('\\', '/');
      console.log(`Gespeichert: ${rel} (+ _excel.csv)`);
      emitToPage.push(`SAVED ${rel}`);
      rec = null;
    }
  });
  const routes = {
    // Seite meldet eine neue Verzögerungsmessung: prüfen und für alle Rechner speichern.
    '/lag': (body) => {
      const j = JSON.parse(body);
      if (!(j.tau_s > 0 && j.tau_s < 1 && j.n >= 3 && j.sd_s >= 0)) throw new Error('Verzögerung unplausibel');
      if (sim) { lag = { ...j, at: new Date().toISOString().slice(0, 10), quelle: 'Simulation' }; return 'nur Simulation, nicht gespeichert'; }
      lag = { tau_s: +j.tau_s.toFixed(4), sd_s: +j.sd_s.toFixed(4), n: j.n, schritte_s: j.steps?.map((v) => +v.toFixed(4)), at: new Date().toISOString().slice(0, 10), methode: '50-%-Durchgang der Kraft nach schnellen Wegsprüngen, Median' };
      writeFileSync(lagFile, JSON.stringify(lag, null, 2) + '\n');
      console.log(`HX711-Verzögerung gespeichert: ${lag.tau_s} s (${lag.n} Sprünge) -> calibration/hx711-verzoegerung.json`);
      return 'gespeichert';
    },
    // Versuchseinstellungen dauerhaft speichern, damit sie Neustarts und Updates überleben.
    '/prefs': (body) => {
      const j = JSON.parse(body);
      const keys = ['target', 'v', 'hold', 'cycles', 'lim', 'win', 'slowF', 'slowV', 'slowAuto', 'jogStep'];
      const clean = {};
      for (const k of keys) if (k in j) clean[k] = j[k];
      prefs = clean;
      if (!sim) {
        mkdirSync(join(root, 'calibration'), { recursive: true });
        writeFileSync(prefsFile, JSON.stringify(clean, null, 2) + '\n');
      }
      return 'ok';
    },
  };
  // SAVED nach der DONE/STOP-Zeile an die Seite geben (gleicher Weg wie Arduino-Zeilen).
  const pageLink = {
    get connection() { return link.connection; },
    get label() { return link.label; },
    write: link.write, close: link.close, restart: link.restart,
    onLine: (fn) => link.onLine((line) => { fn(line); while (emitToPage.length) fn(emitToPage.shift()); }),
  };
  const allowed = /^(status|help|tare( -?\d+)?|zero|release|ping|x|!|win \d+|(lim|v|a) [0-9.]+|slow \d+ [0-9.]+( [01])?|(jog|go) -?\d+|run \d+ \d+ \d+|led)$/;
  if (!args.includes('--wait')) link.restart();
  startBridge({ link: pageLink, pageFile, allowed, httpPort: Number(args.find((a) => /^\d+$/.test(a)) ?? 8766), title: sim ? 'Bandversuch (SIMULATION)' : 'Bandversuch', heartbeat: true, keep: (line) => /^(BandTest|STATUS)/.test(line), greeting, routes });
}

// Simulator für BandTest: gleiche Befehle und Zeilen, Gummiband mit Durchhang, Hysterese und Relaxation.
// Nur zum Testen der Seite ohne Arduino. Die Kurven sind erfunden.
function simLink() {
  const listeners = [];
  const out = (line) => { for (const fn of listeners) fn(line); };
  const s = { pos: 0, posF: 0, target: 0, moving: false, win: 4000, lim: 10, v: 1200, a: 80000, tared: false, zeroRaw: 0, hold: false, running: false, phase: 'I', runTarget: 0, holdMs: 0, holdUntil: 0, cycles: 0, cycle: 0, tare: 0, tareSum: 0, slow: 0, slowF: 0, slowA: 0, legSlow: false, legMaxF: 0, moveStart: 0 };
  let kRing = [], kRef = 0, kRefN = 0, kBad = 0;
  const fHist = []; // wahre Kraft im 10-ms-Raster: Mittel über 400 ms (HX711-Filter, 200 ms Verzögerung)
  const band = { slack: 3.2, h: 0, relax: 1, last: 0 }; // Durchhang in mm, Hysterese 0..1, Relaxationsfaktor
  const offset = -71345;
  const mmpp = 0.0025;
  const status = () => out(`STATUS pos=${s.pos} win=${s.win} lim=${s.lim.toFixed(2)} v=${s.v} a=${s.a} slow=${s.slow} slowF=${s.slowF} slowA=${s.slowA} tared=${+s.tared} sensor=1 hold=${+s.hold} busy=${+(s.moving || s.running)} mmpp=${mmpp.toFixed(4)} cpn=10863.1 vmax=6000`);
  const sync = (tag) => out(`SYNC,${Date.now() - t0},${tag}`);
  const stopAll = (why) => { if (s.running) sync('stop'); s.moving = false; s.running = false; s.phase = 'I'; if (s.pos === 0) s.hold = false; out(`STOP ${why} pos=${s.pos}`); };
  const force = (relaxStep = false) => {
    const x = s.pos * mmpp - band.slack;
    const dx = s.pos * mmpp - band.last;
    band.last = s.pos * mmpp;
    if (dx > 0) { band.h = Math.max(0, band.h - dx / 1.5); band.relax = Math.min(1, band.relax + dx / 2); }
    if (dx < 0) band.h = Math.min(1, band.h - dx / 1.5);
    if (relaxStep && s.phase === 'H') band.relax += (0.94 - band.relax) * 0.035;
    const f = x > 0 ? (0.5 * x + 0.004 * x * x) * (1 - 0.18 * band.h) * band.relax : 0;
    return f + (Math.random() - 0.5) * 0.008;
  };
  const startMove = (target) => {
    if (Math.abs(target) > s.win) return 'ERR window: Ziel ausserhalb, win erhoehen';
    if (target > s.pos && s.tared && !(Math.abs(force()) < s.lim)) return 'ERR Kraftgrenze erreicht, nur zurueck';
    s.target = target; s.posF = s.pos; s.moving = target !== s.pos; s.hold = true; s.moveStart = Date.now() - t0;
    return null;
  };
  const leg = (target, phase) => {
    s.phase = phase; s.legSlow = false;
    if (phase === 'L') { s.legMaxF = 0; kRing = []; kRef = 0; kRefN = 0; kBad = 0; }
    const e = startMove(target); if (e) { out(e); stopAll('Ablauf abgebrochen'); }
  };
  const t0 = Date.now();
  let lastF = 0;
  let tick = 0;
  const timer = setInterval(() => {
    let pps = 0;
    if (s.moving) {
      pps = s.running && s.phase === 'L' && s.slow > 0 && s.legSlow ? s.slow : s.v;
      const step = pps * 0.01;
      const rem = s.target - s.posF;
      s.posF += Math.sign(rem) * Math.min(step, Math.abs(rem));
      s.pos = Math.round(s.posF);
      if (s.pos === s.target) { s.posF = s.target; s.moving = false; out(`M,${s.moveStart},${Date.now() - t0},${s.pos}`); if (!s.running && s.pos === 0) s.hold = false; }
    }
    const sample = (++tick % 10 === 0);
    fHist.push(force(sample));
    if (fHist.length > 40) fHist.shift();
    if (sample) {
      const f = fHist.reduce((a, b) => a + b, 0) / fHist.length;
      const raw = Math.round(offset + f * 10863.1);
      if (s.tare) { s.tareSum += raw; if (--s.tare === 0) { s.zeroRaw = Math.round(s.tareSum / 16); s.tared = true; out(`OK tare raw=${s.zeroRaw}`); } }
      const fz = s.tared ? ((raw - s.zeroRaw) / 10863.1).toFixed(4) : '';
      out(`D,${Date.now() - t0},${s.pos},${raw},${fz},${s.running ? s.phase : s.moving ? 'J' : 'I'},${s.running ? s.cycle : 0},${pps}`);
      lastF = Number(fz) || 0;
      if (s.moving && s.target > s.pos && s.tared && Math.abs(lastF) >= s.lim) stopAll('Kraftgrenze');
      if (s.running && s.tared && (s.phase === 'L' || s.phase === 'H')) {
        if (lastF > s.legMaxF) s.legMaxF = lastF;
        if (s.legMaxF >= 0.5 && lastF < 0.5 * s.legMaxF) stopAll('Riss erkannt');
      }
      if (s.running && s.moving && s.tared && s.phase === 'L' && s.slow > 0 && !s.legSlow) {
        if (s.slowF > 0 && lastF >= s.slowF) { s.legSlow = true; out(`INFO langsam (Kraft) pos=${s.pos}`); }
        else if (s.slowA) {
          kRing.push([s.pos, lastF]);
          if (kRing.length > 4) kRing.shift();
          if (kRing.length === 4 && lastF >= 1.0) {
            const ds = (kRing[3][0] - kRing[0][0]) * mmpp;
            if (ds >= 0.15) {
              const k = (kRing[3][1] - kRing[0][1]) / ds;
              if (kRefN < 6) { if (k > 0.05) { kRef = (kRef * kRefN + k) / (kRefN + 1); kRefN++; } }
              else if (k < 0.60 * kRef) { if (++kBad >= 2) { s.legSlow = true; out(`INFO Knick erkannt pos=${s.pos} k=${k.toFixed(2)} ref=${kRef.toFixed(2)}`); } }
              else { kBad = 0; kRef = 0.88 * kRef + 0.12 * k; }
            }
          }
        }
      }
    }
    if (s.running && !s.moving) {
      if (s.phase === 'L') { s.phase = 'H'; s.holdUntil = Date.now() + s.holdMs; }
      else if (s.phase === 'H' && Date.now() >= s.holdUntil) leg(0, 'U');
      else if (s.phase === 'U') {
        if (s.cycle < s.cycles) { s.cycle++; out(`CYCLE ${s.cycle}`); leg(s.runTarget, 'L'); }
        else { s.running = false; s.phase = 'I'; s.hold = false; sync('stop'); out(`DONE cycles=${s.cycles} pos=${s.pos}`); }
      }
    }
  }, 10);
  const boot = setTimeout(() => { out('BandTest bereit (SIMULATION). Kein Arduino angeschlossen.'); status(); }, 300);
  const handle = (line) => {
    const [cmd, a1, a2, a3] = line.trim().split(/\s+/);
    if (cmd === 'ping') return;
    if (cmd === 'x' || cmd === '!') return stopAll('operator');
    if (cmd === 'status') return status();
    if (s.moving || s.running) return out('ERR busy: erst x senden');
    const n = Number(a1);
    if (cmd === 'tare') {
      if (a1 !== undefined) { s.zeroRaw = n; s.tared = true; s.tare = 0; out(`OK tare set=${s.zeroRaw}`); }
      else { s.tare = 16; s.tareSum = 0; out('OK tare laeuft (ca. 2 s)'); }
    }
    else if (cmd === 'zero') { s.pos = 0; s.posF = 0; band.last = 0; out('OK zero'); }
    else if (cmd === 'win') { s.win = n; out('OK win'); }
    else if (cmd === 'lim') { s.lim = n; out('OK lim'); }
    else if (cmd === 'v') { s.v = n; out('OK v'); }
    else if (cmd === 'a') { s.a = n; out('OK a'); }
    else if (cmd === 'slow') { s.slow = n; s.slowF = Number(a2); s.slowA = Number(a3) ? 1 : 0; out('OK slow'); }
    else if (cmd === 'jog' || cmd === 'go') { const e = startMove(cmd === 'jog' ? s.pos + n : n); if (e) out(e); }
    else if (cmd === 'run') {
      if (!s.tared) return out('ERR erst Tara & Nullpunkt setzen');
      if (s.pos !== 0) return out('ERR run startet nur bei Weg 0: go 0');
      sync('start');
      Object.assign(s, { runTarget: n, holdMs: Number(a2), cycles: Number(a3), cycle: 1, running: true });
      out(`RUN target=${n} v=${s.v} a=${s.a} hold=${a2} cycles=${a3} lim=${s.lim.toFixed(2)} slow=${s.slow} slowF=${s.slowF} slowA=${s.slowA}`);
      out('CYCLE 1');
      leg(n, 'L');
    } else if (cmd === 'release') { s.hold = false; out('OK release'); }
    else if (cmd === 'led') sync('test');
    else out('ERR unbekannter Befehl, help');
  };
  return { label: 'Simulation', onLine: (fn) => listeners.push(fn), write: handle, close: () => { clearInterval(timer); clearTimeout(boot); } };
}

const [cmd, ...rest] = process.argv.slice(2);
const pi = rest.indexOf('--port');
const portArg = pi >= 0 ? rest.splice(pi, 2)[1] : undefined;
const bi = rest.indexOf('--board');
const boardOverride = bi >= 0 ? rest.splice(bi, 2)[1] : undefined;
if (boardOverride) {
  if (!BOARDS[boardOverride]) die(`Unbekanntes Board "${boardOverride}". Möglich: ${Object.keys(BOARDS).join(', ')}.`);
  boardKey = boardOverride;
}

switch (cmd) {
  case 'setup': await setup(); break;
  case 'doctor': doctor(portArg); break;
  case 'ports': ports(portArg); break;
  case 'compile': rest[0] ? compile(rest[0]) : die('Sketch-Name angeben, z. B. LoadCellTest, oder "all".'); break;
  case 'upload': rest[0] ? upload(rest[0], portArg) : die('Sketch-Name angeben, z. B. LoadCellTest.'); break;
  case 'selftest': await selftest(portArg, rest.includes('--confirm')); break;
  case 'sync': if (existsSync(cliPath)) syncEditorConfig({ quiet: true }); break; // vor setup: nichts zu tun, kein Fehler
  case 'serial': await serial(rest, portArg); break;
  case 'tune': tune(rest, portArg); break;
  case 'measure': measure(rest, portArg); break;
  case 'monitor': monitor(rest[0] ?? '115200', portArg); break;
  default:
    console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n'));
}
