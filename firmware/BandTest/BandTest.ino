// BandTest: Zugversuch mit Gummiband. Kraft (HX711) und Schlittenweg (gezählte Pulse) laufen fortlaufend raus.
// Bedienung: docs/Bandversuch.html (Start: node scripts/arduino.mjs measure) oder Serial (115200 Baud, Newline).
// KEIN Endschalter. Der Weg ist durch ein Fenster um den Nullpunkt begrenzt, die Kraftgrenze stoppt das Spannen.
// "+" = Schlitten Richtung Motor, weg von der Wägezelle = Band spannen (geprüft 2026-12-11).
// Der Weg ist der befohlene Weg aus den Pulsen. Verlorene Schritte werden nicht erkannt.
//
// Befehle (eine Zeile je Befehl):
//   status                       alle Werte
//   tare [raw]                   Tara aus 16 Werten (Zelle frei) oder gespeicherten Rohwert setzen
//   zero                         aktuelle Stelle = Weg 0 (Band schlaff, gerade noch nicht gespannt)
//   win <Pulse>                  erlaubter Weg ±Pulse um 0 (1..32000)         Standard 4000 = ±10 mm
//   lim <N>                      Kraftgrenze beim Spannen (0.5..100)          Standard 10
//   v <pps> | a <pps/s>          Fahrfrequenz (10..6000) und Beschleunigung   Standard 1200 (3 mm/s) und 80000
//   jog <±Pulse> | go <Pos>      relativ bzw. absolut fahren
//   run <Ziel> <Halte-ms> <Zyklen>  Versuch: spannen bis Ziel, halten, zurück auf 0, wiederholen
//   slow <pps> <N> [0|1]         im Versuch beim Spannen langsamer ab Kraft >= N und/oder bei Knick (1=Auto, 0=aus); Entspannen immer schnell
//   release                      Treiber aus (im Stand)
//   led                          beide Sync-LEDs blitzen (Kamera ausrichten)
//   ping                         Lebenszeichen. Ohne Zeile für 1,5 s stoppt eine laufende Fahrt.
//   x oder !                     sofort stoppen (Treiber hält, damit das Band den Schlitten nicht zurückzieht)
//
// Ausgabe: D,<ms>,<Pulse>,<raw>,<Kraft N>,<Phase>,<Zyklus>,<Pulse/s>   Phase: I Stand, J Fahrt, L spannen, H halten, U entspannen
//          M,<Start-ms>,<Ende-ms>,<Pulse>  am Ende jeder Fahrt (für die Messung der HX711-Verzögerung)
//          SYNC,<ms>,start|stop|test  200 ms Blitz: D8 grün | D9 rot | beide.
//                                  start kommt direkt vor RUN, stop direkt vor STOP/DONE eines Versuchs.
//          READY nach dem Start, sobald HX711 und Tara bereit sind (kein SYNC-Blitz).
//          sonst Zeilen mit OK, ERR, STOP, RUN, CYCLE, DONE, STATUS.

#include <HX711.h>
#include <math.h>
#include <stdlib.h>
#include <string.h>

const uint8_t STEP_PIN = 3;
const uint8_t DIR_PIN = 4;
const uint8_t ENABLE_PIN = 5;
const uint8_t HX_DOUT = 6;
const uint8_t HX_SCK = 7;
// Je Ausgang über 220 Ohm zur Anode, beide Kathoden an GND.
const uint8_t START_LED_PIN = 8;    // grün
const uint8_t STOP_LED_PIN = 9;     // rot
const unsigned long LED_MS = 200;   // 6 Bilder bei 30 fps, 12 bei 60 fps
const unsigned long BOOT_PULSE_MS = 1600;
const unsigned long READY_FLASH_MS = 600;

