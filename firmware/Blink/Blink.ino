// Blink: Funktionstest für den Arduino Mega 2560. Fasst keine Pins außer der Onboard-LED an.
//
// - LED "L" (Pin 13, LED_BUILTIN) blinkt im Sekundentakt: Upload hat geklappt, Programm läuft.
// - Bei jedem Wechsel steht eine Zeile im Serial Monitor (115200 Baud): TX-LED flackert.
// - Alles, was du im Serial Monitor sendest, kommt als Echo zurück: RX- und TX-LED flackern.

const unsigned long BLINK_MS = 500;  // halbe Periode, 500 ms = 1 Hz

bool ledOn = false;
unsigned long lastToggle = 0;
unsigned long count = 0;

void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
  Serial.begin(115200);
  Serial.println(F("Blink gestartet. Onboard-LED blinkt, Serial-Echo aktiv."));
}

void loop() {
  unsigned long now = millis();
  if (now - lastToggle >= BLINK_MS) {
    lastToggle = now;
    ledOn = !ledOn;
    digitalWrite(LED_BUILTIN, ledOn ? HIGH : LOW);
    Serial.print(F("LED "));
    Serial.print(ledOn ? F("an ") : F("aus"));
    Serial.print(F("  #"));
    Serial.println(++count);
  }
  while (Serial.available() > 0) {
    int c = Serial.read();
    Serial.print(F("Echo: "));
    Serial.println((char)c);
  }
}
