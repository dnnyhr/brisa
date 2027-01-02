// El escritorio de cada quien: qué accesos y widgets tiene, dónde van, y todo lo que de eso depende. La calculadora recibe un solo fondo y un solo efecto, ya armados.
import {huella, codificador} from "./comun.js";
import {ACCESOS, WIDGETS, DISENO} from "./datos.js";
import {LARGO_TINTA} from "./tonos.js";
const W = 320, PW = 60, PH = 80, BARRA = 200, PAGINA = 16384, MITAD = 8192;
const w = n => [n & 255, n >> 8 & 255], ceros = (n, v = 0) => new Array(n).fill(v), c565 = (r, g, b) => Math.round(r * 31 / 255) << 11 | Math.round(g * 63 / 255) << 5 | Math.round(b * 31 / 255);

const UTILES = WIDGETS.filter(t => !t.adorno);
// Los lugares, como los numera el programa: 0 a 5 los accesos, y desde el 6 los widgets, en el orden de WIDGETS, sin los de adorno. null si ahí no hay nada
export function lugares({accesos, widgets}) {
  return [...Array.from({length: 6}, (_, i) => accesos[i] && {...accesos[i], w: PW, h: PH}), ...UTILES.map(t => { const x = widgets.find(v => v.id === t.id); return x && {...x, w: t.w, h: t.h}; })].map(v => v ?? null);
}
const adornosDe = ({widgets}) => widgets.flatMap(x => { const t = WIDGETS.find(t => t.id === x.id); return t.adorno ? [{...x, w: t.w, h: t.h}] : []; });

// Lo que va encima del fondo, ya en su lugar: 4 bytes por punto, color multiplicado y opacidad. Y aparte, los accesos elegidos
export function componer(arte, diseno, letras) {
  const fondo = new Uint8Array(W * 240 * 4), elegidos = new Uint8Array(6 * PW * PH * 4), {piezas} = arte;
  const pon = (pieza, ancho, x, y) => { const alto = pieza.length / 4 / ancho; for (let j = 0; j < alto; j++) fondo.set(pieza.subarray(j * ancho * 4, (j + 1) * ancho * 4), ((y + j) * W + x) * 4); };
  diseno.accesos.forEach(({id, x, y}, i) => { const a = piezas.accesos.find(a => a.id === id)[letras]; pon(a[0], PW, x, y); elegidos.set(a[1], i * PW * PH * 4); });
  for (const {id, x, y} of diseno.widgets) pon(piezas[id] ?? (id === "foto" ? piezas.marco : piezas.cristal), WIDGETS.find(t => t.id === id).w, x, y);
  pon(piezas.barra, W, 0, BARRA); return {fondo, elegidos};
}

