// La calculadora de la vista previa: una foto de una TI-84 Plus C Silver Edition de verdad, con su pantalla encendida y sus 50 teclas.
import {ON} from "../nucleo/emulador.js";
import {h} from "./util.js";
const ANCHO = 1154, ALTO = 2613;
// nombre, código, y dónde está en la foto: izquierda, arriba, derecha, abajo
const TECLAS = [
  ["Y=", 0x64, 134, 906, 282, 960], ["WINDOW", 0x63, 320, 916, 467, 976], ["ZOOM", 0x62, 505, 922, 651, 978], ["TRACE", 0x61, 690, 914, 837, 974], ["GRAPH", 0x60, 873, 903, 1023, 963],
  ["2ND", 0x65, 135, 1118, 287, 1206], ["MODE", 0x66, 317, 1144, 471, 1230], ["DEL", 0x67, 500, 1150, 657, 1234],
  ["ALPHA", 0x57, 135, 1252, 286, 1341], ["X,T,θ,n", 0x47, 318, 1277, 471, 1362], ["STAT", 0x37, 500, 1282, 657, 1368],
  ["Arriba", 0x03, 820, 1053, 945, 1168, "redonda"], ["Abajo", 0x00, 820, 1248, 945, 1355, "redonda"], ["Izquierda", 0x01, 703, 1143, 815, 1263, "redonda"], ["Derecha", 0x02, 940, 1143, 1060, 1263, "redonda"],
  ["MATH", 0x56, 135, 1380, 288, 1474], ["APPS", 0x46, 317, 1408, 471, 1498], ["PRGM", 0x36, 501, 1416, 657, 1502], ["VARS", 0x26, 686, 1406, 840, 1495], ["CLEAR", 0x16, 870, 1382, 1026, 1474],
  ["x⁻¹", 0x55, 135, 1514, 288, 1608], ["SIN", 0x45, 317, 1542, 471, 1631], ["COS", 0x35, 501, 1548, 657, 1636], ["TAN", 0x25, 686, 1540, 840, 1630], ["^", 0x15, 870, 1516, 1026, 1608],
  ["x²", 0x54, 135, 1648, 288, 1742], [",", 0x44, 317, 1674, 471, 1763], ["(", 0x34, 501, 1680, 657, 1768], [")", 0x24, 686, 1672, 840, 1760], ["÷", 0x14, 872, 1654, 1026, 1746],
  ["LOG", 0x53, 135, 1783, 288, 1878], ["7", 0x43, 318, 1808, 475, 1932], ["8", 0x33, 503, 1816, 659, 1940], ["9", 0x23, 688, 1808, 846, 1931], ["×", 0x13, 876, 1786, 1034, 1880],
  ["LN", 0x52, 135, 1928, 290, 2024], ["4", 0x42, 318, 1988, 475, 2113], ["5", 0x32, 503, 1998, 661, 2123], ["6", 0x22, 688, 1988, 850, 2114], ["−", 0x12, 878, 1932, 1034, 2025],
  ["STO", 0x51, 135, 2073, 290, 2168], ["1", 0x41, 318, 2173, 475, 2298], ["2", 0x31, 503, 2180, 661, 2306], ["3", 0x21, 690, 2173, 850, 2298], ["+", 0x11, 880, 2073, 1038, 2168],
  ["ON", ON, 147, 2225, 295, 2340], ["0", 0x40, 318, 2353, 477, 2476], [".", 0x30, 505, 2362, 662, 2485], ["(−)", 0x20, 690, 2353, 853, 2476], ["ENTER", 0x10, 876, 2216, 1022, 2374]];
// Lo que hacen en Brisa, para quien no ve la foto
const HACEN = {"Y=": "menú", WINDOW: "archivos", ZOOM: "horario", TRACE: "tareas", GRAPH: "notas", APPS: "abre el menú", CLEAR: "volver", ENTER: "abrir", DEL: "borrar", ON: "apagar o encender"};

export function ponerTeclado(lugar, lienzo, pantalla) {
  const por = new Map(), p = (v, t) => v * 100 / t + "%"; let marca = "";
  for (const [nombre, k, x, y, x2, y2, clase = ""] of TECLAS) {
    const w = x2 - x, alto = y2 - y, soltar = () => pantalla.subir(k);
    const b = h("button", {type: "button", className: clase, tabIndex: -1, ariaLabel: nombre + (HACEN[nombre] ? ", " + HACEN[nombre] : ""), onpointerup: soltar, onpointercancel: soltar,
      onpointerdown: e => { if (e.button) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); lienzo.focus({preventScroll: true}); pantalla.bajar(k); },
      onclick: e => { if (!e.detail) { pantalla.bajar(k); pantalla.subir(k); } }});
    b.dataset.tecla = nombre; Object.assign(b.style, {left: p(x, ANCHO), top: p(y, ALTO), width: p(w, ANCHO), height: p(alto, ALTO), backgroundSize: `${ANCHO * 100 / w}% ${ALTO * 100 / alto}%`, backgroundPosition: `${p(x, ANCHO - w)} ${p(y, ALTO - alto)}`});
    por.set(k, b); lugar.append(b);
  }
  // Se hunden las que están presionadas, también las que vienen del teclado de la computadora
  return teclas => { const ahora = teclas ? [...teclas].join() : ""; if (ahora === marca) return; marca = ahora; for (const [k, b] of por) b.classList.toggle("hundida", !!teclas?.has(k)); };
}
