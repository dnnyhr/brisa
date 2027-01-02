"""Dibuja todo lo fijo de Brisa y lo deja en ../web/nucleo/arte.json. Solo hace falta al cambiar un dibujo.

    python3 arte/dibujar.py        (usa sips, que viene con macOS)
"""
import base64
import json
import math
import os
from collections import Counter

import adornos
import escena
import imagenes as im
import letras
import marca
import objetos as ob
import ramas
from escena import H, PH, PW, SPOTS

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web", "nucleo", "arte.json")
ROWS = 51  # filas de 320 puntos por pagina de 16 KB
BODY, BLUE = "#f7fcff", "#0a6fb8"
INK, GRAY = "#0b2f4f", "#54708a"
LIT = "#cbe8fa"  # fila elegida del menu
STYLES = {"NEG": (1, INK, BODY), "TXT": (0, INK, BODY),
          "GRI": (0, GRAY, BODY), "AZU": (1, BLUE, BODY), "MES": (1, INK, LIT),
          "WID": (1, "#fff", None), "WIL": (1, "#d8ff8a", None), "WIN": (0, "#fff", None)}

# Franjas de vidrio: tramos (filas, color de arriba, color de abajo). El corte a la mitad es el brillo
BANDS = {"CAB": ((11, "#fbfeff", "#e0f2fc"), (10, "#cbe7f7", "#e6f6fe"), (1, "#9cc9e3", "#9cc9e3")),
         "SAL": ((19, "#fbfeff", "#dcf0fb"), (20, "#c6e5f7", "#eaf8ff"), (1, "#9cc9e3", "#9cc9e3")),
         "PIE": ((1, "#b4d3e4", "#b4d3e4"), (20, "#f3f9fc", "#d9eaf5")),
         "SEL": ((1, "#5fb0dc", "#5fb0dc"), (7, "#f3fbff", "#dcf1fc"), (8, "#cbe9fa", "#b7dff6"), (1, "#5fb0dc", "#5fb0dc")),
         "TABN": ((9, "#f6fbfe", "#e2eef6"), (9, "#cfe0ec", "#e4f0f8")), "TABS": ((9, "#62b6ea", "#2f8ed2"), (9, "#0a64aa", "#2a98dc")),
         "AHO": ((1, "#e0b545", "#e0b545"), (8, "#fffdf0", "#fff3c8"), (8, "#ffe9a4", "#ffe08a"), (1, "#e0b545", "#e0b545"))}
# Letras sobre una franja: franja, desde que fila de ella, color
ON = {"CAB": ("CAB", 2, INK), "CABG": ("CAB", 2, GRAY), "CABA": ("CAB", 2, BLUE), "SAL": ("SAL", 2, INK), "FEC": ("SAL", 19, GRAY), "PIE": ("PIE", 3, GRAY), "PIEA": ("PIE", 3, BLUE),
      "SEL": ("SEL", 1, INK), "TABS": ("TABS", 1, "#fff"), "TABN": ("TABN", 1, INK), "TXTA": ("AHO", 1, INK), "GRIA": ("AHO", 1, "#6b5a2a")}


def rgb(s):
    s = s[1:]
    s = "".join(c * 2 for c in s) if len(s) == 3 else s
    return [int(s[i:i + 2], 16) for i in (0, 2, 4)]


def c565(c):
    r, g, b = rgb(c) if isinstance(c, str) else c
    return round(r * 31 / 255) << 11 | round(g * 63 / 255) << 5 | round(b * 31 / 255)


def mix(a, b, t):
    return [x + (y - x) * t for x, y in zip(rgb(a), rgb(b))]


def to565(c, x, y):
    d = (im.BAYER[y % 4][x % 4] + .5) / 16
    r, g, b = (min(m, int(v / 255 * m + d)) for v, m in zip(c, (31, 63, 31)))
    return r << 11 | g << 5 | b


def split(v):
    return v >> 11, v >> 5 & 63, v & 31


