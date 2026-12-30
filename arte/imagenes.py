"""Piezas del dibujo: degradados, colinas y lectura de PNG."""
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
