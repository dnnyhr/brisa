"""Dibuja las letras en la Mac y las guarda con tres niveles (nada, medio, lleno), 2 bits por pixel."""
import os
import subprocess
import tempfile
from xml.sax.saxutils import escape

from escena import im

FH, BASE, SS, CELL, COLS = 16, 12, 4, 24, 16
LETTERS = "".join(map(chr, range(32, 127))) + "áéíóúüñÁÉÍÓÚÜÑ¿¡·–°²³√∫π±→∞≤≥≠≈×÷Δθαβλμωσ∂Σ"
# Signos propios: cuadro vacio, cuadro marcado, flecha arriba, flecha abajo y hoja de notas
CHARS = LETTERS + "\ue000\ue001\ue002\ue003\ue004" + "".join(map(chr, range(0xe005, 0xe00f)))  # y los numeros chicos del mes
_EDGE, _SIDE = ".1222222222.", ".2........2."
_FULL = [_EDGE] + [".2222222222."] * 9 + [_EDGE]
for _y, _x in ((3, 8), (4, 7), (4, 8), (5, 6), (5, 7), (6, 3), (6, 5), (6, 6), (7, 3), (7, 4), (7, 5), (8, 4)):
    _FULL[_y] = _FULL[_y][:_x] + "." + _FULL[_y][_x + 1:]
ART = {"\ue000": [_EDGE] + [_SIDE] * 9 + [_EDGE], "\ue001": _FULL,
       "\ue002": ["", "", "", "...2...", "..222..", ".22222.", "2222222"], "\ue003": ["", "", "", "2222222", ".22222.", "..222..", "...2..."],
       "\ue004": ["2222222..", "2.....22.", "2.....222", "2.......2", "2.11111.2", "2.......2", "2.11111.2", "2.......2", "2.111...2", "2.......2", "222222222"]}
# De 4 por 7, con las esquinas suaves
_CHICOS = (".22. 2..2 2..2 2..2 2..2 2..2 .22.", ".2.. 22.. .2.. .2.. .2.. .2.. 222.", ".22. 2..2 ...2 ..2. .2.. 2... 2222", "222. ...2 ...2 .22. ...2 ...2 222.", "..2. .22. 2.2. 2.2. 2222 ..2. ..2.",
           "2222 2... 222. ...2 ...2 2..2 .22.", ".22. 2... 222. 2..2 2..2 2..2 .22.", "2222 ...2 ..2. ..2. .2.. .2.. .2..", ".22. 2..2 2..2 .22. 2..2 2..2 .22.", ".22. 2..2 2..2 .222 ...2 ...2 .22.")
ART.update({chr(0xe005 + i): [r + "." for r in d.split()] for i, d in enumerate(_CHICOS)})
SIZE = 13


def codes(text, what="texto"):
    bad = [c for c in text if c not in LETTERS]
    if bad:
        raise ValueError("%s: Brisa no tiene la letra '%s'." % (what, bad[0]))
    return [CHARS.index(c) for c in text]


def font(weight):
    rows = -(-len(LETTERS) // COLS)
    w, h = COLS * CELL, rows * CELL
    s = "".join('<text x="%d" y="%d" font-family="Arial" font-size="%s" font-weight="%s">%s</text>'
                % (i % COLS * CELL + 5, i // COLS * CELL + 17, SIZE, weight, escape(c)) for i, c in enumerate(LETTERS))
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d"><rect width="%d" height="%d" fill="#fff"/>%s</svg>'
           % (w * SS, h * SS, w, h, w, h, s))
    with tempfile.TemporaryDirectory() as t:
        a, b = os.path.join(t, "a.svg"), os.path.join(t, "a.png")
        with open(a, "w", encoding="utf-8") as f:
            f.write(svg)
        subprocess.run(["sips", "-s", "format", "png", a, "--out", b], check=True, capture_output=True)
        _, _, px = im.read_png(b)
    cells = []
    for i in range(len(LETTERS)):
        x0, y0 = i % COLS * CELL * SS, (i // COLS * CELL + 17 - BASE) * SS
        ink = [[1 - px(x0 + x, y0 + y)[0] / 255 for x in range(CELL * SS)] for y in range(FH * SS)]
        used = [x for x in range(CELL * SS) if any(r[x] > .3 for r in ink)]
        cells.append((ink, (used[0], used[-1] + 1) if used else (0, 0)))
    digit = max(b - a for c, (_, (a, b)) in zip(LETTERS, cells) if c.isdigit())
    out = []
    for c, (ink, (a, b)) in zip(LETTERS, cells):
        wide = digit if c.isdigit() else b - a
        width = 4 if c == " " else max(3, round(wide / SS + 1.3))
        start = (a + b) / 2 - (width - .6) * SS / 2  # centrada, con el aire a la derecha
        glyph = []
        for y in range(FH):
            row = []
            for x in range(width):
                xs = [int(start + x * SS + k + .5) for k in range(SS)]
                v = sum(ink[y * SS + j][i] for j in range(SS) for i in xs if 0 <= i < CELL * SS) / SS ** 2
                row.append(0 if v < .25 else 1 if v < .6 else 2)
            glyph.append(row)
        # una letra nunca llena su cuadro ni queda vacia: seria un fallo al dibujarla
        full = sum(map(sum, glyph)) / (2 * FH * width)
        if full > .6 or (c != " " and not full):
            raise SystemExit("La letra '%s' salio mal dibujada (%d%% lleno)." % (c, full * 100))
        out.append(glyph)
    for art in ART.values():
        w = max(map(len, art))
        out.append([[0 if v == "." else int(v) for v in (art[y - 2] if 2 <= y < 2 + len(art) else "").ljust(w, ".")] for y in range(FH)])
    return out


def pack(glyphs):
    """Lista de (ancho, bytes)."""
    res = []
    for g in glyphs:
        data = []
        for row in g:
            row = row + [0] * (-len(row) % 4)
            data += [row[i] << 6 | row[i + 1] << 4 | row[i + 2] << 2 | row[i + 3] for i in range(0, len(row), 4)]
        res.append((len(g[0]), data))
    return res
