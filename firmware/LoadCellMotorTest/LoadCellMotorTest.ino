#include <HX711.h>

const uint8_t STEP_PIN = 3;
const uint8_t DIR_PIN = 4;
const uint8_t ENABLE_PIN = 5;
const uint8_t HX_DOUT = 6;
const uint8_t HX_SCK = 7;
const uint8_t JOG_PULSES = 8;

HX711 scale;
unsigned long lastSample = 0;
unsigned long lastMessage = 0;

void jogMotor(bool forward) {
  digitalWrite(DIR_PIN, forward ? HIGH : LOW);
  digitalWrite(ENABLE_PIN, LOW);
  delay(2);
  for (uint8_t pulse = 0; pulse < JOG_PULSES; ++pulse) {
    digitalWrite(STEP_PIN, HIGH);
    delayMicroseconds(5);
    digitalWrite(STEP_PIN, LOW);
    delay(10);
  }
  digitalWrite(ENABLE_PIN, HIGH);
  Serial.println(forward ? F("Jog +: 8 pulses commanded") : F("Jog -: 8 pulses commanded"));
}

void reportLoadCell() {
  const unsigned long now = millis();
  if (scale.is_ready()) {
    const long counts = scale.read();
    lastSample = now;
    if (now - lastMessage < 200) return;
    if (counts == 8388607L || counts == -8388608L) {
      Serial.println(F("HX711 saturated. Check the bridge wiring and load."));
    } else {
      Serial.print(F("Load cell: "));
      Serial.println(counts);
    }
    lastMessage = now;
  } else if (now - lastSample >= 1000 && now - lastMessage >= 1000) {
    Serial.println(F("Waiting for HX711 on D6/D7. Check power and wiring."));
    lastMessage = now;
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
  Serial.setTimeout(100);
  Serial.println(F("Load cell / motor testing. Send + or - followed by Enter for one jog."));
}

void loop() {
  if (Serial.available()) {
    String command = Serial.readStringUntil('\n');
    command.trim();
    if (command == "+" || command == "-") jogMotor(command == "+");
  }
  reportLoadCell();
}
