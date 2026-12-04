#include <HX711.h>

const uint8_t ENABLE_PIN = 5;
const uint8_t HX_DOUT = 6;
const uint8_t HX_SCK = 7;
HX711 scale;
unsigned long lastMessage = 0;

void setup() {
  digitalWrite(ENABLE_PIN, HIGH);
  pinMode(ENABLE_PIN, OUTPUT);
  scale.begin(HX_DOUT, HX_SCK);
  pinMode(HX_DOUT, INPUT_PULLUP);
  Serial.begin(115200);
  Serial.println(F("HX711 raw counts. Gently load and release the free end."));
}

void loop() {
  if (scale.is_ready()) {
    const long counts = scale.read();
    if (counts == 8388607L || counts == -8388608L) {
      Serial.println(F("HX711 saturated. Check the bridge wiring and load."));
    } else {
      Serial.println(counts);
    }
    lastMessage = millis();
  } else if (millis() - lastMessage >= 1000) {
    Serial.println(F("Waiting for HX711 on D6/D7. Check power and wiring."));
    lastMessage = millis();
  }
}
