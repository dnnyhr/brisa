# Identidad de Brisa

<img src="../web/marca/icono-512.png" width="180" alt="Icono de Brisa: una gota sobre pasto con un paisaje dentro">

**La idea:** una gota de agua con un paisaje dentro, como Brisa cabe dentro de una calculadora. El estilo es Frutiger Aero, el de mediados de los 2000: vidrio, agua, cielo y pasto.

## Piezas

| Archivo | Uso |
|---|---|
| `gota.svg` | El símbolo solo |
| `logo.svg` | Sobre fondos claros |
| `logo-claro.svg` | Sobre fondos oscuros o fotos |
| `nombre.svg` | El nombre solo, con la gota como punto de la i |
| `icono.svg` | Icono de la app |
| `paisaje.svg` | Colinas dibujadas |
| `icono-*.svg` | Un icono por sección, los mismos de la calculadora |

Están en `web/marca` y salen todos de `arte/marca.py`. Los iconos se dibujan en `arte/objetos.py`: objetos de vidrio, metal y papel con luz suave, sin contornos gruesos, y en el escritorio llevan la flecha de acceso directo.

## Colores

| Nombre | Color | Dónde |
|---|---|---|
| Cielo | `#0046C0` a `#27CDFB` | Fondos y gota |
| Agua | `#1A83DB` a `#0463C0` | Botones principales |
| Hoja | `#8FE02C` a `#0A5C18` | Pasto, listo, en uso |
| Sol | `#FFD23F` | Foco del teclado y avisos |
| Tinta | `#063457` | Texto |

## Reglas

- El brillo va arriba y se corta con un borde neto. La luz que atraviesa sale por abajo.
- El vidrio va sobre imagen, nunca sobre un color plano.
- El texto largo va sobre papel claro, no sobre vidrio.
- El agua son gotas con borde fino y dos reflejos opuestos.
- Los efectos del escritorio van por detrás de todo y no tapan nada que se lea.
- Metro es plano y de dos o tres tintas, sin brillos. Sigilo es cromo: metal oscuro y claro, orgánico, nunca una sola tinta.
