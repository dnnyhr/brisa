"""Dibuja todo lo fijo de Brisa y lo deja en ../web/nucleo/arte.json. Solo hace falta al cambiar un dibujo.

    python3 arte/dibujar.py        (usa sips, que viene con macOS)
"""
import base64
import json
import math
import os
from collections import Counter

import escena
import imagenes as im
import letras
from escena import H, PH, PW, SPOTS

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web", "nucleo", "arte.json")
ROWS = 51  # filas de 320 puntos por pagina de 16 KB
BODY, BLUE, NOW, TAB = "#f7fcff", "#0a6fb8", "#fff0b8", "#dfecf5"
INK, GRAY = "#0b2f4f", "#54708a"
LIT = "#cbe8fa"  # fila elegida del menu
STYLES = {"NEG": (1, INK, BODY), "TXT": (0, INK, BODY),
          "GRI": (0, GRAY, BODY), "AZU": (1, BLUE, BODY), "MES": (1, INK, LIT), "TABS": (1, "#fff", BLUE), "TABN": (0, INK, TAB),
          "TXTA": (0, INK, NOW), "NEGA": (1, INK, NOW), "GRIA": (0, GRAY, NOW),
          "WID": (1, "#fff", None), "WIL": (1, "#d8ff8a", None)}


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


def theme(source, layers):
    """Paleta y nueve paginas de un fondo propio: cinco del fondo, dos con los iconos seleccionados, marco de ventana y titulos."""
    shown = [escena.render(s, source) for s in (False, True)]
    plain, chosen = ([[to565(c, x, y) for x, c in enumerate(row)] for y, row in enumerate(p)] for p in shown)
    patches = [[chosen[y0 + j][x0 + i] for j in range(PH) for i in range(PW)] for x0, y0 in SPOTS]
    strips, names = ([[to565(c, x, y) for x, y, c in part] for part in group] for group in escena.windows(shown[0], layers))
    count = Counter(v for part in plain + patches + strips + names for v in part)
    pal, where = palette(count)

    def packed(parts):
        return b"".join(bytes(where[v] for v in p) for p in parts)
    pages = [packed(plain[k:k + ROWS]) for k in range(0, H, ROWS)]
    pages += [packed(patches[:3]), packed(patches[3:]), packed(strips), packed(names)]
    return pal, pages


def border(a, color, t=2):
    x, y, w, h = a
    return [(x, y, w, t, color), (x, y + h - t, w, t, color), (x, y + t, t, h - 2 * t, color), (x + w - t, y + t, t, h - 2 * t, color)]


def ring(big, small, color):
    """Lo que le falta a small para llegar a big, en cuatro rectangulos."""
    (x, y, w, h), (a, b, c, e) = big, small
    out = [(x, y, w, b - y, color), (x, b + e, w, y + h - b - e, color), (x, b, a - x, e, color), (a + c, b, x + w - a - c, e, color)]
    return [r for r in out if r[2] > 0 and r[3] > 0]


def window_steps():
    """Por icono, los rectangulos para abrir y cerrar su ventana. El color 0 repone el fondo."""
    full = (escena.WX, escena.WY, escena.WW, escena.WH)
    edge = c565("#6fbfe6")
    index, body = [], b""

    def pack(rects):
        nonlocal body
        assert len(rects) < 256
        index.append((0x8000 + 56 + len(body), len(rects)))
        body += b"".join(x.to_bytes(2, "little") + bytes([y, h]) + w.to_bytes(2, "little") + c.to_bytes(2, "little") for x, y, w, h, c in rects)
    for x, y in SPOTS:
        cell = (x, y, PW, PH)
        steps = []
        for t in (0, .3, .54, .72, .85, .94, 1):  # rapido al principio y suave al final
            a, b = round(cell[0] + (full[0] - cell[0]) * t), round(cell[1] + (full[1] - cell[1]) * t)
            c, e = round(cell[0] + PW + (full[0] + full[2] - cell[0] - PW) * t), round(cell[1] + PH + (full[1] + full[3] - cell[1] - PH) * t)
            steps.append((a, b, c - a, e - b))
        opening = []
        for old, new in zip(steps, steps[1:]):
            inner = (old[0] + 2, old[1] + 2, old[2] - 4, old[3] - 4)
            opening += ring(new, inner if opening else (old[0] + 2, old[1] + 2, 0, 0), c565(BODY)) + border(new, edge)
        closing = []
        for old, new in zip(steps[::-1], steps[-2::-1]):
            closing += ring(old, new, 0) + border(new, edge)
        pack(opening)
        pack(closing)
    for rects in menu_steps():
        pack(rects)
    return b"".join(a.to_bytes(2, "little") + bytes([n, 0]) for a, n in index) + body


