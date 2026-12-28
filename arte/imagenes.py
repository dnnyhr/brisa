"""Piezas del dibujo: degradados, iconos redondos, colinas y lectura de PNG."""
import math
import struct
import zlib

W, H = 133, 83

DEFS = """<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a6fc9"/><stop offset=".3" stop-color="#38b0ef"/><stop offset=".56" stop-color="#a5e8fa"/><stop offset=".75" stop-color="#f4feff"/></linearGradient>
<radialGradient id="sun" gradientUnits="userSpaceOnUse" cx="80" cy="-6" r="75"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".4" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="ray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="puff"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".55" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="h1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dcf79a"/><stop offset=".3" stop-color="#a3e048"/><stop offset="1" stop-color="#4fae24"/></linearGradient>
<linearGradient id="h2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c3f26a"/><stop offset=".35" stop-color="#6cc728"/><stop offset="1" stop-color="#25821a"/></linearGradient>
<radialGradient id="bub"><stop offset="0" stop-color="#fff" stop-opacity=".04"/><stop offset=".65" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity=".65"/></radialGradient>
<radialGradient id="shadow"><stop offset="0" stop-color="#002d55" stop-opacity=".45"/><stop offset="1" stop-color="#002d55" stop-opacity="0"/></radialGradient>
<linearGradient id="gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity=".02"/></linearGradient>
<linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity=".05"/></linearGradient>
<linearGradient id="bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fe6ff"/><stop offset=".14" stop-color="#2b9fd8"/><stop offset=".48" stop-color="#0f70b0"/><stop offset=".54" stop-color="#075084"/><stop offset="1" stop-color="#0f8ec2"/></linearGradient>
<linearGradient id="btn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d3ff86"/><stop offset=".5" stop-color="#4ba516"/><stop offset="1" stop-color="#358a0c"/></linearGradient>
%s</defs>"""

COLORS = {"chat": ("#8ff0ff", "#17a0e6", "#0a5fae"), "hoy": ("#fffbc0", "#ffd21f", "#c78f00"),
          "horario": ("#ffe0a0", "#ff9a2e", "#c9540a"), "formula": ("#c0ccff", "#5570ee", "#24309c"),
          "tareas": ("#e2ffa0", "#6fcf28", "#2c8010"), "notas": ("#c0ccff", "#5570ee", "#24309c"),
          "pendientes": ("#ffc6d2", "#ee5576", "#a31f41"), "archivos": ("#b8fff0", "#21bfae", "#0b6f68"), "ajustes": ("#ffffff", "#b3c6d1", "#667f8f")}


def orb_defs():
    return "".join(
        '<radialGradient id="o_%s" cx=".5" cy=".9" r=".95" fx=".5" fy=".9"><stop offset="0" stop-color="%s"/>'
        '<stop offset=".5" stop-color="%s"/><stop offset="1" stop-color="%s"/></radialGradient>' % (k, *c)
        for k, c in COLORS.items())


