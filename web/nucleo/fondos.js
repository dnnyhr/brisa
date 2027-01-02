// Convierte una foto de 320x240 en un fondo de Brisa: le pone encima iconos, vidrio y barra,
// prepara el marco de las ventanas y reduce todo a 256 colores.
import {componer, brota} from "./escritorio.js";
import {DISENO} from "./datos.js";
const RITMOS = {lava: 30, disco: 9, vinil: 16};  // cada cuántas vueltas del programa cambian de cuadro
const W = 320, H = 240, FILAS = 51, PW = 60, PH = 80;
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

export const a565 = (r, g, b, x, y) => {
  const d = (BAYER[y & 3][x & 3] + .5) / 16;
  return Math.min(31, Math.floor(r / 255 * 31 + d)) << 11 | Math.min(63, Math.floor(g / 255 * 63 + d)) << 5 | Math.min(31, Math.floor(b / 255 * 31 + d));
};

// Corte por la mediana sobre los colores usados
export function paleta(cuenta, tam = 256) {
  const mide = caja => {
    const lo = [99, 99, 99], hi = [0, 0, 0]; let n = 0;
    for (const c of caja) { n += c[3]; for (let i = 0; i < 3; i++) { if (c[i] < lo[i]) lo[i] = c[i]; if (c[i] > hi[i]) hi[i] = c[i]; } }
    const r = [(hi[0] - lo[0]) * 2, hi[1] - lo[1], (hi[2] - lo[2]) * 2], m = Math.max(...r);
    return {caja, eje: r.indexOf(m), nota: m * n ** .45, n};
  };
  const cajas = [mide([...cuenta].map(([v, n]) => [v >> 11, v >> 5 & 63, v & 31, n, v]))];
  while (cajas.length < tam) {
    let i = 0; cajas.forEach((c, k) => { if (c.nota > cajas[i].nota) i = k; });
    const {caja, eje, nota, n} = cajas[i]; if (!nota) break;
    caja.sort((a, b) => a[eje] - b[eje]);
    let suma = 0, corte = 1;
    for (let k = 0; k < caja.length - 1; k++) { suma += caja[k][3]; corte = k + 1; if (suma >= n / 2) break; }
    cajas.splice(i, 1, mide(caja.slice(0, corte)), mide(caja.slice(corte)));
  }
  const pal = new Array(tam).fill(0), lugar = new Map();
  cajas.forEach(({caja, n}, k) => {
    const [r, g, b] = [0, 1, 2].map(i => Math.round(caja.reduce((s, c) => s + c[i] * c[3], 0) / n));
    pal[k] = r << 11 | g << 5 | b; for (const c of caja) lugar.set(c[4], k);
  });
  return {pal, lugar};
}

// capa: 4 bytes por punto (color ya multiplicado y opacidad). Devuelve capa sobre fondo.
function encima(capa, fondo, n = fondo.length / 3) {
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const t = 1 - capa[i * 4 + 3] / 255; for (let k = 0; k < 3; k++) out[i * 3 + k] = Math.min(255, capa[i * 4 + k] + t * fondo[i * 3 + k]); }
  return out;
}
const recorta = (img, x, y, w, h) => { const o = new Float32Array(w * h * 3); for (let j = 0; j < h; j++) o.set(img.subarray(((y + j) * W + x) * 3, ((y + j) * W + x + w) * 3), j * w * 3); return o; };

function desenfoca(img, radio = 4, veces = 2) {
  let a = Float32Array.from(img);
  const pasa = (n, m, salto, linea) => {
    const o = new Float32Array(a.length), suma = new Float64Array(n + 1);
    for (let l = 0; l < m; l++) for (let c = 0; c < 3; c++) {
      const base = l * linea + c;
      for (let i = 0; i < n; i++) suma[i + 1] = suma[i] + a[base + i * salto];
      for (let i = 0; i < n; i++) { const p = Math.max(0, i - radio), q = Math.min(n, i + radio + 1); o[base + i * salto] = (suma[q] - suma[p]) / (q - p); }
    }
    a = o;
  };
  while (veces--) { pasa(W, H, 3, W * 3); pasa(H, W, W * 3, 3); }
  return a;
}

// Los peces de la pecera, sobre el agua que tienen detrás: así sus orillas se ven suaves. -1 donde se ve el agua
function pintaPeces({peces: {ancho, alto, cuadros, datos}}, {widgets}, liso) {
  const uno = ancho * alto, o = new Int32Array(2 * cuadros * uno).fill(-1), t = widgets.find(w => w.id === "pecera"); if (!t) return o;
  for (let p = 0; p < 2; p++) {
    const agua = [0, 0, 0]; let n = 0; for (let y = 0; y < alto + 4; y++) for (let x = 12; x < 96; x++) { const i = ((t.y + 14 + p * 24 + y) * W + t.x + x) * 3; for (let k = 0; k < 3; k++) agua[k] += liso[i + k]; n++; }
    for (let i = p * cuadros * uno; i < (p + 1) * cuadros * uno; i++) { const a = datos[i * 4 + 3]; if (a > 70) { const [r, g, b] = [0, 1, 2].map(k => Math.min(255, datos[i * 4 + k] + (1 - a / 255) * agua[k] / n)); o[i] = a565(r, g, b, i % ancho, Math.floor(i % uno / ancho)); } }
  }
  return o;
}

