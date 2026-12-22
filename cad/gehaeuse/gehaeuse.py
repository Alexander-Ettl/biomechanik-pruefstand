"""Elektronikgehäuse für den Prüfstand: Wanne + Klappdeckel (build123d, Maße in mm).

Brief
  Wer/wo:   Laborteam, Werktisch neben dem Prüfstand, Deckel mit einer Hand öffnen
  Aufgabe:  Arduino Mega, Breadboard, USB-C-PD-Modul und HX711 samt Steckkabeln schützen
  Prozess:  FDM, 0,4-mm-Düse, PETG oder PLA, ohne Stützen, Bambu A1 / A1 mini
  Maße:     Körper 174 x 120 x 90, Wand 2; das Scharnier steht hinten 7 mm über
  Charakter: ruhig, präzise, technisch
  Hero:     Schattenfuge, die sich vorn zur Griffmulde und links zum Kabelfenster weitet

Achsen: x = Länge (links -, rechts +), y = Tiefe (vorn -, hinten +), z = Höhe, Boden z=0.
Bauen:  uv run --no-project --python 3.12 --with build123d==0.13.0 python cad/gehaeuse/gehaeuse.py
"""
from build123d import *

# --- Körper ---
L, B, H = 174.0, 120.0, 90.0
WAND = 2.0
R_OUT = 7.0
R_IN = R_OUT - WAND
FASE = 2.5            # Deckeloberkante
FASE_BODEN = 1.0      # gegen Elefantenfuß
# --- Trennung und Schattenfuge ---
Z_T = 36.0            # Schulter der Wanne
FUGE = 1.5            # sichtbare Fugenhöhe, Tiefe = WAND + SPIEL
SPIEL = 0.25          # Zunge zu Deckel, je Seite
ZUNGE = 1.2           # Zungendicke
ZUNGE_H = 4.0         # Überdeckung im Deckel
Z_D = Z_T + FUGE      # Unterkante Deckel
# --- Scharnier (Achse: Filament 1,75 oder M2x20) ---
ACHSE_Y = 3.75        # Abstand Achse zu Rückwand
ACHSE_Z = Z_T + FUGE / 2
R_AUGE = 3.25
D_FEST, D_LOSE = 1.9, 2.2
AUGE_W, AUGE_D, AUGE_SPALT = 6.0, 9.4, 0.3
SCHARNIER_X = (-55.0, 55.0)
STOPP_Z = 3.0         # Anschlagkante, ergibt rund 105 Grad
# --- Rastung ---
RAST_X, RAST_L, RAST_H, RAST_Z = 32.0, 14.0, 0.7, Z_T + 3.6
# --- Griffmulde ---
MULDE_B, MULDE_T, MULDE_R = 32.0, 5.0, 4.0
# --- Einbauten: (x, y) der linken vorderen Ecke ---
BB_L, BB_B, BB_H = 165.1, 54.6, 8.5
BB_XY = (-BB_L / 2, -55.2)
MEGA_L, MEGA_B, PCB = 101.6, 53.34, 1.6
MEGA_XY = (-77.5, 2.2)
MEGA_LOCH = [(13.97, 2.54), (15.24, 50.8), (66.04, 7.62), (66.04, 35.56), (90.17, 50.8), (96.52, 2.54)]
DOM_H, DOM_D, DOM_KERN = 5.0, 6.0, 2.5
MEGA_USB_Y = 38.1
PD_B, PD_L = 16.4, 51.5   # aus dem Foto
HX_B, HX_L = 20.5, 34.0
HALTER_H, HALTER_RAND, HALTER_SPIEL = 3.0, 1.6, 0.5
PD_X, PD_HINTEN = 69.7, 56.1
HX_X, HX_HINTEN = 42.0, 54.5
# --- Öffnungen ---
KABEL_Y, KABEL_Z, KABEL_R = (14.0, 50.5), 5.5, 6.0
USBC_B, USBC_H = 14.0, 9.0
USBC_Z = WAND + HALTER_H + PCB + 1.6
LUFT_N, LUFT_B, LUFT_H, LUFT_P, LUFT_Z = 7, 2.4, 22.0, 7.0, 68.0

