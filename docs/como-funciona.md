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

**`escritorio.js`** sabe qué hay en tu escritorio y dónde. De ahí saca a dónde va cada flecha, los pasos de las ventanas y por dónde crece el efecto, y empaca el fondo para la calculadora.

**`fondos.js`** prepara el fondo: pone encima los iconos y el vidrio, desenfoca lo que queda detrás de las ventanas y reduce todo a 256 colores.

**`tonos.js`** saca del fondo hasta tres colores que combinan y tiñe con ellos lo que es azul, y el verde del botón Menú. Trabaja en OKLCH, que separa la claridad del tono, y deja la claridad como estaba para que todo se lea igual. Lo demás que es verde, lo rojo, lo blanco y el cromo no cambian.

**`adornos.js`** pone la foto en el portarretratos y escribe la frase con las letras de Brisa.

**`modulos.js`** es la lista de módulos. Para agregar uno se escribe su ficha: el nombre, su icono en Apps y, si hace falta, su código. El programa revisa si está encendido antes de mostrarlo.

## Páginas

| Página | Contenido |
|---|---|
| 0 | Programa: lo común, el escritorio, el menú, Apps, el calendario y los efectos |
| 1 | Programa: lo común otra vez, y Hoy, Tareas, Pendientes, Notas, Archivos y la Papelera |
| 2 | Programa: lo común otra vez, y Horario, Pomodoro, el salvapantallas y el sonido |
| 3 | Programa: lo común otra vez, y el cursor, el panel de control y el inicio de sesión |
| 4 | Programa: lo común otra vez, y la Calculadora |
| 5 | Letras |
| 6 | Menú, letras del teclado, valores para encender la pantalla y el índice de los dibujos sueltos |
| 7 | Los datos de fábrica |
| 8 | La burbuja del Pomodoro: sus colores llena y vacía, y los números |
| Las últimas | Lo que no cupo antes: los dibujos de Apps y los iconos del panel |

Son 12 páginas, unos 197 KB. La 1.7.0 ocupa 24, y la 1.8.0 llegó a 38 cuando llevaba dentro los dos fondos y los nueve efectos. Ahora viven en el editor, y la calculadora solo guarda el fondo y el efecto que elegiste. `armar.js` acomoda los dibujos sueltos en lo que sobra al final de cada página. Nada está comprimido, para que no vaya más lenta.

En la calculadora van hacia abajo desde la que decida el sistema.

El Z80 solo ve una página de programa a la vez. Por eso lo que todos usan (dibujar, leer el teclado, la hora, los datos) está repetido en las cinco, en el mismo lugar: al cambiar de página, el programa sigue corriendo como si nada. En `brisa.asm`, `seccion comun`, y de `seccion 0` a `seccion 4` dicen a dónde va cada parte, y `ensamblador.js` se detiene si una usa algo que está en otra. `llama2` llama a una rutina de la tercera página y vuelve.

## El escritorio

El fondo llega ya armado: los iconos, los cristales de los widgets y la barra van pintados en él, cada uno en su lugar, así que moverlos no le cuesta tiempo a la calculadora. Con la imagen viajan los lugares, a dónde va cada flecha, los pasos de las ventanas y los peces de la pecera. Son 26 trozos que pueden quedar en cualquier parte del archivo. Al abrir, Brisa anota dónde está cada uno. Al dibujar ubica la primera fila y sigue de corrido hasta donde termina ese pedazo, en vez de buscar fila por fila.

Los adornos no tienen lugar: las flechas no llegan a ellos. El portarretratos, la frase y la planta son solo parte del fondo. De la lámpara, el CD y el vinil se mueve un pedazo, con cinco o siete cuadros que ya traen el fondo de atrás.

Dentro de las ventanas el programa dibuja sus propios azules. Cuando hay otro color, `tinte` cambia cada uno por el que le toca en una tabla de 256 valores que llega con el fondo.

Hay 14 lugares: seis accesos y ocho widgets. El programa escribe en cada cristal según dónde esté. `mover`, en `escritorio.js`, busca para cada flecha lo que queda más cerca en esa dirección, y si algo queda aislado le abre un camino. Una prueba lo revisa con 400 escritorios al azar.

La pecera mueve dos peces de 32 × 18 puntos, con tres cuadros cada uno y los mismos 256 colores del fondo. La luna se calcula con el promedio entre una luna nueva y la siguiente, 29,53 días: puede adelantarse o atrasarse unas horas.

## Efectos

El editor guarda los nueve. El que elijas lo pinta ya terminado en el fondo, por detrás de los iconos y los widgets, y por eso elegir un icono o abrir una ventana no lo borra.

Solo crece al abrir Brisa. Para eso viaja aparte una lista de 5 a 14 KB con dos cosas: qué puntos hay que tapar al principio, fila por fila, y en cuál de 72 pasos se destapa cada tramo. Brisa pinta el fondo limpio donde va el efecto y lo va destapando. Si abres algo antes de que termine, queda completo de una vez.

`arte/ramas.py` saca los puntos de los dibujos de `aero.py`, `enredaderas.py` y `sigilo.py`; `escritorio.js` los parte en pasos y explica el formato. Brisa no usa una lista hecha para otro acomodo.

El programa no dibuja un paso de un tirón. En cada vuelta de la espera pinta unos pocos tramos y vuelve a mirar el teclado, que en el emulador nunca espera más de 5 milésimas de segundo.

En los Sigilo, cada tanto pasa un destello: los mismos tramos, mezclados a la mitad con blanco o con el color elegido. Se detiene mientras usas la calculadora.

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
| Accesos y widgets | 6 accesos, y los widgets que quepan |
| Módulos | 8 |
| Fotos en el editor | 3 (en la calculadora, 1) |

## Lo que se guarda

Un archivo JSON con tus datos y tus fotos ya reducidas. Al reducirlas se pierden los datos de la cámara, como el lugar y la fecha. La app lo escribe aparte y lo cambia de golpe, para que un corte de luz no lo deje a medias, y conserva una copia de cómo estaba al abrir. Exportar respaldo guarda ese mismo contenido donde tú elijas.

## Volver a dibujar todo

Hace falta una Mac, con Pillow y NumPy en Python para los efectos: los programas de `arte` usan `sips` e `iconutil`, y las tipografías Arial y Helvetica Neue del sistema para sacar las letras de la calculadora.

```bash
python3 arte/dibujar.py
```

```bash
python3 arte/marca.py
```