// 8-mm-Spindel, 1/16-Mikroschritt (MS1/MS2/MS3 an VDD seit 2026-12-15): 8 mm / 3200 Pulse = 0,0025 mm/Puls.
// Vollschritt war 0,04 mm/Puls (gemessen 15,4 mm für 384 Pulse, 2026-12-11).
const float MM_PER_PULSE = 0.0025f;
// Kalibriert 2026-12-10 mit 2356 g (23,1 N), calibration/waegezelle.md.
// Vorzeichen seit 2026-12-17 positiv: Zelle im fertigen Prüfstand andersherum eingebaut, Zug = positive Kraft.
const float COUNTS_PER_NEWTON = 10863.1f;
const float LIMIT_MAX_N = 100.0f; // 20-kg-Zelle (196 N Nennlast; kalibriert bisher bis 23 N)
const long WINDOW_MAX = 32000;    // 80 mm, die Schiene hat rund 98 mm Weg
const float PPS_MIN = 10.0f;
const float PPS_MAX = 6000.0f;    // 15 mm/s; schneller liefert die Wägezelle zu wenige Punkte
const float START_PPS = 100.0f;   // Startfrequenz der Rampe (0,25 mm/s)
const float ACCEL_MAX = 400000.0f;
const unsigned long WATCHDOG_MS = 1500;
const unsigned long SENSOR_TIMEOUT_MS = 350;
const uint8_t TARE_SAMPLES = 16;

HX711 scale;

long windowPulses = 4000;
float limitN = 10.0f;
// Auto-Tuning 2026-12-15 (1/16): 1200 Pulse/s bei 80 000 Pulse/s² am leisesten, calibration/motortuning-2026-12-15.md.
float speed = 1200.0f;  // 3 mm/s, die Seite sendet ihr Tempo vor jedem Versuch
float accel = 80000.0f;
float slowSpeed = 0;    // 0 = aus
float slowForceN = 0;
bool slowAuto = false;  // automatisches Langsamfahren bei Knick in der Kraft-Weg-Kurve

// Sensor
bool sensorOk = false;
unsigned long lastSampleMs = 0;
long zeroRaw = 0;
long lastRaw = 0;
bool tared = false;
float lastForce = NAN;
uint8_t tareCount = 0;  // > 0: Tara läuft
long tareSum = 0;

// Bewegung
long pos = 0;
bool driverOn = false;
bool moving = false;
int8_t mdir = 1;
long total = 0;
long done = 0;
float vFloor = START_PPS;
float curV = 0;          // aktuelle Schrittfrequenz
bool legSlow = false;    // im Versuch beim Spannen: gerade langsam
float legMaxF = 0;       // Höchstkraft des aktuellen Zyklus (Riss-Erkennung beim Spannen & Halten)
// Knick-Erkennung (Steifigkeitsabfall beim Spannen): 4-Werte-Fenster + gleitende Referenzsteifigkeit
long kPos[4];
float kF[4];
uint8_t kLen = 0;
float kRef = 0;
uint8_t kRefN = 0;
uint8_t kBad = 0;
unsigned long moveStartMs = 0;
unsigned long nextUs = 0;
unsigned long stepUs = 10000;

// Versuchsablauf
bool running = false;
char phase = 'I';
long runTarget = 0;
unsigned long holdMs = 0;
unsigned long holdUntil = 0;
int cycles = 0;
int cycle = 0;

unsigned long lastRxMs = 0;
// Getrennte Timer, damit ein früher Abbruch den Startblitz nicht verkürzt.
struct SyncLed {
  uint8_t pin;
  bool on;
  unsigned long since;

  void begin() {
    digitalWrite(pin, LOW);
    pinMode(pin, OUTPUT);
  }
  void flash(unsigned long now) {
    digitalWrite(pin, HIGH);
    since = now;
    on = true;
  }
  void update(unsigned long now) {
    if (on && now - since >= LED_MS) {
      digitalWrite(pin, LOW);
      on = false;
    }
  }
};
SyncLed startLed = {START_LED_PIN, false, 0};
SyncLed stopLed = {STOP_LED_PIN, false, 0};
char lineBuf[40];
uint8_t lineLen = 0;

