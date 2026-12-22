# Wundverschluss-Prüfstand bench setup

Open the [illustrated bench guide](Bench-Guide.html) for the wiring sequence and USB‑C power checks.

The Bauteilliste (shared workbook, lives in the course OneDrive) lists the parts. Rows 2–6 of `Bauteile` list the 20 kg bar load cell (80.5 × 12.7 × 12.7 mm), HX711, StepperOnline 17HS24-0644S, A4988, and a linear actuator with 98 mm listed travel. Record confirmed hardware changes in the shared workbook. Measured calibration values are in `calibration/`. Keep the rail reference with the experiment.

## First checks on the Mega 2560

Open the `.ino` file in Antigravity IDE. With **Arduino Active Sketch** installed, use **Compile Arduino Sketch** (circled check) and **Upload & Run Arduino Sketch** (cloud with an up arrow) at the top right of the editor. The buttons use the open sketch and find the connected Mega 2560 for uploads. Choose **Open Serial Monitor** after uploading to see the readings at **115200 baud**. Click **Send Arduino Command** in the bottom status bar, enter a command, and press Enter.

| Sketch | Setup | What to look for |
| --- | --- | --- |
| [LoadCellTest.ino](../firmware/LoadCellTest/LoadCellTest.ino) | Keep motor power off. The sketch uses Rob Tillaart's HX711 library and reads DT on D6 and SCK on D7. | Let the raw counts settle, then gently press the beam's free end in its sensing direction and release. Counts should change under pressure and return close to the baseline. The sign depends on the load direction. |
| [LoadCellCalibration.ino](../firmware/LoadCellCalibration/LoadCellCalibration.ino) | Keep motor power off. Send `t` unloaded, then apply a known mass, send `k`, and enter its mass in grams. | Copy the displayed `COUNTS_PER_NEWTON` into BenchRig. Send `m` to show a live check in grams and newtons. |
| [MotorJogTest.ino](../firmware/MotorJogTest/MotorJogTest.ino) | Remove the bands, confirm the A4988 current limit and full-step setting, and mark a starting position with clearance both ways. Leave motor power off during upload. | With motor power on, send `+` once and then `-` once. Each accepted command sends eight pulses and releases the driver. At full steps, eight pulses turn the motor shaft 14.4°. |
| [MotorTune.ino](../firmware/MotorTune/MotorTune.ino) | Motor einstellen und das Fiepen verringern. Bänder und Last ab, Motorschalter in Reichweite, Weg frei. `MS1/2/3` seit 2026-12-15 fest an VDD (1/16-Mikroschritt, 0,0025 mm/Puls). Upload mit ausgeschaltetem Motorstrom. | Start mit `node scripts/arduino.mjs tune` und die Adresse im Browser öffnen ([Motor-Tuning.html](Motor-Tuning.html)), oder im Serial Monitor `help` senden. Regler für Frequenz, Rampe, Fahrstrecke; `sweep` findet Resonanzen, das Mikrofon der Seite vergleicht Pegel. Der Weg ist auf ±6400 Pulse (±16 mm bei 1/16) begrenzt. Der A4988 hat feste Chopper-Frequenz und Zerfallsmodus: Das Fiepen lässt sich verringern, nicht abschalten (TMC2208/2209 sind lautlos). |
| [BandTest.ino](../firmware/BandTest/BandTest.ino) | Bandversuch am Prototyp: Band zwischen Wägezelle und 90°-Winkel am Schlitten, schlaff eingehängt. Upload mit ausgeschaltetem Motorstrom, Motorschalter in Reichweite. | Start mit `node scripts/arduino.mjs measure` und die Adresse öffnen ([Bandversuch.html](Bandversuch.html)). Siehe Abschnitt 5. |
| [LoadCellMotorTest.ino](../firmware/LoadCellMotorTest/LoadCellMotorTest.ino) | For the supervised team demo, remove the bands and start near the middle of the rail with the motor cutoff within reach. | Raw counts stream at 115200 baud. Each `+` or `-` followed by Enter sends eight pulses. The same direction can be repeated. Watch the carriage because this sketch has no travel limit. |

MotorJogTest has no travel limit. `+` or `-` sends 8 pulses, `+N` or `-N` sends N pulses (1 to 32, 57.6° of shaft at full steps for 32). Watch the carriage and keep the cutoff in reach. Opening the monitor or resetting the Mega can reset the count. Start every session at the physical mark, keep the cutoff in reach, and test with the rail unloaded. A stalled motor can receive pulses without moving.

### Bench status

