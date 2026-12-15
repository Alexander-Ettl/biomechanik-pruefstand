// MotorTune: Motor einstellen und das Fiepen des A4988 messbar reduzieren.
// KEIN Endschalter. Der Weg ist durch ein Fenster um die Startposition begrenzt (Standard +-6400 Pulse = +-16 mm).
// Seit 2026-12-15 liegen MS1/MS2/MS3 fest an VDD: 1/16-Mikroschritt, 3200 Pulse/Umdrehung, 0,0025 mm/Puls.
// Bedienung: Serial Monitor (115200 Baud, Newline) oder die Seite docs/Motor-Tuning.html
// (Start mit: node scripts/arduino.mjs tune). Der Mega/Uno startet beim Oeffnen des Ports neu: Position = 0.
//
// Befehle (Kleinbuchstaben, ein Befehl pro Zeile):
//   status                 alle Einstellungen und die Position
//   f <pps>                Fahrfrequenz in Pulsen/s (10..6000)            Standard 800 (= 2 mm/s bei 1/16)
//   a <pps/s>              Beschleunigung (0 = keine Rampe, bis 400000)   Standard 40000
//   v0 <pps>               Startfrequenz der Rampe (10..6000)             Standard 100
//   n <Pulse>              Laenge einer Fahrt                              Standard 1600 (= 4 mm)
//   pause <ms>             Pause zwischen den Fahrten                      Standard 300
//   ms <1|2|4|8|16>        Mikroschritt-Faktor (siehe MS_PINS_WIRED)       Standard 16
//   hold <0|1>             1 = Treiber im Stand aktiv halten, 0 = abschalten (kein Fiepen im Stand)
//   inv <0|1>              Drehrichtung umkehren
//   window <Pulse> [free]  erlaubter Weg +-Pulse (max 32000 = 80 mm). "free" hebt die Grenze (bis 1000000):
//                          NUR bei vom Schlitten abgekoppeltem Motor.
//   zero                   aktuelle Stelle als Position 0 festlegen
//   go                     vor um n Pulse, Pause, zurueck
//   loop                   go ohne Ende (Stopp mit x)
//   fwd | back             nur eine Fahrt vor oder zurueck
//   sweep <f1> <f2> <k>    k Fahrten (go) mit Frequenzen von f1 bis f2: zum Finden von Resonanzen
//   e | d                  Treiber halten / loslassen (wie MotorJogTest)
//   x oder !               sofort stoppen
//
// Antworten beginnen mit OK, ERR, STATUS, LEG, CYCLE, SWEEP, DONE oder STOP.

#include <Arduino.h>
#include <math.h>
#include <stdlib.h>
#include <string.h>

// Verdrahtung wie im Rest des Projekts (docs/Aufbau-und-Tests.md).
const uint8_t STEP_PIN = 3;
const uint8_t DIR_PIN = 4;
const uint8_t ENABLE_PIN = 5;

// MS1/MS2/MS3 sind NICHT mit dem Arduino verbunden. Sie liegen fest an VDD (1/16-Mikroschritt, seit 2026-12-15).
// Nur auf true setzen, wenn die drei Pins unten wirklich an diese Arduino-Pins gehen und NICHT zusaetzlich
// an GND oder 5 V haengen. Sonst treibt der Arduino gegen eine feste Spannung und kann Schaden nehmen.
const bool MS_PINS_WIRED = false;
const uint8_t MS1_PIN = 11;
const uint8_t MS2_PIN = 12;
const uint8_t MS3_PIN = 2;

const float MAX_F = 6000.0f;      // 15 mm/s bei 1/16
const float ACCEL_MAX = 400000.0f;
const long WINDOW_SAFE_MAX = 32000;  // 80 mm bei 1/16
const long WINDOW_FREE_MAX = 1000000L;

float cruiseF = 800.0f;
float accel = 40000.0f;
float startF = 100.0f;
long legPulses = 1600;
long pauseMs = 300;
long windowPulses = 6400;
bool freeMode = false;
bool holdOn = false;
bool invertDir = false;
int msFactor = 16;  // nur Notiz fuer die Winkelangabe, solange MS_PINS_WIRED false ist
long pos = 0;
bool driverOn = false;

// Bewegung einer Fahrt
bool moving = false;
int8_t mdir = 1;
long total = 0;
long done = 0;
float legF = 800.0f;
float legV0 = 100.0f;
long accSteps = 0;
unsigned long nextUs = 0;
unsigned long legStartMs = 0;
float peakV = 0;

// Ablauf mehrerer Fahrten
enum Prog : uint8_t { P_NONE, P_GO, P_LOOP, P_SWEEP, P_SINGLE };
Prog prog = P_NONE;
uint8_t phase = 0;
bool waiting = false;
unsigned long pauseUntil = 0;
float sweepF1 = 0;
float sweepF2 = 0;
int sweepN = 0;
int sweepK = 0;
long cycles = 0;

