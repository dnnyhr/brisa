"""Los widgets de adorno: la planta, la lámpara de lava, el CD y el vinil, sueltos sobre el fondo. Lo azul de cada uno sigue el color que se elija para las ventanas (web/nucleo/tonos.js)."""
import colorsys
import math

import cv2
import numpy as np

LAVA = {"w": 52, "h": 88, "cuadros": 7, "parte": (13, 20, 26, 45)}  # parte: el pedazo que se mueve (x, y, ancho, alto)
DISCO = {"w": 72, "h": 72, "cuadros": 5, "parte": (22, 22, 28, 28)}
VINIL = dict(DISCO)


def grad(n, pares, **k):
    d = {"x1": 0, "y1": 0, "x2": 0, "y2": 1, **k}
    return '<linearGradient id="%s" %s>%s</linearGradient>' % (n, " ".join('%s="%s"' % v for v in d.items()), paradas(pares))


def radial(n, pares, **k):
    d = {"cx": .5, "cy": .5, "r": .5, **k}
    return '<radialGradient id="%s" %s>%s</radialGradient>' % (n, " ".join('%s="%s"' % v for v in d.items()), paradas(pares))


def paradas(pares):
    return "".join('<stop offset="%s" stop-color="%s" stop-opacity="%s"/>' % (p[0], p[1], p[2] if len(p) > 2 else 1) for p in pares)


DEFS = "".join((
    radial("a_piso", ((0, "#001b33", .5), (.55, "#001b33", .22), (1, "#001b33", 0))),
    grad("a_hoja", ((0, "#e3ff8f"), (.45, "#7fd02e"), (1, "#1f7d16"))), grad("a_hojb", ((0, "#b5ec52"), (.5, "#45a61e"), (1, "#0f5c14"))), grad("a_hojc", ((0, "#6cc22c"), (1, "#0a4a14"))),
    grad("a_mac", ((0, "#0a5c9a"), (.16, "#58bdf0"), (.34, "#c8f1ff"), (.5, "#3ba6e2"), (.82, "#0b66ac"), (1, "#3596d4")), x2=1, y2=0), grad("a_bor", ((0, "#dff7ff"), (.5, "#63c1ee"), (1, "#0f6db2"))),
    grad("a_cro", ((0, "#5d6973"), (.16, "#e9eff3"), (.3, "#ffffff"), (.52, "#98a4af"), (.78, "#4e5963"), (1, "#b9c4cd")), x2=1, y2=0),
    grad("a_liq", ((0, "#e2f8ff"), (.5, "#8fdcfa"), (1, "#3aa5e4"))), grad("a_lad", ((0, "#03406f", .55), (.2, "#03406f", 0), (.8, "#03406f", 0), (1, "#03406f", .6)), x2=1, y2=0),
    grad("a_gota", ((0, "#3c9df0"), (.5, "#0c5fc4"), (1, "#053a8a"))), grad("a_luz", ((0, "#ffffff", .9), (1, "#ffffff", .08))),
    radial("a_cen", ((0, "#ffffff", .85), (1, "#ffffff", 0))),
    grad("a_cd", ((0, "#fbfdff"), (.5, "#c3ced8"), (1, "#eef3f7")), x2=1), grad("a_sol", ((0, "#8fe3ff"), (.5, "#1d8ad6"), (1, "#0a4f9a")))))


def hoja(x, y, largo, ancho, giro, dobla, color):
    """Una hoja en arco desde x, y: giro es hacia dónde sale (0 es arriba) y dobla, cuánto se vence la punta"""
    c = 'M0 0C%s %s %s %s %s %sC%s %s %s %s 0 0Z' % (-ancho, -largo * .35, -ancho + dobla * .45, -largo * .8, dobla, -largo, ancho + dobla * .6, -largo * .7, ancho, -largo * .3)
    n = 'M0 0C0 %s %s %s %s %s' % (-largo * .4, dobla * .3, -largo * .75, dobla * .94, -largo * .95)
    b = 'M%s %sC%s %s %s %s %s %s' % (-ancho * .5, -largo * .3, -ancho * .6, -largo * .55, -ancho * .5 + dobla * .4, -largo * .78, dobla * .85, -largo * .93)
    return ('<g transform="translate(%s %s) rotate(%s)"><path d="%s" fill="url(#%s)" stroke="#0b4d12" stroke-opacity=".55" stroke-width=".5"/><path d="%s" fill="none" stroke="#f2ffc4" stroke-opacity=".8" stroke-width=".7"/>'
            '<path d="%s" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.1" stroke-linecap="round"/></g>' % (x, y, giro, c, color, n, b))


