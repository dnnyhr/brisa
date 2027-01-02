"""Los efectos que crecen en el escritorio: aero, metro (enredaderas planas) y sigilo (marcos de cromo).

Cada efecto es un dibujo de 320x206, y cada punto sabe cuándo nace. Aquí salen enteros: la app (web/nucleo/escritorio.js) les quita
lo que taparían los iconos y los cristales, según dónde los puso cada quien, y los empaca para la calculadora.
Puntos: un mapa de 320x206 bits que dice cuáles hay, y por cada uno cuánto cubre * 8 + color (cubre de 0 a 31) y cuándo nace (0 a 255)."""
import aero
import enredaderas
import sigilo


def brillo(color):
    """El mismo color cuando le pasa la luz"""
    return "#" + "".join(f"{round(v + (255 - v) * .5):02x}" for v in (int(color[i:i + 2], 16) for i in (1, 3, 5)))


LISTA = (("Aero", "Aurora", aero.aurora), ("Aero", "Pradera", aero.pradera), ("Aero", "Gotas", aero.gotas),
         ("Metro", "Caligrafía", enredaderas.caligrafia), ("Metro", "Mata", enredaderas.mata_florida), ("Metro", "Cintas", enredaderas.cintas),
         ("Sigilo", "Cromo líquido", sigilo.liquido), ("Sigilo", "Espinas", sigilo.espinas), ("Sigilo", "Esquinas", sigilo.esquinas))


def efectos():
    sale = []
    for familia, nombre, hace in LISTA:
        dibujo, colores = hace()
        puntos = dibujo.puntos()
        tope = max(t for _, t, _ in puntos.values())
        mapa, datos = bytearray(320 * 206 // 8), bytearray()
        for x, y in sorted(puntos, key=lambda q: (q[1], q[0])):
            cubre, t, color = puntos[x, y]
            mapa[(y * 320 + x) >> 3] |= 1 << (x & 7)
            datos += bytes([round(cubre * 31) * 8 + color, round(t / tope * 255)])
        sale.append({"familia": familia, "nombre": nombre, "colores": colores, "brillo": [brillo(c) for c in colores] if familia != "Sigilo" else sigilo.CALIENTE, "puntos": bytes(mapa + datos)})
    return sale
