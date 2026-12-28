<p align="center"><img src="web/marca/logo.svg" width="420" alt="Brisa"></p>

<p align="center">Un escritorio luminoso para la <b>TI-84 Plus C Silver Edition</b>, y el editor para llenarlo de tu vida: horario, tareas, pendientes, notas y tus fotos.</p>

<p align="center"><img src="docs/editor.png" alt="El editor de Brisa con una semana de clases y, a la derecha, la calculadora mostrando el mismo horario"></p>

> [!IMPORTANT]
> **Brisa ya corre en una TI-84 Plus C Silver Edition real.** Se instaló como aplicación, con herramientas aparte: el editor todavía no la instala, y este repositorio no trae el archivo para hacerlo. El botón «Enviar a la calculadora» lleva tus datos a una que ya tenga Brisa 1.4.
>
> Al probar la 1.4.0 en la calculadora fallaron las teclas F2 a F5, algunas letras se repetían y no encendía directo en Brisa. La 1.4.1 lo corrige, y la 1.4.2 quita un pedazo de ventana que a veces quedaba sobre un icono al cerrarla, pero por ahora solo se ha probado en emuladores. Qué está comprobado y qué falta, en [docs/calculadora.md](docs/calculadora.md).

## Qué hace

| | |
|---|---|
| ![Escritorio](docs/escritorio.png) | **Escritorio.** Reloj con segundero, tu clase de ahora o la próxima, y lo que tienes pendiente con los días que faltan. |
| ![Horario](docs/horario.png) | **Horario.** Abre en el día de hoy y recorre la semana. |
| ![Tareas](docs/tareas.png) | **Tareas.** ENTER las marca como hechas, y el editor se entera. |
| ![Pendientes](docs/pendientes.png) | **Pendientes.** Pruebas, expos, trabajos, eventos o el tipo que escribas, con su descripción y los días que faltan. |
| ![Una nota abierta](docs/nota.png) | **Notas.** Se escriben en la calculadora o en el editor, con acentos y signos como √, ∫, π y ². |
| ![Archivos](docs/archivos.png) | **Archivos.** Abre y borra tus notas, y muestra lo que ocupa cada una. |
| ![Calendario](docs/calendario.png) | **Calendario.** Se abre con ENTER sobre el reloj, y subraya los días con algo pendiente. |
| ![Menú](docs/menu.png) | **Menú.** Todo lo demás, con F1 o APPS. |
| ![Noche](docs/fondo1.png) | **Fondos.** Paisaje, Noche y una foto tuya. El editor guarda hasta tres para que las cambies. |

La barra de abajo se maneja con las teclas de arriba, en el mismo orden: F1 Menú, F2 Archivos, F3 Horario, F4 Tareas y F5 Notas. A la derecha están la hora, la fecha y la batería.

Si la apagas con ON desde Brisa, al encenderla vuelve directo a Brisa. Se puede quitar en Ajustes. Si la apagas desde el sistema de Texas Instruments, enciende ahí, como siempre.

También tiene la app Hoy, que resume tu día, y Ajustes, para el fondo, las burbujas, las animaciones y el encendido.

**Chat** es lo próximo. Por ahora su icono muestra un aviso.

## El editor

- La calculadora de la derecha corre el programa real: lo que cambias se ve ahí al momento, y puedes usarla con sus teclas.
- Todo se guarda solo. Lo que quitas se puede deshacer.
- Si algo no cabe o le falta un dato, lo marca y te dice por qué.
- Reconoce la calculadora cuando la conectas por USB y la enciendes. **Enviar a la calculadora** le lleva tus datos, tus notas y tu foto de fondo, trae las tareas que marcaste y las notas que escribiste allá, y pone el reloj en hora.
- No usa internet ni pide cuentas. Tus datos y tus fotos se quedan en tu equipo.

## Instalar en Mac

Funciona en macOS 11 o posterior, con Intel o Apple Silicon.

1. Descarga el instalador de [Releases](https://github.com/dnnyhr/brisa/releases). El publicado es el 1.2.0; el 1.4.2, que es el de esta página, saldrá cuando termine de probarse en la calculadora. Mientras tanto puedes armarlo tú, como se explica abajo.
2. Ábrelo y arrastra Brisa a Aplicaciones.
3. La primera vez, macOS avisará que no puede verificar al desarrollador, porque la app no está firmada con una cuenta de pago de Apple. Ve a **Ajustes del Sistema → Privacidad y seguridad**, baja hasta el aviso sobre Brisa y elige **Abrir de todos modos**.

Si prefieres no confiar en un archivo ya hecho, ármala tú con las herramientas de línea de comandos de Xcode:

```bash
mac/construir.sh
```

Deja `Brisa.app` y el instalador en `salida/`.

Tus datos quedan en `~/Library/Application Support/Brisa`. Para desinstalar, borra la app y esa carpeta.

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

Usa Brisa tecla por tecla en el emulador y compara cada texto con lo que debería decir en 76 fechas distintas. También revisa que las animaciones no dejen rastro, las reglas del editor y el envío, contra una calculadora simulada, y usa teclas que rebotan como las de verdad. Tarda varios minutos.

```bash
pruebas/app.sh
```

Arma la app de Mac, la usa sola con datos temporales y revisa que guarde, que se recupere de un archivo dañado y que lea el USB.

## Lo que sigue

1. Probar la 1.4.2 en la calculadora real y publicar su instalador.
2. Instalar Brisa desde el editor.
3. Chat.

## Licencia

El código y los dibujos tienen licencia [MIT](LICENSE). La foto de la colina (`web/marca/colina.jpg`) es de un familiar del autor y se usa con su permiso: no entra en la licencia MIT.

Proyecto independiente, sin relación con Texas Instruments ni con Microsoft. TI-84 Plus es marca de Texas Instruments. No incluye ningún programa ni archivo de la calculadora.