// Nur beim Hochfahren. Diese Anzeige erzeugt keine SYNC-Zeilen für CSV und Video.
enum class Startup { Pulse, Ready, Done };
Startup startup = Startup::Pulse;
unsigned long startupSince = 0;

void endStartup() {
  if (startup == Startup::Done) return;
  digitalWrite(STOP_LED_PIN, LOW);  // schaltet auch die PWM an D9 ab
  digitalWrite(START_LED_PIN, LOW);
  startup = Startup::Done;
}

void updateStartup(unsigned long now) {
  const unsigned long elapsed = now - startupSince;
  if (startup == Startup::Ready) {
    if (elapsed >= READY_FLASH_MS) endStartup();
    return;
  }

  // Erst am Ende eines ganzen roten Pulses auf Grün wechseln.
  if (elapsed >= BOOT_PULSE_MS) {
    startupSince = now;
    digitalWrite(STOP_LED_PIN, LOW);
    if (sensorOk && tared && !tareCount && !moving) {
      startup = Startup::Ready;
      digitalWrite(START_LED_PIN, HIGH);
      Serial.println(F("READY HX711 und Tara bereit"));
    }
    return;
  }

  // Quadratische PWM-Kurve. Nur alle 8 ms rechnen, damit die Schrittpulse Vorrang haben.
  static unsigned long lastFade = 0;
  if (now - lastFade < 8) return;
  lastFade = now;
  const unsigned long ramp = elapsed < BOOT_PULSE_MS / 2 ? elapsed : BOOT_PULSE_MS - elapsed;
  const unsigned int level = ramp * 255 / (BOOT_PULSE_MS / 2);
  analogWrite(STOP_LED_PIN, level * level / 255);
}

void driverEnable(bool on) {
  digitalWrite(ENABLE_PIN, on ? LOW : HIGH);
  driverOn = on;
}

void printStatus() {
  Serial.print(F("STATUS pos=")); Serial.print(pos);
  Serial.print(F(" win=")); Serial.print(windowPulses);
  Serial.print(F(" lim=")); Serial.print(limitN, 2);
  Serial.print(F(" v=")); Serial.print(speed, 0);
  Serial.print(F(" a=")); Serial.print(accel, 0);
  Serial.print(F(" slow=")); Serial.print(slowSpeed, 0);
  Serial.print(F(" slowF=")); Serial.print(slowForceN, 2);
  Serial.print(F(" slowA=")); Serial.print(slowAuto ? 1 : 0);
  Serial.print(F(" tared=")); Serial.print(tared ? 1 : 0);
  Serial.print(F(" sensor=")); Serial.print(sensorOk ? 1 : 0);
  Serial.print(F(" hold=")); Serial.print(driverOn ? 1 : 0);
  Serial.print(F(" busy=")); Serial.print((moving || running) ? 1 : 0);
  Serial.print(F(" mmpp=")); Serial.print(MM_PER_PULSE, 4);
  Serial.print(F(" cpn=")); Serial.print(COUNTS_PER_NEWTON, 1);
  Serial.print(F(" vmax=")); Serial.println(PPS_MAX, 0);
}

// Im Stand bei 0 darf der Treiber nur aus, wenn das Band lastfrei ist (< 1 N). Vorgespannte Bänder weiter halten.
void settleDriver() {
  if (pos == 0 && (!tared || fabsf(lastForce) < 1.0f)) driverEnable(false);
}

void syncFlash(const __FlashStringHelper *tag, SyncLed &led) {
  const unsigned long now = millis();
  led.flash(now);
  Serial.print(F("SYNC,")); Serial.print(now);
  Serial.print(','); Serial.println(tag);
}

void stopAll(const __FlashStringHelper *why) {
  if (running) syncFlash(F("stop"), stopLed);
  moving = false;
  running = false;
  phase = 'I';
  settleDriver();
  Serial.print(F("STOP ")); Serial.print(why);
  Serial.print(F(" pos=")); Serial.println(pos);
}

