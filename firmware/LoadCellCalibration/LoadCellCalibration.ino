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

  Befehle:
    t          Tara (Waegezelle unbelastet!)
    k [Gramm]  Kalibrieren mit aufgelegtem Gewicht (Masse in g, sonst wird gefragt)
    a [Gramm]  Automatischer Ablauf: Tara, Last auflegen, kalibrieren,
               Last entfernen, Nullpunkt pruefen (fuehrt Schritt fuer Schritt)
    r          Rohwert (Mittel aus 20 Messungen) mit Rauschen anzeigen
    m          Kontrollmessung (g und N) an/aus

  Alle Messungen haben ein Zeitlimit. Liefert der HX711 keine Daten,
  gibt der Sketch FEHLER aus statt still mit 0 weiterzurechnen.
*/

#include "HX711.h"

const uint8_t PIN_DT = 6;
const uint8_t PIN_SCK = 7;
const float G_ERDE = 9.80665f;       // m/s²
const uint8_t N_MITTEL = 20;         // Messungen pro Mittelwert
const float MIN_AUSSCHLAG = 2000.0f; // Counts: weniger gilt als "keine Aenderung"

HX711 waage;
bool tariert = false;
bool kalibriert = false;
bool dauerMessung = false;
float countsProGramm = 0;

// Mittelwert und Spannweite (max - min) aus n Messungen.
// false = HX711 liefert keine Daten oder ist uebersteuert.
bool messeMittel(uint8_t n, float &mittel, float &spanne) {
  float summe = 0, kleinster = 0, groesster = 0;
  for (uint8_t i = 0; i < n; i++) {
    if (!waage.wait_ready_timeout(1000)) {
      return false;
    }
    float v = waage.read();
    if (v >= 8388607.0f || v <= -8388608.0f) {
      return false;
    }
    summe += v;
    if (i == 0 || v < kleinster) kleinster = v;
    if (i == 0 || v > groesster) groesster = v;
  }
  mittel = summe / n;
  spanne = groesster - kleinster;
  return true;
}

// Wiederholt messen, bis das Signal ruhig ist (Spanne < 1500 Counts).
bool messeRuhig(float &mittel, float &spanne) {
  for (uint8_t versuch = 0; versuch < 10; versuch++) {
    if (!messeMittel(N_MITTEL, mittel, spanne)) {
      Serial.println(F("FEHLER: HX711 liefert keine Daten (Zeitlimit). DT/SCK/VCC/GND pruefen."));
      return false;
    }
    if (spanne < 1500.0f) {
      return true;
    }
  }
  Serial.print(F("FEHLER: Signal unruhig, Spanne "));
  Serial.print(spanne, 0);
  Serial.println(F(" Counts. Zelle/Gewicht beruhigen, Kabel pruefen."));
  return false;
}

String leseZeile() {
  while (!Serial.available()) {
  }
  String s = Serial.readStringUntil('\n');
  s.trim();
  return s;
}

bool tarieren() {
  Serial.println(F("Tara: Waegezelle unbelastet lassen ..."));
  delay(2000);
  float mittel, spanne;
  if (!messeRuhig(mittel, spanne)) {
    tariert = false;
    return false;
  }
  waage.set_offset((int32_t)mittel);
  tariert = true;
  kalibriert = false;
  Serial.print(F("Tara fertig. Nullpunkt (Counts): "));
  Serial.print(mittel, 0);
  Serial.print(F(", Rauschen (Spanne): "));
  Serial.println(spanne, 0);
  return true;
}

// Misst mit aufgelegter Last und berechnet den Faktor.
bool kalibrierenMitMasse(float masseG) {
  if (!tariert) {
    Serial.println(F("Zuerst ohne Last 't' senden."));
    return false;
  }
  if (!isfinite(masseG) || masseG <= 0) {
    Serial.println(F("Ungueltige Masse."));
    return false;
  }
  Serial.println(F("Messe, Gewicht nicht beruehren ..."));
  delay(3000);
  float mittel, spanne;
  if (!messeRuhig(mittel, spanne)) {
    return false;
  }
  const float rohwert = mittel - (float)waage.get_offset();
  if (fabs(rohwert) < MIN_AUSSCHLAG) {
    Serial.print(F("FEHLER: Keine Aenderung zur Tara (Rohwert "));
    Serial.print(rohwert, 0);
    Serial.println(F(" Counts). Haengt die Last an der Zelle?"));
    return false;
  }
  const float kraftN = (masseG / 1000.0f) * G_ERDE;
  countsProGramm = rohwert / masseG;
  waage.set_scale(countsProGramm); // Tillaart: Counts pro Gramm (get_units teilt)
  kalibriert = true;

  Serial.print(F("Rohwert (nach Tara): "));
  Serial.println(rohwert, 0);
  Serial.print(F("Rauschen (Spanne): "));
  Serial.println(spanne, 0);
  Serial.print(F("Counts pro Gramm: "));
  Serial.println(countsProGramm, 4);
  Serial.print(F("BenchRig COUNTS_PER_NEWTON: "));
  Serial.println(rohwert / kraftN, 4);
  return true;
}