// ---------- A dónde va cada flecha: abajo, izquierda, derecha y arriba. 254 nada, 255 el menú, que está debajo de todo
const MOVER = [3, 254, 1, 254, 4, 0, 2, 254, 5, 1, 6, 254, 255, 254, 4, 0, 255, 3, 5, 1, 255, 4, 7, 2, 7, 2, 254, 254, 8, 5, 254, 6, 255, 5, 254, 7, ...ceros(4 * (UTILES.length - 3), 254)];
export const esDeFabrica = d => JSON.stringify(d) === JSON.stringify(DISENO);
export function mover(diseno) {
  if (esDeFabrica(diseno)) return MOVER;
  const L = lugares(diseno), hueco = (a, la, b, lb) => Math.max(0, a - b - lb, b - a - la);  // lo que separa a dos tramos; 0 si se tapan
  return conecta(L, L.flatMap((p, i) => [[0, 1], [-1, 0], [1, 0], [0, -1]].map(([dx, dy], k) => {
    if (!p) return 254; let mejor = k ? 254 : 255, menos = Infinity;
    L.forEach((q, j) => {
      if (!q || i === j) return; const ax = q.x + q.w / 2 - p.x - p.w / 2, ay = q.y + q.h / 2 - p.y - p.h / 2, lejos = dx ? ax * dx : ay * dy, lado = dx ? hueco(p.y, p.h, q.y, q.h) : hueco(p.x, p.w, q.x, q.w);
      if (lejos <= 4 || dy && lado > 12) return; const n = lejos + lado * 3 + (dx ? Math.abs(ay) : Math.abs(ax)) * .5; if (n < menos) { menos = n; mejor = j; }
    }); return mejor;
  })));
}
// Desde cualquier lugar se tiene que poder llegar a todos los demás. Si uno quedó aislado, se le agrega el camino más natural; al menú no se le quita ninguno
function conecta(L, M) {
  const hay = L.flatMap((p, i) => p ? [i] : []), desde = (m, i) => { const v = new Set([i]); for (const a of v) for (let k = 0; k < 4; k++) if (m[a * 4 + k] < 200) v.add(m[a * 4 + k]); return v; }, total = m => hay.reduce((n, i) => n + desde(m, i).size, 0);
  for (let t = total(M); t < hay.length ** 2;) {
    let mejor = null, menos = Infinity; const inicio = hay.find(i => desde(M, i).size < hay.length), llega = desde(M, inicio);
    for (const a of llega) for (const b of hay) {
      if (llega.has(b)) continue; const dx = L[b].x + L[b].w / 2 - L[a].x - L[a].w / 2, dy = L[b].y + L[b].h / 2 - L[a].y - L[a].h / 2;
      for (const [k, va] of [dy, -dx, dx, -dy].entries()) { const hoy = M[a * 4 + k], n = Math.hypot(dx, dy) * 2 - va + (va <= 0 ? 400 : 0) + (hoy < 200 ? 150 : 0); if (hoy === 255 || n >= menos) continue; const m = M.with(a * 4 + k, b); if (total(m) > t) { menos = n; mejor = m; } }
    }
    if (!mejor) return M; M = mejor; t = total(M);
  }
  return M;
}

// ---------- Los pasos de cada ventana al abrir y al cerrar, los del menú y los marcos de los widgets. Rectángulos: x, y, alto, ancho y color; 0 repone el fondo
const BORDE = c565(0x6f, 0xbf, 0xe6), CUERPO = c565(0xf7, 0xfc, 0xff);
const borde = ([x, y, a, h]) => [[x, y, a, 2, BORDE], [x, y + h - 2, a, 2, BORDE], [x, y + 2, 2, h - 4, BORDE], [x + a - 2, y + 2, 2, h - 4, BORDE]];
const falta = ([x, y, a, h], [b, c, d, e], color) => [[x, y, a, c - y, color], [x, c + e, a, y + h - c - e, color], [x, c, b - x, e, color], [b + d, c, x + a - b - d, e, color]].filter(r => r[2] > 0 && r[3] > 0);
function ventana(celda, acceso, [VX, VY, VW, VH]) {
  const red = v => { const f = Math.floor(v), d = v - f; return d > .5 || d === .5 && f & 1 ? f + 1 : f; };  // como redondea Python
  const pasos = [0, .3, .54, .72, .85, .94, 1].map(t => { const [x, y, a, h] = celda, p = red(x + (VX - x) * t), q = red(y + (VY - y) * t); return [p, q, red(x + a + (VX + VW - x - a) * t) - p, red(y + h + (VY + VH - y - h) * t) - q]; });
  const abre = [], cierra = [];
  for (let i = 1; i < pasos.length; i++) { const [a, b, c, d] = pasos[i - 1]; abre.push(...falta(pasos[i], i > 1 ? [a + 2, b + 2, c - 4, d - 4] : [a + 2, b + 2, 0, 0], CUERPO), ...borde(pasos[i])); }
  for (let i = pasos.length - 1; i; i--) cierra.push(...falta(pasos[i], pasos[i - 1], 0), ...borde(pasos[i - 1]));
  if (!acceso) cierra.push([...celda, 0]);  // los accesos se dibujan enteros al cerrar; los demás necesitan el fondo
  return [abre, cierra];
}
export function animaciones(arte, diseno) {
  const L = lugares(diseno), [VX, VY, VW, VH] = arte.lugares.ventana, grupos = [];
  ACCESOS.forEach(({id}) => {  // de dónde sale cada app: de su acceso (la Calculadora, si no tiene, del de Apps), de su widget, de su botón en la barra o del menú
    const i = diseno.accesos.findIndex(a => a.id === id), barra = arte.lugares.barra.find(b => b[0] === id), de = i < 0 && id === "calculadora" ? diseno.accesos.findIndex(a => a.id === "apps") : i, p = de >= 0 ? L[de] : id === "pendientes" ? L[8] : null, x = barra ? barra[1] : 46;
    grupos.push(...ventana(p ? [p.x, p.y, p.w, p.h] : [x - 11, VY + VH - 24, 22, 22], i >= 0, [VX, VY, VW, VH]));
  });
  grupos.push(arte.marcos[0], arte.marcos[1]);
  L.slice(6).forEach((p, k) => {
    if (!p) return grupos.push([[0, 0, 1, 1, 0]], [[0, 0, 1, 1, 0]]); const {x, y, w: a, h} = p;
    grupos.push(arte.marcos[h > 44 ? 2 : 3].map(r => [r[0] + x, r[1] + y, ...r.slice(2)]), [[x, y + 7, 3, h - 14, 0], [x + a - 3, y + 7, 3, h - 14, 0], ...[y, y + h - 7].flatMap(r => [[x, r, 7, 7, 0], [x + a - 7, r, 7, 7, 0]]), [x + 7, y, a - 14, 3, 0], [x + 7, y + h - 3, a - 14, 3, 0]]);
  });
  const indice = [], cuerpo = []; for (const g of grupos) { if (g.length > 255) throw Error("demasiados rectángulos en una animación"); indice.push(...w(0x8000 + 4 * grupos.length + cuerpo.length), g.length, 0); for (const [x, y, a, h, c] of g) cuerpo.push(...w(x), y, h, ...w(a), ...w(c)); }
  return [...indice, ...cuerpo];
}

