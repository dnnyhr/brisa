"""Iconos de Brisa: vidrio, metal y papel con luz suave, como los de los escritorios de 2001 a 2009. Dibujos propios, en una caja de -24 a 24.

Sin contornos de dibujo: cada forma se separa del fondo con un filo oscuro casi transparente, un filo de luz por dentro y una sombra difusa."""


import math


def stops(c):
    n = len(c) - 1
    return "".join('<stop offset="%s" stop-color="%s" stop-opacity="%s"/>' % (q[2] if len(q) > 2 else round(k / n, 3), q[0], q[1] if len(q) > 1 else 1)
                   for k, q in enumerate((x,) if isinstance(x, str) else x for x in c))


def lg(i, *c, x1=0, y1=0, x2=0, y2=1):
    return '<linearGradient id="%s" x1="%s" y1="%s" x2="%s" y2="%s">%s</linearGradient>' % (i, x1, y1, x2, y2, stops(c))


def rg(i, *c, cx=.5, cy=.5, r=.5, fx=None, fy=None):
    return '<radialGradient id="%s" cx="%s" cy="%s" r="%s" fx="%s" fy="%s">%s</radialGradient>' % (i, cx, cy, r, cx if fx is None else fx, cy if fy is None else fy, stops(c))


D = {"x2": 1, "y2": 1}
W0, W1 = ("#fff", 0), ("#fff", 1)
DEFS = "".join((
    rg("o_piso", ("#00162e", .55), ("#00162e", .3, .45), ("#00162e", 0)), rg("o_luz", ("#fff", .95), ("#fff", .35, .45), W0),
    lg("o_brillo", ("#fff", .88), ("#fff", .18)), lg("o_velo", ("#fff", .55), W0, x2=.8), lg("o_filo", ("#fff", .95), ("#fff", .15, .5), ("#fff", .55)),
    lg("o_papel", "#ffffff", "#f5f8fb", "#d3dee8", **D), lg("o_papelB", "#e4ebf1", "#b4c3d0", **D),
    lg("o_carA", "#f3d489", "#c89537"), lg("o_carB", "#fff6cf", "#fbe08f", "#edbf55", "#f8d987"), lg("o_agA", "#6fc3ea", "#1d6fae"), lg("o_agB", "#dff6ff", "#93d6f5", "#3f9fd8", "#8fdcf6"),
    lg("o_metal", "#f9fbfc", "#c5ced6", "#8995a0", "#dfe5ea"), lg("o_cromo", "#75828e", "#f6f9fb", "#aab5bf", "#5f6b77", x2=1, y2=0), lg("o_negro", "#5d6973", "#1b2228", "#07090c", "#2b343c"),
    lg("o_lado", "#3a444d", "#12171c", x2=1, y2=0), lg("o_pant", "#062a66", "#0d62b8", "#35b4e8", "#b4f0f4"), rg("o_aur", ("#d9ffb8", .95), ("#8fe37a", .5, .4), ("#8fe37a", 0)),
    lg("o_azulV", "#a8dcfa", "#3d97dd", "#0b57ad", "#1f9be4"), lg("o_aguaV", "#c9f6ff", "#4cc4ee", "#0a78bd", "#31cbee"), lg("o_verdeV", "#d8f8a4", "#7ccb3a", "#2c8a12", "#8fdc3c"),
    lg("o_rojoV", "#ffc3ae", "#e8573a", "#a81806", "#f4683a"), lg("o_made", "#c98f55", "#8a5426", "#6b3c17", **D), lg("o_plumA", "#0e3f7c", "#8fd0ff", "#1d6fc4", "#072a58", x2=1, y2=0),
    lg("o_calc", "#7fa0ff", "#3f5fe0", "#2437a4", "#4a6cf0", x2=.35),
    rg("o_verdeO", "#eaffb0", "#7fd63a", "#2a9112", "#0c5a08", cx=.5, cy=.9, r=.95), rg("o_rojoO", "#ffd0a8", "#f4502c", "#b01404", "#5e0500", cx=.5, cy=.92, r=.95),
    rg("o_sol", "#fffef2", "#fff0a0", "#ffc935", "#f49a12", cx=.42, cy=.36, r=.68), rg("o_corona", ("#fff6b8", .95, .3), ("#ffd84a", .5, .58), ("#ffc21e", 0)),
    rg("o_nubA", ("#ffffff", 1), ("#fbfdff", 1, .5), ("#c3d8e8", 1), cx=.42, cy=.25, r=.8), lg("o_nubB", ("#8fb2cc", 0), ("#7fa5c2", .75))))


