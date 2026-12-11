const uint8_t STEP_PIN = 3;
const uint8_t DIR_PIN = 4;
const uint8_t ENABLE_PIN = 5;
const int JOG_PULSES = 8;
int commandedPosition = 0;

void setup() {
  digitalWrite(ENABLE_PIN, HIGH);
  pinMode(ENABLE_PIN, OUTPUT);
  pinMode(STEP_PIN, OUTPUT);
  pinMode(DIR_PIN, OUTPUT);
  digitalWrite(STEP_PIN, LOW);
  Serial.begin(115200);
  Serial.setTimeout(100);
  Serial.println(F("Send + or - for eight pulses. Boot position is zero."));
}

void loop() {
  if (!Serial.available()) return;
  String command = Serial.readStringUntil('\n');
  command.trim();
  if (command != "+" && command != "-") return;

  const bool forward = command == "+";
  const int target = commandedPosition + (forward ? JOG_PULSES : -JOG_PULSES);
  if (target < -JOG_PULSES || target > JOG_PULSES) {
    Serial.println(F("At bench limit. Send the opposite direction."));
    return;
  }

  digitalWrite(DIR_PIN, forward ? HIGH : LOW);
  digitalWrite(ENABLE_PIN, LOW);
  delay(2);
  for (int pulse = 0; pulse < JOG_PULSES; ++pulse) {
    digitalWrite(STEP_PIN, HIGH);
    delayMicroseconds(5);
    digitalWrite(STEP_PIN, LOW);
    delay(10);
  }
  digitalWrite(ENABLE_PIN, HIGH);
  commandedPosition = target;
  Serial.print(F("Commanded position (pulses): "));
  Serial.println(commandedPosition);
}