def glyph(kind):
    w = 'fill="#fff"'
    if kind == "chat":
        return ('<rect x="-4.5" y="-3.5" width="9" height="6.5" rx="2" %s/><path d="M-3 2v3.5L.5 2.5z" %s/>' % (w, w)
                + "".join('<circle cx="%s" cy="-.2" r=".75" fill="#0a5fae"/>' % x for x in (-2.3, 0, 2.3)))
    if kind == "horario":
        return ('<rect x="-4.5" y="-4" width="9" height="8.5" rx="1.2" %s/><rect x="-4.5" y="-2.5" width="9" height="1.6" fill="#c9540a"/>' % w
                + "".join('<rect x="%s" y="%s" width="1.3" height="1.1" fill="#c9540a"/>' % p
                          for p in ((-3, .5), (-.6, .5), (1.8, .5), (-3, 2.5), (-.6, 2.5))))
    if kind == "hoy":
        rays = "".join('<path d="M0-5.6V-4.2" transform="translate(0 .4) rotate(%d)" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/>' % a
                       for a in range(0, 360, 45))
        return rays + '<circle cy=".4" r="2.9" %s/>' % w
    if kind == "formula":
        return ('<path d="M4-3.4H-3.2L.6.4-3.2 4.2H4" fill="none" stroke="#fff" stroke-width="1.8" '
                'stroke-linecap="round" stroke-linejoin="round"/>')
    if kind == "notas":
        return ('<path d="M-3.6-4.700H1.600L3.800-2.500V4.700H-3.600Z" %s/><path d="M1.600-4.700V-2.500H3.800Z" fill="#aebcff"/>' % w
                + "".join('<path d="M-2.200 %sH%s" stroke="#24309c" stroke-width="1"/>' % p for p in ((-1.4, 2.4), (.8, 2.4), (3, .8))))
    if kind == "pendientes":
        return '<path d="M-3-4.800V5" stroke="#fff" stroke-width="1.500" stroke-linecap="round"/><path d="M-2.600-4.500C-.5-5.600 1 -3.400 4.600-4.400L3.200-1.700 4.600 1C1 2-.5-.2-2.600.9Z" %s/>' % w
    if kind == "archivos":
        return '<path d="M-4.800-3.600H-.900L.300-2.300H4.800V3.900H-4.800Z" %s/><path d="M-4.800-1H4.800" stroke="#0b6f68" stroke-width=".8" stroke-opacity=".7"/>' % w
    if kind == "tareas":
        return ('<path d="M-4.3.6-1.2 3.7 4.6-2.9" fill="none" stroke="#fff" stroke-width="2.2" '
                'stroke-linecap="round" stroke-linejoin="round"/>')
    teeth = "".join('<path d="M0-5V-3.4" transform="translate(0 .4) rotate(%d)" stroke="#4a6373" stroke-width="1.7" stroke-linecap="round"/>' % a
                    for a in range(0, 360, 45))
    return teeth + '<circle cy=".4" r="3.7" fill="#4a6373"/><circle cy=".4" r="1.6" %s/>' % w


def orb(kind, x, y, s=1.0):
    return ('<g transform="translate(%s %s) scale(%s)"><circle r="8.6" fill="url(#o_%s)"/>'
            '<ellipse cy="-4.3" rx="6" ry="3.6" fill="url(#gloss)"/>%s</g>' % (x, y, s, kind, glyph(kind)))


def hill(base, amp, freq, phase, fill):
    pts = " ".join("%.1f,%.2f" % (x, base + amp * math.sin(x * freq + phase)) for x in range(0, W + 1))
    return '<polygon points="0,%d %s %d,%d" fill="url(#%s)"/>' % (H, pts, W, H, fill)


def read_png(path):
    d = open(path, "rb").read()
    i, idat, pal = 8, b"", None
    while i < len(d):
        n, t = struct.unpack(">I4s", d[i:i + 8])
        c = d[i + 8:i + 8 + n]
        if t == b"IHDR":
            w, h, depth, ctype = struct.unpack(">2I2B", c[:10])
        elif t == b"IDAT":
            idat += c
        i += 12 + n
    assert depth in (8, 16) and ctype in (2, 6), (depth, ctype)
    ch = 3 if ctype == 2 else 4
    bpp, raw = ch * depth // 8, zlib.decompress(idat)
    stride, prev, rows = w * bpp, bytearray(w * bpp), []
    for y in range(h):
        f = raw[y * (stride + 1)]
        line = bytearray(raw[y * (stride + 1) + 1:(y + 1) * (stride + 1)])
        for x in range(stride):
            a = line[x - bpp] if x >= bpp else 0
            b, c = prev[x], prev[x - bpp] if x >= bpp else 0
            if f == 1:
                line[x] = line[x] + a & 255
            elif f == 2:
                line[x] = line[x] + b & 255
            elif f == 3:
                line[x] = line[x] + (a + b) // 2 & 255
            elif f == 4:
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[x] = line[x] + (a if pa <= pb and pa <= pc else b if pb <= pc else c) & 255
        rows.append(line)
        prev = line
    step = depth // 8
    return w, h, lambda x, y: [rows[y][x * bpp + k * step] for k in range(3)]

BAYER = ((0, 8, 2, 10), (12, 4, 14, 6), (3, 11, 1, 9), (15, 7, 13, 5))