def planta(x, y):
    s = '<ellipse cx="26" cy="83" rx="22" ry="4.500" fill="url(#a_piso)"/>'
    for v in ((26, 58, 36, 6.2, -61, -7, "a_hojc"), (26, 58, 36, 6.2, 61, 7, "a_hojc"), (26, 58, 47, 7, -36, -7, "a_hojb"), (26, 58, 46, 7, 38, 8, "a_hojb"), (26, 58, 54, 7, -13, -5, "a_hojb"), (26, 58, 52, 7, 16, 6, "a_hojb"),
              (25, 59, 33, 6.5, -50, -6, "a_hoja"), (27, 59, 34, 6.5, 50, 7, "a_hoja"), (26, 60, 42, 7.5, -24, -5, "a_hoja"), (26, 60, 41, 7.5, 26, 6, "a_hoja"), (26, 60, 46, 7.5, 1, 3, "a_hoja")):
        s += hoja(*v)
    s += '<path d="M12.500 60h27l-3.300 21.500q-.4 2.500-3 2.500h-14.400q-2.600 0-3-2.500z" fill="url(#a_mac)"/><path d="M12.500 60h27l-.6 4h-25.800z" fill="#02345c" fill-opacity=".35"/>'
    s += '<rect x="10.500" y="55.500" width="31" height="7" rx="3" fill="url(#a_bor)" stroke="#0a5590" stroke-opacity=".7" stroke-width=".6"/><rect x="13" y="56.300" width="26" height="2.200" rx="1.100" fill="#fff" fill-opacity=".75"/>'
    s += '<path d="M17 66l1.700 12.500" stroke="#fff" stroke-opacity=".75" stroke-width="1.800" stroke-linecap="round"/>'
    s += "".join('<circle cx="%s" cy="%s" r="%s" fill="#dff8ff" fill-opacity=".9" stroke="#1a7a3a" stroke-opacity=".5" stroke-width=".4"/><circle cx="%s" cy="%s" r=".5" fill="#fff"/>' % (a, b, r, a - .4, b - .5) for a, b, r in ((17, 32, 1.5), (34, 29, 1.3), (27, 22, 1.2), (38, 44, 1.3)))
    return '<g transform="translate(%s %s)">%s</g>' % (x + 12, y, s)  # las hojas salen 12 puntos a cada lado de la maceta


def gotas(t):
    """Las bolas de cera en el momento t (0 a 1): al terminar, cada una está donde empezó la siguiente. Devuelve su contorno"""
    k, alto, ancho = 8, 62, 36; yy, xx = np.mgrid[0:alto * k, 0:ancho * k] / k; suma = np.zeros_like(xx)
    for i in range(3):
        f = (i + t) / 3; y = 55 - 52 * f; r = 2.9 + 2.3 * math.sin(math.pi * f); x = 18 + 3.4 * math.sin(f * 2 * math.pi * 1.5 + .6)
        suma += r * r / ((xx - x) ** 2 + ((yy - y) * .88) ** 2 + .01)
    suma += 22 / (((xx - 18) * .5) ** 2 + (yy - 57) ** 2 + .01) + 4 / (((xx - 18) * .7) ** 2 + (yy + 1.5) ** 2 + .01)
    salen = []
    for c in cv2.findContours((suma > 1).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]:
        if len(c) > 12: salen.append("M" + "L".join("%.2f %.2f" % (p[0][0] / k, p[0][1] / k) for p in c[::3]) + "Z")
    return " ".join(salen)