// Sollfrequenz: beim Spannen im Versuch langsam, sobald Schwelle oder Knick ausgelöst hat. Entspannen immer voll schnell.
float targetSpeed() {
  return (running && phase == 'L' && slowSpeed > 0 && legSlow) ? slowSpeed : speed;
}

// Startet eine Fahrt zu target. Gibt eine Fehlermeldung zurück oder nullptr.
// Handbetrieb (jog/go) ist schon vor tare erlaubt, damit der Schlitten zum Auflegen des Bandes positioniert werden kann.
const __FlashStringHelper *startMove(long target) {
  if (tareCount) return F("ERR tare läuft");
  if (labs(target) > windowPulses) return F("ERR window: Ziel ausserhalb, win erhoehen");
  const long delta = target - pos;
  if (delta == 0) return nullptr;
  // Spannen nur mit funktionierendem Sensor und (nach Tara) unter der Kraftgrenze. Entspannen geht immer.
  if (delta > 0 && !sensorOk) return F("ERR HX711 liefert keine Werte");
  if (delta > 0 && tared && !(fabsf(lastForce) < limitN)) return F("ERR Kraftgrenze erreicht, nur zurueck");
  mdir = delta > 0 ? 1 : -1;
  total = labs(delta);
  done = 0;
  const float vt = targetSpeed();
  vFloor = START_PPS < vt ? START_PPS : vt;
  curV = accel > 0 ? vFloor : vt;
  stepUs = (unsigned long)(1000000.0f / curV);
  moveStartMs = millis();
  digitalWrite(DIR_PIN, mdir > 0 ? HIGH : LOW);
  if (!driverOn) {
    driverEnable(true);
    delay(2);
  }
  nextUs = micros();
  moving = true;
  return nullptr;
}

// Nächste Schrittfrequenz: mit accel auf die Sollfrequenz zu, aber immer so, dass bis zum Ziel gebremst werden kann.
// Damit funktionieren Rampe, Umschalten auf langsam und Bremsen am Ende mit derselben Rechnung.
// Bei konstanter Fahrt (curV == vt, noch nicht im Bremsweg) ohne sqrtf und Division — wichtig für 4000 Pulse/s auf AVR.
void nextSpeed() {
  const float vt = targetSpeed();
  if (accel <= 0) {
    if (curV != vt) { curV = vt; stepUs = (unsigned long)(1000000.0f / curV); }
    return;
  }
  const float vf = START_PPS < vt ? START_PPS : vt;
  const float vt2 = vt * vt;
  const float vStop2 = vf * vf + 2.0f * accel * (float)(total - done);
  if (curV == vt && vStop2 >= vt2) return;
  const float want2 = vt2 < vStop2 ? vt2 : vStop2;
  const float cur2 = curV * curV;
  if (cur2 < want2) {
    const float n2 = cur2 + 2.0f * accel;
    curV = n2 < want2 ? sqrtf(n2) : (want2 == vt2 ? vt : sqrtf(want2));
  } else if (cur2 > want2) {
    const float d = cur2 - 2.0f * accel;
    curV = d > want2 ? sqrtf(d) : (want2 == vt2 ? vt : sqrtf(want2));
  }
  if (curV < vf) curV = vf;
  stepUs = (unsigned long)(1000000.0f / curV);
}