char lineBuf[48];
uint8_t lineLen = 0;

void driverEnable(bool on) {
  digitalWrite(ENABLE_PIN, on ? LOW : HIGH);
  driverOn = on;
}

void applyMs(int f) {
  msFactor = f;
  if (!MS_PINS_WIRED) return;
  digitalWrite(MS1_PIN, (f == 2 || f == 8 || f == 16) ? HIGH : LOW);
  digitalWrite(MS2_PIN, (f == 4 || f == 8 || f == 16) ? HIGH : LOW);
  digitalWrite(MS3_PIN, f == 16 ? HIGH : LOW);
}

void printStatus() {
  Serial.print(F("STATUS f=")); Serial.print(cruiseF, 0);
  Serial.print(F(" a=")); Serial.print(accel, 0);
  Serial.print(F(" v0=")); Serial.print(startF, 0);
  Serial.print(F(" n=")); Serial.print(legPulses);
  Serial.print(F(" pause=")); Serial.print(pauseMs);
  Serial.print(F(" ms=")); Serial.print(msFactor);
  Serial.print(F(" mspins=")); Serial.print(MS_PINS_WIRED ? 1 : 0);
  Serial.print(F(" hold=")); Serial.print(holdOn ? 1 : 0);
  Serial.print(F(" inv=")); Serial.print(invertDir ? 1 : 0);
  Serial.print(F(" window=")); Serial.print(windowPulses);
  Serial.print(F(" free=")); Serial.print(freeMode ? 1 : 0);
  Serial.print(F(" pos=")); Serial.print(pos);
  Serial.print(F(" busy=")); Serial.print((moving || prog != P_NONE) ? 1 : 0);
  Serial.print(F(" deg=")); Serial.println(1.8f / msFactor, 4);
}

bool fits(long from, long delta) {
  if (freeMode) return true;
  const long target = from + delta;
  return labs(from) <= windowPulses && labs(target) <= windowPulses;
}

// Geschwindigkeit beim Schritt i der laufenden Fahrt (Trapez, an beiden Enden begrenzt).
float rampV(long i) {
  if (accel <= 0) return legF;
  const long rem = total - i;
  if (i >= accSteps && rem > accSteps) return legF;
  const float vA = sqrtf(legV0 * legV0 + 2.0f * accel * (float)i);
  const float vD = sqrtf(legV0 * legV0 + 2.0f * accel * (float)rem);
  float v = vA < vD ? vA : vD;
  if (v > legF) v = legF;
  if (v < legV0) v = legV0;
  return v;
}

void startLeg(int8_t dir, long n, float f) {
  mdir = dir;
  total = n;
  done = 0;
  legF = f;
  legV0 = startF < f ? startF : f;
  accSteps = accel > 0 ? (long)((f * f - legV0 * legV0) / (2.0f * accel)) : 0;
  if (accSteps > n / 2) accSteps = n / 2;
  digitalWrite(DIR_PIN, ((dir > 0) != invertDir) ? HIGH : LOW);
  if (!driverOn) {
    driverEnable(true);
    delay(2);
  }
  legStartMs = millis();
  peakV = 0;
  nextUs = micros();
  moving = true;
}

void stepPulse() {
  digitalWrite(STEP_PIN, HIGH);
  delayMicroseconds(3);
  digitalWrite(STEP_PIN, LOW);
}

float sweepCurrent() {
  if (sweepN <= 1) return sweepF1;
  return sweepF1 + (sweepF2 - sweepF1) * (float)sweepK / (float)(sweepN - 1);
}

void announceSweep() {
  Serial.print(F("SWEEP k=")); Serial.print(sweepK + 1);
  Serial.print(F(" of=")); Serial.print(sweepN);
  Serial.print(F(" f=")); Serial.println(sweepCurrent(), 0);
}

void finishProgram() {
  prog = P_NONE;
  waiting = false;
  phase = 0;
  if (!holdOn) driverEnable(false);
  Serial.print(F("DONE cycles=")); Serial.print(cycles);
  Serial.print(F(" pos=")); Serial.println(pos);
}

void stopAll(const __FlashStringHelper *why) {
  moving = false;
  prog = P_NONE;
  waiting = false;
  phase = 0;
  if (!holdOn) driverEnable(false);
  Serial.print(F("STOP ")); Serial.print(why);
  Serial.print(F(" pos=")); Serial.println(pos);
}

