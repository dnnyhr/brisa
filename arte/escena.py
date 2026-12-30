"""Escritorio de Brisa a 320x240 reales, con cristal translucido de verdad (mezclado en la Mac)."""
import os
import subprocess
import tempfile

import imagenes as im
import objetos as ob

W, H, SS = 320, 240, 3
CX, CY, PW, PH = (38, 100, 162), (42, 124), 60, 80
ICONS = [(k, n, CX[i % 3], CY[i // 3]) for i, (k, n) in enumerate((
    ("apps", "Apps"), ("hoy", "Hoy"), ("horario", "Horario"),
    ("notas", "Notas"), ("tareas", "Tareas"), ("ajustes", "Ajustes")))]
# Las apps que no tienen icono en el escritorio: Pendientes sale de su widget y Archivos de la barra
APPS = [(k, n) for k, n, _, _ in ICONS] + [("pendientes", "Pendientes"), ("archivos", "Archivos")]
WIDGETS = [(204, 8, 108, 88), (204, 102, 108, 44), (204, 152, 108, 44)]
BAR = (("archivos", 103), ("horario", 134), ("tareas", 165), ("notas", 196))  # en el orden de F2 a F5
SPOTS = [(x - PW // 2, y - 29) for _, _, x, y in ICONS]


def text(s, x, y, size, color="#fff", anchor="middle", weight="700", extra=""):
    return ('<text x="%s" y="%s" font-family="Helvetica Neue, Arial" font-size="%s" font-weight="%s" '
            'text-anchor="%s" fill="%s" %s>%s</text>' % (x, y, size, weight, anchor, color, extra, s))


def glass(x, y, w, h, r=7):
    return ('<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="#063e68" fill-opacity=".6"/>'
            '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="url(#wg)"/>'
            '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="none" stroke="#e8fbff" stroke-opacity=".85"/>'
            % (x, y, w, h, r, x + 2, y + 2, w - 4, h * .42, r - 2, x + .5, y + .5, w - 1, h - 1, r))


NIGHT = """<linearGradient id="nsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06123a"/><stop offset=".4" stop-color="#123f7c"/><stop offset=".68" stop-color="#2f8fb5"/><stop offset=".8" stop-color="#9fe0e0"/></linearGradient>
<linearGradient id="n1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5fb39a"/><stop offset=".35" stop-color="#1f6f66"/><stop offset="1" stop-color="#0d4247"/></linearGradient>
<linearGradient id="n2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f9d7a"/><stop offset=".35" stop-color="#145a4c"/><stop offset="1" stop-color="#062c30"/></linearGradient>
<radialGradient id="aura"><stop offset="0" stop-color="#dff6ff" stop-opacity=".6"/><stop offset="1" stop-color="#dff6ff" stop-opacity="0"/></radialGradient>"""
STARS = ((14, 6), (30, 3), (50, 9), (66, 4), (84, 11), (8, 26), (26, 33), (55, 31), (78, 24), (83, 40), (126, 3), (131, 22), (57, 2))


def hills(a, b):
    s = im.hill(66, 4, .045, .4, a) + im.hill(73, 4, .05, 3.4, b)
    return s.replace("0,83 ", "0,96 ").replace("133,83", "133,96")


def backdrop(theme):
    if theme == "paisaje":
        s = '<rect width="133" height="96" fill="url(#sky)"/><rect width="133" height="96" fill="url(#sun)"/>'
        s += "".join('<polygon points="80,-10 %d,70 %d,70" fill="url(#ray)"/>' % p for p in ((-10, 6), (22, 34), (50, 56)))
        s += "".join('<circle cx="%d" cy="%d" r="%d" fill="url(#puff)"/>' % p for p in
                     ((22, 60, 8), (31, 57, 11), (41, 60, 8), (76, 58, 9), (85, 61, 8), (112, 40, 9), (121, 42, 7)))
        s += hills("h1", "h2")
    elif theme == "noche":
        s = '<rect width="133" height="96" fill="url(#nsky)"/><circle cx="55" cy="10" r="26" fill="url(#aura)"/>'
        s += "".join('<circle cx="%d" cy="%d" r="%s" fill="#fff" fill-opacity=".9"/>' % (x, y, .35 + (x % 3) * .15) for x, y in STARS)
        s += hills("n1", "n2")
    else:  # una foto: el fondo lo pone la app
        return ""
    return '<g transform="scale(2.406 2.52)">%s</g>' % s  # las burbujas las mueve el programa


def scene(selected, theme):
    s = backdrop(theme)
    ink, halo = ("#04305a", "#fff") if theme == "paisaje" else ("#fff", "#03223f")
    if selected:
        for x, y in SPOTS:
            box = 'x="%s" y="%s" width="%s" height="%s"' % (x + 2, y + 2, PW - 4, PH - 4)
            s += '<rect %s rx="8" fill="#fff" fill-opacity=".26"/>' % box
            s += '<rect x="%s" y="%s" width="%s" height="%s" rx="6" fill="url(#gl)"/>' % (x + 4, y + 4, PW - 8, PH * .42)
            s += '<ellipse cx="%s" cy="%s" rx="26" ry="14" fill="url(#puff)" fill-opacity=".6"/>' % (x + PW / 2, y + PH - 10)
            s += '<rect %s rx="8" fill="none" stroke="#0a6fb8" stroke-opacity=".75" stroke-width="2"/>' % box
            s += '<rect x="%s" y="%s" width="%s" height="%s" rx="6.8" fill="none" stroke="#fff" stroke-opacity=".95" stroke-width="1.1"/>' % (
                x + 3.6, y + 3.6, PW - 7.2, PH - 7.2)
    for kind, name, x, y in ICONS:
        s += '<ellipse cx="%d" cy="%d" rx="22" ry="6" fill="url(#shadow)"/>' % (x, y + 20) + ob.icono(kind, x, y, .94, True)
        s += text(name, x, y + 37, 12, halo, extra='stroke="%s" stroke-width="2.6" stroke-opacity=".6"' % halo)
        s += text(name, x, y + 37, 12, ink)
    # Fecha, hora, manecillas y textos los escribe el programa encima.
    s += glass(204, 8, 108, 88) + '<circle cx="258" cy="43" r="30" fill="#4cc3ee"/><circle cx="258" cy="43" r="28" fill="#f6fdff"/>'
    s += '<ellipse cx="258" cy="29" rx="21" ry="12" fill="#8fdcf5" fill-opacity=".35"/>'
    s += "".join('<path d="M258 18v3.5" transform="rotate(%d 258 43)" stroke="#5aa9cf" stroke-width="1.4"/>' % a for a in range(0, 360, 30))
    s += glass(*WIDGETS[1]) + glass(*WIDGETS[2])
    s += '<rect x="4" y="206" width="312" height="30" rx="10" fill="url(#bar)"/><rect x="9" y="207.5" width="302" height="8" rx="4" fill="url(#wg)"/>'
    s += '<rect x="9" y="210" width="74" height="22" rx="9" fill="url(#btn)"/><rect x="12" y="211" width="68" height="8" rx="4" fill="url(#wg)"/>'
    s += '<path d="M24 212.5q8.6 9.8 5.8 13.6a6.4 6.4 0 0 1-11.6 0q-2.8-3.8 5.8-13.6z" fill="#fff"/>' + text("Menú", 56, 226, 14)
    for k, x in BAR:
        s += ob.icono(k, x, 220.5, .47)
    return s


def draw(body):
    """Lista de 240 filas con 320 colores (r, g, b)."""
    extra = '<linearGradient id="gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity=".08"/></linearGradient>'
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 320 240">%s%s</svg>'
           % (W * SS, H * SS, im.DEFS % (ob.DEFS + extra + NIGHT + AERO), body))
    with tempfile.TemporaryDirectory() as t:
        a, b = os.path.join(t, "a.svg"), os.path.join(t, "a.png")
        with open(a, "w", encoding="utf-8") as f:
            f.write(svg)
        subprocess.run(["sips", "-s", "format", "png", a, "--out", b], check=True, capture_output=True)
        w, h, px = im.read_png(b)
    assert (w, h) == (W * SS, H * SS), (w, h)
    n = SS * SS
    return [[tuple(sum(c) / n for c in zip(*(px(x * SS + i, y * SS + j) for j in range(SS) for i in range(SS))))
             for x in range(W)] for y in range(H)]


def render(selected, theme="paisaje"):
    return draw(scene(selected, theme))


# Ventana de vidrio: WX..WX+WW con sombra; el cuerpo liso lo pinta el programa.
WX, WY, WW, WH = 2, 2, 316, 204
BX, BY, BW, BH = 11, 34, 298, 162
TX, TY, TW, TH = 11, 9, 100, 20
AERO = """<linearGradient id="aero" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4fcff" stop-opacity=".78"/><stop offset=".07" stop-color="#cfeefc" stop-opacity=".42"/><stop offset=".075" stop-color="#7fc4e8" stop-opacity=".4"/><stop offset=".16" stop-color="#b9e6fa" stop-opacity=".55"/><stop offset="1" stop-color="#8fd0ee" stop-opacity=".5"/></linearGradient>
<linearGradient id="roja" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3b3a4"/><stop offset=".46" stop-color="#d4664f"/><stop offset=".5" stop-color="#b3240f"/><stop offset="1" stop-color="#ee7a4e"/></linearGradient>"""


def layer(body):
    """Dibuja sobre negro y sobre blanco para saber color y transparencia de cada punto."""
    back = '<rect width="320" height="240" fill="%s"/>' + body
    dark, light = draw(back % "#000"), draw(back % "#fff")
    return [[(d, 1 - max(0, sum(l) - sum(d)) / 765) for d, l in zip(a, b)] for a, b in zip(dark, light)]


def over(top, below):
    return [[tuple(min(255, c + (1 - alpha) * b) for c, b in zip(color, under)) for (color, alpha), under in zip(r, q)] for r, q in zip(top, below)]


def blur(rows, radius=4, times=2):
    def line(v):
        n, chans = len(v), []
        for c in zip(*v):
            total = [0]
            for x in c:
                total.append(total[-1] + x)
            chans.append([(total[min(n, k + radius + 1)] - total[max(0, k - radius)]) / (min(n, k + radius + 1) - max(0, k - radius)) for k in range(n)])
        return list(zip(*chans))
    for _ in range(times):
        rows = [list(r) for r in zip(*map(line, zip(*map(line, rows))))]
    return rows


def window_layers():
    x, y, w, h = WX + 2, WY + 1, WW - 4, WH - 4
    box = 'x="%s" y="%s" width="%s" height="%s"'
    shadow = "".join('<rect %s rx="%s" fill="none" stroke="#001a33" stroke-opacity="%s"/>' % (
        box % (x - k + .5, y - k + 1.5, w + 2 * k - 1, h + 2 * k - 1), 8 + k, o) for k, o in ((1, .38), (2, .16)))
    mask = layer('<rect %s rx="8" fill="#fff"/>' % (box % (x, y, w, h)))
    s = shadow + '<rect %s rx="8" fill="url(#aero)"/>' % (box % (x, y, w, h))
    s += '<path d="M60 3h34l-26 30h-34zM104 3h12l-26 30h-12zM170 3h56l-26 30h-56z" fill="#fff" fill-opacity=".2"/>'
    s += '<rect %s rx="7.5" fill="none" stroke="#0c2f4d" stroke-opacity=".85"/>' % (box % (x + .5, y + .5, w - 1, h - 1))
    s += '<rect %s rx="6.5" fill="none" stroke="#fff" stroke-opacity=".8"/>' % (box % (x + 1.5, y + 1.5, w - 3, h - 3))
    s += '<rect %s fill="none" stroke="#fff" stroke-opacity=".55"/>' % (box % (BX - 1.5, BY - 1.5, BW + 3, BH + 3))
    s += '<rect %s fill="none" stroke="#1d4a6b" stroke-opacity=".85"/>' % (box % (BX - .5, BY - .5, BW + 1, BH + 1))
    s += '<path d="M270 4h38v12a4 4 0 0 1-4 4h-30a4 4 0 0 1-4-4z" fill="url(#roja)" stroke="#5c1408" stroke-opacity=".9"/>'
    s += '<path d="M271.2 5h35.6v10.6a3 3 0 0 1-3 3h-29.6a3 3 0 0 1-3-3z" fill="none" stroke="#fff" stroke-opacity=".5"/>'
    s += '<path d="M285 8.2l8 7.6M293 8.2l-8 7.6" stroke="#5c1408" stroke-width="4.2" stroke-linecap="round" stroke-opacity=".6"/>'
    s += '<path d="M285 8.2l8 7.6M293 8.2l-8 7.6" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>'
    # Los titulos en una hoja, cada uno en su cuadro de TW x TH
    t = ""
    for i, (kind, name) in enumerate(APPS):
        a, b = i % 2 * 160, i // 2 * 40
        t += '<ellipse cx="%s" cy="%s" rx="%s" ry="10" fill="url(#puff)"/>' % (a + 24 + len(name) * 3.4, b + 10, min(48, 14 + len(name) * 4.2))
        t += ob.icono(kind, a + 11, b + 10, .42) + text(name, a + 25, b + 15.2, 13, "#08263f", "start")
    return mask, layer(s), layer(t)


def windows(plain, layers):
    """Marco (cuatro tiras: arriba, izquierda, derecha, abajo) y los titulos ya mezclados."""
    mask, frame, titles = layers
    soft = blur([list(r) for r in plain])
    under = [[tuple(b * a + p * (1 - a) for b, p in zip(q, v)) for q, v, (_, a) in zip(r, o, m)] for r, o, m in zip(soft, plain, solid(mask))]
    glass_ = over(frame, under)
    strips = [[(x, y, glass_[y][x]) for y in range(sy, sy + sh) for x in range(sx, sx + sw)] for sx, sy, sw, sh in STRIPS]
    names = []
    for i in range(len(APPS)):
        a, b = i % 2 * 160, i // 2 * 40
        part = [r[a:a + TW] for r in titles[b:b + TH]]
        done = over(part, [r[TX:TX + TW] for r in glass_[TY:TY + TH]])
        names.append([(TX + x, TY + y, done[y][x]) for y in range(TH) for x in range(TW)])
    return strips, names


def solid(mask):
    """La mascara blanca: su transparencia es la cantidad de blanco."""
    return [[(c, c[0] / 255) for c, _ in r] for r in mask]


STRIPS = ((WX, WY, WW, BY - WY), (WX, BY, BX - WX, BH), (BX + BW, BY, WX + WW - BX - BW, BH), (WX, BY + BH, WW, WY + WH - BY - BH))
