// El escritorio de cada quien: qué accesos y widgets tiene, dónde van, y todo lo que de eso depende. La calculadora recibe un solo fondo y un solo efecto, ya armados.
import {huella, codificador} from "./comun.js";
import {ACCESOS, WIDGETS, DISENO} from "./datos.js";
const W = 320, PW = 60, PH = 80, BARRA = 200, PAGINA = 16384, MITAD = 8192;
const w = n => [n & 255, n >> 8 & 255], ceros = (n, v = 0) => new Array(n).fill(v), c565 = (r, g, b) => Math.round(r * 31 / 255) << 11 | Math.round(g * 63 / 255) << 5 | Math.round(b * 31 / 255);

// Los lugares, como los numera el programa: 0 a 5 los accesos, y desde el 6 los widgets, en el orden de WIDGETS. null si ahí no hay nada
export function lugares({accesos, widgets}) {
  return [...Array.from({length: 6}, (_, i) => accesos[i] && {...accesos[i], w: PW, h: PH}), ...WIDGETS.map(t => { const x = widgets.find(v => v.id === t.id); return x && {...x, w: t.w, h: t.h}; })].map(v => v ?? null);
}

// Lo que va encima del fondo, ya en su lugar: 4 bytes por punto, color multiplicado y opacidad. Y aparte, los accesos elegidos
export function componer(arte, diseno, letras) {
  const fondo = new Uint8Array(W * 240 * 4), elegidos = new Uint8Array(6 * PW * PH * 4), {piezas} = arte;
  const pon = (pieza, ancho, x, y) => { const alto = pieza.length / 4 / ancho; for (let j = 0; j < alto; j++) fondo.set(pieza.subarray(j * ancho * 4, (j + 1) * ancho * 4), ((y + j) * W + x) * 4); };
  diseno.accesos.forEach(({id, x, y}, i) => { const a = piezas.accesos.find(a => a.id === id)[letras]; pon(a[0], PW, x, y); elegidos.set(a[1], i * PW * PH * 4); });
  for (const {id, x, y} of diseno.widgets) pon(piezas[id] ?? piezas.cristal, 108, x, y);
  pon(piezas.barra, W, 0, BARRA); return {fondo, elegidos};
}

// ---------- A dónde va cada flecha: abajo, izquierda, derecha y arriba. 254 nada, 255 el menú, que está debajo de todo
const MOVER = [3, 254, 1, 254, 4, 0, 2, 254, 5, 1, 6, 254, 255, 254, 4, 0, 255, 3, 5, 1, 255, 4, 7, 2, 7, 2, 254, 254, 8, 5, 254, 6, 255, 5, 254, 7, ...ceros(4 * (WIDGETS.length - 3), 254)];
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

// El fondo, en 24 AppVars archivadas: 23 trozos de hasta 8 KB, y una con los colores y los lugares, que se envía al final.
//   marca "BJ" (antes, "BF" a "BI"), número, huella · puntos; en la última, colores (512), lugares (LARGO_LUGARES) y nombre
export const TITULO_9 = 14336, PECES_11 = 3200;  // los peces van detrás de lo último del fondo limpio
export const FONDO_ENVIADO = "BrisaF", TROZOS_FONDO = 24, LUGARES = 6 + WIDGETS.length, LARGO_LUGARES = 8 * LUGARES + 26;
const trozar = (base, marca, partes, id) => partes.map((p, k) => ({nombre: base + String.fromCharCode(65 + k), datos: Uint8Array.from([0x42, marca, k, ...w(id), ...p])}));
export const huellaDiseno = (d, letras) => huella([d.accesos.map(a => [a.id, a.x, a.y]), d.widgets.map(a => [a.id, a.x, a.y]), letras]);
// Con el menú abierto, lo que queda debajo no se puede ir actualizando
const bajoElMenu = (L, {lugarMenu: [x, y, a, h]}) => L.slice(6).some(p => p && p.x < x + a && p.x + p.w > x && p.y < y + h && p.y + p.h > y);
export function empacarFondo({nombre, paleta, paginas: nueve, limpio, ultimo, diseno, letras, capa, peces}, arte) {
  const L = lugares(diseno), {cuadros, silueta, hasta} = vuelo(diseno, capa), pasos = animaciones(arte, diseno), a = pasos.length, b = a + cuadros.length, todo = [...pasos, ...cuadros, ...silueta];
  if (todo.length > TITULO_9) throw Error("Las animaciones no caben."); while (todo.length < TITULO_9) todo.push(0); todo.push(...ultimo);  // los otros ocho títulos llenan su página: el de la Calculadora va aquí
  const app = id => ACCESOS.findIndex(x => x.id === id), primero = L.findIndex(Boolean);
  const sitio = [...L.flatMap(p => p ? [...w(p.x), p.y, 0] : [0, 0, 255, 0]), ...mover(diseno), ...Array.from({length: 6}, (_, i) => diseno.accesos[i] ? app(diseno.accesos[i].id) : 255), ...ACCESOS.map(({id}) => { const i = diseno.accesos.findIndex(x => x.id === id); return i < 0 ? 255 : i; }),
    Math.max(0, primero), diseno.accesos.length, ...w(hasta), ...w(huellaDiseno(diseno, letras)), ...w(a), ...w(b), +bajoElMenu(L, arte)]; if (sitio.length !== LARGO_LUGARES) throw Error("los lugares miden " + sitio.length);
  const paginas = [...nueve, Uint8Array.from(todo), limpio.subarray(0, 16000), Uint8Array.from([...limpio.subarray(16000), ...peces])], id = huella([paleta, sitio, ...paginas.map(p => [...p])]);  // las dos últimas, el fondo sin nada encima, para la pantalla de inicio
  const partes = [...paginas.flatMap(p => [p.subarray(0, MITAD), p.subarray(MITAD)]).filter(p => p.length), [...paleta.map(v => v >> 8), ...paleta.map(v => v & 255), ...sitio, ...codificador(arte)(nombre).slice(0, 20), 255]];
  if (partes.length !== TROZOS_FONDO) throw Error("el fondo salió en " + partes.length + " trozos"); return {id, trozos: trozar(FONDO_ENVIADO, 0x4A, partes, id)};
}