void sampleForce() {
  if (scale.is_ready()) {
    const long raw = (long)scale.read();
    if (raw >= 8388607L || raw <= -8388608L) {
      sensorOk = false;
      if (moving && mdir > 0) stopAll(F("HX711 saturation"));
      return;
    }
    sensorOk = true;
    lastRaw = raw;
    lastSampleMs = millis();
    lastForce = tared ? (raw - zeroRaw) / COUNTS_PER_NEWTON : NAN;

    if (tareCount) {
      tareSum += raw;
      if (--tareCount == 0) {
        zeroRaw = tareSum / TARE_SAMPLES;
        tared = true;
        lastForce = 0;
        Serial.print(F("OK tare raw=")); Serial.println(zeroRaw);
      }
    }

    Serial.print(F("D,")); Serial.print(lastSampleMs);
    Serial.print(','); Serial.print(pos);
    Serial.print(','); Serial.print(raw);
    Serial.print(',');
    if (tared) Serial.print(lastForce, 4);
    Serial.print(','); Serial.print(running ? phase : (moving ? 'J' : 'I'));
    Serial.print(','); Serial.print(running ? cycle : 0);
    Serial.print(','); Serial.println(moving ? (long)curV : 0);

    if (moving && mdir > 0 && tared && fabsf(lastForce) >= limitN) stopAll(F("Kraftgrenze"));
    if (running && tared && (phase == 'L' || phase == 'H')) {
      // Riss-Erkennung (Spannen & Halten): Kraft fällt schlagartig auf weniger als 50 % der Zyklus-Höchstkraft.
      if (lastForce > legMaxF) legMaxF = lastForce;
      if (legMaxF >= 0.5f && lastForce < 0.5f * legMaxF) {
        stopAll(F("Riss erkannt"));
        return;
      }
    }
    if (running && moving && tared && phase == 'L' && slowSpeed > 0 && !legSlow) {
      // Nur beim Spannen abbremsen (Entspannen fährt immer mit vollem Tempo zurück).
      if (slowForceN > 0 && lastForce >= slowForceN) {
        legSlow = true;
        Serial.print(F("INFO langsam (Kraft) pos=")); Serial.println(pos);
      } else if (slowAuto) {
        if (kLen < 4) {
          kPos[kLen] = pos; kF[kLen] = lastForce; kLen++;
        } else {
          for (uint8_t i = 0; i < 3; i++) { kPos[i] = kPos[i + 1]; kF[i] = kF[i + 1]; }
          kPos[3] = pos; kF[3] = lastForce;
        }
        if (kLen == 4 && lastForce >= 1.0f) {
          const float ds = (float)(kPos[3] - kPos[0]) * MM_PER_PULSE;
          if (ds >= 0.15f) {
            const float k = (kF[3] - kF[0]) / ds;
            if (kRefN < 6) {
              if (k > 0.05f) { kRef = (kRef * kRefN + k) / (kRefN + 1); kRefN++; }
            } else if (k < 0.60f * kRef) {
              if (++kBad >= 2) {
                legSlow = true;
                Serial.print(F("INFO Knick erkannt pos=")); Serial.print(pos);
                Serial.print(F(" k=")); Serial.print(k, 2);
                Serial.print(F(" ref=")); Serial.println(kRef, 2);
              }
            } else {
              kBad = 0;
              kRef = 0.88f * kRef + 0.12f * k;
            }
          }
        }
      }
    }
  } else if (sensorOk && millis() - lastSampleMs > SENSOR_TIMEOUT_MS) {
    sensorOk = false;
    if (moving && mdir > 0) stopAll(F("HX711 timeout"));
  }
}

void beginLeg(long target, char p) {
  phase = p;
  legSlow = false;
  if (p == 'L') {
    legMaxF = 0;
    kLen = 0; kRef = 0; kRefN = 0; kBad = 0;
  }
  const __FlashStringHelper *err = startMove(target);
  if (err) {
    Serial.println(err);
    stopAll(F("Ablauf abgebrochen"));
  }
}

void runProgram() {
  if (!running || moving) return;
  if (phase == 'L') {
    phase = 'H';
    holdUntil = millis() + holdMs;
  } else if (phase == 'H') {
    if ((long)(millis() - holdUntil) < 0) return;
    beginLeg(0, 'U');
  } else if (phase == 'U') {
    if (cycle < cycles) {
      cycle++;
      Serial.print(F("CYCLE ")); Serial.println(cycle);
      beginLeg(runTarget, 'L');
    } else {
      running = false;
      phase = 'I';
      settleDriver();
      syncFlash(F("stop"), stopLed);
      Serial.print(F("DONE cycles=")); Serial.print(cycles);
      Serial.print(F(" pos=")); Serial.println(pos);
    }
  }
}