// ---------- Al entrar, los accesos llegan volando: dónde va cada uno en cada cuadro y qué puntos tiene cada fila
export const [IXF, IYF, IWF, IHF] = [8, 8, 46, 61];
const CUADROS = [[68, 50, 26], [53, 88, 41], [43, 120, 0], [36, 0, 0], [32, 0, 0]];  // qué tan lejos, cuánto se ve de los cristales y cuánto de la barra
export const NVUELO = CUADROS.length;
function vuelo(diseno, capa) {
  const L = diseno.accesos, derecha = diseno.widgets.every(v => v.x >= 200) && L.every(v => v.x + PW <= 200), seis = f => Array.from({length: 6}, (_, i) => L[i] ? f(L[i]) : null), opaco = (x, y) => capa[(y * W + x) * 4 + 3] > 110;
  const silueta = seis(({x, y}) => Array.from({length: IHF}, (_, r) => { const on = Array.from({length: IWF}, (_, i) => i).filter(i => opaco(x + IXF + i, y + IYF + r)); return on.length ? [on[0], on.at(-1) + 1] : [0, 0]; }).flat()).flatMap(v => v ?? ceros(IHF * 2));
  const cuadros = CUADROS.flatMap(([k, a, h]) => [derecha ? a : 0, h, ...seis(({x, y}) => [Math.round(160 + (x + IXF + IWF / 2 - 160) * k / 32 - IWF / 2), Math.round(105 + (y + IYF + IHF / 2 - 105) * k / 32 - IHF / 2)]).flatMap(v => (v ?? [0, 0]).flatMap(w))]);
  return {cuadros, silueta, hasta: derecha ? 200 : 320};  // si los cristales no están a la derecha, aparecen al final
}