UNTEN = (Align.CENTER, Align.CENTER, Align.MIN)


def rrect(l, b, r):
    return RectangleRounded(l, b, r)


def quader(x0, x1, y0, y1, z0, z1):
    return Pos((x0 + x1) / 2, (y0 + y1) / 2, z0) * Box(x1 - x0, y1 - y0, z1 - z0, align=UNTEN)


def prisma_x(punkte, x0, x1):
    """Polygon (y, z) von x0 bis x1."""
    f = Plane.YZ.offset(x0) * make_face(Polyline(*punkte, close=True))
    return extrude(f, amount=x1 - x0)


def stab_x(y, z, d, x0, x1):
    return extrude(Plane.YZ.offset(x0) * Pos(y, z) * Circle(d / 2), amount=x1 - x0)


def auge(x0, x1, oben):
    """Scharnierauge, unter/über 45 Grad an die Rückwand gezogen."""
    s = 1 if oben else -1
    y0 = B / 2
    a, b = y0 - 0.5, FUGE / 2
    skizze = make_hull((Pos(y0 + ACHSE_Y, 0) * Circle(R_AUGE)).edges()
                       + Polyline((a, s * b), (a, s * (b + 10.5))).edges())
    k = extrude(Plane.YZ.offset(x0) * Pos(0, ACHSE_Z) * skizze, amount=x1 - x0)
    if not oben:  # Kante, an der die Deckelrückwand anschlägt
        k += quader(x0, x1, y0 + ACHSE_Y, y0 + ACHSE_Y + R_AUGE, ACHSE_Z, ACHSE_Z + STOPP_Z)
    return k


def rastprofil(h, x0, x1):
    y = -(B / 2 - WAND - SPIEL)
    return prisma_x([(y + 0.3, RAST_Z - h - 0.3), (y - h, RAST_Z), (y + 0.3, RAST_Z + h + 0.3)], x0, x1)


def halter(x, hinten, breite, laenge, tunnel):
    """Rahmen für eine Platine; Kabelbinder läuft durch den Tunnel (Abstand von vorn)."""
    b, l = breite + 2 * HALTER_SPIEL, laenge + 2 * HALTER_SPIEL
    v = hinten - l
    z1 = WAND + HALTER_H + PCB + 0.8
    k = quader(x - b / 2 - HALTER_RAND, x + b / 2 + HALTER_RAND, v - HALTER_RAND, hinten + HALTER_RAND, WAND - 0.2, z1)
    k -= quader(x - b / 2, x + b / 2, v, hinten, WAND + HALTER_H, z1 + 1)
    k -= quader(x - b / 2 + 1.5, x + b / 2 - 1.5, v + 1.5, hinten - 1.5, 0, z1 + 1)
    k += quader(x - b / 2, x + b / 2, v + tunnel - 4, v + tunnel + 4, WAND - 0.2, WAND + HALTER_H)
    k -= quader(x - b, x + b, v + tunnel - 2, v + tunnel + 2, WAND, WAND + 2.0)
    for s in (-1, 1):  # Rand am Kabelbinder öffnen
        xa, xb = sorted((x + s * b / 2, x + s * (b / 2 + HALTER_RAND + 1)))
        k -= quader(xa, xb, v + tunnel - 2, v + tunnel + 2, WAND, z1 + 1)
    return k


