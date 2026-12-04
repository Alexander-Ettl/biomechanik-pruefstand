/*
  NUR Kalibrierung der Waegezelle (HX711) - Arduino Mega 2560
  Kein Motor, kein Endschalter noetig.

  ===== PINBELEGUNG =====
    HX711 VCC  -> Arduino 5V
    HX711 GND  -> Arduino GND
    HX711 DT   -> Arduino D6
    HX711 SCK  -> Arduino D7

    Waegezelle -> HX711:
      E+  -> Speiseleitung (oft rot)
      E-  -> Speiseleitung (oft schwarz)
      A+  -> Signalleitung (oft weiss)
      A-  -> Signalleitung (oft gruen/blau)
      (Farben je nach Hersteller, Datenblatt pruefen)
      Ein negativer Kalibrierfaktor ist je nach Lastrichtung normal.

  Bibliothek: "HX711" 0.6.6 von Rob Tillaart -> Bibliotheksverwalter
  Serieller Monitor: 115200 Baud, Zeilenende "Neue Zeile"

  Ablauf:
    1) Waegezelle unbelastet lassen, 't' senden   -> Nullpunkt (Tara)
    2) Bekanntes Gewicht auflegen, 'k' und dann die Masse in Gramm senden
    3) Den Kalibrierfaktor aus dem seriellen Monitor notieren
    4) 'm' senden, um die Kontrollmessung (g und N) ein- oder auszuschalten
*/

#include "HX711.h"

const uint8_t PIN_DT = 6;
const uint8_t PIN_SCK = 7;
const float G_ERDE = 9.80665f; // m/s²

HX711 waage;
bool tariert = false;
bool kalibriert = false;
bool dauerMessung = false;

String leseZeile() {
  while (!Serial.available()) {
  }
  String s = Serial.readStringUntil('\n');
  s.trim();
  return s;
}

void tarieren() {
  Serial.println(F("Tara: Waegezelle unbelastet lassen ..."));
  delay(2000);
  waage.tare(20);    // Mittel aus 20 Messungen = Nullpunkt
  tariert = true;
  Serial.println(F("Tara fertig. Jetzt Gewicht auflegen und 'k' senden."));
}

void kalibrieren() {
  if (!tariert) {
    Serial.println(F("Zuerst ohne Last 't' senden."));
    return;
  }
  Serial.println(F("Masse des aufgelegten Gewichts in Gramm eingeben:"));
  String eingabe = leseZeile();
  eingabe.replace(',', '.');
  float masseG = eingabe.toFloat();
  if (!isfinite(masseG) || masseG <= 0) {
    Serial.println(F("Ungueltige Eingabe."));
    return;
  }

  Serial.println(F("Messe, Gewicht nicht beruehren ..."));
  delay(2000);
  float rohwert = waage.get_value(20); // Rohwert minus Tara

  if (!isfinite(rohwert) || rohwert == 0) {
    Serial.println(F("Keine Aenderung zur Tara gemessen."));
    return;
  }
  const float kraftN = (masseG / 1000.0f) * G_ERDE;
  const float grammProCount = masseG / rohwert; // Rob Tillaart: get_units multipliziert
  waage.set_scale(grammProCount);
  kalibriert = true;

  Serial.print(F("Rohwert (nach Tara): "));
  Serial.println(rohwert);
  Serial.print(F("set_scale (g/count): "));
  Serial.println(grammProCount, 9);
  Serial.print(F("BenchRig COUNTS_PER_NEWTON: "));
  Serial.println(rohwert / kraftN, 4);
  Serial.println(F("Kontrolle mit 'm'."));
}

void messen() {
  float gramm = waage.get_units(5);
  float newton = (gramm / 1000.0f) * G_ERDE;
  Serial.print(gramm, 1);
  Serial.print(F(" g  |  "));
  Serial.print(newton, 2);
  Serial.println(F(" N"));
}

void setup() {
  Serial.begin(115200);
  waage.begin(PIN_DT, PIN_SCK);

  Serial.println(F("=== Kalibrierung Waegezelle ==="));
  Serial.println(F("  t = Tara (unbelastet!)"));
  Serial.println(F("  k = Kalibrieren mit bekanntem Gewicht"));
  Serial.println(F("  m = Kontrollmessung an/aus"));
}

void loop() {
  if (Serial.available()) {
    String befehl = leseZeile();
    befehl.toLowerCase();
    if (befehl == "t") {
      tarieren();
    } else if (befehl == "k") {
      kalibrieren();
    } else if (befehl == "m" && kalibriert) {
      dauerMessung = !dauerMessung;
      Serial.println(dauerMessung ? F("Messung AN") : F("Messung AUS"));
    } else if (befehl == "m") {
      Serial.println(F("Zuerst mit 't' tarieren und mit 'k' kalibrieren."));
    }
  }

  if (dauerMessung) {
    messen();
    delay(200);
  }
}