void legFinished() {
  const unsigned long ms = millis() - legStartMs;
  Serial.print(F("LEG dir=")); Serial.print(mdir > 0 ? '+' : '-');
  Serial.print(F(" pulses=")); Serial.print(done);
  Serial.print(F(" ms=")); Serial.print(ms);
  Serial.print(F(" pps=")); Serial.print(ms ? (done * 1000UL) / ms : 0);
  Serial.print(F(" peak=")); Serial.print(peakV, 0);
  Serial.print(F(" pos=")); Serial.println(pos);
  if (prog == P_SINGLE) {
    finishProgram();
  } else {
    waiting = true;
    pauseUntil = millis() + (unsigned long)pauseMs;
  }
}

void cycleFinished() {
  cycles++;
  if (prog == P_GO) {
    finishProgram();
  } else if (prog == P_LOOP) {
    phase = 0;
    Serial.print(F("CYCLE ")); Serial.println(cycles);
  } else if (prog == P_SWEEP) {
    sweepK++;
    if (sweepK >= sweepN) {
      finishProgram();
    } else {
      phase = 0;
      announceSweep();
    }
  }
}

void runProgram() {
  if (prog == P_NONE || moving) return;
  if (waiting) {
    if ((long)(millis() - pauseUntil) < 0) return;
    waiting = false;
  }
  const float f = prog == P_SWEEP ? sweepCurrent() : cruiseF;
  if (phase == 0) {
    phase = 1;
    startLeg(1, legPulses, f);
  } else if (phase == 1) {
    phase = 2;
    startLeg(-1, legPulses, f);
  } else {
    cycleFinished();
  }
}

void beginProgram(Prog p) {
  if (!fits(pos, legPulses)) {
    Serial.println(F("ERR window: Position + n liegt ausserhalb. n verkleinern, window erhoehen oder zero."));
    return;
  }
  // Erreichbare Spitzenfrequenz in n Pulsen (Rampe hoch und wieder runter).
  const float fWanted = p == P_SWEEP ? (sweepF1 > sweepF2 ? sweepF1 : sweepF2) : cruiseF;
  if (accel > 0) {
    const float reach = sqrtf(startF * startF + accel * (float)legPulses);
    if (fWanted > reach) {
      Serial.print(F("NOTE f=")); Serial.print(fWanted, 0);
      Serial.print(F(" wird in n=")); Serial.print(legPulses);
      Serial.print(F(" Pulsen nicht erreicht (max ")); Serial.print(reach, 0);
      Serial.println(F(" pps). n oder a erhoehen, oder a 0 setzen."));
    }
  }
  cycles = 0;
  phase = 0;
  waiting = false;
  prog = p;
  if (p == P_SWEEP) {
    sweepK = 0;
    announceSweep();
  }
}

void beginSingle(int8_t dir) {
  if (!fits(pos, dir * legPulses)) {
    Serial.println(F("ERR window: Ziel liegt ausserhalb. n verkleinern, window erhoehen oder zero."));
    return;
  }
  prog = P_SINGLE;
  startLeg(dir, legPulses, cruiseF);
}

bool numArg(const char *s, float lo, float hi, float &out) {
  if (!s) return false;
  char *end = nullptr;
  const float v = strtod(s, &end);
  if (end == s || v < lo || v > hi) return false;
  out = v;
  return true;
}

