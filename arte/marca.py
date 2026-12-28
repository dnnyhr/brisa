"""Dibuja la identidad de Brisa: gota, nombre, icono de la app y portada. Deja los SVG en web/marca y los PNG derivados.

    python3 arte/marca.py        (usa sips e iconutil, que vienen con macOS)
"""
import math
import os
import random
import shutil
import subprocess
import tempfile

import imagenes as im

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "web", "marca")
DROP = "M50 5C57 23 85 43 85 66A35 35 0 0 1 15 66C15 43 43 23 50 5Z"
DEFS = """<linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0046c0"/><stop offset=".3" stop-color="#0a86ea"/><stop offset=".55" stop-color="#27cdfb"/><stop offset=".74" stop-color="#c9fbff"/></linearGradient>
<linearGradient id="lomaA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3ff8a"/><stop offset=".45" stop-color="#8fe02c"/><stop offset="1" stop-color="#3fa514"/></linearGradient>
<linearGradient id="lomaB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a5ee35"/><stop offset=".5" stop-color="#3fae17"/><stop offset="1" stop-color="#0a5c18"/></linearGradient>
<linearGradient id="brillo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fe0ff" stop-opacity=".95"/><stop offset=".45" stop-color="#c4f3ff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity=".3"/></linearGradient>
<radialGradient id="luz" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#f6ffd0" stop-opacity=".95"/><stop offset=".45" stop-color="#c8ff7a" stop-opacity=".45"/><stop offset="1" stop-color="#c8ff7a" stop-opacity="0"/></radialGradient>
<radialGradient id="sol" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff"/><stop offset=".16" stop-color="#fff"/><stop offset=".3" stop-color="#e9fdff" stop-opacity=".75"/><stop offset="1" stop-color="#9ff0ff" stop-opacity="0"/></radialGradient>
<radialGradient id="borde" gradientUnits="userSpaceOnUse" cx="50" cy="62" r="42"><stop offset=".62" stop-color="#003a9c" stop-opacity="0"/><stop offset="1" stop-color="#002c80" stop-opacity=".75"/></radialGradient>
<radialGradient id="burbuja" cx=".5" cy=".5" r=".5"><stop offset=".55" stop-color="#fff" stop-opacity=".04"/><stop offset=".9" stop-color="#fff" stop-opacity=".3"/><stop offset="1" stop-color="#fff" stop-opacity=".85"/></radialGradient>
<radialGradient id="sombra"><stop offset="0" stop-color="#023a6e" stop-opacity=".55"/><stop offset="1" stop-color="#023a6e" stop-opacity="0"/></radialGradient>
<linearGradient id="gel" gradientUnits="userSpaceOnUse" x1="0" y1="6" x2="0" y2="78"><stop offset="0" stop-color="#39b6ff"/><stop offset=".5" stop-color="#0a78dc"/><stop offset=".58" stop-color="#0656b4"/><stop offset="1" stop-color="#12b4f4"/></linearGradient>
<linearGradient id="gelClaro" gradientUnits="userSpaceOnUse" x1="0" y1="6" x2="0" y2="78"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#f2fcff"/><stop offset="1" stop-color="#a9e9ff"/></linearGradient>
<linearGradient id="gelBrillo" gradientUnits="userSpaceOnUse" x1="0" y1="6" x2="0" y2="56"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity=".25"/></linearGradient>
<clipPath id="arriba"><path d="M-10-10H240V50C170 58 70 44-10 54Z"/></clipPath>
<clipPath id="gota"><path d="%s"/></clipPath>""" % DROP


def bubble(x, y, r):
    """Pompa: borde nitido, casi transparente por dentro y dos reflejos opuestos."""
    return ('<g transform="translate(%s %s) scale(%s)"><circle r="10" fill="url(#burbuja)"/><circle r="9.700" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width=".5"/>'
            '<path d="M-7-2.500A7.500 7.500 0 0 1-1.500-7.300C-2-5-4.500-2.500-7-2.500Z" fill="#fff" fill-opacity=".95"/><path d="M6.800 3A7.400 7.400 0 0 1 2.500 7C3 5.500 5 3.500 6.800 3Z" fill="#fff" fill-opacity=".7"/></g>' % (x, y, r / 10))


