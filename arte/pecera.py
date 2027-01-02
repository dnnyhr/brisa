"""La pecera, con fotos de verdad: recorta los peces y arma el agua, las anemonas y la arena. Guarda pecera.json, que es lo que usa dibujar.py.

Solo hace falta volver a correrlo para cambiar las fotos: python3 arte/pecera.py CARPETA (necesita opencv y numpy). En la carpeta, estas dos de Wikimedia Commons, de dominio publico:
  Common_clownfish.jpg                  https://commons.wikimedia.org/wiki/File:Common_clownfish.jpg
  Paracanthurus_hepatus_244215093.jpg   https://commons.wikimedia.org/wiki/File:Paracanthurus_hepatus_244215093.jpg (CC0)
"""
import base64
import json
import os
import sys

import cv2
import numpy as np

ANCHO, ALTO, CUADROS = 32, 18, 3  # lo que mide cada pez, y cuantos cuadros tiene su cola
PAYASO = [(298, 285), (310, 245), (375, 203), (432, 183), (518, 145), (523, 103), (580, 90), (642, 110), (658, 140), (720, 150), (770, 136), (842, 148), (897, 193), (902, 262), (970, 260), (1030, 240), (1078, 243), (1092, 300), (1082, 372), (1047, 417), (995, 424), (950, 394), (892, 380), (887, 432), (842, 470), (770, 467), (725, 434), (660, 427), (614, 437), (614, 477), (592, 517), (540, 530), (505, 497), (498, 437), (430, 402), (380, 385), (320, 350)]
AZUL = [(150, 300), (215, 308), (300, 352), (345, 358), (400, 300), (470, 290), (560, 312), (650, 335), (760, 385), (850, 450), (920, 520), (960, 590), (995, 645), (985, 690), (930, 730), (860, 785), (770, 800), (660, 780), (600, 740), (530, 698), (470, 665), (400, 600), (345, 520), (318, 450), (290, 435), (215, 442), (190, 380)]