# Menu: marco de vidrio de MF puntos y siete filas (seis apps y salir), justo encima de la barra
MX, MW, MF, MROW, TILE = 4, 192, 6, 22, 20
MH = 2 * MF + 7 * MROW + 8
MY = 205 - MH
EXIT = "Salir a la calculadora"


def menu_rows():
    return [MY + MF + 2 + MROW * i + (4 if i == 6 else 0) for i in range(7)]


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
    opening.append((MX + MF + 6, menu_rows()[5] + MROW + 1, MW - 2 * MF - 12, 1, c565("#b9d3e0")))
    bx, by, bw, bh = button = (8, 209, 76, 24)  # contorno encendido en el boton Menu
    white = c565("#fff")
    opening += [(bx + 6, by, bw - 12, 1, white), (bx + 6, by + bh - 1, bw - 12, 1, white), (bx, by + 6, 1, bh - 12, white), (bx + bw - 1, by + 6, 1, bh - 12, white)]
    for k, d in ((1, 4), (2, 3), (3, 2), (4, 1)):
        opening += [(bx + (k if left else bw - 1 - k), by + (d if top_ else bh - 1 - d), 1, 1, white) for left in (0, 1) for top_ in (0, 1)]
        opening += [(bx + (0 if left else bw - 1), by + (5 if top_ else bh - 6), 1, 1, white) for left in (0, 1) for top_ in (0, 1)] if k == 1 else []
    return opening, closing + [(*button, 0)]


def menu_tiles():
    """Los siete iconos sobre fila normal y sobre fila elegida, ya en colores de pantalla."""
    s, n = "", 7
    for k, color in enumerate((BODY, LIT)):
        s += '<rect y="%d" width="320" height="%d" fill="%s"/>' % (k * TILE, TILE, color)
        for i in range(n):
            x, y = i * TILE + 10, k * TILE + 10
            if i < 6:
                s += im.orb(escena.ICONS[i][0], x, y, 1.06)
            else:
                s += '<circle cx="%d" cy="%d" r="9.1" fill="#b3240f"/><circle cx="%d" cy="%s" r="7" fill="#ee7a4e" fill-opacity=".55"/>' % (x, y, x, y + 2)
                s += '<ellipse cx="%d" cy="%s" rx="6.3" ry="3.8" fill="url(#gloss)"/>' % (x, y - 4.5)
                s += '<path d="M%s %sa4.6 4.6 0 1 0 5.6 0M%s %sv5" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/>' % (x - 2.8, y - 2.9, x, y - 5.2)
    px = escena.draw(s)
    return b"".join(to565(px[k * TILE + y][i * TILE + x], x, y).to_bytes(2, "big")
                    for k in range(2) for i in range(n) for y in range(TILE) for x in range(TILE))


