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
//   node scripts/arduino.mjs serial [--send Text]... [--until Regex] [--timeout ms]
//                                                  skriptbare Sitzung (für Agents): Texte senden, Ausgabe fortlaufend ausgeben
//
// Optional: --port COM5 oder --port /dev/ttyACM0, wenn mehrere Boards hängen.
// Board: Mega 2560 oder Uno R3 werden am Port erkannt; ohne Arduino gilt Mega (--board uno|mega erzwingt).

import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { accessSync, constants, existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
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

function detect(portArg) {
  const r = run(['board', 'list', '--format', 'json'], { quiet: true });
  if (r.status !== 0) die(`board list fehlgeschlagen: ${r.stderr}`);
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

function requirePortFree(port) {
  const holders = portHolders(port);
  if (!holders.length) return;
  const list = holders.map((h) => `${h.name} (PID ${h.pid})`).join(', ');
  const editor = holders.some((h) => /^(code|codium|electron|antigravity)/i.test(h.name));
  die(`${port} ist belegt von ${list}.${editor ? ' Das ist vermutlich der Serial Monitor im Editor: im Monitor-Panel "Stop Monitoring" klicken (oder Panel schließen) und nicht neu öffnen.' : ' Programm beenden, dann erneut.'}`);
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

// Tuning-Seite: kleiner lokaler Server verbindet docs/Motor-Tuning.html mit dem Arduino.
// Nur 127.0.0.1, Zugriff nur mit Token aus der Adresse, nur bekannte MotorTune-Befehle werden durchgereicht.
// Schliesst die Seite oder endet der Server, geht ein Stopp (x) an den Arduino (er stoppt nicht von selbst).
async function tune(args, portArg) {
  needCli();
  const chosen = ports(portArg);
  if (!chosen) die('Kein Arduino gefunden.');
  const port = chosen.port.address;
  requirePortFree(port);
  const pageFile = join(root, 'docs', 'Motor-Tuning.html');
  if (!existsSync(pageFile)) die('docs/Motor-Tuning.html fehlt.');
  const httpPort = Number(args.find((a) => /^\d+$/.test(a)) ?? 8765);
  const token = randomBytes(12).toString('hex');
  const clients = new Set();
  const backlog = [];
  const mon = spawn(cliPath, ['--no-color', 'monitor', '--port', port, '--config', 'baudrate=115200', '--quiet', '--raw'], { cwd: root, stdio: ['pipe', 'pipe', 'inherit'] });
  const emit = (line) => {
    backlog.push(line);
    if (backlog.length > 200) backlog.shift();
    for (const res of clients) res.write(`data: ${JSON.stringify(line)}\n\n`);
  };
  let buf = '';
  mon.stdout.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) { emit(buf.slice(0, i).replace(/\r$/, '')); buf = buf.slice(i + 1); }
  });
  const toArduino = (text) => { try { mon.stdin.write(`${text}\n`); } catch { /* Monitor beendet */ } };
  mon.on('close', () => { console.log('arduino-cli monitor beendet.'); process.exit(0); });
  const stopAndExit = () => { toArduino('x'); setTimeout(() => { mon.kill(); process.exit(0); }, 400); };
  process.on('SIGINT', stopAndExit);
  process.on('SIGTERM', stopAndExit);

  const ALLOWED = /^(status|help|zero|go|loop|fwd|back|e|d|x|!|(f|a|v0|n|pause|ms|hold|inv) -?[0-9.]+|window [0-9]+( free)?|sweep [0-9.]+ [0-9.]+ [0-9]+)$/;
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
      res.write(`data: ${JSON.stringify(`BRIDGE verbunden mit ${port}`)}\n\n`);
      for (const l of backlog) res.write(`data: ${JSON.stringify(l)}\n\n`);
      clients.add(res);
      req.on('close', () => {
        clients.delete(res);
        if (!clients.size) toArduino('x'); // Seite zu: Motor anhalten
      });
    } else if (req.method === 'POST' && url.pathname === '/send') {
      let body = '';
      req.on('data', (d) => { body += d; if (body.length > 200) req.destroy(); });
      req.on('end', () => {
        const line = body.trim();
        if (!ALLOWED.test(line)) { res.writeHead(400).end('Befehl nicht erlaubt'); return; }
        toArduino(line);
        res.writeHead(204).end();
      });
    } else {
      res.writeHead(404).end();
    }
  });
  server.listen(httpPort, '127.0.0.1', () => {
    console.log(`\nMotor-Tuning bereit (${port}). Im Browser öffnen:\n\n  http://127.0.0.1:${httpPort}/?t=${token}\n\nBeenden mit Strg+C (der Motor wird vorher angehalten).`);
  });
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
  case 'tune': await tune(rest, portArg); break;
  case 'monitor': monitor(rest[0] ?? '115200', portArg); break;
  default:
    console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n'));
}
