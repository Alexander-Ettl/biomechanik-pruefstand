# Schaltplan für die Endabgabe 2027

Empfehlung aus der Recherche vom Dezember 2026. **KiCad** bleibt die elektrische Quelle. **Python** kann die Netzliste vergleichen und den Export wiederholbar machen. **Inkscape** setzt daraus die Druckfassung mit Typografie, Legende und Montageausschnitt. Die Optionen für ERC und SVG-Export wurden mit KiCad CLI 9.0.8 geprüft. [KiCad-CLI-Dokumentation](https://docs.kicad.org/10.0/en/cli/cli.html) · [Inkscape-PDF-Export](https://inkscape-manuals.readthedocs.io/en/1.3/export-pdf.html)

## Gestaltung

- A2 quer als Ausgangspunkt. Links Kraftmessung, mittig Arduino, rechts Antrieb, darüber die Motorversorgung. Luft zwischen Funktionsgruppen und Platz für die Pinbeschriftungen einplanen, bevor Symbole gesetzt werden.
- Eine Schriftfamilie mit zwei Gewichten. Farbakzente unterstützen Funktionsgruppen und Aderfarben. Beschriftung und Leitungsverlauf sollen auch in Graustufen verständlich sein. [KiCad Library Conventions](https://klc.kicad.org/) · [Apple zu Typografie](https://developer.apple.com/design/human-interface-guidelines/typography) · [Apple zu Farbe](https://developer.apple.com/design/human-interface-guidelines/color)
- Ein kleiner Ausschnitt mit der tatsächlichen Lage von D3–D7 am Arduino hilft bei der Montage. Aus der Entfernung sollen die Funktionsgruppen erkennbar sein. Ein Ausschnitt in Originalgröße zeigt, ob Pintexte und Leitungskreuzungen beim Druck gut lesbar sind. [Arduino Mega 2560 Pinout](https://docs.arduino.cc/resources/pinouts/A000067-full-pinout.pdf)

## Ablauf mit KI

1. Der KI die reale Stückliste, Pinbelegung, Fotos der Module und die geprüfte Netzliste geben. Layoutvarianten können mit Python in KiCad bearbeitet werden. [kicad-sch-api](https://pypi.org/project/kicad-sch-api/)
2. Bei reinen Layoutänderungen jeden Anschluss aus Bauteil, Pin und Netz mit der Ausgangsdatei vergleichen und den KiCad-ERC erneut ausführen.
3. Den geprüften KiCad-Vektorexport in Inkscape auf eine gesperrte Ebene legen. Titel, Legende und Montageausschnitt in der Druckvorlage ergänzen. Wenn sich die Schaltung ändert, den KiCad-Export austauschen.

Für frei gestaltete Detailgrafiken eignet sich [Schemdraw](https://schemdraw.readthedocs.io/en/stable/). [SchGen](https://github.com/microsoft/SchGen) ist ein Forschungsprojekt zur Generierung editierbarer Schaltpläne. Für den Prüfstand reicht der vorhandene KiCad-Plan mit einem Vektorexport und einer Druckvorlage.