// Un fondo listo para la calculadora: la foto con los iconos, el vidrio y la barra encima, cada cosa en el lugar que dice el diseño
// cual: el efecto que lleva dibujado, o 0
export function fondoDeFoto(limpia, arte, diseno = DISENO, letras = "claro", cual = 0) {
  if (limpia.length !== W * H * 3) throw Error("la foto debe medir 320x240");
  const {capas, tiras, nTitulos, simbolos: {TW, TH, TX, TY}} = arte, pone = componer(arte, diseno, letras), {rgb, efecto} = brota(limpia, cual, arte, diseno, pone.fondo), liso = encima(pone.fondo, rgb);
  const colores = (img, w, x0, y0) => { const n = img.length / 3, o = new Uint16Array(n); for (let i = 0; i < n; i++) o[i] = a565(img[i * 3], img[i * 3 + 1], img[i * 3 + 2], x0 + i % w, y0 + Math.floor(i / w)); return o; };
  const elegidos = Array.from({length: 6}, (_, k) => diseno.accesos[k] ?? {x: 0, y: 0}).map(({x, y}, k) => colores(encima(pone.elegidos.subarray(k * PW * PH * 4, (k + 1) * PW * PH * 4), recorta(rgb, x, y, PW, PH)), PW, x, y));
  const suave = desenfoca(liso), bajo = new Float32Array(liso.length);
  for (let i = 0; i < W * H; i++) { const t = capas.mascara[i] / 255; for (let k = 0; k < 3; k++) bajo[i * 3 + k] = suave[i * 3 + k] * t + liso[i * 3 + k] * (1 - t); }
  const vidrio = encima(capas.marco, bajo), sitioTitulo = recorta(vidrio, TX, TY, TW, TH);
  const marcos = tiras.map(([x, y, w, h]) => colores(recorta(vidrio, x, y, w, h), w, x, y));
  const titulos = Array.from({length: nTitulos}, (_, i) => {
    const a = i % 2 * 160, b = Math.floor(i / 2) * 40, capa = new Uint8Array(TW * TH * 4);
    for (let y = 0; y < TH; y++) capa.set(capas.titulos.subarray(((b + y) * W + a) * 4, ((b + y) * W + a + TW) * 4), y * TW * 4);
    return colores(encima(capa, sitioTitulo), TW, TX, TY);
  });
  const entero = colores(liso, W, 0, 0), cuenta = new Map();
  for (const parte of [entero, ...elegidos, ...marcos, ...titulos]) for (const v of parte) cuenta.set(v, (cuenta.get(v) ?? 0) + 1);
  const nadan = pintaPeces(arte, diseno, liso); for (const v of nadan) if (v >= 0) cuenta.set(v, (cuenta.get(v) ?? 0) + 3);  // usan los mismos 256 colores
  // Los adornos que se mueven: cada cuadro, con el pedazo de fondo que tiene detrás
  const mueven = diseno.widgets.flatMap(t => { const a = arte.adornos[t.id]; if (!a?.cuadros) return []; const [x, y, w, h] = a.parte, atras = recorta(rgb, t.x + x, t.y + y, w, h), uno = w * h; return [{x: t.x + x, y: t.y + y, w, h, cuadros: a.cuadros, ritmo: RITMOS[t.id], vistas: Array.from({length: a.cuadros}, (_, i) => colores(encima(a.datos.subarray(i * uno * 4, (i + 1) * uno * 4), atras), w, t.x + x, t.y + y))}]; });
  for (const m of mueven) for (const v of m.vistas) for (const c of v) cuenta.set(c, (cuenta.get(c) ?? 0) + .5);
  const {pal, lugar} = paleta(cuenta);
  const pagina = partes => { const o = new Uint8Array(partes.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of partes) for (const v of p) o[i++] = lugar.get(v); return o; };
  const paginas = []; for (let y = 0; y < H; y += FILAS) paginas.push(pagina([entero.subarray(y * W, Math.min(H, y + FILAS) * W)]));
  paginas.push(pagina(elegidos.slice(0, 3)), pagina(elegidos.slice(3)), pagina(marcos), pagina(titulos.slice(0, 8)));
  // El fondo sin nada encima, a la mitad, con los mismos colores
  const cerca = new Map(), limpio = new Uint8Array(19200), parecido = v => {
    if (cerca.has(v)) return cerca.get(v); let k = 0, menos = Infinity; const [r, g, b] = [v >> 11, v >> 5 & 63, v & 31];
    pal.forEach((p, i) => { const d = (2 * (r - (p >> 11))) ** 2 + (g - (p >> 5 & 63)) ** 2 + (2 * (b - (p & 31))) ** 2; if (d < menos) { menos = d; k = i; } }); cerca.set(v, k); return k;
  };
  for (let y = 0; y < 120; y++) for (let x = 0; x < 160; x++) { const q = k => { const i = (y * 2 * W + x * 2) * 3 + k; return (limpia[i] + limpia[i + 3] + limpia[i + W * 3] + limpia[i + W * 3 + 3]) / 4; }; limpio[y * 160 + x] = parecido(a565(q(0), q(1), q(2), x, y)); }
  paginas.push(limpio.subarray(0, 16000), limpio.subarray(16000), pagina([titulos[8]]));
  // En los peces, 0 es agua: el color que quedó en ese lugar se cambia por el que más se le parece
  const peces = Uint8Array.from(nadan, v => { if (v < 0) return 0; const k = lugar.get(v); if (k) return k; let m = 1, menos = Infinity; const a = pal[0]; pal.forEach((p, i) => { const d = (2 * ((a >> 11) - (p >> 11))) ** 2 + ((a >> 5 & 63) - (p >> 5 & 63)) ** 2 + (2 * ((a & 31) - (p & 31))) ** 2; if (i && d < menos) { menos = d; m = i; } }); return m; });
  for (const m of mueven) { m.datos = pagina(m.vistas); delete m.vistas; }
  // Una página que empieza con 255 parece vacía para la calculadora: ese color cambia de lugar con uno que no empiece ninguna
  if (paginas.some(p => p[0] === 255)) {
    let otro = 254; while (paginas.some(p => p[0] === otro)) otro--;
    [pal[otro], pal[255]] = [pal[255], pal[otro]]; for (const p of [...paginas, peces, ...mueven.map(m => m.datos)]) p.forEach((v, i) => { if (v === 255) p[i] = otro; else if (v === otro) p[i] = 255; });
  }
  const ultimo = paginas[11]; paginas.length = 9; return {paleta: pal, paginas, limpio, ultimo, diseno, letras, capa: pone.fondo, peces, mueven, efecto};
}