void kalibrieren(const String &arg) {
  float masseG;
  if (arg.length() > 0) {
    masseG = arg.toFloat();
  } else {
    Serial.println(F("Masse des aufgelegten Gewichts in Gramm eingeben:"));
    String eingabe = leseZeile();
    eingabe.replace(',', '.');
    masseG = eingabe.toFloat();
  }
  if (kalibrierenMitMasse(masseG)) {
    Serial.println(F("Kontrolle mit 'm'."));
  }
}

// Wartet bis |Signal - Tara| ueber (auf=true) bzw. unter (auf=false) der Schwelle liegt.
bool warteAufLast(bool auf, float schwelle, uint32_t zeitlimitMs) {
  const uint32_t start = millis();
  while (millis() - start < zeitlimitMs) {
    float mittel, spanne;
    if (!messeMittel(5, mittel, spanne)) {
      Serial.println(F("FEHLER: HX711 liefert keine Daten (Zeitlimit)."));
      return false;
    }
    const float ausschlag = fabs(mittel - (float)waage.get_offset());
    if (auf ? (ausschlag > schwelle) : (ausschlag < schwelle)) {
      return true;
    }
  }
  Serial.println(F("FEHLER: Zeitlimit beim Warten auf die Last."));
  return false;
}

void automatik(const String &arg) {
  float masseG = arg.toFloat();
  if (!isfinite(masseG) || masseG <= 0) {
    Serial.println(F("Benutzung: a <Masse in Gramm>"));
    return;
  }
  Serial.println(F("SCHRITT 1: Tara. Zelle muss UNBELASTET sein."));
  if (!tarieren()) return;

  Serial.println(F("JETZT LAST AUFLEGEN"));
  if (!warteAufLast(true, 5000.0f, 90000UL)) return;
  Serial.println(F("Last erkannt. Nicht beruehren, Pendeln abwarten ..."));
  if (!kalibrierenMitMasse(masseG)) return;

  Serial.println(F("JETZT LAST ENTFERNEN"));
  if (!warteAufLast(false, 1500.0f, 90000UL)) return;
  Serial.println(F("Last entfernt. Pruefe Rueckkehr zum Nullpunkt ..."));
  delay(3000);
  float mittel, spanne;
  if (!messeRuhig(mittel, spanne)) return;
  const float rest = mittel - (float)waage.get_offset();
  Serial.print(F("Nullpunkt-Abweichung: "));
  Serial.print(rest, 0);
  Serial.print(F(" Counts = "));
  Serial.print(rest / countsProGramm, 1);
  Serial.println(F(" g"));
  Serial.println(F("FERTIG. Faktor oben notieren, 'm' fuer Kontrollmessung."));
}

void rohwertAnzeigen() {
  float mittel, spanne;
  if (!messeMittel(N_MITTEL, mittel, spanne)) {
    Serial.println(F("FEHLER: HX711 liefert keine Daten (Zeitlimit)."));
    return;
  }
  Serial.print(F("Rohwert: "));
  Serial.print(mittel, 0);
  Serial.print(F("  Spanne: "));
  Serial.println(spanne, 0);
}

void messen() {
  float mittel, spanne;
  if (!messeMittel(5, mittel, spanne)) {
    Serial.println(F("FEHLER: HX711 liefert keine Daten (Zeitlimit)."));
    return;
  }
  float gramm = (mittel - (float)waage.get_offset()) / countsProGramm;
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
  Serial.println(F("  k [g] = Kalibrieren mit bekanntem Gewicht"));
  Serial.println(F("  a [g] = Automatischer Ablauf mit Anweisungen"));
  Serial.println(F("  r = Rohwert anzeigen"));
  Serial.println(F("  m = Kontrollmessung an/aus"));
  Serial.println(F("BEREIT"));
}

void loop() {
  if (Serial.available()) {
    String zeile = leseZeile();
    zeile.replace(',', '.');
    zeile.toLowerCase();
    String befehl = zeile;
    String arg = "";
    int leer = zeile.indexOf(' ');
    if (leer > 0) {
      befehl = zeile.substring(0, leer);
      arg = zeile.substring(leer + 1);
      arg.trim();
    }
    if (befehl == "t") {
      tarieren();
    } else if (befehl == "k") {
      kalibrieren(arg);
    } else if (befehl == "a") {
      automatik(arg);
    } else if (befehl == "r") {
      rohwertAnzeigen();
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