def palette(count, size=256):
    """Corte por la mediana sobre los colores usados."""
    boxes = [[(split(v), n) for v, n in count.items()]]
    scale = (2, 1, 2)

    def spread(b):
        rng = [(max(c[i] for c, _ in b) - min(c[i] for c, _ in b)) * scale[i] for i in range(3)]
        m = max(rng)
        return m * sum(n for _, n in b) ** .45, rng.index(m)
    scored = [(spread(boxes[0]), boxes[0])]
    while len(scored) < size:
        i = max(range(len(scored)), key=lambda k: scored[k][0][0])
        (score, axis), b = scored[i]
        if not score:
            break
        b.sort(key=lambda t: t[0][axis])
        half, acc, cut = sum(n for _, n in b) / 2, 0, 1
        for k, (_, n) in enumerate(b[:-1]):
            acc += n
            cut = k + 1
            if acc >= half:
                break
        scored[i:i + 1] = [(spread(p), p) for p in (b[:cut], b[cut:])]
    pal, where = [], {}
    for k, (_, b) in enumerate(scored):
        t = sum(n for _, n in b)
        r, g, bl = (round(sum(c[i] * n for c, n in b) / t) for i in range(3))
        pal.append(r << 11 | g << 5 | bl)
        for (r, g, bl), _ in b:
            where[r << 11 | g << 5 | bl] = k
    return pal + [0] * (size - len(pal)), where


PANILLO = 2 * len(escena.APPS) + 2  # en la lista de pasos, los marcos de los widgets van despues de las apps y del menu
DIRECTOS = escena.APPS + [("calculadora", "Cálculos")]  # en el orden en que el programa las conoce


# Menu: marco de vidrio de MF puntos y diez filas (ocho apps, la calculadora y salir), justo encima de la barra
MX, MW, MF, MROW, TILE = 4, 192, 6, 18, 16
MENU = escena.APPS + [("calculadora", "Calculadora")]
NROW = len(MENU) + 1
MH = 2 * MF + NROW * MROW + 8
MY = 205 - MH
EXIT = "Salir a la calculadora"


def menu_rows():
    return [MY + MF + 2 + MROW * i + (4 if i == NROW - 1 else 0) for i in range(NROW)]


def menu_steps():
    """Rectangulos para abrir el menu de abajo hacia arriba y para quitarlo. Colores 0: fondo, 1: vidrio, 2: pausa."""
    dark, light, body = c565("#12405f"), c565("#e9f8ff"), c565(BODY)
    opening, closing, y, end = [], [], MY + MH, MY + MH
    while y > MY:
        top = max(MY, y - 14)
        h = y - top
        # vidrio solo en el marco: mezclarlo es lento
        for a, b in ((MY + 2, MY + MF - 1), (end - MF + 1, end - 2)):
            a, b = max(top, a), min(y, b)
            if b > a:
                opening.append((MX + 2, a, MW - 4, b - a, 1))
        a, b = max(top, MY + MF), min(y, end - MF)
        if b > a:
            opening.append((MX + MF, a, MW - 2 * MF, b - a, body))
            opening += [(x, a, MF - 3, b - a, 1) for x in (MX + 2, MX + MW - MF + 1)]
            opening += [(x, a, 1, b - a, dark) for x in (MX + MF - 1, MX + MW - MF)]
        a, b = max(top, MY + 2), min(y, end - 2)
        for x, c in ((MX, dark), (MX + 1, light), (MX + MW - 2, light), (MX + MW - 1, dark)):
            opening.append((x, a, 1, b - a, c))
        opening.append((MX, top, 1, 1, 2))
        closing = [(MX, top, MW, h, 0), (MX, top, 1, 1, 2)] + closing
        y = top
    for edge, inner in ((MY, MY + 1), (end - 1, end - 2)):  # orillas con las esquinas recortadas
        opening += [(MX + 2, edge, MW - 4, 1, dark), (MX + 2, inner, MW - 4, 1, light), (MX + 1, inner, 1, 1, dark), (MX + MW - 2, inner, 1, 1, dark)]
    opening += [(MX + MF - 1, yy, MW - 2 * MF + 2, 1, dark) for yy in (MY + MF - 1, end - MF)]
    opening.append((MX + MF + 6, menu_rows()[-2] + MROW + 1, MW - 2 * MF - 12, 1, c565("#b9d3e0")))
    bx, by, bw, bh = button = (8, 209, 76, 24)  # contorno encendido en el boton Menu
    white = c565("#fff")
    opening += [(bx + 6, by, bw - 12, 1, white), (bx + 6, by + bh - 1, bw - 12, 1, white), (bx, by + 6, 1, bh - 12, white), (bx + bw - 1, by + 6, 1, bh - 12, white)]
    for k, d in ((1, 4), (2, 3), (3, 2), (4, 1)):
        opening += [(bx + (k if left else bw - 1 - k), by + (d if top_ else bh - 1 - d), 1, 1, white) for left in (0, 1) for top_ in (0, 1)]
        opening += [(bx + (0 if left else bw - 1), by + (5 if top_ else bh - 6), 1, 1, white) for left in (0, 1) for top_ in (0, 1)] if k == 1 else []
    return opening, closing + [(*button, 0)]