def piso(x=0, y=20, rx=21, ry=4.5):
    return '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="url(#o_piso)"/>' % (x, y, rx, ry)


def cuerpo(d, fill, filo="#04223f", o=.5, luz=True):
    """Una pieza: relleno, filo oscuro fino y filo de luz por dentro."""
    s = d % (' fill="%s" stroke="%s" stroke-opacity="%s" stroke-width=".7"' % (fill, filo, o))
    return s + (d % ' fill="none" stroke="url(#o_filo)" stroke-width="1" transform="scale(.965)"' if luz else "")


def carta(x, y, a, palo, s=1):
    return ('<g transform="translate(%s %s) rotate(%s) scale(%s)"><rect x="-8" y="-10.700" width="17.400" height="23.700" rx="2" fill="#00162e" fill-opacity=".22"/><rect x="-8.500" y="-12" width="17" height="24" rx="1.800" fill="url(#o_papel)" stroke="#35506a" stroke-opacity=".45" stroke-width=".6"/>'
            '%s<path d="M-8-10.500q0-1 1-1H7q1 0 1 1V-3Q0-2-8 3z" fill="#fff" fill-opacity=".38"/></g>' % (x, y, a, s, palo))


CORAZON = '<path d="M0 6.500C-8.500-1-5.500-6.500-2.500-6.500-1-6.500 0-5 0-4 0-5 1-6.500 2.500-6.500 5.500-6.500 8.500-1 0 6.500Z" fill="url(#o_rojoV)"/>'
PICA = '<path d="M0-7.500C1-4.500 6.500-1 6.500 2 6.500 5 2.600 5.400 1 3.500L2.400 7.500H-2.400L-1 3.500C-2.600 5.400-6.500 5-6.500 2-6.500-1-1-4.500 0-7.500Z" fill="url(#o_negro)"/>'


def carpeta(a, b, dentro, filo):
    """De pie y entreabierta: la tapa de atras, lo que guarda y la de adelante, que deja pasar la luz."""
    f = '<path d="M-21.500-5.500q-.3-2.500 2.200-2.500H19.300q2.500 0 2.200 2.500L19.700 16.500q-.2 2.500-2.700 2.500H-17q-2.500 0-2.700-2.500z"%s/>'
    return (piso(0, 19, 23, 4.500) + '<path d="M-20-15q0-2.500 2.500-2.500h10q1.500 0 2.500 1.200l1.700 2.300H17.500q2.500 0 2.500 2.500V16H-20z" fill="url(#%s)" stroke="%s" stroke-opacity=".5" stroke-width=".7"/>' % (a, filo)
            + dentro + '<path d="M-20-8.500H20V-5H-20z" fill="#00162e" fill-opacity=".12"/>' + cuerpo(f, "url(#%s)" % b, filo) +
            '<path d="M-20.300-5.500q-.1-1.500 1.300-1.500H19q1.400 0 1.300 1.500L19.700 2Q0 3-19.500 8z" fill="url(#o_brillo)" fill-opacity=".62"/>')


def esfera(x, y, r, fill):
    return ('<circle cx="%s" cy="%s" r="%s" fill="url(#%s)" stroke="#021a08" stroke-opacity=".5" stroke-width=".7"/><circle cx="%s" cy="%s" r="%s" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width=".8"/>'
            % (x, y, r, fill, x, y, r - .9))