// El fondo, en 26 AppVars archivadas: 25 trozos de hasta 8 KB, y una con los colores y los lugares, que se envía al final. Dos trozos son de los adornos que se mueven: si no hay, van vacíos.
//   marca "BK" (antes, "BF" a "BJ"), número, huella · puntos; en la última, colores (512), lugares (LARGO_LUGARES) y nombre
export const TITULO_9 = 14336, TINTA_9 = TITULO_9 - LARGO_TINTA, PECES_11 = 3200;  // los peces van detrás de lo último del fondo limpio
export const FONDO_ENVIADO = "BrisaF", TROZOS_FONDO = 26, LUGARES = 6 + UTILES.length, LARGO_LUGARES = 8 * LUGARES + 26 + 33;
// El programa busca la marca desde la ficha del sistema: nombre, tamaño y datos. En la segunda, el nombre acaba en B: si el tamaño empezara como la marca, parecería que ya es ahí, y por eso lleva un byte de más
const trozar = (base, marca, partes, id) => partes.map((p, k) => ({nombre: base + String.fromCharCode(65 + k), datos: Uint8Array.from([0x42, marca, k, ...w(id), ...p, ...(k === 1 && (p.length + 5 & 255) === marca ? [0] : [])])}));
export const huellaDiseno = (d, letras, cual = 0) => huella([cual, d.accesos.map(a => [a.id, a.x, a.y]), d.widgets.map(a => [a.id, a.x, a.y]), letras]);
// Con el menú abierto, lo que queda debajo no se puede ir actualizando
const bajoElMenu = (L, {lugarMenu: [x, y, a, h]}) => L.slice(6).some(p => p && p.x < x + a && p.x + p.w > x && p.y < y + h && p.y + p.h > y);
export function empacarFondo({nombre, paleta, paginas: nueve, limpio, ultimo, diseno, letras, capa, peces, mueven = [], efecto}, arte) {
  // Los que se mueven: la lámpara llena un trozo; el CD y el vinil comparten el otro, cada uno en su mitad
  const donde = []; for (const m of mueven) donde.push(m.datos.length > MITAD / 2 ? 0 : donde.includes(1) ? 2 : 1); const sueltos = [[0], [0]]; mueven.forEach((m, k) => { if (m.datos.length > MITAD || donde.indexOf(donde[k]) !== k) throw Error("los adornos que se mueven no caben"); if (!donde[k]) sueltos[0] = m.datos; else { const mitad = MITAD / 2, t = new Uint8Array(donde.includes(2) ? mitad + Math.max(...mueven.filter((_, i) => donde[i] === 2).map(v => v.datos.length)) : m.datos.length); if (sueltos[1].length > 1) t.set(sueltos[1].subarray(0, mitad)); t.set(m.datos, donde[k] === 2 ? mitad : 0); sueltos[1] = t; } });
  const L = lugares(diseno), {cuadros, silueta, hasta} = vuelo(diseno, capa), pasos = animaciones(arte, diseno), a = pasos.length, b = a + cuadros.length, todo = [...pasos, ...cuadros, ...silueta];
  if (todo.length > TINTA_9) throw Error("Las animaciones no caben."); while (todo.length < TINTA_9) todo.push(0); todo.push(...arte.rampa ?? ceros(LARGO_TINTA), ...ultimo);  // los otros ocho títulos llenan su página: el de la Calculadora va aquí
  const app = id => ACCESOS.findIndex(x => x.id === id), primero = L.findIndex(Boolean);
  const sitio = [...L.flatMap(p => p ? [...w(p.x), p.y, 0] : [0, 0, 255, 0]), ...mover(diseno), ...Array.from({length: 6}, (_, i) => diseno.accesos[i] ? app(diseno.accesos[i].id) : 255), ...ACCESOS.map(({id}) => { const i = diseno.accesos.findIndex(x => x.id === id); return i < 0 ? 255 : i; }),
    Math.max(0, primero), diseno.accesos.length, ...w(hasta), ...w(huellaDiseno(diseno, letras, efecto?.cual)), ...w(a), ...w(b), +bajoElMenu(L, arte), ...[0, 1, 2].flatMap(k => { const m = mueven[k], n = donde[k]; return m ? [...w(m.x), m.y, m.w, m.h, m.cuadros, m.ritmo, 0x80 + 11 + (n > 0), [0x20, 0, 0x10][n], m.ritmo, 0] : ceros(11); })]; if (sitio.length !== LARGO_LUGARES) throw Error("los lugares miden " + sitio.length);
  const paginas = [...nueve, Uint8Array.from(todo), limpio.subarray(0, 16000), Uint8Array.from([...limpio.subarray(16000), ...peces])], id = huella([paleta, sitio, ...[...paginas, ...mueven.map(m => m.datos)].map(p => [...p])]);  // las dos últimas, el fondo sin nada encima, para la pantalla de inicio
  const partes = [...paginas.flatMap(p => [p.subarray(0, MITAD), p.subarray(MITAD)]).filter(p => p.length), ...sueltos, [...paleta.map(v => v >> 8), ...paleta.map(v => v & 255), ...sitio, ...codificador(arte)(nombre).slice(0, 20), 255]];
  if (partes.length !== TROZOS_FONDO) throw Error("el fondo salió en " + partes.length + " trozos"); return {id, trozos: trozar(FONDO_ENVIADO, 0x4B, partes, id)};
}