def menu_tiles():
    """Los iconos sobre fila normal y sobre fila elegida, ya en colores de pantalla."""
    s, n = "", NROW
    for k, color in enumerate((BODY, LIT)):
        s += '<rect y="%d" width="320" height="%d" fill="%s"/>' % (k * TILE, TILE, color)
        for i in range(n):
            x, y = i * TILE + TILE / 2, k * TILE + TILE / 2
            if i < n - 1:
                s += ob.icono(MENU[i][0], x, y, .34)
            else:
                s += '<circle cx="%d" cy="%d" r="7.5" fill="#b3240f"/><circle cx="%d" cy="%s" r="5.700" fill="#ee7a4e" fill-opacity=".55"/>' % (x, y, x, y + 2)
                s += '<ellipse cx="%d" cy="%s" rx="5.200" ry="3.100" fill="url(#gloss)"/>' % (x, y - 3.7)
                s += '<path d="M%s %sa4.100 4.100 0 1 0 5 0M%s %sv4.400" fill="none" stroke="#fff" stroke-width="1.700" stroke-linecap="round"/>' % (x - 2.5, y - 2.6, x, y - 4.6)
    px = escena.draw(s)
    return b"".join(to565(px[k * TILE + y][i * TILE + x], x, y).to_bytes(2, "big")
                    for k in range(2) for i in range(n) for y in range(TILE) for x in range(TILE))


# Ventana Apps: los dibujos de los juegos, el de cualquier otra app, y los mismos sobre la casilla elegida
AW, AH, JUEGOS = 50, 46, ("arcade", "cartas", "generica")
HOY, HI = ("horario", "tareas", "pendientes"), 25  # y los de las tres partes de Hoy


def app_tiles():
    """Paleta propia (altos y luego bajos), seis dibujos de AW x AH y tres de HI x HI."""
    s = ""
    for k, color in enumerate((BODY, LIT)):
        s += '<rect y="%d" width="320" height="%d" fill="%s"/>' % (k * AH, AH, color)
        s += "".join(ob.icono(j, i * AW + AW / 2, k * AH + AH / 2 - .5, .94, True) for i, j in enumerate(JUEGOS))
    s += '<rect y="%d" width="320" height="%d" fill="%s"/>' % (2 * AH, HI, BODY)
    s += "".join(ob.icono(j, i * HI + HI / 2, 2 * AH + HI / 2 - .3, .5) for i, j in enumerate(HOY))
    px = escena.draw(s)
    parts = [[to565(px[k * AH + y][i * AW + x], x, y) for y in range(AH) for x in range(AW)] for k in range(2) for i in range(len(JUEGOS))]
    parts += [[to565(px[2 * AH + y][i * HI + x], x, y) for y in range(HI) for x in range(HI)] for i in range(len(HOY))]
    pal, where = palette(Counter(v for p in parts for v in p))
    return bytes([v >> 8 for v in pal] + [v & 255 for v in pal]) + b"".join(bytes(where[v] for v in p) for p in parts)


def pomo_tiles():
    """El icono del Pomodoro, con su paleta: normal y sobre la casilla elegida."""
    s = "".join('<rect y="%d" width="320" height="%d" fill="%s"/>' % (k * AH, AH, c) + ob.icono("pomodoro", AW / 2, k * AH + AH / 2 - .5, .94) for k, c in enumerate((BODY, LIT)))
    px = escena.draw(s)
    parts = [[to565(px[k * AH + y][x], x, y) for y in range(AH) for x in range(AW)] for k in range(2)]
    pal, where = palette(Counter(v for p in parts for v in p))
    return bytes([v >> 8 for v in pal] + [v & 255 for v in pal]) + b"".join(bytes(where[v] for v in p) for p in parts)