// Una foto de usuario: 60 por 60 puntos (RGB), con sus propios colores, como las hojas de dibujos
export function fotoDeUsuario(rgb) {
  const v = Uint16Array.from({length: 3600}, (_, i) => a565(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2], i % 60, Math.floor(i / 60))), cuenta = new Map(); for (const c of v) cuenta.set(c, (cuenta.get(c) ?? 0) + 1);
  const {pal, lugar} = paleta(cuenta); return Uint8Array.from([...pal.map(c => c >> 8), ...pal.map(c => c & 255), ...[...v].map(c => lugar.get(c))]);
}

// Cómo se ve una foto de escritorio, sin reducir sus colores: para las miniaturas. Sin diseño, solo la foto
export function muestra(rgb, arte, diseno, letras, cual = 0) {
  if (diseno && cual) ({rgb} = brota(rgb, cual, arte, diseno, componer(arte, diseno, letras).fondo));
  const o = new Uint8ClampedArray(W * H * 4), img = diseno ? encima(componer(arte, diseno, letras).fondo, rgb) : rgb; for (let i = 0; i < W * H; i++) { o[i * 4] = img[i * 3]; o[i * 4 + 1] = img[i * 3 + 1]; o[i * 4 + 2] = img[i * 3 + 2]; o[i * 4 + 3] = 255; } return o;
}
// Las letras de los iconos que mejor se leen en esa foto: claras, salvo que detrás de ellas casi todo sea muy claro
export function letrasPara(rgb, {accesos}) {
  let suma = 0, n = 0; for (const {x, y} of accesos) for (let j = y + 56; j < y + 70; j++) for (let i = x + 4; i < x + PW - 4; i += 2) { const k = (j * W + i) * 3; suma += rgb[k] * .3 + rgb[k + 1] * .59 + rgb[k + 2] * .11; n++; }
  return n && suma / n > 185 ? "oscuro" : "claro";
}

// Vista en colores normales (RGBA) de un fondo ya reducido, para las miniaturas
export function vista(tema) {
  const o = new Uint8ClampedArray(W * H * 4); let i = 0;
  for (const p of tema.paginas.slice(0, 5)) for (const k of p) { const v = tema.paleta[k]; o[i++] = (v >> 11) * 255 / 31; o[i++] = (v >> 5 & 63) * 255 / 63; o[i++] = (v & 31) * 255 / 31; o[i++] = 255; }
  return o;
}