- **Load cell:** The HX711 produces plausible raw readings on the Mega. Calibrated in newtons on 2026-12-10 (single point, 2356 g): `COUNTS_PER_NEWTON` = −10863.1, noise σ = 0.0014 N for the 16-sample mean (unloaded and loaded). Values, limits and raw data are in [`calibration/waegezelle.md`](../calibration/waegezelle.md). BenchRig carries these values with `FORCE_LIMIT_N` = 20 N. Add more reference masses before serious measurements.
- **Motor:** Both jog directions moved the shaft after RESET and SLEEP were tied to the driver's 3.3 V VDD. Measure carriage travel per pulse and record which command pulls away from the cell. Travel per pulse measured 2026-12-11 with calipers: 15.4 mm for 384 full-step pulses, i.e. 8 mm per revolution (`MM_PER_PULSE` = 0.04 mm, 0.0025 mm at 1/16). Verified 2026-12-11: `+` (DIR high) turns the shaft counter-clockwise seen from the front and moves the carriage away from the load cell toward the motor, which tensions a band.
- **Noise:** The motor made an annoying sound during the short jogs. The cause is unconfirmed. Revisit the current limit, speed, microstepping, and mechanical mounting after the basic checks. Repeat travel calibration if the microstep setting changes.

## Uploaded programs

| Archive | What it does | What to check before using it |
| --- | --- | --- |
| `Biomechanik_Programm_V1.7z` (nicht im Repo, liegt im Kursordner) | `Hauptprogramm` and `Wage_Einstellung_Kuerzer` calculate counts/kg from repeated loads. `Wage_Einstellung` drives a segmented pull and sends data to `Python_Exel_Code`. | The calibration sketches use DT/SCK on A0/A1, while the motion sketch uses A1/A0. The motion sketch assumes 5 mm/rev and 16× microstepping. Its force limit relies on a placeholder scale and its averaging and taring can block if the HX711 drops out. |
| `python.zip` (nicht im Repo, liegt im Kursordner) | The Arduino sketch provides serial commands for calibration, jogging, and a combined run. `p.py` collects measurements and exports to Excel. | DT/SCK use D6/D7. Firmware can report missing samples as zero and execute an unrestricted move. Python saves the scale factor but doesn't reapply it on reconnect. |