def hoja(dibujos, calado=False):
    """Una hoja con su paleta: cada dibujo es (ancho, alto, color del fondo, svg con el centro en 0, 0). Calado: el fondo queda de un solo color, el del primer punto, que el programa no pinta."""
    sitios, s, x, y, alto = [], "", 0, 0, 0
    for w, h, color, svg in dibujos:
        if x + w > 320:
            x, y, alto = 0, y + alto, 0
        sitios.append((x, y, w, h))
        s += '<g transform="translate(%d %d)"><rect width="%d" height="%d" fill="%s"/><g transform="translate(%s %s)">%s</g></g>' % (x, y, w, h, color, w / 2, h / 2, svg)
        x, alto = x + w, max(alto, h)
    px = escena.draw(s)
    def punto(c, i, j, color):
        return c565(color) if calado and max(abs(x - y) for x, y in zip(c, rgb(color))) < 10 else to565(c, i, j)
    parts = [[punto(px[b + j][a + i], i, j, d[2]) for j in range(h) for i in range(w)] for (a, b, w, h), d in zip(sitios, dibujos)]
    pal, where = palette(Counter(v for p in parts for v in p))
    return bytes([v >> 8 for v in pal] + [v & 255 for v in pal]) + b"".join(bytes(where[v] for v in p) for p in parts)


# Panel de control, en dos hojas de tres, y la Calculadora y la Papelera; cada uno sobre fila normal y elegida. Los dibujos de usuario y el nombre, para la pantalla de inicio
PANEL = (("pantalla", "cursor", "cuenta"), ("efectos", "energia", "ajustes"), ("sonido", "calculadora", "papelera"))
USUARIOS = ("hoja", "flor", "pez", "globo", "cohete", "planeta")
UW, LW, LH = 60, 66, 26  # lado de la foto de usuario y tamano del nombre de Brisa en la pantalla de inicio
ABAJO, CIELO_INI = "#0d4f8c", "#3f8fc4"  # sobre que se dibujan los botones de esa pantalla: el primer punto de cada uno no se pinta


def usuarios():
    """Los dibujos que se pueden elegir en el editor en lugar de una foto. Brisa solo lleva el primero; los demas llegan como si fueran una foto."""
    cielos = ("#bfeaff", "#fff0b8", "#8fdcf6", "#cfeeff", "#3b6fc0", "#12265c")
    return [hoja([(UW, UW, c, '<rect x="-30" y="-30" width="60" height="27" fill="url(#wg)"/><g transform="scale(1.120)">%s</g>' % ob.dibujo(k))]) for k, c in zip(USUARIOS, cielos)]


def hojas(primero):
    grupos = [hoja([(AW, AH, c, ob.icono(k, 0, -.5, .94)) for c in (BODY, LIT) for k in g]) for g in PANEL]
    boton = '<circle r="%s" fill="%s" stroke="#fff" stroke-opacity=".9" stroke-width="1.400"/><ellipse cy="-4.500" rx="7" ry="4.600" fill="url(#gloss)" fill-opacity=".75"/>%s'
    botones = hoja([(22, 22, ABAJO, boton % (9.6, "url(#o_rojoV)", '<path d="M-3.400-3.200a5 5 0 1 0 6.800 0M0-6v5.500" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/>')),
                    (22, 22, CIELO_INI, boton % (9.6, "url(#o_azulV)", '<path d="M-5 0H4M0-4.500 4.600 0 0 4.500" fill="none" stroke="#fff" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"/>')),
                    (LW, LH, ABAJO, "<defs>%s</defs>" % marca.DEFS + '<g transform="translate(-30 -9.500) scale(.265)">%s</g>' % marca.word(True))], True)
    return [b64(h) for h in (*grupos, primero, botones)]


# Burbuja grande de vidrio, del salvapantallas y del Pomodoro: BOLA x BOLA puntos. Cada punto vale para dos juegos de colores, llena y vacia,
# y asi puede verse medio llena. 0 es el fondo, 1 la orilla (mitad y mitad), 2 los numeros y 3 su borde suave. Detras, los numeros grandes y los dos puntos
BOLA, DW, DH = 92, 16, 26