def flare(x, y, r, rays=True):
    """Destello del sol con rayos finos y anillos."""
    out = '<circle cx="%s" cy="%s" r="%s" fill="url(#sol)"/>' % (x, y, r)
    if rays:
        for k in range(16):
            a, n = math.pi * k / 8 + .2, r * (.95, .5, .72, .42)[k % 4]
            out += '<path d="M%.2f %.2fL%.2f %.2fL%.2f %.2fZ" fill="#fff" fill-opacity=".42"/>' % (x + r * .055 * math.cos(a + 1.57), y + r * .055 * math.sin(a + 1.57), x + n * math.cos(a), y + n * math.sin(a), x + r * .055 * math.cos(a - 1.57), y + r * .055 * math.sin(a - 1.57))
    return out


def grass(x0, x1, line, size, seed, colors):
    """Hierba: hojas curvas sobre una loma. line(x) da la altura del suelo."""
    rnd, out, x = random.Random(seed), "", x0
    while x < x1:
        y, h, lean, w = line(x), size * rnd.uniform(.5, 1.15), size * rnd.uniform(-.45, .55), size * .085
        out += '<path d="M%.2f %.2fQ%.2f %.2f %.2f %.2fQ%.2f %.2f %.2f %.2fZ" fill="%s"/>' % (x - w, y + size * .3, x - w + lean * .2, y - h * .5, x + lean, y - h, x + w * 1.8 + lean * .2, y - h * .4, x + w, y + size * .3, rnd.choice(colors))
        x += size * rnd.uniform(.1, .24)
    return out


def drop():
    """La gota: un pedazo del paisaje de Brisa visto a traves del agua."""
    ground = lambda x: 79 + 4 * math.sin(x / 13)
    return ('<g clip-path="url(#gota)"><rect width="100" height="105" fill="url(#cielo)"/>'
            '<path d="M10 52C30 40 48 60 90 38V46C52 68 34 50 10 62Z" fill="#fff" fill-opacity=".28"/><path d="M10 60C34 52 54 66 90 50V54C56 72 34 60 10 67Z" fill="#b6ffda" fill-opacity=".35"/>'
            + flare(66, 47, 19) +
            '<path d="M10 74C28 60 46 62 62 70S84 76 92 70V105H10Z" fill="url(#lomaA)"/>'
            + grass(12, 90, ground, 9, 4, ("#c9f95a", "#8fe02c", "#5fc41d", "#3fa514")) +
            '<path d="M8 82C30 88 44 76 62 78S84 86 94 80V105H8Z" fill="url(#lomaB)"/>'
            '<ellipse cx="50" cy="101" rx="30" ry="17" fill="url(#luz)"/><path d="%s" fill="url(#borde)"/></g>'
            # Reflejo grande de borde neto arriba, y el fino de la luz que sale por abajo
            '<path d="M49.500 12C43 27 20 45 19 65C27 57 44 52 58 53.500C54 41 53 25 49.500 12Z" fill="url(#brillo)" fill-opacity=".72"/>'
            '<path d="M24 78A30 30 0 0 0 62 94A34 34 0 0 1 24 78Z" fill="#fff" fill-opacity=".55"/><path d="M79 55C83.500 70 78 83 69 89.500C75.500 80.500 79.500 69 79 55Z" fill="#fff" fill-opacity=".6"/>'
            '%s%s<path d="%s" fill="none" stroke="#00409a" stroke-opacity=".8" stroke-width="1.300"/>' % (DROP, bubble(37, 70, 5), bubble(47, 63, 2.6), DROP))


