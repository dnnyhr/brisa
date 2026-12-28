<p align="center"><img src="web/marca/logo.svg" width="420" alt="Brisa"></p>

<p align="center">Un escritorio luminoso para la <b>TI-84 Plus C Silver Edition</b>, y el editor para llenarlo de tu vida: horario, tareas, exámenes, fórmulas y tus fotos.</p>

<p align="center"><img src="docs/editor.png" alt="El editor de Brisa con una semana de clases y, a la derecha, la calculadora mostrando el mismo horario"></p>

> [!IMPORTANT]
> **El editor todavía no instala Brisa en la calculadora, y este repositorio no trae el archivo para instalarla.** Brisa ya corre en una TI-84 Plus C Silver Edition real, armada como aplicación y enviada con herramientas aparte. El botón «Enviar a la calculadora» lleva tus datos a una que ya la tenga, desde la versión 1.2. Se probó con una calculadora simulada, aún no con una real. Los detalles están en [docs/calculadora.md](docs/calculadora.md).

## Qué hace

| | |
|---|---|
| ![Escritorio](docs/escritorio.png) | **Escritorio.** Reloj con segundero, tu próxima clase y los días que faltan para el examen. |
| ![Horario](docs/horario.png) | **Horario.** Abre en el día de hoy y recorre la semana. |
| ![Tareas](docs/tareas.png) | **Tareas.** ENTER las marca como hechas, y el editor se entera. |
| ![Fórmulas](docs/formulas2.png) | **Fórmulas.** Por materia, con signos como √, ∫, π y ². |
| ![Menú](docs/menu.png) | **Menú.** Se abre con APPS o bajando desde los iconos. |
| ![Noche](docs/fondo1.png) | **Fondos.** Paisaje, Noche y hasta tres fotos tuyas. |

También tiene la app Hoy, que resume tu día, y Ajustes, para el fondo, las burbujas y las animaciones.

**Chat** es lo próximo. Por ahora su icono muestra un aviso.

## El editor

- La calculadora de la derecha corre el programa real: lo que cambias se ve ahí al momento, y puedes usarla con sus teclas.
- Todo se guarda solo. Lo que quitas se puede deshacer.
- Si algo no cabe o le falta un dato, lo marca y te dice por qué.
- Reconoce la calculadora cuando la conectas por USB y la enciendes. **Enviar a la calculadora** le lleva tus datos, trae las tareas que marcaste allá y pone el reloj en hora.
- No usa internet ni pide cuentas. Tus datos y tus fotos se quedan en tu equipo.

## Instalar en Mac

Funciona en macOS 11 o posterior, con Intel o Apple Silicon.

1. Descarga `Brisa-1.2.0.dmg` de [Releases](https://github.com/dnnyhr/brisa/releases).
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

Usa Brisa tecla por tecla en el emulador y compara cada texto con lo que debería decir en 76 fechas distintas. También revisa que las animaciones no dejen rastro, las reglas del editor y el envío, contra una calculadora simulada. Tarda unos dos minutos.

```bash
pruebas/app.sh
```

Arma la app de Mac, la usa sola con datos temporales y revisa que guarde, que se recupere de un archivo dañado y que lea el USB.

## Lo que sigue

1. Probar el envío en una calculadora real.
2. F1 a F5 en la barra, calendario, y Pendientes en lugar de Exámenes.
3. Notas que se escriben en la calculadora, con su explorador de archivos.
4. Abrir Brisa al encender la calculadora, con un interruptor en Ajustes.
5. Instalarla desde el editor.
6. Chat.

## Licencia

El código y los dibujos tienen licencia [MIT](LICENSE). La foto de la colina (`web/marca/colina.jpg`) es de un familiar del autor y se usa con su permiso: no entra en la licencia MIT.

Proyecto independiente, sin relación con Texas Instruments ni con Microsoft. TI-84 Plus es marca de Texas Instruments. No incluye ningún programa ni archivo de la calculadora.
