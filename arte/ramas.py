"""Los efectos que crecen en el escritorio: aero, metro (enredaderas planas) y sigilo (marcos de cromo).

Cada efecto es un dibujo de 320x206, y cada punto sabe cuándo nace. El dibujo nunca cae sobre lo escrito en los cristales ni
sobre sus marcos: así Brisa no tiene que volver a escribir nada mientras crece. Se guarda así:
por cada paso, donde empieza (dos bytes: los dos bits altos dicen en qué trozo); luego, por cada paso, cuántos tramos van en
cada vuelta del programa (en treintaidosavos); luego los pasos. Un paso es una lista de grupos y un 0. Un grupo: sitio * 32 +
16 si va de la columna 256 en adelante + 1, cuánto mide (dos bytes), y sus tramos con un 0 al final. Sitio: 0 a 5 el icono que
le toca, 6 el cristal del reloj, 7 lo demás. Un tramo: modo * 64 + baja * 16 + largo (1 a 15); la fila, solo si baja es 3
(0, 1 y 2 es cuánto baja desde el tramo anterior); la columna; y los puntos. Un punto es color * 4 + cuánto cubre: 0 todo,
1 a 3, cuartos. Modo 0: repetidos, (veces - 1) * 32 + punto; 1: de a dos por byte, en la tabla de los 16 más usados; 2: todos iguales."""
from collections import Counter, defaultdict

import aero
import enredaderas
import sigilo

PASOS, TROZO, LARGO, JUNTOS = 72, 5500, 15, 3
CRISTALES = ((204, 8, 108, 88), (204, 102, 108, 44), (204, 152, 108, 44))
VUELTAS = {"Sigilo": 90}  # en cuántas vueltas del programa se dibuja un paso; los demás, en 120


def calma(x, y):
    """Cuánto puede verse del dibujo en cada punto: detrás de lo escrito, nada; en el cristal del reloj se apaga antes de la fecha"""
    for k, (a, b, w, h) in enumerate(CRISTALES):
        if a <= x < a + w and b <= y < b + h:
            orilla = min(x - a, a + w - 1 - x)
            return 0 if k or orilla < 3 or y < b + 3 or orilla < 7 and y < b + 7 else max(0, min(1, (76 - y) / 8))
    return 1


def reparte(dibujo, capa):
    """Lo que va encima del fondo tapa al dibujo en la medida en que es opaco: los iconos del todo, el cristal a medias"""
    puntos = {}
    for (x, y), (cubre, t, color) in dibujo.puntos().items():
        k = (1 - capa[(y * 320 + x) * 4 + 3] / 255) * calma(x, y)
        n = min(4, round(cubre * k * 4 + (.15 if k < .5 else 0)))
        if n:
            puntos[x, y] = (t, color * 4 + n % 4)
    tope = max(t for t, _ in puntos.values()) + 1e-6
    return {q: (t / tope * PASOS, v) for q, (t, v) in puntos.items()}


def sitio(x, y, lugares):
    return next((k for k, (a, b, w, h) in enumerate(lugares) if a <= x < a + w and b <= y < b + h), 6 if 204 <= x < 312 and 8 <= y < 96 else 7)


def tramos(puntos, lugares):
    """Los puntos seguidos de una fila que nacen casi a la vez van juntos: nadie nota tres pasos, y son la mitad de tramos"""
    filas, sale = defaultdict(list), [defaultdict(list) for _ in range(PASOS)]
    for x, y in puntos:
        filas[y].append(x)
    for y, xs in filas.items():
        xs.sort()
        i = 0
        while i < len(xs):
            x, n = xs[i], 1
            s, lo = sitio(x, y, lugares), puntos[x, y][0]
            hi = lo
            while n < LARGO and i + n < len(xs) and xs[i + n] == x + n and x + n != 256 and sitio(x + n, y, lugares) == s:
                t = puntos[x + n, y][0]
                if max(hi, t) - min(lo, t) > JUNTOS:
                    break
                lo, hi, n = min(lo, t), max(hi, t), n + 1
            sale[min(PASOS - 1, int((lo + hi) / 2))][s, x > 255].append((y, x & 255, [puntos[x + k, y][1] for k in range(n)]))
            i += n
    return sale