def esfera_grande():
    import numpy as np
    r, c = BOLA / 2 - .5, BOLA / 2
    def dibuja(agua):
        a, b, d = ("#7fe6f5", "#1590cc", "#06508e") if agua else ("#ffffff", "#d3ebf7", "#8fc0dc")
        return ('<defs><radialGradient id="q1" cx=".5" cy=".95" r=".95"><stop offset="0" stop-color="%s"/><stop offset=".55" stop-color="%s"/><stop offset="1" stop-color="%s"/></radialGradient>'
                '<linearGradient id="q2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity=".08"/></linearGradient></defs>'
                '<rect width="320" height="240" fill="%s"/><circle cx="%s" cy="%s" r="%s" fill="url(#q1)"/><circle cx="%s" cy="%s" r="%s" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.500"/>'
                '<path d="M%s %sa%s %s 0 0 1 %s 0q%s 9 %s 9T%s %sz" fill="url(#q2)"/><ellipse cx="%s" cy="%s" rx="22" ry="5" fill="#fff" fill-opacity=".35"/>'
                % (a, b, d, d, c, c, r, c, c, r - 1.8, c - r * .82, c - r * .22, r * .82, r * .72, r * 1.64, -r * .3, -r * .82, c - r * .82, c - r * .22, c, c + r * .8))
    uno, dos = (np.array([[p[:3] for p in fila[:BOLA]] for fila in escena.draw(dibuja(v))[:BOLA]], float) for v in (1, 0))
    yy, xx = np.mgrid[:BOLA, :BOLA] + .5
    cubre = np.clip(r + .5 - np.hypot(xx - c, yy - c), 0, 1)
    dentro = cubre > .75
    puntos = np.concatenate([uno, dos], 2)[dentro]
    N, azar = 252, np.random.default_rng(1)
    centros = puntos[azar.choice(len(puntos), N, replace=False)]
    for _ in range(25):
        cual = ((puntos[:, None] - centros[None]) ** 2).sum(2).argmin(1)
        centros = np.array([puntos[cual == k].mean(0) if (cual == k).any() else centros[k] for k in range(N)])
    cual = ((puntos[:, None] - centros[None]) ** 2).sum(2).argmin(1)
    ind = np.where(cubre > .25, 1, 0)
    ind[dentro] = cual + 4
    c5 = lambda t: c565("#%02x%02x%02x" % tuple(int(round(min(255, max(0, v)))) for v in t))
    borde = [centros[:, 3 * k:3 * k + 3].min(0) for k in (0, 1)]
    pals = [[0, c5((170, 225, 245)), c565("#ffffff"), c565("#9fd8ee")] + [c5(t[:3]) for t in centros], [0, c5((170, 225, 245)), c565("#07477a"), c565("#7da9c6")] + [c5(t[3:]) for t in centros]]
    s = "".join('<text x="%s" y="%s" font-family="Helvetica Neue" font-size="28" font-weight="500" text-anchor="middle" fill="#fff">%s</text>' % (i % 11 * 24 + 12, 24, ch) for i, ch in enumerate("0123456789:"))
    px = escena.draw('<rect width="320" height="240" fill="#000"/>' + s)
    cifras = bytes(0 if v < 70 else 3 if v < 165 else 2 for i in range(11) for y in range(DH) for x in range(DW) for v in [px[y + 1][i * 24 + 4 + x][0]])
    return b"".join(bytes([v >> 8 for v in p] + [v & 255 for v in p]) for p in pals) + bytes(int(v) for v in ind.ravel()) + cifras


def glow(x, y, w, h, radius=7):
    """Marco encendido de un widget elegido: una linea azul y dos blancas, con las esquinas redondas. En rectangulos."""
    def depth(i, j):  # a cuantos puntos de la orilla esta, 0 o menos si queda afuera
        a, b = min(i, w - 1 - i) + .5, min(j, h - 1 - j) + .5
        return radius - math.hypot(radius - a, radius - b) if a < radius and b < radius else min(a, b)
    hue = lambda i, j: (lambda d: None if d <= 0 or d > 3 else c565(BLUE) if d <= 1 else c565("#fff"))(depth(i, j))
    out = []
    for i0, i1 in ((0, radius), (w - radius, w)):  # esquinas, punto por punto y en tramos
        for j in [*range(radius), *range(h - radius, h)]:
            i = i0
            while i < i1:
                k, c = i, hue(i, j)
                while k < i1 and hue(k, j) == c:
                    k += 1
                if c is not None:
                    out.append((x + i, y + j, k - i, 1, c))
                i = k
    for d, t, c in ((0, 1, c565(BLUE)), (1, 2, c565("#fff"))):
        out += [(x + radius, y + d, w - 2 * radius, t, c), (x + radius, y + h - d - t, w - 2 * radius, t, c),
                (x + d, y + radius, t, h - 2 * radius, c), (x + w - d - t, y + radius, t, h - 2 * radius, c)]
    return out