LETTERS = ('<path d="M12 12V72M12 52a20 20 0 1 1 0 .1"/><path d="M71 72V33M71 53c0-13 8-20 19-20"/><path d="M108 34V72"/>'
           '<path d="M154 39c-4-4-9-6-14-6-8 0-13 4-13 10 0 13 28 6 28 19 0 6-6 10-14 10-6 0-12-2-16-7"/><path d="M210 33V72M210 52a20 20 0 1 1 0-.1"/>')


def word(light=False):
    """El nombre, trazado a mano y hecho de gel; la gota es el punto de la i."""
    group = '<g fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round" stroke-linejoin="round"%s>' + LETTERS + '</g>'
    out = group % (("#8fe6ff", 15, ' stroke-opacity=".22"') if light else ("#0a4fa6", 12, ""))
    out += group % ("url(#gelClaro)" if light else "url(#gel)", 10.5, "")
    if not light:
        out += '<g clip-path="url(#arriba)" transform="translate(-.8 -1)">%s</g>' % (group % ("url(#gelBrillo)", 4.6, ' stroke-opacity=".8"'))
    return out + '<g transform="translate(94.500 -6.200) scale(.27)">%s</g>' % drop()


def svg(w, h, body, box=None):
    return '<svg xmlns="http://www.w3.org/2000/svg" width="%s" height="%s" viewBox="%s"><defs>%s</defs>%s</svg>' % (w, h, box or "0 0 %s %s" % (w, h), DEFS, body)


AURORA = """<linearGradient id="noche" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#0048b8"/><stop offset=".4" stop-color="#079be8"/><stop offset=".7" stop-color="#3fe0ee"/><stop offset="1" stop-color="#b9f7c4"/></linearGradient>
<linearGradient id="cintaA" x1="0" y1="0" x2="1" y2=".3"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#d9fff4" stop-opacity=".62"/><stop offset="1" stop-color="#7dffb0" stop-opacity=".05"/></linearGradient>
<linearGradient id="cintaB" x1="0" y1=".4" x2="1" y2="0"><stop offset="0" stop-color="#7dffb8" stop-opacity=".08"/><stop offset=".55" stop-color="#b6ff8a" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>"""


def icon():
    """Icono de la app en la cuadricula de macOS: 824 de lado dentro de 1024."""
    shape = '<rect x="100" y="100" width="824" height="824" rx="186"/>'
    ground = lambda x: 812 + 26 * math.sin(x / 170)
    return svg(1024, 1024, '<defs><clipPath id="marco">%s</clipPath>%s<linearGradient id="tapa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8be6ff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity=".1"/></linearGradient></defs>'
               '<g clip-path="url(#marco)"><rect x="100" y="100" width="824" height="824" fill="url(#noche)"/>'
               '<path d="M60 560C260 380 470 620 960 250V390C560 700 300 480 60 690Z" fill="url(#cintaA)"/><path d="M60 700C330 520 560 740 960 430V520C600 800 330 610 60 790Z" fill="url(#cintaB)"/>%s'
               '<path d="M80 820C280 740 470 850 640 806S860 770 950 800V940H80Z" fill="url(#lomaB)"/>%s'
               '<path d="M100 100H924V400C700 330 340 340 100 470Z" fill="url(#tapa)"/></g>'
               '<ellipse cx="512" cy="868" rx="230" ry="36" fill="url(#sombra)"/><g transform="translate(167 118) scale(6.900 7.100)">%s</g>%s'
               '<rect x="104" y="104" width="816" height="816" rx="182" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="7"/>'
               % (shape, AURORA, flare(800, 230, 190), grass(90, 930, ground, 74, 9, ("#c9f95a", "#8fe02c", "#4fb81a", "#2c8f16")), drop(), bubble(236, 330, 52) + bubble(300, 222, 24) + bubble(806, 560, 40) + bubble(214, 640, 30)))