void handleLine(char *s) {
  char *cmd = strtok(s, " ");
  if (!cmd) return;
  char *a1 = strtok(nullptr, " ");
  char *a2 = strtok(nullptr, " ");
  char *a3 = strtok(nullptr, " ");
  float v = 0;

  if (!strcmp(cmd, "x") || !strcmp(cmd, "!")) { stopAll(F("operator")); return; }
  if (!strcmp(cmd, "status")) { printStatus(); return; }
  if (moving || prog != P_NONE) { Serial.println(F("ERR busy: erst x senden")); return; }

  if (!strcmp(cmd, "f")) {
    if (numArg(a1, 10, MAX_F, v)) { cruiseF = v; Serial.println(F("OK f")); }
    else Serial.println(F("ERR f 10..6000"));
  } else if (!strcmp(cmd, "a")) {
    if (numArg(a1, 0, ACCEL_MAX, v)) { accel = v; Serial.println(F("OK a")); }
    else Serial.println(F("ERR a 0..400000"));
  } else if (!strcmp(cmd, "v0")) {
    if (numArg(a1, 10, MAX_F, v)) { startF = v; Serial.println(F("OK v0")); }
    else Serial.println(F("ERR v0 10..6000"));
  } else if (!strcmp(cmd, "n")) {
    const float hi = freeMode ? (float)WINDOW_FREE_MAX : (float)windowPulses;
    if (numArg(a1, 1, hi, v)) { legPulses = (long)v; Serial.println(F("OK n")); }
    else Serial.println(F("ERR n 1..window"));
  } else if (!strcmp(cmd, "pause")) {
    if (numArg(a1, 0, 10000, v)) { pauseMs = (long)v; Serial.println(F("OK pause")); }
    else Serial.println(F("ERR pause 0..10000"));
  } else if (!strcmp(cmd, "ms")) {
    const int f = a1 ? atoi(a1) : 0;
    if (f == 1 || f == 2 || f == 4 || f == 8 || f == 16) {
      applyMs(f);
      Serial.println(MS_PINS_WIRED ? F("OK ms (Pins gesetzt)") : F("OK ms (nur gemerkt: MS-Pins sind nicht verdrahtet, am Treiber selbst einstellen)"));
    } else {
      Serial.println(F("ERR ms 1|2|4|8|16"));
    }
  } else if (!strcmp(cmd, "hold")) {
    if (a1 && (a1[0] == '0' || a1[0] == '1')) {
      holdOn = a1[0] == '1';
      driverEnable(holdOn);
      Serial.println(holdOn ? F("OK hold: Treiber aktiv") : F("OK hold: Treiber aus"));
    } else {
      Serial.println(F("ERR hold 0|1"));
    }
  } else if (!strcmp(cmd, "e")) {
    holdOn = true;
    driverEnable(true);
    Serial.println(F("OK hold: Treiber aktiv"));
  } else if (!strcmp(cmd, "d")) {
    holdOn = false;
    driverEnable(false);
    Serial.println(F("OK hold: Treiber aus"));
  } else if (!strcmp(cmd, "inv")) {
    if (a1 && (a1[0] == '0' || a1[0] == '1')) { invertDir = a1[0] == '1'; Serial.println(F("OK inv")); }
    else Serial.println(F("ERR inv 0|1"));
  } else if (!strcmp(cmd, "window")) {
    const bool wantFree = a2 && !strcmp(a2, "free");
    if (numArg(a1, 1, wantFree ? (float)WINDOW_FREE_MAX : (float)WINDOW_SAFE_MAX, v)) {
      windowPulses = (long)v;
      freeMode = wantFree;
      if (freeMode) Serial.println(F("OK window FREI: nur mit vom Schlitten abgekoppeltem Motor!"));
      else Serial.println(F("OK window"));
      if (legPulses > windowPulses && !freeMode) { legPulses = windowPulses; Serial.println(F("OK n auf window gekuerzt")); }
    } else {
      Serial.println(F("ERR window 1..32000 (oder <n> free bis 1000000)"));
    }
  } else if (!strcmp(cmd, "zero")) {
    pos = 0;
    Serial.println(F("OK zero"));
  } else if (!strcmp(cmd, "go")) {
    beginProgram(P_GO);
  } else if (!strcmp(cmd, "loop")) {
    beginProgram(P_LOOP);
  } else if (!strcmp(cmd, "fwd")) {
    beginSingle(1);
  } else if (!strcmp(cmd, "back")) {
    beginSingle(-1);
  } else if (!strcmp(cmd, "sweep")) {
    float f1, f2, k;
    if (numArg(a1, 10, MAX_F, f1) && numArg(a2, 10, MAX_F, f2) && numArg(a3, 1, 200, k)) {
      sweepF1 = f1;
      sweepF2 = f2;
      sweepN = (int)k;
      beginProgram(P_SWEEP);
    } else {
      Serial.println(F("ERR sweep <f1 10..6000> <f2 10..6000> <k 1..200>"));
    }
  } else if (!strcmp(cmd, "help")) {
    Serial.println(F("status f a v0 n pause ms hold inv window zero go loop fwd back sweep e d x"));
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
  if (MS_PINS_WIRED) {
    pinMode(MS1_PIN, OUTPUT);
    pinMode(MS2_PIN, OUTPUT);
    pinMode(MS3_PIN, OUTPUT);
    applyMs(msFactor);
  }
  Serial.begin(115200);
  Serial.println(F("MotorTune bereit. Kein Endschalter, Weg durch window begrenzt. help fuer Befehle."));
  printStatus();
}

void loop() {
  if (moving && (long)(micros() - nextUs) >= 0) {
    stepPulse();
    pos += mdir;
    done++;
    if (done >= total) {
      moving = false;
      legFinished();
    } else {
      const float v = rampV(done);
      if (v > peakV) peakV = v;
      nextUs += (unsigned long)(1000000.0f / v);
    }
  }

  while (Serial.available()) {
    const char c = Serial.read();
    if (c == '!') {
      stopAll(F("operator"));
      lineLen = 0;
    } else if (c == '\n') {
      lineBuf[lineLen] = 0;
      lineLen = 0;
      handleLine(lineBuf);
    } else if (c != '\r') {
      if (lineLen < sizeof(lineBuf) - 1) lineBuf[lineLen++] = c;
    }
  }

  runProgram();
}