def shades(name):
    """Los colores de una franja, fila por fila."""
    return [mix(a, b, k / max(1, n - 1)) for n, a, b in BANDS[name] for k in range(n)]


def layers8(rows):
    """Capa transparente: rojo, verde, azul (ya multiplicados) y opacidad, un byte cada uno."""
    return bytes(max(0, min(255, round(v))) for r in rows for c, a in r for v in (*c, a * 255))


def tables():
    unit = ",".join("%d,%d" % (round(256 * math.sin(i * math.pi / 30)) & 65535, round(-256 * math.cos(i * math.pi / 30)) & 65535) for i in range(60))
    one = ["DIASMES: db 31,28,31,30,31,30,31,31,30,31,30,31", "UNIDAD: dw " + unit, "TIRAS:"]
    one += ["        dw %d\n        db %d,%d\n        dw %d" % (x, y, h, w) for x, y, w, h in escena.STRIPS]
    one += ["CUERPO: db 1\n        dw %d\n        db %d,%d\n        dw %d,%d" % (escena.BX, escena.BY, escena.BH, escena.BW, c565(BODY))]
    for n, (bold, fg, bg) in STYLES.items():
        cols = [0, 0, c565(fg)] if bg is None else [c565(bg), c565(mix(bg, fg, .5)), c565(fg)]
        one.append("E_%s: db %d,%d\n        dw %s" % (n, bold, bg is None, ",".join(map(str, cols))))
    words = lambda v: "        dw " + ",".join(map(str, v))
    for n in BANDS:
        one += ["B_%s:" % n, words(c565(c) for c in shades(n))]
    for n, (band, first, ink) in ON.items():
        rows = shades(band)[first:first + letras.FH]
        rows += [rows[-1]] * (letras.FH - len(rows))
        fg = rgb("#ffffff" if ink == "#fff" else ink)
        one += ["E_%s: db 0,2\n        dw L_%s,0,%d" % (n, n, c565(ink)), "L_%s:" % n, words(v for c in rows for v in (c565(c), c565([(x + y) / 2 for x, y in zip(c, fg)])))]
    two = ["MFILAS: db " + ",".join(map(str, menu_rows()))]
    return "\n".join(one), "\n".join(two)


def b64(b):
    return base64.b64encode(bytes(b)).decode()


def ralo(rows):
    """Una capa con mucho vacio: cuantos puntos vacios, cuantos no (dos bytes cada numero), y estos con sus cuatro bytes"""
    px = [tuple(max(0, min(255, round(v))) for v in (*c, a * 255)) for r in rows for c, a in r]
    d, i = b"", 0
    while i < len(px):
        j = i
        while j < len(px) and px[j][3] == 0:
            j += 1
        k = j
        while k < len(px) and px[k][3] != 0:
            k += 1
        d += (j - i).to_bytes(4, "little")[:3] + (k - j).to_bytes(4, "little")[:3] + bytes(v for p in px[j:k] for v in p)
        i = k
    return b64(d)


