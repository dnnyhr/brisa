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
| 0 | Programa: lo común, el escritorio, el menú, el calendario y Ajustes |
| 1 | Programa: lo común otra vez, y Hoy, Tareas, Pendientes, Notas y Archivos |
| 2 | Programa: lo común otra vez, y Horario, Pomodoro, el salvapantallas y el sonido |
| 3 | Letras |
| 4 | Pasos de las animaciones |
| 5 | Menú, letras del teclado, valores para encender la pantalla y el índice de los dibujos sueltos |
| 6 | Los datos de fábrica |
| 7 | La burbuja grande: sus colores llena y vacía, y los números |
| 8 en adelante | Seis páginas por fondo: cinco de la imagen y una de los bordes de la ventana |
| Las últimas | Los dibujos sueltos que no cupieron antes |

Los dibujos sueltos son los iconos seleccionados y los títulos de las ventanas. `armar.js` los acomoda en lo que sobra al final de cada página, del más grande al más chico, y de cada título guarda solo lo que no es igual a la barra de atrás. Así se ahorraron cuatro páginas en la 1.5.0, que ocupa 20 (328 KB). La 1.6.0 ocupa 22 (360 KB) y la 1.7.0, 24 (393 KB). Nada está comprimido, para que no vaya más lenta.

En la calculadora van hacia abajo desde la que decida el sistema.

El Z80 solo ve una página de programa a la vez. Por eso lo que todos usan (dibujar, leer el teclado, la hora, los datos) está repetido en las tres, en el mismo lugar: al cambiar de página, el programa sigue corriendo como si nada. En `brisa.asm`, `seccion comun`, `seccion 0`, `seccion 1` y `seccion 2` dicen a dónde va cada parte, y `ensamblador.js` se detiene si una usa algo que está en otra. `llama2` llama a una rutina de la tercera página y vuelve.

## Sonido

`sonido.js` comprime una grabación a 4 bits por muestra, y `suena`, en `brisa.asm`, la toca por el puerto de enlace a unas 12 580 muestras por segundo, con dos pulsos por muestra. El ancho de cada pulso es el volumen, y todos los caminos del ciclo duran lo mismo, porque una diferencia se oiría. Brisa no trae grabaciones: `armar` las recibe en `sonidos`, y sin ellas la opción no aparece. Con ellas, el cable se queda abajo mientras no suena nada: así una bocina con un transistor NPN no gasta en silencio. Antes de cada llamada al sistema se suelta, porque el sistema lo espera libre; por eso también queda suelto al salir, en los juegos y al apagar.

## Velocidad

Casi todo el tiempo se va en mandar puntos a la pantalla, de uno en uno. Las rutinas que lo hacen (`caja`, `linea` y `letra`) están desenrolladas y guardan los colores en registros. `linea` lee la imagen con el puntero de la pila, dos puntos por instrucción; se puede porque las interrupciones están apagadas.

| En el emulador, a 15 MHz | 1.4.2 | 1.5.0 | 1.6.0 |
|---|---|---|---|
| Abrir Horario | 0,50 s | 0,29 s | 0,31 s |
| Abrir Tareas | 0,71 s | 0,39 s | 0,44 s |
| Cerrar una ventana | 0,57 a 0,60 s | 0,39 a 0,41 s | 0,41 s (Tareas) |
| Mostrar una letra | 0,03 s | 0,02 s | sin medir |

Lo que la 1.6.0 pierde al abrir se va en las franjas de vidrio: `grad` pinta un color por renglón, y `letra` cambia el fondo y la orilla de la letra en cada renglón (`tono`) para que el texto se funda con la franja.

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