def puntea(v, usados):
    """Los puntos de un tramo, de la forma que ocupe menos: el modo y sus bytes"""
    if len(set(v)) == 1:
        return 2, [v[0]]
    d, j = [], 0
    while j < len(v):
        k = 1
        while k < 8 and j + k < len(v) and v[j + k] == v[j]:
            k += 1
        d.append((k - 1) * 32 + v[j])
        j += k
    if all(c in usados for c in v) and (len(v) + 1) // 2 <= len(d):
        q = [usados.index(c) for c in v] + [0]
        return 1, [q[k] * 16 + q[k + 1] for k in range(0, len(v), 2)]
    return 0, d


def empaca(paso, usados):
    d = bytearray()
    for (s, der), lista in sorted(paso.items()):
        g, antes = bytearray(), None
        for y, x, v in sorted(lista):
            modo, datos = puntea(v, usados)
            baja = y - antes if antes is not None and y - antes < 3 else 3
            g += bytes([modo * 64 + baja * 16 + len(v)] + [y] * (baja == 3) + [x] + datos)
            antes = y
        d += bytes([s * 32 + der * 16 + 1]) + (len(g) + 1).to_bytes(2, "little") + g + b"\0"
    return bytes(d + b"\0")


def trozos(pasos, usados, vueltas, cabe=TROZO):
    sale, tabla = [bytearray(3 * PASOS)], []
    for p in pasos:
        d = empaca(p, usados)
        if len(sale[-1]) + len(d) > cabe:
            sale.append(bytearray())
        tabla.append(len(sale) - 1 << 14 | len(sale[-1]))
        sale[-1] += d
    if len(sale) > 4:
        return trozos(pasos, usados, vueltas, cabe + 500)
    sale[0][:3 * PASOS] = b"".join(t.to_bytes(2, "little") for t in tabla) + bytes(max(1, min(223, -(-32 * sum(map(len, p.values())) // vueltas))) for p in pasos)
    return [bytes(t) for t in sale]


def brillo(color):
    """El mismo color cuando le pasa la luz"""
    return "#" + "".join(f"{round(v + (255 - v) * .5):02x}" for v in (int(color[i:i + 2], 16) for i in (1, 3, 5)))


LISTA = (("Aero", "Aurora", aero.aurora), ("Aero", "Pradera", aero.pradera), ("Aero", "Gotas", aero.gotas),
         ("Metro", "Caligrafía", enredaderas.caligrafia), ("Metro", "Mata", enredaderas.mata_florida), ("Metro", "Cintas", enredaderas.cintas),
         ("Sigilo", "Cromo líquido", sigilo.liquido), ("Sigilo", "Espinas", sigilo.espinas), ("Sigilo", "Esquinas", sigilo.esquinas))


def efectos(capa, lugares):
    """capa = lo que va encima del fondo (4 bytes por punto); lugares = donde va cada icono: x, y, ancho, alto"""
    sale = []
    for familia, nombre, hace in LISTA:
        dibujo, colores = hace()
        pasos = tramos(reparte(dibujo, capa), lugares)
        cuenta = Counter(c for p in pasos for l in p.values() for _, _, v in l for c in v)
        usados = [c for c, _ in cuenta.most_common(16)]
        sale.append({"familia": familia, "nombre": nombre, "colores": colores, "brillo": [brillo(c) for c in colores] if familia != "Sigilo" else sigilo.CALIENTE,
                     "usados": usados + [0] * (16 - len(usados)), "datos": trozos(pasos, usados, VUELTAS.get(familia, 120))})
    return sale