def wanne():
    li, bi = L - 2 * WAND, B - 2 * WAND
    e = SPIEL + ZUNGE
    k = extrude(rrect(L, B, R_OUT), amount=Z_T)
    k = chamfer(k.faces().sort_by(Axis.Z)[0].edges(), FASE_BODEN)
    k = chamfer(k.faces().sort_by(Axis.Z)[-1].edges(), 0.4)
    k += Pos(0, 0, Z_T - 1) * extrude(rrect(li - 2 * SPIEL, bi - 2 * SPIEL, R_IN - SPIEL), amount=1 + FUGE + ZUNGE_H)
    k = chamfer(k.faces().sort_by(Axis.Z)[-1].edges(), 0.4)      # Einführfase
    # Innenraum: unten volle Weite, oben auf die Zunge eingezogen (45 Grad)
    z1 = Z_T - 2.5 - e
    k -= Pos(0, 0, WAND) * extrude(rrect(li, bi, R_IN), amount=z1 - WAND)
    k -= Pos(0, 0, z1) * loft([rrect(li, bi, R_IN), Pos(0, 0, e) * rrect(li - 2 * e, bi - 2 * e, R_IN - e)])
    k -= Pos(0, 0, z1 + e) * extrude(rrect(li - 2 * e, bi - 2 * e, R_IN - e), amount=20)

    # Griffmulde mit geschlossener Rückseite
    zm = Z_T - MULDE_T
    yi = -bi / 2
    k += prisma_x([(yi - 0.5, zm - 2 - e), (yi, zm - 2 - e), (yi + e, zm - 2), (yi + e, Z_T), (yi - 0.5, Z_T)],
                  -MULDE_B / 2 - 3, MULDE_B / 2 + 3)
    m = Plane.XZ.offset(B / 2 + 1) * Pos(0, zm + 10) * rrect(MULDE_B, 20, MULDE_R)
    k -= extrude(m, amount=-(1 + WAND + SPIEL)) & quader(-50, 50, -B, 0, 0, Z_T + 0.01)

    # Rastnasen
    for s in (-1, 1):
        k += rastprofil(RAST_H, s * RAST_X - RAST_L / 2, s * RAST_X + RAST_L / 2)

    # Arduino-Dome
    for hx, hy in MEGA_LOCH:
        k += Pos(MEGA_XY[0] + hx, MEGA_XY[1] + hy, WAND - 0.2) * Cylinder(DOM_D / 2, DOM_H + 0.2, align=UNTEN)
    for hx, hy in MEGA_LOCH:
        k -= Pos(MEGA_XY[0] + hx, MEGA_XY[1] + hy, 1.0) * Cylinder(DOM_KERN / 2, DOM_H + 2, align=UNTEN)

    # Anschläge fürs Breadboard: vorn und seitlich
    x0, y0 = BB_XY
    for s in (-1, 1):
        k += quader(s * 55 - 6, s * 55 + 6, yi - 0.2, y0 - 0.4, WAND - 0.2, WAND + 4)
        xa, xb = sorted((s * (BB_L / 2 + 0.5), s * (li / 2 + 0.2)))
        k += quader(xa, xb, -36, -24, WAND - 0.2, WAND + 4)

    # Halter für PD-Modul und HX711; Block an der Rückwand fängt den Steckerzug ab
    k += halter(PD_X, PD_HINTEN, PD_B, PD_L, 13.3) & quader(-100, 100, -100, bi / 2 + 0.2, 0, 50)
    k += halter(HX_X, HX_HINTEN, HX_B, HX_L, 17.5)
    k += quader(PD_X - 11, PD_X + 11, PD_HINTEN, bi / 2 + 0.2, WAND - 0.2, USBC_Z + USBC_H / 2 + 2)

    # Kabelfenster links, oben offen: Kabel einlegen statt durchfädeln
    ya, yb = KABEL_Y
    f = Plane.YZ.offset(-L / 2 - 1) * Pos((ya + yb) / 2, KABEL_Z + 30) * rrect(yb - ya, 60, KABEL_R)
    k -= extrude(f, amount=WAND + e + 1.5)
    k -= quader(-L / 2 - 1, -L / 2 + WAND + 1, ya - 6.2, ya - 4.0, 22, 26.5)  # Kabelbinder-Schlitz

    # USB-C rechts hinten
    f = Plane.XZ.offset(-B / 2 - 1) * Pos(PD_X, USBC_Z) * SlotOverall(USBC_B, USBC_H)
    k -= extrude(f, amount=1 + B / 2 - PD_HINTEN + 0.1)
    t = Plane((PD_X - 19, B / 2 - 0.5, USBC_Z), x_dir=(-1, 0, 0), z_dir=(0, 1, 0))
    k -= extrude(t * Text("12 V", 7, font_style=FontStyle.BOLD), amount=1)

    # Scharnier
    w = AUGE_D / 2 + AUGE_SPALT
    for x in SCHARNIER_X:
        for a, b in ((x - w - AUGE_W, x - w), (x + w, x + w + AUGE_W)):
            k += auge(a, b, oben=False)
        k -= stab_x(B / 2 + ACHSE_Y, ACHSE_Z, D_FEST, x - 20, x + 20)
    return k


