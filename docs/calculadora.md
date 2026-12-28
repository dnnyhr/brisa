# Brisa y la calculadora real

Brisa corre como aplicación en una TI-84 Plus C Silver Edition real (sistema 4.2) desde el 28 de diciembre de 2026. Aquí está qué se comprobó y qué falta.

## Lo que ya se comprobó

En la calculadora real: el sistema acepta la aplicación firmada, de 33 páginas (tres fondos), y Brisa se usa completa. Antes, con un programa de prueba aparte, se midieron los comandos de la pantalla (puertos 10h y 11h), el reloj (45h a 48h), los valores con que el sistema deja la pantalla y la memoria, y dónde hay RAM libre.

En dos emuladores (el propio y el núcleo de [Wabbitemu](https://github.com/sputt/wabbitemu)), con la aplicación ya firmada:

- cada pantalla sale idéntica, pixel por pixel;
- funciona en cualquier página de la Flash;
- solo escribe en su propia RAM y al salir deja todo como estaba.

Ninguno de los dos lleva el sistema de Texas Instruments: las cuatro llamadas que Brisa le hace están imitadas.

## Cómo queda en la calculadora

| Qué | Cómo |
|---|---|
| Páginas de Flash | La primera lleva el encabezado y el programa; las demás, letras e imágenes. En la memoria van hacia abajo, y Brisa averigua al abrir dónde quedó. |
| Tamaño | Unos 390 KB con los dos fondos incluidos, y unos 150 KB más por cada foto. |
| RAM | F000h a F21Ch, y tus datos justo antes (cerca de 1 KB), en la zona libre entre `FPS` y `OPS`. Si no hay sitio, avisa con el error de memoria del sistema y no empieza. |
| Lo que recuerda | Las tareas marcadas, el fondo y los ajustes van en la variable `BrisaCfg`. Si está archivada, no la toca. |
| Reposo | Tras cinco minutos sin teclas sale sola, y el sistema apaga la calculadora como siempre. |

## Lo que falta comprobar

- El botón «Enviar a la calculadora» con una calculadora real. Los bytes son los mismos que manda un programa aparte que ya funcionó con ella.
- Instalar Brisa desde el editor, que aún no lo ofrece.

## Enviar tus datos

El programa trae unos datos de fábrica, pero si encuentra la variable `BrisaDat` usa esos. Por eso cambiar tu horario no obliga a instalar Brisa otra vez. El botón hace esto, en orden:

1. Lista lo que hay en la calculadora. Si Brisa no está, se detiene sin escribir nada.
2. Lee `BrisaCfg` y pasa al editor las tareas que marcaste allá desde el último envío.
3. Revisa que quede RAM libre: para la variable, para la copia que Brisa hace al abrir y un margen.
4. Escribe `BrisaDat`, la vuelve a leer y compara. No escribe ninguna otra variable.
5. Pone el reloj con la hora de tu equipo.

Al abrir, Brisa revisa la marca, el formato y el tamaño de `BrisaDat` antes de copiarla a la RAM. Si está dañada, usa los datos de fábrica. También la lee si la archivas.

Las fotos no viajan así: son unos 150 KB cada una y van dentro del programa.

El protocolo está en `web/editor/usb.js`, sin dependencias, y es el mismo para la app de Mac y el navegador. En la app los bytes pasan por `mac/Enlace.swift`, y en el navegador por WebUSB.

## Reconocer la calculadora

La app de Mac lee la lista de dispositivos USB del sistema (`mac/Calculadora.swift`): busca el fabricante 0451h, Texas Instruments, con un producto de E000h a EFFFh. Mientras no presiones el botón, no abre la conexión.

Con un programa abierto, la calculadora no contesta por USB: sal de Brisa con CLEAR antes de enviar. Se apaga sola a los pocos minutos, y entonces desaparece de la lista. Es normal: enciéndela y vuelve a aparecer.