// ---------- El efecto: cada punto sabe cuándo nace. Ya terminado es parte del fondo: brota lo dibuja debajo de los iconos y los cristales. A la calculadora llega además por dónde va
// creciendo, para la primera vez que se abre, y por dónde pasa el destello de los Sigilo. El dibujo nunca cae detrás de lo escrito en los cristales.
// Por cada paso, dónde empieza (dos bytes: los dos bits altos dicen en qué trozo); luego, por cada paso, cuántos tramos van en cada vuelta del programa (en treintaidosavos); luego qué puntos
// tapa, fila por fila (cuántos tramos, y de cada uno cuántos puntos salta y cuántos tapa); luego los pasos.
// Un paso es una lista de grupos y un 0. Un grupo: sitio * 32 + 16 si va de la columna 256 en adelante + 1, cuánto mide (dos bytes), y sus tramos con un 0 al final. Sitio: 0 a 5 el acceso que
// le toca, 6 el cristal del reloj, 7 lo demás. Un tramo: baja * 64 + largo (1 a 63); la fila, solo si baja es 3 (0, 1 y 2 es cuánto baja desde el tramo anterior); y la columna.
export const PASOSEF = 72, EFECTO_ENVIADO = "BrisaE", TROZOS_EFECTO = 4;
const LARGO = 63, JUNTOS = 3, FILASEF = 206, VUELTAS = {Sigilo: 90}, DESTELLO = [255, 255, 255];  // en cuántas vueltas del programa se dibuja un paso; los demás, en 120
// El fondo con el efecto ya crecido, y en qué momento nace cada punto que queda a la vista. Por detrás de la planta, la lámpara y los discos sí pasa
export function brota(rgb, cual, arte, diseno, capa) {
  const e = arte.efectos[cual - 1]; if (!e) return {rgb, efecto: null};
  const o = Float32Array.from(rgb), cristales = [...lugares(diseno).slice(6), ...adornosDe(diseno).filter(t => t.id === "foto" || t.id === "frase")], colores = e.colores.map(v => [(v >> 11) * 255 / 31, (v >> 5 & 63) * 255 / 63, (v & 31) * 255 / 31]), nacen = new Map(), {puntos} = e; let n = W * FILASEF / 8, mayor = 0;
  const calma = (x, y) => {  // detrás de lo escrito, nada; en el cristal del reloj se apaga antes de la fecha
    for (const [k, p] of cristales.entries()) { if (!p || x < p.x || x >= p.x + p.w || y < p.y || y >= p.y + p.h) continue; const o = Math.min(x - p.x, p.x + p.w - 1 - x); return k || o < 3 || y < p.y + 3 || o < 7 && y < p.y + 7 ? 0 : Math.max(0, Math.min(1, (p.y + 68 - y) / 8)); } return 1;
  };
  for (let i = 0; i < W * FILASEF; i++) {
    if (!(puntos[i >> 3] >> (i & 7) & 1)) continue; const q = puntos[n++], t = puntos[n++], a = (q >> 3) / 31 * calma(i % W, Math.floor(i / W)); if (!a) continue;
    for (let k = 0; k < 3; k++) o[i * 3 + k] += (colores[q & 7][k] - o[i * 3 + k]) * a; if (a * (1 - capa[i * 4 + 3] / 255) > .1) { nacen.set(i, t); mayor = Math.max(mayor, t); }
  }
  for (const [i, t] of nacen) nacen.set(i, t / (mayor + 1e-6) * PASOSEF);
  return {rgb: o, efecto: {cual, nacen, familia: e.familia, destello: e.destello ?? DESTELLO}};
}
function enTramos(nacen, L) {  // los puntos seguidos de una fila que nacen casi a la vez van juntos: nadie nota tres pasos, y son la mitad de tramos
  const pasos = Array.from({length: PASOSEF}, () => new Map()), hechos = new Set(), sitio = (x, y) => { for (let k = 0; k < 7; k++) { const p = L[k]; if (p && x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) return k; } return 7; };
  for (const i of nacen.keys()) {
    if (hechos.has(i)) continue; const x = i % W, y = Math.floor(i / W), s = sitio(x, y); let n = 1, lo = nacen.get(i), hi = lo; hechos.add(i);
    while (n < LARGO && x + n < W && x + n !== 256 && nacen.has(i + n) && sitio(x + n, y) === s) { const t = nacen.get(i + n); if (Math.max(hi, t) - Math.min(lo, t) > JUNTOS) break; lo = Math.min(lo, t); hi = Math.max(hi, t); hechos.add(i + n++); }
    const p = pasos[Math.min(PASOSEF - 1, Math.floor((lo + hi) / 2))], k = s * 2 + (x > 255); if (!p.has(k)) p.set(k, []); p.get(k).push([y, x & 255, n]);
  }
  return pasos;
}
function empacaPaso(paso) {
  const d = []; for (const k of [...paso.keys()].sort((a, b) => a - b)) {
    const g = []; let antes = null; for (const [y, x, n] of paso.get(k)) { const baja = antes !== null && y - antes < 3 ? y - antes : 3; g.push(baja * 64 + n, ...(baja === 3 ? [y] : []), x); antes = y; }
    d.push((k >> 1) * 32 + (k & 1) * 16 + 1, ...w(g.length + 1), ...g, 0);
  } d.push(0); return d;
}
function porFilas(nacen) {
  const d = []; for (let y = 0; y < FILASEF; y++) { const f = []; let antes = 0; for (let x = 0; x < W;) { if (!nacen.has(y * W + x)) { x++; continue; } let n = 1; while (n < 255 && x + n < W && nacen.has(y * W + x + n)) n++; let salta = x - antes; if (salta > 255) { f.push(255, 0); salta -= 255; } f.push(salta, n); antes = x += n; } d.push(f.length / 2, ...f); }
  return d;
}
// El efecto en una a cuatro AppVars archivadas: marca "BF", número, huella · en la primera, cuál es, en cuántas va, huella de los lugares y la mitad del color del destello; luego los datos
export function empacarEfecto({diseno, letras, efecto}) {
  if (!efecto) return null; const {cual, nacen, familia, destello} = efecto;
  const pasos = enTramos(nacen, lugares(diseno)), listos = pasos.map(empacaPaso), filas = porFilas(nacen), vueltas = VUELTAS[familia] ?? 120; if (3 * PASOSEF + filas.length > 8100) throw Error("el efecto tiene demasiados tramos");
  for (let cabe = 5500; ; cabe += 500) {
    const trozos = [[...ceros(3 * PASOSEF), ...filas]], tabla = []; for (const d of listos) { if (trozos.at(-1).length + d.length > cabe) trozos.push([]); tabla.push(trozos.length - 1 << 14 | trozos.at(-1).length); trozos.at(-1).push(...d); }
    if (trozos.length > TROZOS_EFECTO) continue;
    trozos[0].splice(0, 3 * PASOSEF, ...tabla.flatMap(w), ...pasos.map(p => Math.max(1, Math.min(223, Math.ceil(32 * [...p.values()].reduce((n, l) => n + l.length, 0) / vueltas)))));
    const cabeza = [cual, trozos.length, ...w(huellaDiseno(diseno, letras, cual)), ...w(c565(...destello) >> 1 & 0x7BEF)], id = huella([cabeza, trozos]); return {id, cual, trozos: trozar(EFECTO_ENVIADO, 0x46, [[...cabeza, ...trozos[0]], ...trozos.slice(1)], id)};
  }
}
