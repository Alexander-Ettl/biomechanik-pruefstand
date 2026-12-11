// Motor-Jog-Test. KEIN Endschalter und KEIN Software-Limit: Weg und Anschlag beobachtet der Mensch.
// Befehle (mit Newline): "+" oder "-" = 8 Pulse, "+N" oder "-N" = N Pulse (1 bis 32).
// "e" haelt den Treiber dauerhaft aktiv (Haltetest: Welle von Hand drehen), "d" schaltet ihn wieder ab.
// Pegeltest zum Messen und Einzelschritt: "s1"/"s0" setzen STEP (D3) auf HIGH/LOW, "r1"/"r0" setzen DIR (D4).
// Jede steigende Flanke von STEP (s1) ist ein Schritt. Pegel mit dem Multimeter am A4988-Pin pruefen.
const uint8_t STEP_PIN = 3;
const uint8_t DIR_PIN = 4;
const uint8_t ENABLE_PIN = 5;
const int DEFAULT_PULSES = 8;
const int MAX_PULSES = 32;
long commandedPosition = 0;
bool holding = false;

void setup() {
  digitalWrite(ENABLE_PIN, HIGH);
  pinMode(ENABLE_PIN, OUTPUT);
  pinMode(STEP_PIN, OUTPUT);
  pinMode(DIR_PIN, OUTPUT);
  digitalWrite(STEP_PIN, LOW);
  Serial.begin(115200);
  Serial.setTimeout(100);
  Serial.println(F("Send +/- (8 pulses) or +N/-N (N = 1..32), e = hold, d = release, s1/s0 = STEP level, r1/r0 = DIR level. No travel limit. Boot position is zero."));
}

void loop() {
  if (!Serial.available()) return;
  String command = Serial.readStringUntil('\n');
  command.trim();
  if (command == "e") {
    holding = true;
    digitalWrite(ENABLE_PIN, LOW);
    Serial.println(F("Driver enabled (holding). Send d to release."));
    return;
  }
  if (command == "d") {
    holding = false;
    digitalWrite(ENABLE_PIN, HIGH);
    Serial.println(F("Driver released."));
    return;
  }
  if (command == "s1" || command == "s0") {
    digitalWrite(STEP_PIN, command == "s1" ? HIGH : LOW);
    Serial.println(command == "s1" ? F("STEP (D3) HIGH") : F("STEP (D3) LOW"));
    return;
  }
  if (command == "r1" || command == "r0") {
    digitalWrite(DIR_PIN, command == "r1" ? HIGH : LOW);
    Serial.println(command == "r1" ? F("DIR (D4) HIGH") : F("DIR (D4) LOW"));
    return;
  }
  if (command.length() == 0 || (command[0] != '+' && command[0] != '-')) return;

  int pulses = DEFAULT_PULSES;
  if (command.length() > 1) {
    pulses = command.substring(1).toInt();
    if (pulses < 1 || pulses > MAX_PULSES) {
      Serial.println(F("REJECT: N must be 1..32"));
      return;
    }
  }

  const bool forward = command[0] == '+';
  digitalWrite(DIR_PIN, forward ? HIGH : LOW);
  digitalWrite(ENABLE_PIN, LOW);
  delay(2);
  for (int pulse = 0; pulse < pulses; ++pulse) {
    digitalWrite(STEP_PIN, HIGH);
    delayMicroseconds(5);
    digitalWrite(STEP_PIN, LOW);
    delay(10);
  }
  digitalWrite(ENABLE_PIN, holding ? LOW : HIGH);
  commandedPosition += forward ? pulses : -pulses;
  Serial.print(F("Commanded position (pulses): "));
  Serial.println(commandedPosition);
}