bool numArg(const char *s, float lo, float hi, float &out) {
  if (!s) return false;
  char *end = nullptr;
  const float v = strtod(s, &end);
  if (end == s || *end || v < lo || v > hi) return false;
  out = v;
  return true;
}

void handleLine(char *s) {
  char *cmd = strtok(s, " ");
  if (!cmd) return;
  char *a1 = strtok(nullptr, " ");
  char *a2 = strtok(nullptr, " ");
  char *a3 = strtok(nullptr, " ");
  float v = 0, w = 0, k = 0;

  if (!strcmp(cmd, "ping")) return;
  if (!strcmp(cmd, "x") || !strcmp(cmd, "!")) { stopAll(F("operator")); return; }
  if (!strcmp(cmd, "status")) { printStatus(); return; }
  if (moving || running) { Serial.println(F("ERR busy: erst x senden")); return; }

  if (!strcmp(cmd, "tare")) {
    if (a1) {
      char *end = nullptr;
      const long r = strtol(a1, &end, 10);
      if (end != a1 && !*end && r > -8388608L && r < 8388607L) {
        zeroRaw = r;
        tared = true;
        tareCount = 0;
        lastForce = sensorOk ? (lastRaw - zeroRaw) / COUNTS_PER_NEWTON : NAN;
        Serial.print(F("OK tare set=")); Serial.println(zeroRaw);
      } else {
        Serial.println(F("ERR tare [raw]"));
      }
    } else {
      tareCount = TARE_SAMPLES;
      tareSum = 0;
      Serial.println(F("OK tare laeuft (ca. 2 s)"));
    }
  } else if (!strcmp(cmd, "zero")) {
    pos = 0;
    Serial.println(F("OK zero"));
  } else if (!strcmp(cmd, "win")) {
    if (numArg(a1, 1, WINDOW_MAX, v)) { windowPulses = (long)v; Serial.println(F("OK win")); }
    else Serial.println(F("ERR win 1..32000"));
  } else if (!strcmp(cmd, "lim")) {
    if (numArg(a1, 0.5f, LIMIT_MAX_N, v)) { limitN = v; Serial.println(F("OK lim")); }
    else Serial.println(F("ERR lim 0.5..100"));
  } else if (!strcmp(cmd, "v")) {
    if (numArg(a1, PPS_MIN, PPS_MAX, v)) { speed = v; Serial.println(F("OK v")); }
    else Serial.println(F("ERR v 10..6000"));
  } else if (!strcmp(cmd, "slow")) {
    float autoArg = 0;
    const bool autoOk = !a3 || numArg(a3, 0, 1, autoArg);
    if (numArg(a1, 0, PPS_MAX, v) && numArg(a2, 0, LIMIT_MAX_N, w) && autoOk && (v == 0 || v >= PPS_MIN)) {
      slowSpeed = v;
      slowForceN = w;
      slowAuto = autoArg >= 0.5f;
      Serial.println(F("OK slow"));
    } else {
      Serial.println(F("ERR slow <0|10..6000 pps> <0..100 N> [0|1]"));
    }
  } else if (!strcmp(cmd, "a")) {
    if (numArg(a1, 0, ACCEL_MAX, v)) { accel = v; Serial.println(F("OK a")); }
    else Serial.println(F("ERR a 0..400000"));
  } else if (!strcmp(cmd, "jog") || !strcmp(cmd, "go")) {
    if (!numArg(a1, -2.0f * WINDOW_MAX, 2.0f * WINDOW_MAX, v)) { Serial.println(F("ERR Zahl fehlt")); return; }
    const long target = cmd[0] == 'j' ? pos + (long)v : (long)v;
    const __FlashStringHelper *err = startMove(target);
    if (err) Serial.println(err);
  } else if (!strcmp(cmd, "run")) {
    if (!numArg(a1, 1, WINDOW_MAX, v) || !numArg(a2, 0, 600000, w) || !numArg(a3, 1, 50, k)) {
      Serial.println(F("ERR run <Ziel 1..32000> <Halte-ms 0..600000> <Zyklen 1..50>"));
      return;
    }
    if (!tared) { Serial.println(F("ERR erst Tara & Nullpunkt setzen")); return; }
    if (pos != 0) { Serial.println(F("ERR run startet nur bei Weg 0: go 0")); return; }
    // Der grüne Startblitz braucht eine eigene, sichtbare Einschaltflanke.
    if (startup == Startup::Ready) { Serial.println(F("ERR Gruenen Bereitschaftsblitz abwarten")); return; }
    endStartup();
    runTarget = (long)v;
    holdMs = (unsigned long)w;
    cycles = (int)k;
    cycle = 1;
    syncFlash(F("start"), startLed);
    running = true;
    Serial.print(F("RUN target=")); Serial.print(runTarget);
    Serial.print(F(" v=")); Serial.print(speed, 0);
    Serial.print(F(" a=")); Serial.print(accel, 0);
    Serial.print(F(" hold=")); Serial.print(holdMs);
    Serial.print(F(" cycles=")); Serial.print(cycles);
    Serial.print(F(" lim=")); Serial.print(limitN, 2);
    Serial.print(F(" slow=")); Serial.print(slowSpeed, 0);
    Serial.print(F(" slowF=")); Serial.print(slowForceN, 2);
    Serial.print(F(" slowA=")); Serial.println(slowAuto ? 1 : 0);
    Serial.println(F("CYCLE 1"));
    beginLeg(runTarget, 'L');
  } else if (!strcmp(cmd, "release")) {
    driverEnable(false);
    Serial.println(pos == 0 ? F("OK release") : F("OK release: Treiber aus, Weg nicht mehr gesichert"));
  } else if (!strcmp(cmd, "led")) {
    endStartup();
    stopLed.flash(millis());
    syncFlash(F("test"), startLed);
  } else if (!strcmp(cmd, "help")) {
    Serial.println(F("status tare zero win lim v a slow jog go run release led ping x"));
  } else {
    Serial.println(F("ERR unbekannter Befehl, help"));
  }
}

