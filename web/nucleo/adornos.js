// Los adornos que lleva cada quien: su foto en el portarretratos y su frase. Se dibujan aquí, con las mismas letras de Brisa, y a la calculadora llegan como parte del fondo.
import {codificador} from "./comun.js";
export const FRASE = "Un día a la vez", ANCHO_FRASE = 96;
const FILAS = 16, letra = (pagina, c) => { const d = (pagina[c * 2] | pagina[c * 2 + 1] << 8) - 0x8000, ancho = pagina[d]; return {ancho, punto: (x, y) => pagina[d + 1 + y * Math.ceil(ancho / 4) + (x >> 2)] >> 6 - 2 * (x & 3) & 3}; };

// En uno o dos renglones, con la letra gruesa si cabe y si no con la delgada. null si no cabe de ningún modo
export function renglones(arte, frase) {
  const palabras = [...frase].filter(c => arte.letras.includes(c)).join("").trim().split(/\s+/).filter(Boolean), codigos = codificador(arte);
  for (const fuente of [1, 0]) {
    const {pagina} = arte.fuentes[fuente], mide = t => [...codigos(t)].reduce((n, c) => n + letra(pagina, c).ancho, 0), filas = []; let mejor = null;
    if (mide(palabras.join(" ")) <= ANCHO_FRASE) return {fuente, filas: [palabras.join(" ")]};
    for (let i = 1; i < palabras.length; i++) { const par = [palabras.slice(0, i).join(" "), palabras.slice(i).join(" ")], largo = Math.max(...par.map(mide)); if (largo <= ANCHO_FRASE && (!mejor || largo < mejor)) { mejor = largo; filas.splice(0, 2, ...par); } }
    if (mejor) return {fuente, filas};
  }
  return null;
}
function conFrase(arte, frase) {
  const o = Uint8Array.from(arte.piezas.cristal), r = renglones(arte, frase) ?? renglones(arte, FRASE), codigos = codificador(arte), {pagina} = arte.fuentes[r.fuente];
  r.filas.forEach((t, f) => {
    const l = [...codigos(t)].map(c => letra(pagina, c)); let x = Math.round((108 - l.reduce((n, g) => n + g.ancho, 0)) / 2); const y = r.filas.length === 1 ? 14 : 6 + f * 17;
    for (const g of l) { for (let j = 0; j < FILAS; j++) for (let i = 0; i < g.ancho; i++) { const v = g.punto(i, j), a = v > 1 ? 1 : v / 2, k = ((y + j) * 108 + x + i) * 4; if (a) for (let c = 0; c < 4; c++) o[k + c] = Math.round(255 * a + o[k + c] * (1 - a)); } x += g.ancho; }
  });
  return o;
}
// foto: 108 por 88 puntos en RGB. Sin una, se ve el paisaje de Brisa
function conFoto(arte, foto) {
  const o = Uint8Array.from(arte.piezas.marco), {mascara, brillo} = arte.adornos.marco, rgb = foto ?? paisaje(arte.fondos[0].rgb);
  for (let i = 0; i < 108 * 88; i++) { const m = mascara[i] / 255, b = 1 - brillo[i * 4 + 3] / 255; for (let c = 0; c < 4; c++) { const v = o[i * 4 + c] * (1 - m) + (c < 3 ? rgb[i * 3 + c] : 255) * m; o[i * 4 + c] = Math.min(255, Math.round(v * b + brillo[i * 4 + c])); } }
  return o;
}
function paisaje(rgb) { const o = new Uint8Array(108 * 88 * 3); for (let y = 0; y < 88; y++) for (let x = 0; x < 108; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) s += rgb[((y * 2 + 60 + j) * 320 + x * 2 + 52 + i) * 3 + c]; o[(y * 108 + x) * 3 + c] = s / 4; } return o; }

// El arte de Brisa con esos dos adornos. Va después de los colores, para que la foto no cambie de tono
export function conAdornos(arte, {foto = null, frase = ""} = {}) { let piezas = null; return Object.create(arte, {piezas: {get: () => piezas ??= {...arte.piezas, foto: conFoto(arte, foto), frase: conFrase(arte, frase || FRASE)}}}); }
