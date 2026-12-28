# Brisa y la calculadora real

Hoy Brisa corre solo en un emulador propio y mínimo, que imita lo que el programa necesita: el procesador Z80, la pantalla, el teclado, el reloj y la memoria por páginas. Que funcione ahí no garantiza que funcione en la calculadora.

## Lo que falta comprobar

| Qué | Por qué importa |
|---|---|
| Pantalla (puertos 10h y 11h) | El orden de los comandos y las esperas son los que se conocen, pero no se han medido. |
| Reloj (puertos 45h a 48h) | De ahí salen la hora y los widgets. |
| Memoria | El programa usa C000h a C2FFh, un lugar provisional. En la calculadora podría pisar datos del sistema. |
| Lo que recuerda al salir | Son 29 bytes en C200h que ahí no sobrevivirían. Habrá que guardarlos en una variable. |
| Páginas de Flash | Ocupa unos 290 KB, y unos 130 KB más por cada foto. |
| Encabezado y firma | Falta empaquetarla como aplicación. |

Por eso el editor no ofrece instalarla: un programa en ensamblador con un error puede borrar la memoria RAM de la calculadora.

## Lo que sí hace el editor

Reconoce la calculadora. En la app de Mac lee la lista de dispositivos USB del sistema (`mac/Calculadora.swift`): busca el fabricante 0451h, Texas Instruments, con un producto de E000h a EFFFh. No abre la conexión, no lee archivos y no escribe nada.

La calculadora se apaga sola a los pocos minutos, y entonces desaparece de esa lista. Es normal: enciéndela y vuelve a aparecer.