def deckel():
    li, bi = L - 2 * WAND, B - 2 * WAND
    k = Pos(0, 0, Z_D) * extrude(rrect(L, B, R_OUT), amount=H - Z_D)
    k = chamfer(k.faces().sort_by(Axis.Z)[-1].edges(), FASE)
    k = chamfer(k.faces().sort_by(Axis.Z)[0].edges(), 0.4)
    i = Pos(0, 0, Z_D - 1) * extrude(rrect(li, bi, R_IN), amount=H - WAND - Z_D + 1)
    k -= chamfer(i.faces().sort_by(Axis.Z)[-1].edges(), FASE - WAND * (2 - 2 ** 0.5))  # Wanddicke bleibt 2
    for s in (-1, 1):
        k -= rastprofil(RAST_H + 0.15, s * RAST_X - RAST_L / 2 - 0.5, s * RAST_X + RAST_L / 2 + 0.5)
    for n in range(LUFT_N):
        y = (n - (LUFT_N - 1) / 2) * LUFT_P
        f = Plane.YZ.offset(L / 2 - WAND - 1) * Pos(y, LUFT_Z) * Rot(0, 0, 90) * SlotOverall(LUFT_H, LUFT_B)
        k -= extrude(f, amount=WAND + 2)
    for x in SCHARNIER_X:
        k += auge(x - AUGE_D / 2, x + AUGE_D / 2, oben=True)
        k -= stab_x(B / 2 + ACHSE_Y, ACHSE_Z, D_LOSE, x - 20, x + 20)
    return k


def einbauten():
    """Platzhalter in Originalgröße für Kollisionsprüfung und Bilder."""
    zb = WAND + DOM_H
    mx, my = MEGA_XY
    zp = zb + PCB
    mega = quader(mx, mx + MEGA_L, my, my + MEGA_B, zb, zp)
    for hx, hy in MEGA_LOCH:
        mega -= Pos(mx + hx, my + hy, 0) * Cylinder(1.6, 40, align=UNTEN)
    usb = quader(mx - 6.35, mx + 9.7, my + MEGA_USB_Y - 6, my + MEGA_USB_Y + 6, zp, zp + 10.8)
    dc = quader(mx - 1.8, mx + 12.5, my + 3.3, my + 12.3, zp, zp + 11)
    leisten = quader(mx + 27, mx + 86, my + 49.5, my + 52, zp, zp + 8.5) \
        + quader(mx + 27, mx + 93, my + 1.3, my + 3.8, zp, zp + 8.5) \
        + quader(mx + 92.7, mx + 97.8, my + 6, my + 49, zp, zp + 8.5)
    x0, y0 = BB_XY
    bb = quader(x0, x0 + BB_L, y0, y0 + BB_B, WAND, WAND + BB_H)
    drv = quader(-10, 5.3, y0 + 14, y0 + 34.3, WAND + BB_H + 2.5, WAND + BB_H + 22)
    zpd = WAND + HALTER_H
    v = PD_HINTEN - HALTER_SPIEL - PD_L
    pd = quader(PD_X - PD_B / 2, PD_X + PD_B / 2, v, v + PD_L, zpd, zpd + PCB)
    pdt = quader(PD_X - 5.5, PD_X + 5.5, v + 2.5, v + 10, zpd + PCB, zpd + PCB + 10)
    pdd = quader(PD_X - 7, PD_X + 7, v + 15.5, v + 42, zpd + PCB, zpd + PCB + 2.5)
    pdc = quader(PD_X - 4.5, PD_X + 4.5, v + PD_L - 7, v + PD_L, zpd + PCB, zpd + PCB + 3.2)
    hv = HX_HINTEN - HALTER_SPIEL - HX_L
    hx = quader(HX_X - HX_B / 2, HX_X + HX_B / 2, hv, hv + HX_L, zpd, zpd + PCB)
    ub = my + MEGA_USB_Y
    stecker_b = quader(mx - 6.6 - 28, mx - 6.6, ub - 6, ub + 6, zp + .2, zp + 10.6) + \
        Pos(mx - 34, ub, zp + 5.4) * Rot(0, -90, 0) * Cylinder(2.5, 30, align=UNTEN)
    stecker_c = quader(PD_X - 5, PD_X + 5, v + PD_L + .1, v + PD_L + 26, USBC_Z - 3.2, USBC_Z + 3.2) + \
        Pos(PD_X, v + PD_L + 25, USBC_Z) * Rot(-90, 0, 0) * Cylinder(2.2, 25, align=UNTEN)
    return dict(mega=mega, usb=usb, dc=dc, leisten=leisten, breadboard=bb, a4988=drv, pd=pd, pd_klemme=pdt,
                pd_display=pdd, pd_usbc=pdc, hx711=hx, stecker_usb_b=stecker_b, stecker_usb_c=stecker_c)