def landscape():
    """Fondo dibujado para el editor: colinas verdes, cielo profundo y nubes. Dibujo propio, hecho de curvas y degradados."""
    rnd = random.Random(12)
    far = lambda x: 640 - 34 * math.sin(x / 300 + .4) - 12 * math.sin(x / 97)
    back = lambda x: 742 - 118 * math.exp(-((x - 1180) / 430) ** 2) + 26 * math.sin(x / 330 + 1)
    front = lambda x: 868 - 150 * math.exp(-((x - 260) / 520) ** 2) + 22 * math.sin(x / 260 + 2)

    def hill(line, fill, extra=""):
        return '<path d="M0 1000%sV1000Z" fill="%s"%s/>' % ("".join("L%d %.1f" % (x, line(x)) for x in range(0, 1601, 16)), fill, extra)

    def cloud(x, y, w, h, n):
        """Nube suave: muchas bolitas difusas, mas densas al centro, con la panza en sombra."""
        out = ""
        for shade in (True, False):
            for _ in range(n):
                t = rnd.gauss(0, .38)
                r = w * rnd.uniform(.09, .2) * max(.35, 1 - abs(t))
                out += '<ellipse cx="%.0f" cy="%.0f" rx="%.0f" ry="%.0f" fill="url(#%s)"/>' % (x + t * w, y + rnd.gauss(0, .3) * h * (1 - min(.8, abs(t))) + (h * .3 if shade else -h * .1), r * 1.5, r * .8, "bruma" if shade else "algodon")
        return out

    def slopes(line, count, tint):
        """Ondas de luz y sombra que siguen la ladera."""
        out = ""
        for _ in range(count):
            x = rnd.uniform(-50, 1650)
            out += '<ellipse cx="%.0f" cy="%.0f" rx="%.0f" ry="%.0f" fill="url(#%s)" transform="rotate(%.0f %.0f %.0f)"/>' % (x, line(x) + rnd.uniform(35, 190), rnd.uniform(130, 330), rnd.uniform(14, 44), rnd.choice(tint), rnd.uniform(-9, 9), x, line(x) + 90)
        return out

    clips = "".join('<clipPath id="%s"><path d="M0 1000%sV1000Z"/></clipPath>' % (n, "".join("L%d %.1f" % (x, f(x)) for x in range(0, 1601, 16))) for n, f in (("ladera", back), ("cerca", front)))
    soft = '<radialGradient id="%s"><stop offset="0" stop-color="%s" stop-opacity="%s"/><stop offset="1" stop-color="%s" stop-opacity="0"/></radialGradient>'
    line = lambda n, *c: '<linearGradient id="%s" x1="0" y1="0" x2="0" y2="1">%s</linearGradient>' % (n, "".join('<stop offset="%s" stop-color="%s"/>' % x for x in c))
    defs = (DEFS + clips + line("alto", (0, "#0b4fc4"), (.3, "#2a7fe6"), (.52, "#6db8f7"), (.68, "#cfeeff")) + line("lejos", (0, "#7fb6cf"), (.5, "#6aa98c")) + line("media", (0, "#b8e24a"), (.35, "#7cc42a"), (1, "#3f9416"))
            + line("frente", (0, "#a4dc3a"), (.35, "#5fb31f"), (1, "#1f6d12")) + soft % ("algodon", "#fff", .8, "#fff") + soft % ("bruma", "#b9dcf5", .5, "#b9dcf5") + soft % ("claro", "#e6ff8c", .5, "#e6ff8c") + soft % ("oscuro", "#1d6b12", .42, "#1d6b12"))
    sky = cloud(330, 300, 330, 90, 95) + cloud(1210, 210, 380, 80, 105) + cloud(800, 480, 260, 40, 55) + cloud(1480, 470, 240, 44, 50) + cloud(80, 520, 220, 40, 42)
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice"><defs>%s</defs><rect width="1600" height="1000" fill="url(#alto)"/>%s%s%s<g clip-path="url(#ladera)">%s</g>%s<g clip-path="url(#cerca)">%s</g>%s%s</svg>'
            % (defs, sky, hill(far, "url(#lejos)"), hill(back, "url(#media)"), slopes(back, 34, ("claro", "claro", "oscuro")), hill(front, "url(#frente)"), slopes(front, 40, ("claro", "oscuro", "oscuro")),
               grass(0, 1600, lambda x: 1004 + 6 * math.sin(x / 60), 62, 7, ("#a5ee35", "#7ad425", "#4fb81a", "#2c8f16", "#15701a")), "".join(bubble(*b) for b in ((585, 150, 30), (1500, 330, 44), (1392, 560, 20), (930, 330, 15), (70, 700, 24)))))


