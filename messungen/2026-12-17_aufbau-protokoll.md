# Protokoll 2026-12-17: Prüfstand aufgebaut, erste Läufe

## Stand
Der Prüfstand ist mechanisch und elektrisch aufgebaut und läuft mit `BandTest` und der Live-Seite (`node scripts/arduino.mjs measure`).

## Befunde und Änderungen

| Thema | Befund | Maßnahme |
| --- | --- | --- |
| Motortreiber | A4988 defekt: Der Arduino gab Pulse aus (z. B. 13,8 mm / 5532 Pulse), Kraft blieb bei 0 N, Motor drehte nicht | Neuen Treiber eingebaut, Motor läuft wieder |
| USB-Verbindung | Arduino heute mehrfach getrennt (16:26, 16:32, 16:34, 16:52), das Messprogramm beendet sich dann | Beim Umbau beobachten; bleibt es, gemeinsame Masse, Elko an VMOT und USB-Kabel prüfen |
| Wägezelle | Im fertigen Prüfstand andersherum eingebaut, Zug erschien als negative Kraft | `COUNTS_PER_NEWTON` in `BandTest` und `BenchRig` von −10 863,1 auf +10 863,1 gedreht (Betrag gleich). Wichtig: Riss- und Knickerkennung rechnen mit dem Vorzeichen, deshalb gab es heute falsche „Riss erkannt“-Stopps (z. B. 16:22 bei 0,65 mm). Die Kraftgrenze (Betrag) war nicht betroffen |
| Rollen (3D-Druck) | Beim Zusammenbau bzw. unter Zug gebrochen (an anderen Baugruppen als bisher); Fotos vorhanden | Rollen werden neu gedruckt |
| Elektronik | Liegt offen, der defekte Treiber zeigt das Risiko | Einfache 3D-gedruckte Box für Arduino, A4988 und HX711 |

## Letzter Lauf 16:59 (`2026-12-17_16-59-47_bandversuch.csv`, Bild `.png`)

Noch mit altem Vorzeichen: Kraft stieg bis ca. −22 N bei 12,3 mm, dann Sprung auf ca. +3 bis +8 N. Wahrscheinlich das Versagen einer Rolle bzw. der Einspannung (Auswertung anhand der Fotos). Danach fuhr der Versuch im Langsam-Modus (0,6 mm/s) bis 32,5 mm und wurde von Hand gestoppt. Kein gültiger Materialversuch.

![Lauf 16:59](2026-12-17_16-59-47_bandversuch.png)

## Probekörper und Versuchsplan

- Streifenlänge mindestens 300 mm (2 Hälften à 150 mm: 100 mm um die Rolle, 50 mm bis zur Fuge, 100 mm freie Länge nach Norm), Breite 25 mm. Siehe `docs/Aufbau-und-Tests.md`, Abschnitt 6.
- Erstes Probenmaterial: Isomatte (Schaumstoff), vom Team besorgt, als Ersatz für Kunsthaut (Tattoo-Übungshaut o. Ä.).
- Drei verschiedene Nahtarten werden gegeneinander geprüft (Benchmark).