def aufgeklappt(teil, grad):
    return teil.rotate(Axis((0, B / 2 + ACHSE_Y, ACHSE_Z), (1, 0, 0)), -grad)


wanne_teil, deckel_teil = wanne(), deckel()
result = Compound(children=[wanne_teil, deckel_teil])

if __name__ == "__main__":
    import sys
    from pathlib import Path
    ziel = Path(__file__).resolve().parent
    tmp = Path(sys.argv[1]) if len(sys.argv) > 1 else None

    druck_d = Pos(0, 0, H) * Rot(180, 0, 0) * deckel_teil
    for name, t in (("wanne", wanne_teil), ("deckel", druck_d)):
        assert len(t.solids()) == 1 and t.is_valid, name
        export_stl(t, str(ziel / f"{name}.stl"), tolerance=0.02, angular_tolerance=0.15)
        bb = t.bounding_box()
        print(f"{name}: {bb.size.X:.2f} x {bb.size.Y:.2f} x {bb.size.Z:.2f}, zmin {bb.min.Z:.3f}, {t.volume/1000:.1f} cm3")
    w, d = Part() + wanne_teil, Part() + deckel_teil
    w.label, d.label = "Wanne", "Deckel"
    w.color, d.color = Color(0.16, 0.18, 0.20), Color(0.86, 0.87, 0.86)
    export_step(Compound(label="Gehaeuse", children=[w, d]), str(ziel / "gehaeuse.step"))

    vol = lambda s: sum(x.volume for x in s.solids()) if s else 0.0
    teile = einbauten()
    print("Wanne/Deckel zu:", round(vol(wanne_teil & deckel_teil), 3), "mm3")
    for n, t in teile.items():
        a, b = vol(wanne_teil & t), vol(deckel_teil & t)
        if a > 1e-3 or b > 1e-3:
            print("KOLLISION", n, round(a, 2), round(b, 2))
    for g in (2, 5, 10, 30, 60, 90, 100, 104, 106, 108):
        print(f"Deckel {g} Grad: {vol(wanne_teil & aufgeklappt(deckel_teil, g)):.3f} mm3")

    if tmp:
        farben = dict(mega=(.1, .35, .65), usb=(.75, .75, .78), dc=(.1, .1, .1), leisten=(.08, .08, .08), breadboard=(.93, .93, .9),
                      a4988=(.75, .12, .12), pd=(.45, .12, .5), pd_klemme=(.15, .65, .3), pd_display=(.05, .05, .08),
                      pd_usbc=(.8, .7, .4), hx711=(.1, .5, .25), stecker_usb_b=(.12, .12, .13), stecker_usb_c=(.7, .7, .72))
        for name, grad in (("zu", 0), ("offen", 104), ("innen", None)):
            kinder = [Part() + wanne_teil]
            kinder[0].label, kinder[0].color = "Wanne", w.color
            if grad is not None:
                x = Part() + aufgeklappt(deckel_teil, grad)
                x.label, x.color = "Deckel", d.color
                kinder.append(x)
            for n, t in einbauten().items():
                p = Part() + t
                p.label, p.color = n, Color(*farben[n])
                kinder.append(p)
            export_step(Compound(label=name, children=kinder), str(tmp / f"{name}.step"))