# Los mismos iconos redondos de la calculadora, y dos nuevos para el editor
EXTRA = {"examenes": (("#ffd0d6", "#e8536c", "#9c1f3a"),
                      '<rect x="-3.8" y="-5" width="7.6" height="10" rx="1.2" fill="#fff"/><path d="M-1.900-2.400H1.900M-1.900-.2H1.900M-1.900 2H.4" stroke="#b52a47" stroke-width="1.100" stroke-linecap="round"/>'),
         "fondos": (("#c4fff2", "#22b3a0", "#0a6b64"),
                    '<rect x="-5" y="-4" width="10" height="8.200" rx="1.300" fill="#fff"/><circle cx="-2.200" cy="-1.500" r="1.100" fill="#f0a51c"/><path d="M-4 3.200L-.8-.2 1 1.600 2.400.2 4 2V2.500a.7.7 0 0 1-.7.7Z" fill="#0a7a70"/>')}


def orbs():
    out = {}
    for kind in ("horario", "tareas", "formula", "ajustes", "hoy", "chat"):
        out[kind] = '<defs>%s</defs>' % im.orb_defs() + im.DEFS % "" + im.orb(kind, 10, 10, 1.1)
    for kind, (c, mark) in EXTRA.items():
        out[kind] = (im.DEFS % "" + '<defs><radialGradient id="o" cx=".5" cy=".9" r=".95"><stop offset="0" stop-color="%s"/><stop offset=".5" stop-color="%s"/><stop offset="1" stop-color="%s"/></radialGradient></defs>' % c
                     + '<g transform="translate(10 10) scale(1.1)"><circle r="8.6" fill="url(#o)"/><ellipse cy="-4.3" rx="6" ry="3.6" fill="url(#gloss)"/>%s</g>' % mark)
    return {"orbe-" + k: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" width="40" height="40">%s</svg>' % v for k, v in out.items()}


def png(source, target, w, h):
    subprocess.run(["sips", "-s", "format", "png", "-z", str(h), str(w), source, "--out", target], check=True, capture_output=True)


def main():
    os.makedirs(OUT, exist_ok=True)
    pieces = {"gota": svg(100, 105, drop()), "nombre": svg(224, 90, word(), "0 -9 224 90"),
              "logo": svg(340, 105, drop() + '<g transform="translate(108 18)">%s</g>' % word()),
              "logo-claro": svg(340, 105, drop() + '<g transform="translate(108 18)">%s</g>' % word(True)), "icono": icon(), "paisaje": landscape(), **orbs()}
    for name, body in pieces.items():
        with open(os.path.join(OUT, name + ".svg"), "w", encoding="utf-8") as f:
            f.write(body + "\n")
    big = os.path.join(OUT, "icono.svg")
    for n in (192, 512):
        png(big, os.path.join(OUT, "icono-%d.png" % n), n, n)
    with tempfile.TemporaryDirectory() as t:
        folder = os.path.join(t, "Brisa.iconset")
        os.mkdir(folder)
        for n in (16, 32, 128, 256, 512):
            png(big, os.path.join(folder, "icon_%dx%d.png" % (n, n)), n, n)
            png(big, os.path.join(folder, "icon_%dx%d@2x.png" % (n, n)), 2 * n, 2 * n)
        subprocess.run(["iconutil", "-c", "icns", folder, "-o", os.path.join(t, "Brisa.icns")], check=True)
        shutil.copyfile(os.path.join(t, "Brisa.icns"), os.path.join(HERE, "..", "mac", "Brisa.icns"))


if __name__ == "__main__":
    main()