def lava(x, y, paso):
    d, n = gotas(paso / LAVA["cuadros"]), "a_v%d" % paso
    vaso = "M18.500 13h15l6 50q.3 3-2.500 3h-22q-2.800 0-2.500-3z"
    s = '<ellipse cx="26" cy="84" rx="21" ry="3.800" fill="url(#a_piso)"/><clipPath id="%s"><path d="%s"/></clipPath>' % (n, vaso)
    s += '<path d="%s" fill="url(#a_liq)"/><g clip-path="url(#%s)"><circle cx="26" cy="62" r="24" fill="url(#a_cen)"/><g transform="translate(8 9)"><path d="%s" fill="url(#a_gota)"/><path d="%s" transform="translate(-.7 -.9)" fill="none" stroke="#bfe6ff" stroke-opacity=".75" stroke-width=".8"/></g>' % (vaso, n, d, d)
    s += '<rect x="11" y="12" width="30" height="56" fill="url(#a_lad)"/><path d="M20.800 16l-3.400 44" stroke="#fff" stroke-opacity=".5" stroke-width="1.700" stroke-linecap="round"/><path d="M33.500 20l2.800 34" stroke="#fff" stroke-opacity=".45" stroke-width="1.100" stroke-linecap="round"/></g>'
    s += '<path d="M20.500 3.500q5.500-2.500 11 0l2.300 10.500h-15.600z" fill="url(#a_cro)" stroke="#38434d" stroke-opacity=".6" stroke-width=".5"/><path d="M18.200 14h15.600" stroke="#2a343d" stroke-opacity=".6" stroke-width=".8"/>'
    s += '<path d="M12.500 65h27l-5.500 9.500 6.500 9.500q-14.500 3.500-29 0l6.500-9.500z" fill="url(#a_cro)" stroke="#38434d" stroke-opacity=".6" stroke-width=".5"/><path d="M18 74.500h16" stroke="#2a343d" stroke-opacity=".45" stroke-width=".8"/><path d="M12.800 65.800h26.400" stroke="#fff" stroke-opacity=".8" stroke-width=".8"/>'
    return '<g transform="translate(%s %s)">%s</g>' % (x, y, s)


def abanico(a, abre, color, o, r=32.4):
    """La luz que refleja: un gajo y el de enfrente. No gira, porque la lámpara del cuarto tampoco"""
    s = ""
    for v in (a, a + 180):
        p = [(36 + r * math.cos(math.radians(v + d)), 36 + r * math.sin(math.radians(v + d))) for d in (-abre, abre)]
        s += '<path d="M36 36L%.2f %.2fA%s %s 0 0 1 %.2f %.2fZ" fill="%s" fill-opacity="%s"/>' % (*p[0], r, r, *p[1], color, o)
    return s


def aro(r, color, o, w=.7):
    return '<circle cx="36" cy="36" r="%s" fill="none" stroke="%s" stroke-opacity="%s" stroke-width="%s"/>' % (r, color, o, w)


def disco(x, y, paso):
    """Un CD por el lado que se lee. Lo que gira es lo de en medio: el código grabado junto al centro"""
    g, n = 180 * paso / DISCO["cuadros"], "a_cdm%d" % paso
    s = '<ellipse cx="37" cy="38.500" rx="34" ry="33.500" fill="url(#a_piso)"/><mask id="%s"><rect width="72" height="72" fill="#fff"/><circle cx="36" cy="36" r="4.300" fill="#000"/></mask><g mask="url(#%s)"><circle cx="36" cy="36" r="33" fill="url(#a_cd)" stroke="#76848f" stroke-width=".8"/>' % (n, n)
    for i in range(28):  # los colores van seguidos, no en rayas
        t = i / 27; c = tuple(int(255 * v) for v in colorsys.hls_to_rgb((.95 + t * .83) % 1, .66, .95)); s += abanico(-74 + 62 * t, 1.5, "#%02x%02x%02x" % c, round(.62 * math.sin(math.pi * (t * .86 + .07)), 3))
    s += abanico(28, 9, "#ffffff", .5) + abanico(28, 4, "#ffffff", .6) + abanico(64, 12, "#5c6b78", .22)
    s += aro(31.700, "#ffffff", .75, .9) + aro(30.600, "#6b7985", .3, .5) + aro(25, "#ffffff", .16, .6) + aro(20, "#ffffff", .16, .6)
    s += '<circle cx="36" cy="36" r="13.600" fill="#dfe6ec" stroke="#75838f" stroke-opacity=".75" stroke-width=".7"/><circle cx="36" cy="36" r="13" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width=".6"/><g transform="rotate(%s 36 36)">' % g
    for a in (0, 180):  # el código de barras y el número, a los dos lados
        s += "".join('<path d="M36 25.700V23.900" transform="rotate(%s 36 36)" stroke="#33414d" stroke-opacity=".9" stroke-width="%s"/>' % (a + b, w) for b, w in ((-30, 1.2), (-24, .7), (-19, 1.4), (-12, .7), (-7, 1.1), (0, .7), (5, 1.3)))
        s += '<path d="M%.2f %.2fA11.200 11.200 0 0 1 %.2f %.2f" fill="none" stroke="#5c6c7a" stroke-width="1.100"/>' % tuple(36 + 11.2 * f(math.radians(a - 90 + b)) for b in (16, 44) for f in (math.cos, math.sin))
    s += '</g><circle cx="36" cy="36" r="8.800" fill="#f4f8fb" fill-opacity=".75" stroke="#7b8995" stroke-width=".7"/>' + aro(7.3, "#ffffff", .9, .8) + aro(6.2, "#8d9aa6", .6, .5)
    s += '</g><circle cx="36" cy="36" r="4.300" fill="none" stroke="#5f6d79" stroke-width=".9"/>'
    return '<g transform="translate(%s %s)">%s</g>' % (x, y, s)


