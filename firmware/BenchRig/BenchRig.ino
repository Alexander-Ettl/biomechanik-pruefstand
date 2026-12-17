#include <HX711.h>
#include <math.h>

const uint8_t STEP_PIN = 3;
const uint8_t DIR_PIN = 4;
const uint8_t ENABLE_PIN = 5;
const uint8_t HX_DOUT = 6;
const uint8_t HX_SCK = 7;

// Set the signed pulse window from a marked physical origin. Zero keeps motion off.
const long MIN_PULSES = 0;
const long MAX_PULSES = 0;
const uint8_t JOG_PULSES = 8;
const unsigned long STEP_INTERVAL_US = 5000;
const unsigned long SENSOR_TIMEOUT_MS = 350;

// Set mm/pulse after the unloaded rail test. Set both force values for band tests.
// 8 mm lead screw, full step (200 pulses/rev): 0.04 mm/pulse. Measured 15.4 mm for 384 pulses on 2026-12-11.
// At 1/16 microstepping use 0.0025.
const float MM_PER_PULSE = 0.04f;
// Calibrated 2026-12-10 with 2356 g (23.1 N), single point, see calibration/waegezelle.md.
// Sign positive since 2026-12-17: load cell mounted reversed in the final rig, tension = positive force.
constexpr float COUNTS_PER_NEWTON = 10863.1f;
// Stop threshold in N. Keep it inside the calibrated range (< 23 N). Zero disables force mode.
constexpr float FORCE_LIMIT_N = 20.0f;
// Measured noise (1 sigma, with 2356 g hanging) of a single reading and of the 16-sample mean, in counts.
constexpr float NOISE_COUNTS = 37.1f;
constexpr float NOISE_COUNTS_MEAN16 = 15.6f;
static_assert(MIN_PULSES <= 0 && MAX_PULSES >= 0, "Window must include origin");
static_assert((COUNTS_PER_NEWTON == 0) == (FORCE_LIMIT_N == 0) &&
              FORCE_LIMIT_N >= 0, "Configure force scale and limit together");
const bool FORCE_MODE = FORCE_LIMIT_N > 0;

HX711 scale;
const uint8_t SAMPLE_COUNT = 16;
long samples[SAMPLE_COUNT];
uint8_t count = 0;
uint8_t nextSample = 0;
long sum = 0;
long zero = 0;
bool tared = false;
bool armed = false;
bool faulted = false;
bool hasMoved = false;
unsigned long lastSample = 0;
unsigned long lastStep = 0;
unsigned long finishedAt = 0;
long position = 0;
int8_t direction = 1;
uint8_t remaining = 0;
char command = 0;
bool badCommand = false;

void stop(const __FlashStringHelper *reason) {
  digitalWrite(ENABLE_PIN, HIGH);
  if (remaining) finishedAt = millis();
  remaining = 0;
  armed = false;
  faulted = true;
  Serial.print(F("STOP,"));
  Serial.println(reason);
}

void sampleForce() {
  if (scale.is_ready()) {
    const long raw = scale.read();
    if (raw == 8388607L || raw == -8388608L) {
      if (!faulted) stop(F("HX711 saturation"));
      count = nextSample = 0;
      sum = 0;
      tared = false;
      return;
    }
    lastSample = millis();
    if (count == SAMPLE_COUNT) sum -= samples[nextSample];
    else ++count;
    samples[nextSample] = raw;
    sum += raw;
    nextSample = (nextSample + 1) % SAMPLE_COUNT;

    if (FORCE_MODE && tared && !faulted &&
        fabsf((raw - zero) / COUNTS_PER_NEWTON) >= FORCE_LIMIT_N) {
      stop(F("force limit"));
    }
  }

  if (count && millis() - lastSample > SENSOR_TIMEOUT_MS) {
    if (armed) stop(F("HX711 timeout"));
    count = nextSample = 0;
    sum = 0;
    tared = false;
  }
}

void handleCommand(char key) {
  if (remaining || (hasMoved && millis() - finishedAt < 2200)) {
    Serial.println(F("WAIT,settling"));
    return;
  }
  if (count < SAMPLE_COUNT) {
    Serial.println(F("WAIT,HX711 samples"));
    return;
  }
  const long mean = sum / SAMPLE_COUNT;

  if (key == 'r') {
    Serial.print(millis());
    Serial.print(',');
    Serial.print(position);
    Serial.print(',');
    if (MM_PER_PULSE > 0) Serial.print(position * MM_PER_PULSE, 4);
    Serial.print(',');
    Serial.print(mean);
    Serial.print(',');
    if (FORCE_MODE && tared) Serial.print((mean - zero) / COUNTS_PER_NEWTON, 3);
    Serial.println();
    return;
  }
  if (faulted) {
    Serial.println(F("STOP,inspect and reset at origin"));
    return;
  }
  if (key == 'z' && !armed && !hasMoved) {
    zero = mean;
    tared = true;
    Serial.println(F("OK,tare"));
  } else if (key == 'a' && (MIN_PULSES < 0 || MAX_PULSES > 0) &&
             (!FORCE_MODE || tared)) {
    armed = true;
    Serial.println(FORCE_MODE ? F("OK,armed with force limit") : F("OK,armed unloaded"));
  } else if (armed && (key == '+' || key == '-')) {
    direction = key == '+' ? 1 : -1;
    const long target = position + direction * JOG_PULSES;
    if (target < MIN_PULSES || target > MAX_PULSES) {
      Serial.println(F("REJECT,pulse window"));
      return;
    }
    digitalWrite(DIR_PIN, direction > 0 ? HIGH : LOW);
    digitalWrite(ENABLE_PIN, LOW);
    remaining = JOG_PULSES;
    lastStep = micros();
    hasMoved = true;
  } else {
    Serial.println(F("REJECT,command or state"));
  }
}

void setup() {
  digitalWrite(ENABLE_PIN, HIGH);
  pinMode(ENABLE_PIN, OUTPUT);
  pinMode(STEP_PIN, OUTPUT);
  pinMode(DIR_PIN, OUTPUT);
  digitalWrite(STEP_PIN, LOW);
  scale.begin(HX_DOUT, HX_SCK);
  pinMode(HX_DOUT, INPUT_PULLUP);
  Serial.begin(115200);
  Serial.println(F("BenchRig: r read, z unloaded tare, a arm, +/- jog, ! stop"));
  Serial.println(F("ms,commanded_pulses,commanded_mm,mean_raw_counts,force_N"));
  if (FORCE_MODE) {
    Serial.print(F("# force noise 1 sigma of mean (N): "));
    Serial.println(NOISE_COUNTS_MEAN16 / fabsf(COUNTS_PER_NEWTON), 4);
  }
}

void loop() {
  sampleForce();
  while (Serial.available()) {
    const char key = Serial.read();
    if (key == '!') stop(F("operator"));
    else if (key == '\n') {
      if (command && !badCommand) handleCommand(command);
      command = 0;
      badCommand = false;
    } else if (key != '\r') {
      if (command) badCommand = true;
      else command = key;
    }
  }

  if (remaining && micros() - lastStep >= STEP_INTERVAL_US) {
    lastStep = micros();
    digitalWrite(STEP_PIN, HIGH);
    delayMicroseconds(5);
    digitalWrite(STEP_PIN, LOW);
    position += direction;
    if (--remaining == 0) {
      digitalWrite(ENABLE_PIN, HIGH);
      finishedAt = millis();
      Serial.println(F("OK,jog complete"));
    }
  }
}