def bubble(size):
    """Burbuja de 16x16: 0 nada, 1 un cuarto de blanco, 2 mitad, 3 blanco. Deja libre la orilla para moverse sin rastro."""
    c, r, out = 7.5, size / 2, []
    for y in range(16):
        for x in range(16):
            dx, dy = x - c, y - 7
            d = math.hypot(dx, dy)
            v = 0
            if d <= r + .3:
                v = 1 if d > r - 1.3 else 0
                if v and (dx + dy < -r * .75 or dx + dy > r * 1.05):
                    v = 2
                if math.hypot(dx + r * .36, dy + r * .4) < max(.75, r * .22):
                    v = 3
            out.append(v)
    assert not any(out[240:]) and not any(out[i * 16] or out[i * 16 + 15] for i in range(16))
    return out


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
    one += ["SITIOS:"] + ["        dw %d\n        db %d,0" % s for s in SPOTS]
    two = ["MFILAS: db " + ",".join(map(str, menu_rows())), "        align 256\nBURBUJAS:"]
    two += ["        db " + ",".join(map(str, bubble(n))) for n in (13, 9, 11, 7)]
    two += ["VACIA:"] + ["        db " + ",".join("0" * 64)] * 4
    # x de cada carril (entre los iconos), altura inicial y cada cuantos cuadros se mueve
    two += ["CARRILES: db 60,150,0, 186,70,1, 123,30,0, 1,110,1"]
    two += ["VAIVEN: db " + ",".join(str(round(1 + math.sin(i * math.pi / 8))) for i in range(16))]
    return "\n".join(one), "\n".join(two)


def main():
    b64 = lambda b: base64.b64encode(bytes(b)).decode()
    fonts, tam = [], 0
    for weight in (500, 700):  # cada letra en su pagina: tabla de direcciones y dibujos
        index, body, glyphs = b"", b"", letras.pack(letras.font(weight))
        for w, b in glyphs:
            index += (0x8000 + 2 * len(letras.CHARS) + len(body)).to_bytes(2, "little")
            body += bytes([w] + b)
            tam = max(tam, len(b) + 1)
        fonts.append({"anchos": [w for w, _ in glyphs], "pagina": b64(index + body + bytes(80))})
    window = escena.window_layers()
    themes = []
    for name in ("Paisaje", "Noche"):
        pal, pages = theme(name.lower(), window)
        themes.append({"nombre": name, "paleta": pal, "paginas": [b64(p) for p in pages]})
    mask, frame, titles = window
    # Lo que va encima de una foto: iconos, vidrio y barra. "elegidos" trae el icono con su cristal.
    plain, chosen = (escena.layer(escena.scene(s, "foto")) for s in (False, True))
    patches = [[chosen[y0 + j][x0 + i] for i in range(PW)] for x0, y0 in SPOTS for j in range(PH)]
    one, two = tables()
    art = {
        "letras": letras.LETTERS, "signos": letras.CHARS, "fuentes": fonts,
        "pasos": b64(window_steps()), "menu": b64(menu_tiles()), "temas": themes, "tablas": [one, two],
        "opciones": [n for _, n, _, _ in escena.ICONS] + [EXIT], "sitios": SPOTS, "tiras": escena.STRIPS, "lugarMenu": [MX, MY, MW, MH],
        "simbolos": {
            "NFILAS": ROWS, "NPAGS": -(-H // ROWS), "PW": PW, "PH": PH, "TX": escena.TX, "TY": escena.TY, "TW": escena.TW, "TH": escena.TH,
            "FH": letras.FH, "GTAM": tam, "CUADRO": len(letras.LETTERS), "CERO": letras.CHARS.index("0"),
            "MIX": MX + MF + 2, "MIW": MW - 2 * MF - 4, "MTX": MX + MF + 32, "MROW": MROW, "TILE": TILE,
            "C_BODY": c565(BODY), "C_GRIS": c565(GRAY), "C_LIT": c565(LIT), "C_LITB": c565("#6db4dc"), "C_SEG": c565("#d9341c"),
            "C_TABN": c565(TAB), "C_TABS": c565(BLUE), "C_AHORA": c565(NOW), "C_HOY": c565("#f08a24"), "C_MANO": c565("#07477a")},
        "capas": {"fondo": b64(layers8(plain)), "elegidos": b64(layers8(patches)), "marco": b64(layers8(frame)), "titulos": b64(layers8(titles[:120])),
                  "mascara": b64(round(c[0]) for r in mask for c, _ in r)}}
    assert max(len(base64.b64decode(p)) for p in [f["pagina"] for f in fonts] + [art["pasos"], art["menu"]]) <= 16384
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(art, f, ensure_ascii=False, separators=(",", ":"))
    print("arte.json: %d KB" % (os.path.getsize(OUT) // 1024))


if __name__ == "__main__":
    main()