[BenchRig.ino](../firmware/BenchRig/BenchRig.ino) uses [HX711 0.6.6 by Rob Tillaart](https://github.com/RobTillaart/HX711) and the D6/D7 map. The archived programs use different serial commands. For this sketch use Arduino Serial Monitor at 115200 baud with **Newline** selected.

## 1. Check wiring with motor power off

| Board connection | Mega 2560 / Uno R3 |
| --- | --- |
| HX711 VCC on the pictured single-supply breakout | 5 V, after checking the board markings |
| HX711 GND | GND |
| HX711 DT/DOUT | D6 |
| HX711 SCK/CLK | D7 |
| BandTest – grüne Start-LED | D8 über 220 Ω zur Anode, Kathode an GND |
| BandTest – rote Ende-LED | D9 über 220 Ω zur Anode, Kathode an GND |
| A4988 STEP, DIR, EN | D3, D4, D5 respectively |
| A4988 logic VDD, GND | 5 V, common GND |

The supplied wiring illustration shows red → E+, black → E−, white → A−, green → A+. Confirm the actual bridge leads and breakout silkscreen before connecting. E+/E− power the bridge, A+/A− read its differential signal, and DT/SCK carry the digitized reading to the Uno. Trace the physical wires by label. The build photo does not show the PCB headers clearly enough to confirm them.

Check the controller label and ATmega328P before selecting **Arduino Uno** in the IDE. For the A4988, keep EN high during reset with an external pull-up to logic VDD, establish the required RESET/SLEEP levels, and set MS1/2/3 low only for the historical full-step checks. For the current BandTest setup, all three are connected to VDD (1/16 microstepping). Use a separate motor supply on VMOT, common ground, and the carrier's specified local bulk capacitor. With power off, identify each of the motor's two coil pairs by continuity and put each pair on one driver phase. Set the driver's current limit for the actual carrier sense resistor and the motor rating of 0.60 A/phase. Keep motor power off when changing connections. [Motor datasheet and wiring](https://www.omc-stepperonline.com/de/nema-17-bipolar-1-8deg-65ncm-92-05oz-in-0-60a-42x42x60mm-4-draehte-17hs24-0644s), [A4988 carrier wiring and current limit](https://www.pololu.com/product/1182).

## 2. Calibrate force with the motor supply off

1. Upload the sketch with the default zero travel window and the motor supply off. Keep the beam's fixed end mounted and its sensing section clear of adjacent hardware. Apply the reference force at the free-end attachment, along the load direction used in the rig. If you hang masses directly, fixture the cell so gravity acts in that direction. A pulley for horizontal loading adds friction and needs its own check.
2. With the empty hanger or fixture installed, wait for the reading to settle and send `r`. Save the `mean_raw_counts` as the unloaded value. Weigh small reference masses on the kitchen scale within its capacity. A gym plate is usable if its actual mass is known and the fixture can hold it securely.
3. Add a known mass and take another `r` reading after the samples settle. Compute `F = added mass in kg × 9.80665 N/kg`, then `COUNTS_PER_NEWTON = (loaded counts − unloaded counts) / F`. A negative result is valid. Repeat across the intended low-force range and on unloading. Check a reference load you didn't use to calculate the factor, and verify return to zero. The nominal 20 kg/196 N capacity doesn't establish a calibration or a test force limit.
4. Enter the measured factor and a low `FORCE_LIMIT_N` supported by the verified measurement range and the fixture. For a separate unloaded rail test, leave both at zero until the rail calibration is done. In force mode, send `z` with the final attachment installed and the bands slack, before arming.

## 3. Measure travel without bands

1. With motor power off, verify the carriage moves freely and physically mark an origin with ample clearance on both sides. Check the rails, overhanging bolts, and brackets for the first possible contact. The listed 98 mm is not a usable software window. Measure carriage movement per manual screw revolution as an initial lead estimate. At 1.8° the motor takes 200 full steps per revolution.
2. Set a conservative pulse window around the marked origin, inside the measured clearance. Use only enough range for a few jogs to begin. In the revised sketch, start from the physical mark every time the controller resets or the carriage moves by hand. Apply motor power with an accessible supply cutoff. Send `a`, then a single `+` or `-` and observe the actual direction before sending another command. Each jog issues eight pulses and releases the driver. Wait for the settling interval between jogs.
3. Measure displacement across several known pulses with calipers or a dial indicator, moving in one direction. Set `MM_PER_PULSE = measured mm / pulse count`. Reverse and observe backlash and whether the carriage returns to the mark. The sketch logs commanded position; a stall, slip, or movement with the driver disabled invalidates that position. If the carriage moves when EN goes high, resolve the holding issue before testing with bands.

## 4. Pull a rubber band slowly

The photo shows the fixed load-cell bracket on the left and the moving carriage to its right. The CAD is viewed from the opposite side. Anchor one end of a light band to a captive attachment at the load cell's **free end**, and the other to a captive carriage attachment at the same height. Keep the fixed end bolted down and the sensing section clear. The broad wrap over the plates in the photo can walk or change the load direction. Pull along the intended measurement axis and keep hands and face out of the line of the band.

With the calibrated force factor, low force threshold, and measured travel window configured, start at the marked origin with the band slack. Send `z`, then `a`. Jog once in the verified direction away from the cell, wait for `OK,jog complete` and at least 2.2 seconds, then send `r`. Save its CSV row. Repeat in small increments and jog back toward slack after the last reading. Record force in N against commanded carriage movement. To report band extension, take up slack first and reference the movement to that point. Band stress also requires a defined cross-section.

Send `!` to disable the driver and latch a stop. The sketch also stops on a force-limit crossing, stale sensor data while armed, or HX711 saturation. Keep motor power cutoff within reach. The pulse window has no physical feedback or hard limit protection. If the software trips with tension applied, cut motor power and release tension safely before restoring the physical origin and resetting.

## 5. Bandversuch mit Live-Ansicht (BandTest)

[BandTest.ino](../firmware/BandTest/BandTest.ino) überträgt etwa 10-mal pro Sekunde Kraft und Weg. Die Seite [Bandversuch.html](Bandversuch.html) zeigt beides live an: Kraft über Weg, Weg und Kraft über die Zeit sowie Kennwerte je Zyklus. Kraft- und Ablaufdiagramm lassen sich als SVG oder PNG exportieren, die Aufbau-Skizze ebenso.

1. `node scripts/arduino.mjs upload BandTest` mit ausgeschaltetem Motorstrom, danach `node scripts/arduino.mjs measure` und die ausgegebene Adresse öffnen.
2. Einmal bei **freier Zelle** (ohne Band) **Tara (Zelle frei)** drücken — der Leerlauf-Rohwert wird in `calibration/hx711-tara.json` gespeichert und nach jedem Neustart automatisch wieder geladen. Danach für jedes Band (locker oder vorgespannt) den Schlitten passend fahren, Band auflegen und **Weg = 0 hier** drücken.
3. Einmalig im Reiter **Verzögerung** die HX711-Filterlaufzeit `τ` bestimmen (gespeichert in `calibration/hx711-verzoegerung.json`); danach wird der Weg automatisch um `τ` korrigiert (`weg_korr_mm`).
4. Ziel-Weg, Tempo, Haltezeit, Zyklen, Kraftgrenze und optionales Langsamfahren (ab Kraft und/oder automatisch bei Knick; Entspannen fährt immer voll schnell zurück) einstellen — die Werte werden in `calibration/bandversuch-einstellungen.json` gespeichert — und **Versuch starten**.
5. Der Server schreibt jeden Versuch ab dem Start Zeile für Zeile in zwei Dateien in `messungen/`: `<Datum_Zeit>_bandversuch.csv` (Komma und Punkt, Spalten `t_s, weg_mm, weg_korr_mm, kraft_N, phase, zyklus, v_mm_s, pulse, raw`) und `<Datum_Zeit>_bandversuch_excel.csv` (Semikolon und Dezimalkomma, öffnet per Doppelklick im deutschen Excel). Über **CSV laden** öffnet die Seite gespeicherte Versuche auch ohne Arduino und legt ältere Versuche als dezente Referenz hinter den aktiven Versuch.

Sicherheit im Sketch: Versuche (`run`) nur nach Tara und innerhalb des Fensters (±80 mm hart, Standard ±50 mm). Beim Spannen stoppt er an der Kraftgrenze (höchstens 100 N), bei **Riss-Erkennung** (Kraftabfall unter 50 % der Zyklus-Höchstkraft beim Spannen oder Halten), bei fehlenden HX711-Werten und wenn 1,5 s lang kein Lebenszeichen vom Server kommt. Nach einem Stopp oder Versuchsende hält der Treiber den Schlitten, solange `s ≠ 0` oder `|F| ≥ 1 N` anliegt. **Zurück auf 0** entspannt. Der Weg ist der befohlene Weg aus den Pulsen; verlorene Schritte erkennt der Prüfstand nicht.

Ohne Arduino: `node scripts/arduino.mjs measure --sim` startet einen Simulator mit erfundenem Gummiband. Damit lässt sich die Seite ausprobieren. Die Daten landen in `messungen/simulation/` und werden nicht committet.

### Nach einer USB-Unterbrechung

Der Messserver bleibt bei abgezogenem Arduino erreichbar. Ein laufender Versuch endet in beiden CSV-Dateien mit einem Abbruchvermerk. Die Kurven bleiben im offenen Tab erhalten. Eine getrennte Verbindung ist keine Bestätigung, dass der Motor steht.

Den Schlitten sichern und den Prüfstand entlasten. Das Arduino-USB-Kabel wieder anschließen und oben neben **STOPP** auf **Neustart** klicken. Beim Verbinden kann der Mega neu starten, die Haltekraft kann wegfallen und der Wegzähler auf null springen. Vor der nächsten Fahrt den mechanischen Nullpunkt prüfen. Ein unterbrochener Versuch läuft nicht automatisch weiter.

Solange der Arduino verbunden ist, blockiert der Server den Neustart bei Fahrt oder aktivem Haltestrom. Bei mehreren Boards den Port beim Programmstart mit `--port` festlegen. Ohne Portvorgabe sucht **Neustart** das Board erneut. Wenn der Server selbst beendet wurde, mit `node scripts/arduino.mjs measure --wait` die Seite starten und die neue Adresse öffnen. Erst der Knopf verbindet den Arduino.

### Video-Synchronisation mit zwei LEDs und MP4

[Schaltplan als PDF](../output/pdf/Pruefstand-Verdrahtung-2026-12-22.pdf) · [KiCad-Quelldatei](wiring/Pruefstand.kicad_sch)

- **Verdrahtung** bei abgezogenem USB-Kabel und abgeschalteter Motorversorgung. D8 über R1 (220 Ω) an das lange Bein der grünen LED, D9 über R2 (220 Ω) an das lange Bein der roten LED. Beide kurzen Beine (Kathoden, flache Gehäuseseite) an Arduino-GND. Jede LED braucht ihren eigenen Vorwiderstand.
- **Widerstände** aus dem [Arduino Starter Kit](https://store.arduino.cc/products/arduino-starter-kit-multi-language) mit den vier Ringen Rot, Rot, Braun, Gold (220 Ω ±5 %). Bei 5 V und beispielhaft 2 V LED-Flussspannung fließen (5 V − 2 V) / 220 Ω ≈ 13,6 mA je Ausgang. Die tatsächliche Flussspannung hängt vom LED-Typ ab. [Mega 2560 – Pinbelegung und Stromgrenzen](https://docs.arduino.cc/resources/pinouts/A000067-full-pinout.pdf).
- **Startkontrolle** nach jedem Reset, auch beim Öffnen des seriellen Ports. Rot pulsiert langsam (1,6 s pro Puls). Sobald der HX711 gültige Werte liefert, die Tara gesetzt ist und der Motor steht, endet der laufende Puls. Grün leuchtet einmal 600 ms, danach sind beide LEDs aus. Die Startkontrolle setzt keine Zeitmarken in CSV oder MP4.
- **Wenn Rot weiter pulsiert**, `node scripts/arduino.mjs measure` starten. Das Messprogramm lädt die gespeicherte Tara. Fehlt sie, die freie Zelle tarieren. Bei ausbleibenden Messwerten den HX711 prüfen. Grün bestätigt die Messbereitschaft. Den mechanischen Nullpunkt weiterhin vor dem Versuch prüfen.
- **Kameratest** mit der aktuellen `BandTest`-Firmware bei ausgeschalteter Motorversorgung. Beide LEDs neben der Probe platzieren. Unter „Vorbereiten“ auf „Beide LEDs testen“ klicken (seriell `led`). Beide müssen gleichzeitig für 200 ms aufleuchten. Der Test beendet eine noch laufende Startkontrolle.
- **Für die Videosynchronisation** den grünen Bereitschaftsblitz abwarten. Während er leuchtet, weist die Firmware `run` zurück, damit der Startblitz im Video eindeutig sichtbar bleibt. Ein Versuch, der bereits während des roten Pulses startet, beendet die Startkontrolle.
- **Versuch** mit einem grünen Blitz beim Start und einem roten Blitz nach dem letzten Zyklus oder bei Abbruch (z. B. Riss, Kraftgrenze, STOPP). Beide Impulse dauern jeweils 200 ms. In der CSV liegt `t_s = 0` auf dem grünen Blitz. Der rote Blitz steht unter `# sync_led_stop_t_s=…`.
- **MP4:** In „Messungen“ erzeugt der Knopf **MP4** ein Video des Versuchs (1920 × 1080, 30 fps, Echtzeit) mit Kraft-Weg-Kurve, Kraft und Weg über die Zeit und getrennten Anzeigen für START (grün) und ENDE (rot). Das Video beginnt 1,0 s vor dem Start-Blitz. Im Schnittprogramm die grünen Startblitze beider Videos übereinanderlegen. Die roten Endblitze dienen als Kontrolle. Liegen die Ende-Blitze mehr als ein Bild auseinander (Takt des Arduino, Handykameras mit variabler Bildrate), das Diagrammvideo so strecken, dass beide Blitzpaare übereinanderliegen. Der Motor läuft etwa 10–15 ms nach dem Start-Blitz an (weniger als ein halbes Bild bei 30 fps). Geht in Chrome oder Edge, auch für geladene CSVs (ohne LED-Signal bleibt die Anzeige aus).

## 6. Probekörper (Festlegung 2026-12-17)

| Maß | Wert | Herleitung |
| --- | --- | --- |
| Breite | 25 mm | ASTM-F2458-Vorlage |
| Einspannlänge je Seite | 100 mm | halber Rollenumfang plus Zugabe |
| Freie Länge zwischen den Rollen | 100 mm | nach Norm, 50 mm Fuge bis Rolle |
| Länge je Hälfte | 150 mm | 100 mm + 100 mm / 2 |
| Gesamt (2 Hälften) | 300 mm | 2 × 150 mm |

- Nenndehnung: 50 mm Schlittenweg ergeben 50 %, 80 mm (Maximum) 80 %. Reißt eine Probe bis dahin nicht, Versuch als „kein Versagen bis 80 %“ werten oder den Weg erweitern.
- Dehnung aus Schlittenweg ist nur nominell: Das Silikon auf der Rolle dehnt sich mit und kann rutschen. Echte Dehnung an der Fuge über zwei Videomarker messen (Sync-LEDs, `TODO.md`).
- Für die Nahtversuche wird der **Fadendurchmesser auf ca. 0,1 mm geschätzt** (Stand 22.12.2026). Eine Bestätigung durch Messung oder Herstellerangabe steht noch aus.
- Auf jeder Hälfte bei 100 mm eine Linie anzeichnen, damit die Fuge bei jedem Versuch gleich sitzt. Alle Varianten (Kleber, Naht, Klammer) mit identischen Maßen prüfen.
- Ausführlich: `Unterlagen/Wundverschluss-Pruefstand/Wundverschluss-Pruefstand - Dokumentation.md`, Abschnitt 4 (Nextcloud).