def vinil(x, y, paso):
    """Un disco de 33 vueltas: surcos, las pausas entre canciones y la etiqueta, que es lo que se ve girar"""
    g = 180 * paso / VINIL["cuadros"]
    s = '<ellipse cx="37" cy="38.500" rx="34" ry="33.500" fill="url(#a_piso)"/><circle cx="36" cy="36" r="33" fill="#15171b" stroke="#000" stroke-width=".7"/>'
    s += "".join(aro(r / 10, "#ffffff" if i % 2 else "#000000", .09 if i % 2 else .5, .5) for i, r in enumerate(range(160, 318, 8)))
    for a, abre, o in ((-52, 15, .1), (-52, 9, .14), (-52, 4, .22), (-16, 5, .07), (34, 9, .07), (34, 4, .1)): s += abanico(a, abre, "#eef4ff", o, 32)
    s += "".join(aro(r, "#08090b", .95, 1) + aro(r + .7, "#ffffff", .16, .4) for r in (26.800, 21.300)) + aro(32.400, "#ffffff", .32, .6)
    s += '<circle cx="36" cy="36" r="14.800" fill="#0e1013"/><circle cx="36" cy="36" r="12.600" fill="url(#a_sol)" stroke="#06305c" stroke-width=".6"/><g transform="rotate(%s 36 36)">' % g
    for a in (0, 180):
        s += '<g transform="rotate(%d 36 36)"><path d="M%.2f %.2fA11.600 11.600 0 0 1 %.2f %.2fZ" fill="#eefaff" fill-opacity=".93"/>' % (a, *(36 + 11.6 * f(math.radians(b)) for b in (-152, -28) for f in (math.cos, math.sin)))
        s += '<path d="M30.800 28.800h10.400" stroke="#0a4f9a" stroke-width="1.100"/><path d="M33 26.800h6" stroke="#1d8ad6" stroke-width=".9"/></g>'
    s += '</g>' + aro(12, "#ffffff", .5, .5) + '<circle cx="36" cy="36" r="2.800" fill="#0a4f9a" fill-opacity=".35"/><circle cx="36" cy="36" r="1.500" fill="#f2f6f9" stroke="#1a2026" stroke-width=".7"/>'
    return '<g transform="translate(%s %s)">%s</g>' % (x, y, s)


def piezas(layer):
    """Cada adorno suelto, y el pedazo que se mueve en cada cuadro. layer es la de escena.py"""
    corta = lambda px, x, y, w, h: [r[x:x + w] for r in px[y:y + h]]
    una = layer("<defs>%s</defs>" % DEFS + "".join(lava(i % 6 * 53, i // 6 * 90, i) for i in range(LAVA["cuadros"])) + planta(106, 90))
    dos, tres = [layer("<defs>%s</defs>" % DEFS + "".join(f(i % 4 * 74, i // 4 * 74, i) for i in range(5))) for f in (disco, vinil)]
    parte = lambda px, t, por, px_, py_: [f for i in range(t["cuadros"]) for f in corta(px, i % por * px_ + t["parte"][0], i // por * py_ + t["parte"][1], *t["parte"][2:])]
    return ({"planta": corta(una, 106, 90, 76, 88), "lava": corta(una, 0, 0, 52, 88), "disco": corta(dos, 0, 0, 72, 72), "vinil": corta(tres, 0, 0, 72, 72)},
            {"lava": {**LAVA, "datos": parte(una, LAVA, 6, 53, 90)}, **{k: {**t, "datos": parte(px, t, 4, 74, 74)} for k, t, px in (("disco", DISCO, dos), ("vinil", VINIL, tres))}})