// ---------- El efecto: cada punto sabe cuándo nace. El dibujo nunca cae sobre lo escrito en los cristales ni sobre sus marcos: así Brisa no tiene que volver a escribir nada mientras crece.
// Por cada paso, dónde empieza (dos bytes: los dos bits altos dicen en qué trozo); luego, por cada paso, cuántos tramos van en cada vuelta del programa (en treintaidosavos); luego los pasos.
// Un paso es una lista de grupos y un 0. Un grupo: sitio * 32 + 16 si va de la columna 256 en adelante + 1, cuánto mide (dos bytes), y sus tramos con un 0 al final. Sitio: 0 a 5 el acceso que
// le toca, 6 el cristal del reloj, 7 lo demás. Un tramo: modo * 64 + baja * 16 + largo (1 a 15); la fila, solo si baja es 3 (0, 1 y 2 es cuánto baja desde el tramo anterior); la columna; y los puntos.
// Un punto es color * 4 + cuánto cubre: 0 todo, 1 a 3, cuartos. Modo 0: repetidos, (veces - 1) * 32 + punto; 1: de a dos por byte, en la tabla de los 16 más usados; 2: todos iguales.
export const PASOSEF = 72, EFECTO_ENVIADO = "BrisaE", TROZOS_EFECTO = 4;
const LARGO = 15, JUNTOS = 3, VUELTAS = {Sigilo: 90};  // en cuántas vueltas del programa se dibuja un paso; los demás, en 120
function visibles(efecto, diseno, capa) {
  const L = lugares(diseno), {puntos} = efecto, cristales = L.slice(6), tope = PASOSEF, sale = new Map(); let n = 320 * 206 / 8, mayor = 0;
  const calma = (x, y) => {  // detrás de lo escrito, nada; en el cristal del reloj se apaga antes de la fecha
    for (const [k, p] of cristales.entries()) { if (!p || x < p.x || x >= p.x + p.w || y < p.y || y >= p.y + p.h) continue; const o = Math.min(x - p.x, p.x + p.w - 1 - x); return k || o < 3 || y < p.y + 3 || o < 7 && y < p.y + 7 ? 0 : Math.max(0, Math.min(1, (p.y + 68 - y) / 8)); } return 1;
  };
  for (let i = 0; i < 320 * 206; i++) {
    if (!(puntos[i >> 3] >> (i & 7) & 1)) continue; const q = puntos[n++], t = puntos[n++], x = i % W, y = Math.floor(i / W), k = (1 - capa[i * 4 + 3] / 255) * calma(x, y), v = Math.min(4, Math.round((q >> 3) / 31 * k * 4 + (k < .5 ? .15 : 0)));
    if (v) { sale.set(i, [t, (q & 7) * 4 + v % 4]); mayor = Math.max(mayor, t); }
  }
  for (const v of sale.values()) v[0] = v[0] / (mayor + 1e-6) * tope;
  const sitio = (x, y) => { for (let k = 0; k < 7; k++) { const p = L[k]; if (p && x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) return k; } return 7; };
  return {puntos: sale, sitio};
}
function enTramos({puntos, sitio}) {  // los puntos seguidos de una fila que nacen casi a la vez van juntos: nadie nota tres pasos, y son la mitad de tramos
  const pasos = Array.from({length: PASOSEF}, () => new Map()), hechos = new Set();
  for (const i of puntos.keys()) {
    if (hechos.has(i)) continue; const x = i % W, y = Math.floor(i / W), s = sitio(x, y); let n = 1, [lo] = puntos.get(i), hi = lo; hechos.add(i);
    while (n < LARGO && x + n < W && x + n !== 256 && puntos.has(i + n) && sitio(x + n, y) === s) { const [t] = puntos.get(i + n); if (Math.max(hi, t) - Math.min(lo, t) > JUNTOS) break; lo = Math.min(lo, t); hi = Math.max(hi, t); hechos.add(i + n++); }
    const p = pasos[Math.min(PASOSEF - 1, Math.floor((lo + hi) / 2))], k = s * 2 + (x > 255); if (!p.has(k)) p.set(k, []); p.get(k).push([y, x & 255, Array.from({length: n}, (_, j) => puntos.get(i + j)[1])]);
  }
  return pasos;
}
function enBytes(v, usados) {  // de la forma que ocupe menos: el modo y sus bytes
  if (v.every(c => c === v[0])) return [2, [v[0]]];
  const d = []; for (let j = 0; j < v.length;) { let k = 1; while (k < 8 && j + k < v.length && v[j + k] === v[j]) k++; d.push((k - 1) * 32 + v[j]); j += k; }
  if (v.length + 1 >> 1 <= d.length && v.every(c => usados.includes(c))) { const q = [...v.map(c => usados.indexOf(c)), 0]; return [1, Array.from({length: v.length + 1 >> 1}, (_, k) => q[2 * k] * 16 + q[2 * k + 1])]; }
  return [0, d];
}
function empacaPaso(paso, usados) {
  const d = []; for (const k of [...paso.keys()].sort((a, b) => a - b)) {
    const g = []; let antes = null; for (const [y, x, v] of paso.get(k)) { const [modo, datos] = enBytes(v, usados), baja = antes !== null && y - antes < 3 ? y - antes : 3; g.push(modo * 64 + baja * 16 + v.length, ...(baja === 3 ? [y] : []), x, ...datos); antes = y; }
    d.push((k >> 1) * 32 + (k & 1) * 16 + 1, ...w(g.length + 1), ...g, 0);
  } d.push(0); return d;
}
// Cada punto que crece es el fondo por lo que se ve de él, más su color por lo que cubre: esto último ya va multiplicado, los bytes altos de los 32 puntos posibles y luego los bajos
const cubre = (c, n) => { const de = n === 1 ? Math.floor : Math.ceil; return de((c >> 11) * n / 4) << 11 | de((c >> 5 & 63) * n / 4) << 5 | de((c & 31) * n / 4); };
const mezclas = l => { const t = Array.from({length: 32}, (_, v) => cubre(l[v >> 2] ?? 0, v & 3 || 4)); return [...t.map(c => c >> 8), ...t.map(c => c & 255)]; };
// El efecto en una a cuatro AppVars archivadas: marca "BE", número, huella · en la primera, cuál es, en cuántas va, huella de los lugares, mezclas (128) y los 16 puntos más usados; luego los datos
export function empacarEfecto(cual, {diseno, letras, capa}, arte) {
  const e = arte.efectos[cual - 1]; if (!e) return null;
  const pasos = enTramos(visibles(e, diseno, capa)), cuenta = new Map(); for (const p of pasos) for (const l of p.values()) for (const [, , v] of l) for (const c of v) cuenta.set(c, (cuenta.get(c) ?? 0) + 1);
  const usados = [...cuenta].sort((a, b) => b[1] - a[1]).slice(0, 16).map(([c]) => c), listos = pasos.map(p => empacaPaso(p, usados)), vueltas = VUELTAS[e.familia] ?? 120; while (usados.length < 16) usados.push(0);
  for (let cabe = 5500; ; cabe += 500) {
    const trozos = [ceros(3 * PASOSEF)], tabla = []; for (const d of listos) { if (trozos.at(-1).length + d.length > cabe) trozos.push([]); tabla.push(trozos.length - 1 << 14 | trozos.at(-1).length); trozos.at(-1).push(...d); }
    if (trozos.length > TROZOS_EFECTO) continue;
    trozos[0].splice(0, 3 * PASOSEF, ...tabla.flatMap(w), ...pasos.map(p => Math.max(1, Math.min(223, Math.ceil(32 * [...p.values()].reduce((n, l) => n + l.length, 0) / vueltas)))));
    const cabeza = [cual, trozos.length, ...w(huellaDiseno(diseno, letras)), ...mezclas(e.colores), ...mezclas(e.brillo), ...usados], id = huella([cabeza, trozos]); return {id, cual, trozos: trozar(EFECTO_ENVIADO, 0x45, [[...cabeza, ...trozos[0]], ...trozos.slice(1)], id)};
  }
}
