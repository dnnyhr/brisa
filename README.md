<p align="center"><img src="web/marca/logo.svg" width="420" alt="Brisa"></p>

<p align="center">Un escritorio luminoso para la <b>TI-84 Plus C Silver Edition</b>, y el editor para llenarlo de tu vida: horario, tareas, pendientes, notas y tus fotos.</p>

<p align="center"><img src="docs/editor.png" alt="El editor de Brisa acomodando los widgets del escritorio y, a la derecha, la calculadora mostrando lo mismo"></p>

> [!IMPORTANT]
> **Brisa ya corre en una TI-84 Plus C Silver Edition real.** El editor todavía no la instala: el archivo para la calculadora está en [Releases](https://github.com/dnnyhr/brisa/releases/latest), y abajo se explica [cómo ponerlo](#instalar-en-la-calculadora). Después, el botón «Guardar cambios» le lleva tus datos, tu fondo y tu efecto.
>
> Las versiones anteriores ya se probaron ahí: las ventanas abren y cierran limpias con las teclas de la barra, cada toque escribe una sola letra, las notas se guardan y al encenderla vuelve directo a Brisa. Lo que todavía falta comprobar está en [docs/calculadora.md](docs/calculadora.md).
>
> La 1.8.0 trae inicio de sesión con foto y clave, cursor, panel de control, calculadora, papelera, nueve efectos, widgets que acomodas desde el editor y módulos que se apagan. Ya se instaló en la calculadora y el fondo llegó completo, pero lo nuevo solo se ha probado a fondo en el emulador.
>
> En el código ya está la 1.9.0: colores según tu fondo, seis adornos y el efecto como parte del fondo. También corrige las rayas que el cursor dejaba sobre los efectos. Todavía no se ha instalado en la calculadora.

## Qué hace

| | |
|---|---|
| ![Escritorio](docs/escritorio.png) | **Escritorio.** Reloj con segundero, tu clase de ahora con los minutos que le quedan, o la próxima, y lo que tienes pendiente con los días que faltan. |
| ![Inicio de sesión](docs/inicio.png) | **Inicio de sesión.** Tu foto, tu nombre y el mismo fondo de tu escritorio. Puede pedir una clave de hasta 8 números, y se puede quitar. La foto se cambia desde el editor. |
| ![Widgets](docs/widgets.png) | **Widgets.** La luna de hoy, una pecera, el mes, el Pomodoro y lo que te falta por hacer. Tú eliges cuáles van, y dónde. |
| ![Colores y adornos](docs/colores.png) | **Colores y adornos.** Las ventanas, la barra, el botón Menú y el efecto toman el color de tu fondo, o el que elijas. De adorno hay un portarretratos con tu foto, una frase tuya, una planta, una lámpara de lava, un CD y un vinil. |
| ![Horario](docs/horario.png) | **Horario.** Abre en el día de hoy y recorre la semana. |
| ![Tareas](docs/tareas.png) | **Tareas.** ENTER las marca como hechas, y el editor se entera. |
| ![Pendientes](docs/pendientes.png) | **Pendientes.** Pruebas, expos, trabajos, eventos o el tipo que escribas, con su descripción y los días que faltan. |
| ![Una nota abierta](docs/nota.png) | **Notas.** Se escriben en la calculadora o en el editor, con acentos y signos como √, ∫, π y ². |
| ![Archivos](docs/archivos.png) | **Archivos.** Abre tus notas y muestra lo que ocupa cada una. Lo que borras va a la Papelera, y de ahí se puede recuperar. |
| ![Calendario](docs/calendario.png) | **Calendario.** Se abre con ENTER sobre el reloj, y subraya los días con algo pendiente. |
| ![Calculadora](docs/calculadora.png) | **Calculadora.** Está en Apps: cuentas, gráficas y conversiones sin salir de Brisa. |
| ![Pomodoro](docs/pomodoro.png) | **Pomodoro.** Está en Apps. La burbuja se vacía mientras trabajas, y sigue contando aunque abras otra cosa o la apagues. |
| ![Salvapantallas](docs/salvapantallas.png) | **Salvapantallas.** Sale a los dos minutos sin teclas, entre tu primera y tu última clase del día o con un Pomodoro andando. Fuera de eso, la calculadora se duerme a los cinco minutos. |
| ![Panel de control](docs/ajustes.png) | **Ajustes.** Un panel de control: pantalla, cursor, cuenta, energía y equipo. |
| ![Menú](docs/menu.png) | **Menú.** Todo lo demás, con F1 o APPS. |
| ![Noche](docs/fondo1.png) | **Fondos.** Paisaje, Noche o una foto tuya. El editor los guarda todos, y la calculadora solo el que elijas. |

### Efectos

El escritorio puede tener un dibujo que crece poco a poco, por detrás de los iconos y de los widgets. Al presionar una tecla se detiene, para no hacerte esperar. Se elige en el editor, que le manda a la calculadora solo ese. Allá se puede apagar y encender, en Ajustes, en Pantalla.

| Aero | Metro | Sigilo |
|---|---|---|
| ![Pradera](docs/aero.png) | ![Mata](docs/metro.png) | ![Espinas](docs/sigilo.png) |
| Aurora, Pradera y Gotas | Caligrafía, Mata y Cintas | Cromo líquido, Espinas y Esquinas |

### Con flechas o con cursor

La barra de abajo se maneja con las teclas de arriba, en el mismo orden: F1 Menú, F2 Archivos, F3 Horario, F4 Tareas y F5 Notas. A la derecha están la hora, la fecha y la batería.

Si la apagas con ON desde Brisa, al encenderla vuelve directo a Brisa. Se puede quitar en Ajustes. Si la apagas desde el sistema de Texas Instruments, enciende ahí, como siempre.

En Ajustes puedes encender un cursor: las flechas lo mueven y ENTER hace clic. CLEAR cierra ventanas, pero no sale de Brisa: para eso está «Salir a la calculadora», en el Menú.

También tiene la app Hoy, que resume tu día.

**Apps** es una carpeta con la Calculadora, el Pomodoro y las otras aplicaciones de la calculadora, como PacMan o Solitario. Brisa las abre y, al salir de ellas, debería volver. Eso solo se ha probado en el emulador, que imita las llamadas al sistema: falta verlo en la calculadora.

### Tu escritorio y tus módulos

En el editor, **Escritorio** muestra la pantalla de la calculadora, y ahí arrastras los accesos y los widgets a donde quieras. Puedes quitarlos, agregar otros o cambiar uno por otro. Las flechas de la calculadora se adaptan solas al nuevo orden. Ahí mismo, en **Colores**, cambias lo que es azul en Brisa; si no tocas nada, se queda como siempre. En **Módulos** apagas las partes que no usas, como el Pomodoro: desaparecen de la calculadora y vuelven iguales cuando las enciendes. Nada de esto obliga a instalar Brisa otra vez.

## El editor

- La calculadora de la derecha corre el programa real: lo que cambias se ve ahí al momento, y puedes usarla con sus teclas.
- Todo se guarda solo. Lo que quitas se puede deshacer.
- Si algo no cabe o le falta un dato, lo marca y te dice por qué.
- Reconoce la calculadora cuando la conectas por USB y la enciendes. **Guardar cambios** le lleva tus datos, tus notas, tu escritorio con su fondo y su efecto, y tus ajustes, trae las tareas que marcaste, las notas que escribiste y los ajustes que cambiaste allá, y pone el reloj en hora.
- Si falta pasar algo, dice «Cambios sin guardar», y la app de Mac pregunta antes de salir.
- No usa internet ni pide cuentas. Tus datos y tus fotos se quedan en tu equipo.

## Instalar en Mac

Funciona en macOS 11 o posterior, con Intel o Apple Silicon.

1. Descarga `Brisa-1.8.0.dmg` de [Releases](https://github.com/dnnyhr/brisa/releases/latest).
2. Ábrelo y arrastra Brisa a Aplicaciones.
3. La primera vez, macOS avisará que no puede verificar al desarrollador, porque la app no está firmada con una cuenta de pago de Apple. Ve a **Ajustes del Sistema → Privacidad y seguridad**, baja hasta el aviso sobre Brisa y elige **Abrir de todos modos**.

Si prefieres no confiar en un archivo ya hecho, ármala tú con las herramientas de línea de comandos de Xcode:

```bash
mac/construir.sh
```

Deja `Brisa.app` y el instalador en `salida/`.

Tus datos quedan en `~/Library/Application Support/Brisa`. Para desinstalar, borra la app y esa carpeta.

## Instalar en la calculadora

Es solo para la **TI-84 Plus C Silver Edition**. Se ha usado en una, con el sistema 4.2. Ocupa unos 197 KB del archivo, más unos 200 KB del fondo y el efecto, que le manda el editor. Hasta que lleguen, Brisa solo dice que le falta el fondo.

1. Haz un respaldo de lo que no quieras perder.
2. Descarga `Brisa-1.8.0.8xk` de [Releases](https://github.com/dnnyhr/brisa/releases/latest).
3. Envíalo por USB con [TI Connect CE](https://education.ti.com/en/customer-support/knowledge-base/ti-83-84-plus-family/product-usage/37036), el programa de Texas Instruments, que es compatible con este modelo. Este paso no se ha probado: la calculadora de las pruebas recibió Brisa con una herramienta propia.
4. Abre Brisa con la tecla APPS. Sal una vez, desde su Menú, para que el editor reconozca la versión. Luego presiona «Guardar cambios» en el editor: le lleva el fondo, que es lo que le falta para mostrar el escritorio.

Si ya tenías otra Brisa, bórrala antes: las notas no se pierden. Usa el editor de la misma versión, porque el fondo cambió de formato. Trae un horario de ejemplo, que desaparece cuando envías el tuyo. Para quitar Brisa, bórrala en la calculadora desde la administración de memoria (2ND y MEM), en Apps.

La firma del archivo usa una llave de Texas Instruments que la comunidad de calculadoras publicó hace años. Ni la llave ni la herramienta que firma están en este repositorio. TI no hizo ni aprobó Brisa.

## Usarlo en el navegador

El mismo editor funciona como página, sin instalar nada:

```bash
python3 -m http.server 8080 --bind 127.0.0.1 --directory web
```

Ábrelo en `http://127.0.0.1:8080`. Ahí se guarda en el navegador, así que conviene exportar un respaldo de vez en cuando. Para buscar la calculadora necesita Chrome o Edge, y no se ha probado con una calculadora real. En la app de Mac sí se probó que la reconoce.

## Cómo está hecho

| Carpeta | Qué tiene |
|---|---|
| [`web/nucleo`](web/nucleo) | El programa en Z80 (`brisa.asm`), un ensamblador, un emulador y lo que une programa y datos. JavaScript sin dependencias. |
| [`web/editor`](web/editor) | El editor. |
| [`web/marca`](web/marca) | La gota, el nombre, los iconos y los fondos. |
| [`mac`](mac) | La app de Mac: una ventana, los archivos y el USB. Swift sin dependencias. |
| [`arte`](arte) | Los programas que dibujan todo: letras, iconos, ventanas, animaciones y marca. |
| [`pruebas`](pruebas) | Las pruebas. |

Los detalles están en [docs/como-funciona.md](docs/como-funciona.md) y la identidad en [docs/identidad.md](docs/identidad.md).

## Pruebas

```bash
npm test
```

Usa Brisa tecla por tecla en el emulador y compara cada texto con lo que debería decir en 79 fechas distintas. También revisa que las animaciones no dejen rastro, las reglas del editor y el envío, contra una calculadora simulada, y usa teclas que rebotan como las de verdad. Tarda varios minutos.

```bash
pruebas/app.sh
```

Arma la app de Mac, la usa sola con datos temporales y revisa que guarde, que se recupere de un archivo dañado y que lea el USB.

## Lo que sigue

1. Instalar Brisa desde el editor.
2. Chat y sincronizar por internet, con un accesorio aparte.

## Licencia

El código y los dibujos tienen licencia [MIT](LICENSE). La foto de la colina (`web/marca/colina.jpg`) es de un familiar del autor y se usa con su permiso: no entra en la licencia MIT.

La pecera está hecha con dos fotos de Wikimedia Commons en dominio público: [un pez payaso](https://commons.wikimedia.org/wiki/File:Common_clownfish.jpg) y [un pez cirujano azul](https://commons.wikimedia.org/wiki/File:Paracanthurus_hepatus_244215093.jpg) (CC0). `arte/pecera.py` las recorta.

Proyecto independiente, sin relación con Texas Instruments ni con Microsoft. TI-84 Plus es marca de Texas Instruments. No incluye ningún programa de Texas Instruments.