def piezas():
    """Todo lo que se puede poner en el escritorio, cada cosa por su lado: accesos (con letras claras y oscuras, sueltos y elegidos), cristales y barra"""
    todos = [(k, n, sel, tinta) for k, n in DIRECTOS for tinta in (escena.CLARA, escena.OSCURA) for sel in (False, True)]
    sale = []
    for de in range(0, len(todos), 15):
        hoja_ = todos[de:de + 15]
        px = escena.layer("".join(escena.azulejo(k, n, i % 5 * 64, i // 5 * 80, sel, t) for i, (k, n, sel, t) in enumerate(hoja_)))
        sale += [ralo([px[i // 5 * 80 + y][i % 5 * 64:i % 5 * 64 + PW] for y in range(PH)]) for i in range(len(hoja_))]
    px = escena.layer(escena.reloj(0, 0) + escena.glass(120, 0, 108, 44) + escena.barra())
    return {"accesos": [{"id": k, "nombre": n, "claro": sale[4 * i:4 * i + 2], "oscuro": sale[4 * i + 2:4 * i + 4]} for i, (k, n) in enumerate(DIRECTOS)],
            "reloj": ralo([r[:108] for r in px[:88]]), "cristal": ralo([r[120:228] for r in px[:44]]), "barra": ralo(px[200:]), **otros_cristales(), "marco": ralo(marco()[0]), **{k: ralo(v) for k, v in ADORNOS[0].items()}}


def otros_cristales():
    """Los demas widgets: lo que no se mueve de cada uno"""
    px = escena.layer(escena.glass(0, 0, 108, 88) + escena.luna(110, 0) + escena.mes(0, 92) + escena.glass(110, 92, 108, 44) + escena.ob.icono("pomodoro", 130, 114, .66) + escena.glass(110, 140, 108, 44) + escena.ob.icono("tareas", 205, 153, .4))
    corta = lambda x, y, h: ralo([r[x:x + 108] for r in px[y:y + h]])
    # la pecera: las fotos, por dentro del cristal
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "pecera.json"), encoding="utf-8") as f:
        fondo = base64.b64decode(json.load(f)["fondo"])
    dentro = escena.layer('<rect x="1" y="1" width="106" height="86" rx="6" fill="#fff"/><rect x="1" y="1" width="106" height="86" rx="6" fill="none" stroke="#fff"/>')
    brillo = escena.layer('<path d="M7 2.500h94q4 0 4.500 4V11Q54 19 2.500 11V6.500Q3 2.500 7 2.500z" fill="#fff" fill-opacity=".3"/>')
    for y in range(88):
        for x in range(108):
            m, (c, a), (b, ba) = dentro[y][x][1], px[y][x], brillo[y][x]
            foto = [fondo[(y * 108 + x) * 3 + k] * (1 - ba) + b[k] for k in range(3)]
            px[y][x] = (tuple(c[k] * (1 - m) + foto[k] * m for k in range(3)), a * (1 - m) + m)
    return {"pecera": corta(0, 0, 88), "luna": corta(110, 0, 88), "mes": corta(0, 92, 88), "pomodoro": corta(110, 92, 44), "porhacer": corta(110, 140, 44)}


def peces():
    """Los dos peces de la pecera, de fotos (pecera.py): tres cuadros cada uno, con su opacidad. Viajan con el fondo"""
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "pecera.json"), encoding="utf-8") as f:
        p = json.load(f)
    return {"ancho": p["ancho"], "alto": p["alto"], "cuadros": p["cuadros"], "datos": p["peces"]}


def marco():
    """El portarretratos: su cristal, qué parte de la foto se ve en cada punto y el brillo que va encima. La foto la pone la app"""
    px = escena.layer(escena.glass(0, 0, 108, 88) + '<rect x="120" y="4" width="100" height="80" rx="4.500" fill="#fff"/>'
                      '<rect x="3" y="95" width="102" height="82" rx="5.500" fill="none" stroke="#fff" stroke-opacity=".95" stroke-width="2.200"/><path d="M8 97h92q4 0 4 4v11Q54 124 4 110V101q0-4 4-4z" fill="#fff" fill-opacity=".26"/>')
    return [r[:108] for r in px[:88]], bytes(max(0, min(255, round(a * 255))) for r in px[:88] for _, a in r[116:224]), [r[:108] for r in px[92:180]]


def paisajes():
    """Los fondos que trae la app, sin nada encima"""
    return [{"nombre": n, "letras": l, "rgb": b64(bytes(min(255, round(v)) for r in escena.draw(escena.backdrop(n.lower())) for c in r for v in c))} for n, l in (("Paisaje", "oscuro"), ("Noche", "claro"))]


def marcos():
    """Lo que no cambia de las animaciones: abrir y quitar el menu, y el marco encendido de un cristal grande y de uno chico. Rectangulos: x, y, w, h, color"""
    return [[list(r) for r in g] for g in (*menu_steps(), glow(0, 0, 108, 88), glow(0, 0, 108, 44))]


def efectos():
    """Los efectos, enteros: que parte se ve la decide la app segun donde quedo cada cosa. Con los colores como los lleva la pantalla"""
    return [{**e, "puntos": b64(e["puntos"]), "colores": [c565(c) for c in e["colores"]], "brillo": [c565(c) for c in e["brillo"]]} for e in ramas.efectos()]


def main():
    global ADORNOS
    ADORNOS = adornos.piezas(escena.layer)
    fonts, tam = [], 0
    for weight in (500, 700):  # cada letra en su pagina: tabla de direcciones y dibujos
        index, body, glyphs = b"", b"", letras.pack(letras.font(weight))
        for w, b in glyphs:
            index += (0x8000 + 2 * len(letras.CHARS) + len(body)).to_bytes(2, "little")
            body += bytes([w] + b)
            tam = max(tam, len(b) + 1)
        fonts.append({"anchos": [w for w, _ in glyphs], "pagina": b64(index + body + bytes(80))})
    window = escena.window_layers()
    mask, frame, titles = window
    one, two = tables()
    gente = usuarios()
    art = {
        "letras": letras.LETTERS, "signos": letras.CHARS, "fuentes": fonts,
        "marcos": marcos(), "menu": b64(menu_tiles()), "apps": b64(app_tiles()), "pomo": b64(pomo_tiles()), "bola": b64(esfera_grande()), "hojas": hojas(gente[0]), "usuarios": [[n, b64(g)] for n, g in zip(("Hoja", "Flor", "Pez", "Globo", "Cohete", "Planeta"), gente)], "fondos": paisajes(), "piezas": piezas(), "tablas": [one, two],
        "efectos": efectos(), "peces": peces(), "adornos": {"marco": {"mascara": b64(marco()[1]), "brillo": ralo(marco()[2])}, **{k: {**v, "datos": ralo(v["datos"])} for k, v in ADORNOS[1].items()}},
        "opciones": [n for _, n in MENU] + [EXIT], "lugares": {"accesos": SPOTS, "widgets": [list(w) for w in escena.WIDGETS], "barra": [list(b) for b in escena.BAR], "ventana": [escena.WX, escena.WY, escena.WW, escena.WH]}, "nTitulos": len(escena.APPS) + 1, "tiras": escena.STRIPS, "lugarMenu": [MX, MY, MW, MH],
        "simbolos": {
            "NFILAS": ROWS, "NPAGS": -(-H // ROWS), "PW": PW, "PH": PH, "TX": escena.TX, "TY": escena.TY, "TW": escena.TW, "TH": escena.TH,
            "FH": letras.FH, "GTAM": tam, "CUADRO": len(letras.LETTERS), "CERO": letras.CHARS.index("0"), "CHICO": letras.CHARS.index("\ue005"),
            "MIX": MX + MF + 2, "MIW": MW - 2 * MF - 4, "MTX": MX + MF + 32, "MROW": MROW, "TILE": TILE, "AW": AW, "AH": AH, "NJUEGOS": len(JUEGOS), "BOLA": BOLA, "DW": DW, "DH": DH, "HI": HI, "UW": UW, "LW": LW, "LH": LH, "NFILAM": NROW, "PANILLO": PANILLO,
            "C_BODY": c565(BODY), "C_GRIS": c565(GRAY), "C_LIT": c565(LIT), "C_LITB": c565("#6db4dc"), "C_SEG": c565("#d9341c"),
            "C_SELB": c565("#5fb0dc"), "C_AHOB": c565("#e0b545"), "C_SUAVE": c565("#e0ecf4"), "C_HOY": c565("#f08a24"), "C_MANO": c565("#07477a"),
            "C_VERDE": c565("#a9f045"), "C_AMAR": c565("#ffd23f"), "C_ROJO": c565("#ff7a5c"), "C_HUECO": c565("#075084"), "C_LINEA": c565("#cfe0ea"), "C_CIELO": c565("#6fbfe6"), "C_AZUL": c565(BLUE)},
        "capas": {"marco": b64(layers8(frame)), "titulos": b64(layers8(titles[:20 * (len(escena.APPS) + 2)])),
                  "mascara": b64(round(c[0]) for r in mask for c, _ in r)}}
    assert max(len(base64.b64decode(p)) for p in [f["pagina"] for f in fonts] + [art["menu"]]) <= 16384
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(art, f, ensure_ascii=False, separators=(",", ":"))
    print("arte.json: %d KB" % (os.path.getsize(OUT) // 1024))


if __name__ == "__main__":
    main()