void setup() {
  digitalWrite(ENABLE_PIN, HIGH);
  pinMode(ENABLE_PIN, OUTPUT);
  pinMode(STEP_PIN, OUTPUT);
  pinMode(DIR_PIN, OUTPUT);
  digitalWrite(STEP_PIN, LOW);
  startLed.begin();
  stopLed.begin();
  scale.begin(HX_DOUT, HX_SCK);
  pinMode(HX_DOUT, INPUT_PULLUP);
  Serial.begin(115200);
  Serial.println(F("BandTest startet. Kein Endschalter. Erst Band schlaff: tare, zero. help fuer Befehle."));
  printStatus();
  startupSince = millis();
}

void loop() {
  if (moving && (long)(micros() - nextUs) >= 0) {
    digitalWrite(STEP_PIN, HIGH);
    delayMicroseconds(3);
    digitalWrite(STEP_PIN, LOW);
    pos += mdir;
    if (++done >= total) {
      moving = false;
      Serial.print(F("M,")); Serial.print(moveStartMs);
      Serial.print(','); Serial.print(millis());
      Serial.print(','); Serial.println(pos);
      if (!running) settleDriver();
    } else {
      nextSpeed();
      nextUs += stepUs;
    }
  }

  const unsigned long now = millis();
  startLed.update(now);
  stopLed.update(now);

  sampleForce();
  if (startup != Startup::Done) updateStartup(millis());

  if ((moving || running) && millis() - lastRxMs > WATCHDOG_MS) stopAll(F("watchdog: keine Verbindung"));

  while (Serial.available()) {
    const char c = Serial.read();
    if (c == '!') {
      stopAll(F("operator"));
      lineLen = 0;
    } else if (c == '\n') {
      lineBuf[lineLen] = 0;
      lineLen = 0;
      lastRxMs = millis();
      handleLine(lineBuf);
    } else if (c != '\r') {
      if (lineLen < sizeof(lineBuf) - 1) lineBuf[lineLen++] = c;
    }
  }

  runProgram();
}
