# Brisa y la calculadora real

Brisa corre como aplicación en una TI-84 Plus C Silver Edition real (sistema 4.2) desde el 28 de diciembre de 2026. Aquí está qué se comprobó y qué falta.

## Lo que ya se comprobó en la calculadora real

- El sistema acepta la aplicación firmada y Brisa se abre y se usa. Se instalaron las versiones 1.2, 1.3, 1.4.0, 1.4.1, 1.4.2, 1.5.0, 1.6.0, 1.7.0 y 1.8.0.
- Los datos y las notas enviados desde el editor llegan completos: al leerlos de vuelta son iguales. Las tareas marcadas en la calculadora vuelven al editor.
- Se puede escribir una nota y guardarla: queda en su propia variable y sigue ahí después de reinstalar Brisa.
- Con un programa de prueba aparte se midieron los comandos de la pantalla (puertos 10h y 11h), el reloj (45h a 48h), los valores con que el sistema deja la pantalla y la memoria, y dónde hay RAM libre.

## Lo que falló ahí y se corrigió en la 1.4.1 y la 1.4.2

Con la 1.4.2 se repitieron en la calculadora y ya no pasan. De las teclas de la barra se repitieron F3, F4 y F5.

| Qué pasaba | Por qué | Ahora |
|---|---|---|
| F2 a F5 se movían como flechas | Las líneas del teclado tardan en soltarse, y Brisa leía el grupo siguiente demasiado pronto | Espera cerca del triple de lo que usa [KnightOS](https://github.com/KnightOS/kernel) entre un grupo y otro |
| Una letra salía repetida | Al soltarla, la tecla rebota, y se contaba como otro toque | Una tecla se da por suelta tras 30 ms sin ningún contacto |
| No encendía directo en Brisa | Usaba una llamada del sistema que no está documentada | Brisa duerme la pantalla y el procesador por su cuenta, y despierta con ON |
| Al cerrar una ventana quedaba un pedazo sobre su icono | Si se abría con F3, F4 o F5, al cerrarla solo se redibujaba el icono seleccionado, que podía ser otro | Repone también el de la app que se cierra (1.4.2) |

Los emuladores ahora imitan las líneas lentas y los rebotes: con el programa anterior, las pruebas fallan igual que la calculadora.

## La 1.5.0

El programa ahora ocupa dos páginas y las rutinas que dibujan son otras, más rápidas. En los emuladores, más de once mil pantallas salieron idénticas a las de la 1.4.2, sin contar el texto nuevo de la clase. En la calculadora se instaló sin cambiar las notas ni los datos, y se siente mucho más rápida. Falta repasar ahí, una por una, las notas, el apagado con ON y el texto de la clase.

## La 1.6.0, instalada y sin repasar

Se instaló en la calculadora sin cambiar las notas ni los datos. Falta verla ahí y usarla.

- **Apps** abre otra aplicación de la calculadora con las llamadas del sistema `_FindAppUp` y `_ExecuteApp`, y deja un gancho (`_SetAppChangeHook`) para que, al salir de ella, el sistema vuelva a Brisa. En el emulador esas llamadas están imitadas, así que falta lo principal: verlo en la calculadora. Si algo sale mal, lo esperable es que se reinicie y pierda la RAM; las notas y las aplicaciones están en el archivo.
- La foto de fondo cambió de formato, porque lleva los iconos nuevos: al instalar la 1.6.0 hay que enviarla otra vez.

## La 1.7.0, instalada y sin repasar

- **Pomodoro** guarda la hora en que termina, no los segundos que lleva, y la lee del reloj de la calculadora. Por eso sigue bien aunque se apague. En la calculadora falta ver que el aviso (dos parpadeos de la luz) se note.
- **Salvapantallas.** Dibuja la burbuja fila por fila, con el fondo incluido. Falta ver ahí si se mueve suave y cuánta batería gasta.
- **Sonido.** Brisa puede tocar grabaciones por el puerto de enlace, pero no trae ninguna: la opción solo aparece si quien la arma le da las suyas. El puerto real ya sonó, con otro programa y una bocina con un transistor; los sonidos de Brisa todavía no se han oído ahí.

## La 1.8.0, instalada y sin repasar

Se instaló el 2 de enero de 2027, en 132 segundos, sin cambiar las notas ni los datos. El fondo y el efecto, 27 variables, se leyeron de vuelta y son iguales. Se enviaron con una herramienta propia: desde el editor, el envío de esta versión solo se ha probado contra una calculadora simulada.

Al leer de vuelta apareció algo del sistema de Texas Instruments: si el encabezado de una variable archivada queda partido entre dos páginas de la Flash, por USB devuelve otra parte de la memoria. Escrita de nuevo cae en otro lugar y se lee bien. Ahora el editor también lo hace así, y en el emulador Brisa lee bien una pieza en ese lugar.

Lo demás de esta versión se ha visto solo en el emulador. En la calculadora falta ver:

- **El cursor.** Para dibujarse encima, lee de la pantalla lo que tapa. La lectura del controlador real puede venir desplazada, y eso no se ha medido.
- **Los efectos.** En el emulador, el selector tarda lo mismo con efecto que sin él. Falta ver si ahí también, y cuánto tardan en crecer.
- **El inicio de sesión** y su animación, y la velocidad de las gráficas de la Calculadora.
- **El tamaño.** Ocupa 12 páginas, la mitad que la 1.7.0, que ya se usó ahí. El fondo y el efecto van aparte, en unos 200 KB del archivo.
- **El escritorio.** El fondo cambió de formato, y ahora también Paisaje y Noche se envían desde el editor: después de instalar la 1.8.0 hay que presionar «Guardar cambios» una vez. Con la herramienta propia, comprobando cada pieza, tardó cerca de minuto y medio.
- **Los widgets.** La pecera redibuja un pez por vez; en el emulador toma unas 37 milésimas por paso. Falta ver si se mueve suave.

### Si se te olvida la clave

Deja la calculadora unos minutos sin tocar en la pantalla de la clave: Brisa se cierra sola. Entonces conéctala, quita la clave en el editor y presiona «Guardar cambios». La clave evita que alguien curiosee, pero no cifra nada: las notas siguen en la memoria de la calculadora.

## Lo que se comprobó en emuladores

En dos emuladores (el propio y el núcleo de [Wabbitemu](https://github.com/sputt/wabbitemu)), con la aplicación ya firmada:

- cada pantalla sale idéntica, pixel por pixel;
- funciona en cualquier página de la Flash;
- solo escribe en su propia RAM y al salir deja todo como estaba;
- escribe, archiva y borra notas, y se apaga y enciende con ON.

Ninguno de los dos lleva el sistema de Texas Instruments: las llamadas que Brisa le hace están imitadas.

## La 1.9.0, sin instalar

- **Las rayas del cursor.** En la 1.8.0, al pasar el cursor sobre un efecto que se estaba dibujando salían rayas: se vio en la calculadora. Al quitar la flecha, el programa olvidaba qué pedazo estaba pintando. Se reprodujo en el emulador, y ahí ya no pasa.
- **El efecto** crece una vez, al abrir Brisa, y queda como parte del fondo. Solo los Sigilo conservan un destello, que espera 1500 vueltas del programa después de cada tecla o movimiento del cursor.
- **Los colores y los adornos.** Falta ver en la pantalla real los tonos, y si la lámpara, el CD y el vinil se mueven suave.
- **El fondo** cambió de formato: después de instalarla hay que presionar «Guardar cambios» una vez. Cambiar el efecto, un color o un adorno envía el fondo completo.

## Cómo queda en la calculadora

| Qué | Cómo |
|---|---|
| Páginas de Flash | La primera lleva el encabezado, y ella y las cuatro que siguen, el programa; las demás, letras e imágenes. En la memoria van hacia abajo, y Brisa averigua al abrir dónde quedó. |
| Tamaño | Unos 197 KB. Aparte, unos 178 KB del fondo, hasta 16 KB más si lleva adornos que se mueven, y de 5 a 14 KB del efecto. |
| RAM | E560h a F5FBh, y tus datos justo antes (cerca de 1 KB), en la zona libre entre `FPS` y `OPS`. Si no hay sitio, avisa con el error de memoria del sistema y no empieza. |
| Lo que recuerda | Las tareas marcadas van en la variable `BrisaAju`. Si está archivada, no la toca. |
| Ajustes | Cursor, inicio de sesión, efecto, animaciones, encendido, sonidos, los módulos apagados y la huella de la clave van en `BrisaSis`. Los escribe Brisa o el editor. |
| Foto de perfil | `BrisaUsu`, archivada. Solo la cambia el editor. |
| Calculadora | Las últimas cuentas, la función y las medidas de la gráfica van en `BrisaCal`. |
| Notas | Cada una es una variable archivada, de `BrisaNA` a `BrisaNT`. Las de la Papelera van de `BrisaPA` a `BrisaPT`. |
| Pomodoro | Lo que lleva y sus minutos van en la variable `BrisaPom`. |
| Reposo | En horario de clase, con un Pomodoro andando o si está siempre encendida, a los dos minutos sale el salvapantallas. Si no, tras cinco minutos sin teclas se apaga, y al encenderla vuelve a Brisa. Si quitas el encendido directo en Ajustes, sale sola y el sistema la apaga como siempre. |

## Lo que falta comprobar

- Borrar notas en la calculadora, y que lo que escribes o borras ahí llegue al editor.
- Los niveles de la batería: se supone que el sistema da un número de 0 a 4.
- Que Brisa muestre los datos enviados.
- Ver en la calculadora real una foto enviada, y cambiarla por otra. Al reemplazar variables archivadas, el sistema puede tener que reorganizar la Flash, y eso no se ha visto por USB.
- Instalar Brisa desde el editor, que aún no lo ofrece.

## Enviar tus datos

El programa trae unos datos de fábrica, pero si encuentra la variable `BrisaDat` usa esos. Por eso cambiar tu horario no obliga a instalar Brisa otra vez. El botón hace esto, en orden:

1. Lista lo que hay en la calculadora. Si Brisa no está, se detiene sin escribir nada.
2. Lee `BrisaAju` y pasa al editor las tareas que marcaste allá desde el último envío.
3. Revisa que quede RAM libre: para la variable, para la copia que Brisa hace al abrir y un margen.
4. Escribe `BrisaDat`, la vuelve a leer y compara.
5. Pone el reloj con la hora de tu equipo, y lo lee para confirmarlo.
6. Iguala las notas de los dos lados y lee de vuelta cada una que escribe.
7. Iguala los ajustes de `BrisaSis` y, si cambió, envía la foto de perfil.
8. Si cambiaste el fondo, el acomodo o el efecto, los envía, y borra lo que sobre del efecto anterior.

No escribe ninguna otra variable. Si la última Brisa que abriste en la calculadora es anterior a la 1.4, manda los datos y avisa que esa no los lee, sin enviar notas ni fondo.

Una nota que escribiste en la calculadora nunca se pisa: si la misma cambió en los dos lados, quedan las dos.

Al abrir, Brisa revisa la marca, el formato y el tamaño de `BrisaDat` antes de copiarla a la RAM. Si está dañada, usa los datos de fábrica. También la lee si la archivas.

## El fondo y el efecto

El fondo no cabe en la RAM, así que va al archivo en 26 variables, de `BrisaFA` a `BrisaFZ`: 23 trozos de hasta 8 KB, dos para los adornos que se mueven y una ficha con los colores, los lugares y el nombre. Todas llevan la misma huella. Brisa solo lo usa si están las 26, archivadas y con la misma huella; si no, dice que falta el fondo y que se envía desde la app.

Al cambiarlo, el editor primero anula la ficha anterior y escribe la nueva de última. Así, si el envío se corta, no queda una mezcla de dos fondos que parezca entera. La calculadora guarda uno a la vez.

El efecto va en hasta cuatro variables, de `BrisaEA` a `BrisaED`. Solo dicen en qué orden aparece cada punto: el efecto ya terminado está pintado en el fondo. Si falta una, o es de otro acomodo, el fondo sale completo desde el principio.

Brisa lee los puntos directo de la Flash, fila por fila.

El protocolo está en `web/editor/usb.js`, sin dependencias, y es el mismo para la app de Mac y el navegador. En la app los bytes pasan por `mac/Enlace.swift`, y en el navegador por WebUSB.

## Reconocer la calculadora

La app de Mac lee la lista de dispositivos USB del sistema (`mac/Calculadora.swift`): busca el fabricante 0451h, Texas Instruments, con un producto de E000h a EFFFh. Mientras no presiones el botón, no abre la conexión.

Con un programa abierto, la calculadora no contesta por USB: sal de Brisa desde su Menú antes de guardar los cambios. Se apaga sola a los pocos minutos, y entonces desaparece de la lista. Es normal: enciéndela y vuelve a aparecer.