def reflejo(x, y, r):
    return '<path d="M%s %sa%s %s 0 0 1 %s 0Q%s %s %s %sT%s %sz" fill="url(#o_brillo)"/>' % (x - r * .84, y - r * .1, r * .84, r * .8, r * 1.68, x + r * .4, y - r * .05, x, y + r * .06, x - r * .84, y - r * .1)


def dibujo(k):
    if k == "apps":
        return carpeta("o_carA", "o_carB", carta(-8, -10, -11, CORAZON, .92) + carta(8.5, -9.500, 9, PICA, .92), "#6b4406")
    if k == "archivos":
        return carpeta("o_agA", "o_agB", '<g><rect x="-14" y="-19" width="27" height="24" rx="1" fill="url(#o_papel)" stroke="#35506a" stroke-opacity=".45" stroke-width=".6"/><path d="M-10-14.500H9M-10-11H5" stroke="#8fabc2" stroke-width="1.400"/></g>', "#062f55")
    if k == "chat":  # para cuando Chat exista
        a, b = '<path d="M1-19H15q7 0 7 7v6q0 7-7 7h-1l1.500 7L8 1H1q-7 0-7-7v-6q0-7 7-7z"%s/>', '<path d="M-14-11H5q8 0 8 8V3.500q0 8-8 8H-6.500L-15 20l1.500-8.500H-14q-8 0-8-8V-3q0-8 8-8z"%s/>'
        return (piso(-2, 19, 18, 4) + cuerpo(a, "url(#o_verdeV)", "#0c3f05") + cuerpo(b, "url(#o_aguaV)") + '<path d="M-14-10H5q7 0 7 7v2Q-4-1-21 3v-6q0-7 7-7z" fill="url(#o_brillo)" fill-opacity=".8"/><ellipse cx="-5" cy="8" rx="12" ry="4" fill="url(#o_luz)" fill-opacity=".5"/>')
    if k == "hoy":
        n = "".join('<circle cx="%s" cy="%s" r="%s" fill="url(#o_nubA)"/>' % p for p in ((-6, 13, 6.3), (14.500, 13, 6.500), (9, 7, 7.500), (0, 7.500, 8.500)))
        return (piso(4, 21, 17, 3) + '<circle cx="-4" cy="-4" r="20" fill="url(#o_corona)"/><circle cx="-4" cy="-4" r="13" fill="url(#o_sol)"/><ellipse cx="-6.500" cy="-10" rx="7.500" ry="4.500" fill="url(#o_luz)" fill-opacity=".85"/>'
                '<g transform="translate(.8 1.200)" fill="#0a3558" fill-opacity=".16"><circle cx="0" cy="7.500" r="9.200"/><circle cx="-6" cy="13" r="6.800"/><circle cx="9" cy="7" r="8.200"/><circle cx="14.500" cy="13" r="7"/></g>'
                + n + '<rect x="-7" y="9" width="22" height="10.300" rx="4" fill="#eef5fa"/><path d="M-12.300 13a6.300 6.300 0 0 0 6.300 6.300H14.500A6.500 6.500 0 0 0 21 13Q4 17-12.300 13z" fill="url(#o_nubB)"/><ellipse cx="-1" cy="3" rx="6" ry="3" fill="#fff"/>')
    if k == "horario":
        r = '<rect x="-19" y="-15" width="38" height="33" rx="2.500"%s/>'
        dias = "".join('<rect x="%s" y="%s" width="5.800" height="4.500" rx=".6" fill="#9fb6c9" fill-opacity=".6"/>' % (-15.400 + 8.3 * c, -2.500 + 6.3 * f) for f in range(3) for c in range(4) if (c, f) not in ((3, 2), (2, 1)))
        return (piso(0, 19, 22, 4.500) + '<g transform="translate(1.300 1.600)">%s</g>' % (r % ' fill="url(#o_papelB)" stroke="#23405a" stroke-opacity=".5" stroke-width=".6"') + cuerpo(r, "url(#o_papel)", o=.4) + dias
                + '<rect x="-.300" y="2.300" width="8.600" height="7.200" rx="1.500" fill="url(#o_rojoV)" stroke="#5e0500" stroke-opacity=".5" stroke-width=".6"/><path d="M.500 3.900q0-.900.900-.900h5.200q.900 0 .900.900V6h-7z" fill="#fff" fill-opacity=".45"/>'
                + '<path d="M-19-5.500v-7q0-2.500 2.500-2.500h33q2.500 0 2.500 2.500v7z" fill="url(#o_azulV)" stroke="#04223f" stroke-opacity=".5" stroke-width=".6"/><path d="M-18.300-12.500q0-1.800 1.800-1.800h33q1.800 0 1.800 1.800v2q-18 .3-36.600 1.600z" fill="url(#o_brillo)" fill-opacity=".85"/>'
                + "".join('<rect x="%s" y="-19.500" width="3" height="8" rx="1.500" fill="url(#o_cromo)" stroke="#1a2733" stroke-opacity=".6" stroke-width=".4"/>' % x for x in (-12.500, 9.500)))
    if k == "notas":
        h = '<rect x="-17" y="-17" width="29" height="36" rx="1.500"%s/>'
        aros = "".join('<rect x="%s" y="-20" width="2" height="6" rx="1" fill="url(#o_cromo)" stroke="#1a2733" stroke-opacity=".5" stroke-width=".3"/>' % x for x in (-14.500, -9.700, -4.900, -.1, 4.700, 9.500 - .9))
        pluma = ('<path d="M-2.700-17q0-3 2.700-3t2.700 3V10H-2.700z" fill="url(#o_plumA)" stroke="#031c3c" stroke-opacity=".6" stroke-width=".5"/><path d="M-2.700 7H2.700L1.200 14 0 18-1.200 14z" fill="url(#o_cromo)" stroke="#1a2733" stroke-opacity=".5" stroke-width=".4"/>'
                 '<rect x="-2.900" y="-4.500" width="5.800" height="2" fill="url(#o_cromo)"/><rect x="1.500" y="-17" width="1.700" height="11" rx=".8" fill="url(#o_cromo)"/>')
        return (piso(-1, 19.500, 20, 4) + '<g transform="rotate(-4)"><g transform="translate(1.400 1.300)">%s</g>' % (h % ' fill="url(#o_papelB)" stroke="#23405a" stroke-opacity=".5" stroke-width=".5"') + cuerpo(h, "url(#o_papel)", o=.4)
                + '<rect x="-17" y="-17" width="29" height="5" rx="1.500" fill="url(#o_azulV)"/>' + "".join('<path d="M-13.500 %sH%s" stroke="#86a9c6" stroke-width="1.100"/>' % p for p in ((-7, 8.500), (-2.500, 8.500), (2, 7), (6.500, 5), (11, 3))) + aros
                + '<path d="M-16.500-11.500H11.500V-6Q-2 0-16.500 12z" fill="url(#o_velo)" fill-opacity=".5"/></g><g transform="translate(13.500 6.500) rotate(38)" opacity=".28"><rect x="-2" y="-18" width="5" height="34" rx="2" fill="#00162e"/></g><g transform="translate(11.500 4.500) rotate(38)">' + pluma + "</g>")
    if k == "tareas":
        r = '<rect x="-17" y="-17" width="30" height="36" rx="2.500"%s/>'
        return (piso(-1, 19.500, 20, 4) + cuerpo(r, "url(#o_made)", "#2e1503") + '<rect x="-13.800" y="-12.500" width="24" height="28.500" rx=".6" fill="#1e0d02" fill-opacity=".35"/><rect x="-14.200" y="-13" width="24" height="28.500" rx=".6" fill="url(#o_papel)"/>'
                + "".join('<rect x="-11.500" y="%s" width="3.400" height="3.400" rx=".5" fill="url(#o_azulV)" fill-opacity=".8"/><path d="M-6 %sH%s" stroke="#86a9c6" stroke-width="1.200"/>' % (y, y + 1.700, x) for y, x in ((-8.500, 6.500), (-3, 6.500), (2.500, 0), (8, -2)))
                + '<path d="M-8.500-17q0-1.800 1.800-1.800h1.500a3.200 3.200 0 0 1 6.400 0H2.700q1.800 0 1.800 1.800v3.600H-8.500z" fill="url(#o_metal)" stroke="#1a2733" stroke-opacity=".6" stroke-width=".5"/>'
                + '<ellipse cx="11" cy="19.800" rx="11" ry="3" fill="url(#o_piso)"/>' + esfera(10.500, 8.500, 11.300, "o_verdeO") + '<path d="M4.800 8.800 9.200 13.300 16.500 4.200" fill="none" stroke="#063a04" stroke-opacity=".45" stroke-width="3.700" stroke-linecap="round" stroke-linejoin="round" transform="translate(.4 .8)"/>'
                  '<path d="M4.800 8.800 9.200 13.300 16.500 4.200" fill="none" stroke="#fff" stroke-width="3.300" stroke-linecap="round" stroke-linejoin="round"/>' + reflejo(10.500, 8, 10.300).replace('fill="url(#o_brillo)"', 'fill="url(#o_brillo)" fill-opacity=".55"'))
    if k == "ajustes":  # este equipo: la calculadora, con Brisa en la pantalla
        fuera = '<path d="M-13.500-19.500Q0-23.500 13.500-19.500 15-19 15-17.300L14 17q-.1 2.800-2.800 3.300Q0 22.300-11.200 20.300-13.900 19.800-14 17L-15-17.300Q-15-19-13.500-19.500z"%s/>'
        tecla = lambda x, y, f, w=4.2, h=2.5: '<rect x="%s" y="%s" width="%s" height="%s" rx="1.100" fill="#020a2c" fill-opacity=".5"/><rect x="%s" y="%s" width="%s" height="%s" rx="1.100" fill="url(#%s)"/>' % (x - w / 2 + .2, y + .5, w, h, x - w / 2, y, w, h, f)
        filas = (("o_aguaV", "o_negro"), ("o_verdeV", "o_negro"), ("o_negro", "o_negro", "o_negro", "o_negro"), ("o_negro", "o_papel", "o_papel", "o_metal"), ("o_negro", "o_papel", "o_papel", "o_metal"))
        teclas = "".join(tecla(-8.700 + 5.8 * c, 4.200 + 3.2 * f, t) for f, fila in enumerate(filas) for c, t in enumerate(fila))
        return (piso(1, 20.500, 19, 4) + '<g transform="rotate(7)">' + fuera % ' fill="url(#o_metal)" stroke="#1a2733" stroke-opacity=".55" stroke-width=".7"'
                + '<path d="M-12.600-18.700Q0-22.500 12.600-18.700L13 2 12.300 17.500q-.1 1.500-1.600 1.800Q0 21-10.700 19.300-12.200 19-12.300 17.500L-13 2z" fill="url(#o_calc)"/>'
                  '<path d="M-12.600-18.700Q0-22.500 12.600-18.700L13 1.200Q8-1.800 5.500 1.500 0 3.300-13 3z" fill="url(#o_negro)"/><path d="M-13 3Q0 3.300 5.500 1.500 8-1.800 13 1.200" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width=".6"/>'
                  '<rect x="-10.500" y="-16.500" width="21" height="14.800" rx=".5" fill="url(#o_pant)"/><ellipse cx="1" cy="-4" rx="10" ry="4.500" fill="url(#o_aur)" fill-opacity=".8"/><path d="M-10.500-4.500Q-3-7.500 3-5.200T10.500-6.500V-1.700H-10.500z" fill="url(#o_verdeV)"/>'
                  '<path d="M-12.400-18.300Q0-22 12.400-18.300L12.500-12Q-2-9-12.800-1.500z" fill="url(#o_brillo)" fill-opacity=".42"/>'
                + teclas + '<circle cx="7.400" cy="6.200" r="3.900" fill="#020a2c" fill-opacity=".35"/><path d="M6-.1q1.400-1.200 2.800 0V3.900h2q1.600 1.500 0 3H8.800v3q-1.400 1.200-2.800 0V6.900H4q-1.600-1.500 0-3H6z" transform="translate(0 .7)" fill="url(#o_metal)" stroke="#1a2733" stroke-opacity=".5" stroke-width=".4"/>'
                  '<path d="M-12.300 4 -11.600 17" stroke="#fff" stroke-opacity=".45" stroke-width=".8"/></g>')
    if k == "pendientes":
        b = '<path d="M-11-18C-3-22 4-12 20-17V3C5 8-3-2-11 2z"%s/>'
        return (piso(-11, 20, 10, 3) + '<rect x="-14.500" y="-20" width="3.400" height="40" rx="1.700" fill="url(#o_cromo)" stroke="#1a2733" stroke-opacity=".6" stroke-width=".5"/><circle cx="-12.800" cy="-20" r="2.500" fill="url(#o_metal)" stroke="#1a2733" stroke-opacity=".5" stroke-width=".4"/>'
                + cuerpo(b, "url(#o_rojoV)", "#5e0500", luz=False) + '<path d="M-10.500-17.500C-3-21 4-11.500 19.500-16.300V-9C5-4.500-3-13-10.500-8.500z" fill="url(#o_brillo)" fill-opacity=".75"/><path d="M2-15.300Q5.500-12 5.500 1.500L8.500 2.600Q8.500-12 5-16z" fill="#5e0500" fill-opacity=".2"/>')
    if k == "arcade":  # palanca de juego
        return (piso(0, 19, 23, 5) + '<path d="M-19 8q0-2 2-2.500L-8 3H8l9 2.500q2 .5 2 2.500v7.500q0 3-3 3H-16q-3 0-3-3z" fill="url(#o_negro)" stroke="#000" stroke-opacity=".6" stroke-width=".6"/><path d="M-18 8.200q0-1.700 1.700-2.100L-8 4H8l8.300 2.100q1.700.4 1.700 2.100Q0 12-18 8.200z" fill="url(#o_metal)"/>'
                '<ellipse cx="-3" cy="6.700" rx="6.500" ry="2.300" fill="#0b1014" fill-opacity=".85"/><rect x="-4.800" y="-9" width="3.600" height="16" fill="url(#o_cromo)" stroke="#1a2733" stroke-opacity=".4" stroke-width=".4"/>'
                + esfera(-3, -11, 9, "o_rojoO") + reflejo(-3, -11.500, 8.200) + '<ellipse cx="11" cy="6.600" rx="3.600" ry="1.700" fill="url(#o_azulV)" stroke="#04223f" stroke-opacity=".6" stroke-width=".5"/><ellipse cx="10.700" cy="6" rx="2" ry=".7" fill="#fff" fill-opacity=".85"/><path d="M-17 13q17 2 34 0" stroke="#fff" stroke-opacity=".18" stroke-width="1" fill="none"/>')
    if k == "pomodoro":  # un tomate de vidrio que es reloj
        return (piso(0, 20, 20, 4.500) + esfera(0, 2.500, 17.500, "o_rojoO") + '<circle cx="0" cy="4" r="10.500" fill="url(#o_papel)" stroke="#5e0500" stroke-opacity=".45" stroke-width=".8"/>'
                + "".join('<circle cx="%.2f" cy="%.2f" r=".9" fill="#35506a"/>' % (8 * math.cos(a), 4 + 8 * math.sin(a)) for a in [i * math.pi / 2 for i in range(4)])
                + '<path d="M0 4V-3.500M0 4L5 7" stroke="#07477a" stroke-width="1.900" stroke-linecap="round" fill="none"/><circle cx="0" cy="4" r="1.500" fill="#d9341c"/>'
                + reflejo(0, 1, 16) .replace('fill="url(#o_brillo)"', 'fill="url(#o_brillo)" fill-opacity=".5"')
                + '<path d="M0-12Q-3-19-12-17-8-13-10-9-4-12 0-8.500 4-12 10-9 8-13 12-17 3-19 0-12z" fill="url(#o_verdeV)" stroke="#063a04" stroke-opacity=".6" stroke-width=".6"/><path d="M-1-13Q-1-19 2.500-21.500" stroke="#2c7a12" stroke-width="2.400" stroke-linecap="round" fill="none"/>')
    if k == "cartas":
        return piso(1, 18, 21, 4.500) + carta(-9.500, 1, -18, PICA) + carta(1, -2.500, 0, CORAZON) + carta(11, 2, 17, PICA)
    if k in ("generica", "fondos"):
        r = '<rect x="-20" y="-16" width="40" height="33" rx="3"%s/>'
        s = piso(0, 19, 23, 4)
        if k == "generica":  # una ventana de vidrio, para las apps que Brisa no conoce
            return (s + cuerpo(r, "url(#o_aguaV)") + '<path d="M-19-13.500q0-1.700 1.700-1.700h34.600q1.700 0 1.700 1.700v3Q0-10-19-7z" fill="url(#o_brillo)" fill-opacity=".9"/><rect x="11.500" y="-14.800" width="6.500" height="4" rx=".9" fill="url(#o_rojoV)" stroke="#5e0500" stroke-opacity=".5" stroke-width=".4"/>'
                    '<rect x="-17" y="-8.500" width="34" height="22.500" fill="url(#o_papel)" stroke="#04223f" stroke-opacity=".5" stroke-width=".5"/><path d="M-13.500-3.500H-1M-13.500.500H-1M-13.500 4.500H-4" stroke="#86a9c6" stroke-width="1.200"/>' + esfera(7.500, 3.500, 6.500, "o_verdeO") + reflejo(7.500, 3.200, 5.800))
        return (s + '<g transform="rotate(-5)">' + cuerpo(r, "url(#o_papel)", o=.4) + '<rect x="-17" y="-13" width="34" height="27" fill="url(#o_pant)"/><circle cx="9" cy="-6" r="6" fill="url(#o_luz)"/><path d="M-17 7Q-6-3 4 3T17 1V14H-17z" fill="url(#o_verdeV)"/><path d="M-17-13H17V-6Q-2-3-17 6z" fill="url(#o_brillo)" fill-opacity=".45"/></g>')
    raise KeyError(k)


def flecha(x, y, s=1.0):
    return ('<g transform="translate(%s %s) scale(%s)"><rect x="-6.200" y="-5.700" width="13" height="13" rx="1.500" fill="#00162e" fill-opacity=".25"/><rect x="-6.500" y="-6.500" width="13" height="13" rx="1.500" fill="url(#o_papel)" stroke="#35506a" stroke-opacity=".6" stroke-width=".6"/>'
            '<path d="M-3.900 4.400C-4.600-.700-1.600-2.700.900-2.700V-5.100L5-1.200.900 2.700V.4C-1.200.3-3 1.200-3.900 4.400z" fill="url(#o_azulV)" stroke="#0a3f86" stroke-width=".5"/></g>' % (x, y, s))


def icono(k, x, y, s=1.0, directo=False):
    return '<g transform="translate(%s %s) scale(%s)">%s%s</g>' % (x, y, s, dibujo(k), flecha(-17, 14.5) if directo else "")
