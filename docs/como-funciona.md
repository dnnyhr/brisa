# Cómo funciona Brisa

```
lo que escribes ──► datos.js ──► armar.js ──► páginas de memoria ──► emulador.js ──► pantalla
                    revisa       une todo      de 16 KB               Z80 + LCD
                                    ▲
              brisa.asm ── ensamblador.js
              arte.json (letras, iconos, ventanas, fondos)
```

**`datos.js`** limpia lo que escribes y separa lo que sirve de lo que está incompleto. Nunca se detiene por un error: lo que falta se marca y el resto llega a la calculadora.

**`armar.js`** convierte los datos en tablas, las pega al programa y lo ensambla. Tarda unas centésimas de segundo, por eso la vista previa cambia mientras escribes.

**`brisa.asm`** es el programa: Z80 a 15 MHz, pantalla de 320 × 240 y 16 bits de color. Las letras tienen suavizado de tres niveles. Las ventanas de vidrio vienen dibujadas de antemano, porque calcular un desenfoque con ese procesador tardaría demasiado.

**`emulador.js`** solo conoce lo que Brisa usa. Ante una instrucción desconocida se detiene con un error, en lugar de adivinar.

**`fondos.js`** prepara tus fotos: pone encima los iconos y el vidrio, desenfoca lo que queda detrás de las ventanas y reduce todo a 256 colores.

## Páginas

| Página | Contenido |
|---|---|
| 10h | Programa y tablas |
| 11h y 12h | Letras normal y negrita |
| 13h | Pasos de las animaciones |
| 14h | Los datos de fábrica |
| 15h | Menú, letras del teclado y valores para encender la pantalla |
| 16h en adelante | Nueve páginas por fondo |

Los números son provisionales: en la calculadora los decide el sistema.

## Límites

| | |
|---|---|
| Clases por día | 7 |
| Tareas y pendientes | 20 de cada uno |
| Notas | 20, de hasta 999 signos |
| Fotos en el editor | 3 (en la calculadora, 1) |

## Lo que se guarda

Un archivo JSON con tus datos y tus fotos ya reducidas. Al reducirlas se pierden los datos de la cámara, como el lugar y la fecha. La app lo escribe aparte y lo cambia de golpe, para que un corte de luz no lo deje a medias, y conserva una copia de cómo estaba al abrir. Exportar respaldo guarda ese mismo contenido donde tú elijas.

## Volver a dibujar todo

Hace falta una Mac: los programas de `arte` usan `sips` e `iconutil`, y las tipografías Arial y Helvetica Neue del sistema para sacar las letras de la calculadora.

```bash
python3 arte/dibujar.py
```

```bash
python3 arte/marca.py
```