def recorta(im, orilla, giro=0, espejo=False, afina=True):
    """El pez sin su fondo, mirando a la izquierda: color ya multiplicado y opacidad"""
    h, w = im.shape[:2]
    p, mancha = np.array(orilla, np.int32), np.zeros((h, w), np.uint8)
    cv2.fillPoly(mancha, [p], 255)
    if afina:
        g = np.full((h, w), cv2.GC_BGD, np.uint8)
        g[cv2.dilate(mancha, np.ones((9, 9), np.uint8)) > 0] = cv2.GC_PR_FGD
        g[cv2.erode(mancha, np.ones((25, 25), np.uint8)) > 0] = cv2.GC_FGD
        cv2.grabCut(im, g, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
        mancha = cv2.morphologyEx(np.where(g % 2 == 1, 255, 0).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
        _, cual, datos, _ = cv2.connectedComponentsWithStats(mancha)
        mancha = np.where(cual == 1 + np.argmax(datos[1:, 4]), 255, 0).astype(np.uint8)
    a = cv2.GaussianBlur(cv2.erode(mancha, np.ones((3, 3), np.uint8)), (9, 9), 0).astype(np.float32)
    o = np.dstack([im.astype(np.float32) * a[..., None] / 255, a])
    c = p.mean(0)
    m = cv2.getRotationMatrix2D((float(c[0]), float(c[1])), giro, 1)
    m[:, 2] += (800 - c[0], 600 - c[1])
    o = cv2.warpAffine(o, m, (1600, 1200))
    if espejo:
        o = o[:, ::-1]
    y, x = np.where(o[..., 3] > 40)
    return o[y.min():y.max() + 1, x.min():x.max() + 1].copy()


def nada(o, t):
    """Un cuadro del nado: la cola se aleja y se acorta hacia atras. t de 0 (derecho) a 1"""
    h, w = o.shape[:2]
    x = np.arange(w, dtype=np.float32) / w
    dobla = np.clip((x - .55) / .45, 0, 1)
    largo = 1 - .45 * t * dobla
    donde = np.cumsum(largo) / w  # donde queda cada columna
    de = np.interp(x, donde, x * w, right=w + 9).astype(np.float32)
    return cv2.remap(o, np.tile(de, (h, 1)), np.tile(np.arange(h, dtype=np.float32)[:, None], (1, w)), cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))


def chico(o, luz=1.0):
    """A su tamano, con un poco mas de contraste para que se note el detalle"""
    k = min(ANCHO / o.shape[1], ALTO / o.shape[0])
    w, h = round(o.shape[1] * k), round(o.shape[0] * k)
    r = cv2.resize(o, (w, h), interpolation=cv2.INTER_AREA)
    v = np.zeros((ALTO, ANCHO, 4), np.float32)
    v[(ALTO - h) // 2:(ALTO - h) // 2 + h, (ANCHO - w) // 2:(ANCHO - w) // 2 + w] = r
    nitido = v + .55 * (v - cv2.GaussianBlur(v, (0, 0), .9))
    v[..., :3] = np.clip(nitido[..., :3] * luz, 0, v[..., 3:])
    return v


def tanque(payaso):
    """El agua, la arena y las anemonas, a 10 veces su tamano (1080 x 880)"""
    az = np.random.default_rng(7)
    h, w = 880, 1080
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    t = y / h
    agua = np.interp(t, [0, .25, .7, 1], [235, 215, 160, 110])[..., None] * np.array([1, 0, 0]) + np.interp(t, [0, .25, .7, 1], [205, 150, 84, 50])[..., None] * np.array([0, 1, 0]) + np.interp(t, [0, .25, .7, 1], [120, 48, 14, 8])[..., None] * np.array([0, 0, 1])
    rayos = np.zeros((h, w), np.float32)
    for de, a, an in ((.18, .1, 60), (.34, .28, 40), (.5, .5, 85), (.66, .74, 46), (.86, .98, 64)):
        centro = (de + (a - de) * t) * w
        rayos += np.exp(-((x - centro) / (an * (1 + t))) ** 2) * (1 - t) ** 1.3
    agua += rayos[..., None] * np.array([70, 80, 60])
    # la arena, con grano y unas ondas
    grano = cv2.GaussianBlur(az.normal(0, 1, (300, w)).astype(np.float32), (0, 0), 5) * 110 + cv2.GaussianBlur(az.normal(0, 1, (300, w)).astype(np.float32), (0, 0), 22, sigmaY=8) * 260
    suelo = np.clip(np.array([150, 192, 214]) + grano[..., None], 0, 255)
    linea = 735 + 16 * np.sin(x[0] / 120) + 9 * np.sin(x[0] / 47 + 1)
    capa = np.zeros((h, w, 3), np.float32)
    capa[580:] = suelo
    capa *= np.clip(1.08 - (y - 735) / 420, .5, 1.1)[..., None]
    m = np.clip((y - linea[None]) / 12, 0, 1)[..., None]
    lienzo = agua * (1 - m) + capa * m
    # las anemonas, de la foto del payaso: un monton en cada esquina
    for (x0, y0, x1, y1), px, py, pw, ph, espejo in (((1080, 560, 1600, 1200), 690, 500, 420, 370, False), ((0, 560, 700, 1200), -60, 560, 440, 320, False)):
        trozo = cv2.resize(payaso[y0:y1, x0:x1], (pw, ph), interpolation=cv2.INTER_AREA).astype(np.float32)
        a, b = np.mgrid[0:ph, 0:pw].astype(np.float32)
        ang = np.arctan2(a - ph, b - pw / 2)
        borde = 1 + .07 * np.sin(ang * 17) + .05 * np.sin(ang * 29 + 2)  # puntas, no un circulo
        r = np.hypot((b - pw / 2) / (pw / 2), (a - ph) / ph) / borde
        q = np.clip((1 - r) * 14, 0, 1)[..., None]
        sombra = np.clip(.62 + .5 * (1 - a / ph) + .15 * r, 0, 1.1)[..., None]
        fx0, fy0, fx1, fy1 = max(0, px), max(0, py), min(w, px + pw), min(h, py + ph)
        s = np.s_[fy0 - py:fy1 - py, fx0 - px:fx1 - px]
        lienzo[fy0:fy1, fx0:fx1] = lienzo[fy0:fy1, fx0:fx1] * (1 - q[s]) + np.clip(trozo * sombra, 0, 255)[s] * q[s]
    for cx, cy, rr in ((600, 640, 13), (622, 560, 19), (596, 470, 12), (300, 170, 20), (335, 105, 12), (760, 140, 16)):
        d = np.hypot(x - cx, y - cy) / rr
        aro = np.exp(-((d - .86) / .16) ** 2) * .75 + (d < .9) * .12 + np.exp(-(np.hypot(x - cx + rr * .35, y - cy + rr * .35) / (rr * .28)) ** 2) * .8
        lienzo += (255 - lienzo) * np.clip(aro, 0, 1)[..., None]
    return np.clip(lienzo, 0, 255)


def main(carpeta):
    payaso, azul = (cv2.imread(os.path.join(carpeta, n)) for n in ("Common_clownfish.jpg", "Paracanthurus_hepatus_244215093.jpg"))
    peces = [recorta(payaso, PAYASO, afina=False), recorta(azul, AZUL, 27, True)]
    hojas = np.stack([chico(nada(p, i / (CUADROS - 1)), l) for p, l in zip(peces, (1, 1.55)) for i in range(CUADROS)])
    hojas = np.round(hojas[..., [2, 1, 0, 3]]).astype(np.uint8)
    fondo = cv2.resize(tanque(payaso), (108, 88), interpolation=cv2.INTER_AREA)
    fondo = np.clip(fondo + .35 * (fondo - cv2.GaussianBlur(fondo, (0, 0), 1)), 0, 255)
    b64 = lambda v: base64.b64encode(v.tobytes()).decode()
    sale = {"ancho": ANCHO, "alto": ALTO, "cuadros": CUADROS, "peces": b64(hojas), "fondo": b64(np.round(fondo[..., ::-1]).astype(np.uint8))}
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "pecera.json"), "w", encoding="utf-8") as f:
        json.dump(sale, f)


if __name__ == "__main__":
    main(sys.argv[1])
