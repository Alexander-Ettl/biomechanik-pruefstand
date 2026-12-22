# Elektronikgehäuse

Wanne und Klappdeckel für Arduino Mega, Breadboard, USB-C-PD-Modul und HX711. Stand 22.12.2026, noch nicht gedruckt.

![Offen](ansicht-offen.png)
![Rückseite](ansicht-hinten.png)

| Datei | Zweck |
| --- | --- |
| `wanne.stl`, `deckel.stl` | Druckdateien, liegen schon richtig auf dem Bett |
| `gehaeuse_A1-mini_PLA-schwarz.3mf` | Fertig geslictes Bambu-Projekt, Platte 1 Deckel, Platte 2 Wanne |
| `gehaeuse.step` | Baugruppe für CAD |
| `gehaeuse.py` | Parametrische Quelle, alle Maße stehen oben |

## Maße

- Körper 174 × 120 × 90 mm, Wand 2 mm. Das Scharnier steht hinten weitere 7 mm über.
- Schattenfuge 1,5 mm hoch und 2,25 mm tief.
- Kabelfenster links 36,5 × 30,5 mm, USB-C-Öffnung hinten rechts 14 × 9 mm.
- Aus dem Foto, über das Lochraster (2,54 mm) entzerrt: Breadboard 165,2 mm lang, PD-Modul ca. 16,4 × 51,5 mm, HX711 ca. 34 × 20 mm. Die Mega-Bohrungen passen auf 0,1 mm zum Normbild.
- Die untere Stromschiene des Breadboards ist im Foto nicht zu sehen. Eingeplant ist die volle Breite von 54,6 mm.

## Drucken

**A1 mini, schwarzes PLA:** 3MF in Bambu Studio öffnen und beide Platten nacheinander drucken. Profil eSUN PLA+, 0,2 mm Schichthöhe, 4 Wandlinien, Textured PEI Plate mit 65 °C, ohne Stützen und Brim. Deckel 113 g und 2 h 26 min, Wanne 103 g und 2 h 23 min. Die Bauteile liegen 3 mm vom Bettrand entfernt, deshalb nicht verschieben.

**Alternative:** PETG, 0,4-mm-Düse, 0,2 mm Schichthöhe, ohne Stützen und ohne Brim. Mit Bambu Studio für den A1 mini geslict: Wanne 95 g und 2 h 35 min, Deckel 108 g und 2 h 43 min. Passt damit auch auf den A1.

## Zusammenbau

1. Motorversorgung und USB trennen.
2. Mega mit vier Schrauben M3 × 6 auf die Dome schrauben (Kernloch 2,5 mm, selbstschneidend).
3. Breadboard vorn einlegen und mit seiner Klebefläche fixieren.
4. PD-Modul und HX711 in die Rahmen legen, je einen Kabelbinder (höchstens 3,5 mm breit) durch den Tunnel darunter ziehen. Am PD-Modul liegt er zwischen Display und Klemme.
5. USB-B, Wägezelle und Motor von oben in das linke Fenster legen. Ein Kabelbinder durch den Schlitz daneben entlastet die dünnen Leitungen.
6. Deckel ansetzen und je Scharnier 22 mm Filament (1,75 mm) durchschieben, alternativ eine Schraube M2 × 20. Sitzt es zu stramm, mit 1,8 mm aufbohren.

Der Deckel rastet vorn ein, öffnet an der Griffmulde und stoppt bei etwa 105°.

## Neu erzeugen

```
uv run --no-project --python 3.12 --with build123d==0.13.0 python cad/gehaeuse/gehaeuse.py
```

Das Skript prüft dabei Kollisionen mit den Einbauten und den Schwenkbereich des Deckels.
