// Los colores de Brisa: los de siempre, los que pide el fondo o los que alguien elija. Solo cambia lo azul, y cada tono conserva su claridad: así todo se lee igual.
// Se trabaja en OKLCH: claridad, fuerza y tono, como los ve el ojo.
const lineal = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, curva = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055;
export function aLch(r, g, b) {
  const [x, y, z] = [r, g, b].map(v => lineal(v / 255)), l = Math.cbrt(.4122214708 * x + .5363325363 * y + .0514459929 * z), m = Math.cbrt(.2119034982 * x + .6806995451 * y + .1073969566 * z), s = Math.cbrt(.0883024619 * x + .2817188376 * y + .6299787005 * z);
  const A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s; return [.2104542553 * l + .793617785 * m - .0040720468 * s, Math.hypot(A, B), (Math.atan2(B, A) * 180 / Math.PI + 360) % 360];
}
function crudo(L, C, H) {
  const a = C * Math.cos(H * Math.PI / 180), b = C * Math.sin(H * Math.PI / 180), l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
}
// Si la pantalla no puede con un color tan fuerte, se apaga un poco; su claridad no cambia
export function aRgb(L, C, H) {
  L = Math.max(0, Math.min(1, L)); const cabe = c => crudo(L, c, H).every(v => v > -.0005 && v < 1.0005);
  if (!cabe(C)) { let a = 0, b = C; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (cabe(m)) a = m; else b = m; } C = a; }
  return crudo(L, C, H).map(v => Math.round(255 * curva(Math.max(0, Math.min(1, v)))));
}
const deHex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), aHex = c => "#" + c.map(v => v.toString(16).padStart(2, "0")).join(""), lejos = (a, b) => Math.abs((a - b + 540) % 360 - 180), vuelta = a => (a % 360 + 360) % 360;
const a565 = c => Math.round(c[0] * 31 / 255) << 11 | Math.round(c[1] * 63 / 255) << 5 | Math.round(c[2] * 31 / 255), de565 = v => [(v >> 11) * 255 / 31, (v >> 5 & 63) * 255 / 63, (v & 31) * 255 / 31];

export const COLORES = {ventanas: "", barra: "", boton: "", efecto: ""};  // "" el de siempre, "fondo" el que pida el fondo, o uno como #3a7d44
export const ordenarColores = v => Object.fromEntries(Object.keys(COLORES).map(k => [k, typeof v?.[k] === "string" && /^(fondo|#[0-9a-f]{6})$/.test(v[k]) ? v[k] : ""]));

// Los colores que más se notan en una foto, del más al menos: hasta tres, distintos entre sí. De una foto gris sale un gris
const vistos = new WeakMap();
export function coloresDe(rgb) {
  if (vistos.has(rgb)) return vistos.get(rgb); const n = 72, peso = new Float64Array(n), suma = Array.from({length: n}, () => [0, 0, 0]); let total = 0, cuantos = 0;
  for (let i = 0; i < rgb.length; i += 21) {
    const [L, C, H] = aLch(rgb[i], rgb[i + 1], rgb[i + 2]); cuantos++; total += C; if (C < .025 || L < .18 || L > .97) continue;
    const p = C * C * (L < .35 ? .5 : 1), k = Math.floor(H / 360 * n) % n; peso[k] += p; suma[k][0] += C * p; suma[k][1] += Math.sin(H * Math.PI / 180) * p; suma[k][2] += Math.cos(H * Math.PI / 180) * p;
  }
  const liso = Array.from(peso, (_, k) => [-3, -2, -1, 0, 1, 2, 3].reduce((s, d) => s + peso[(k + d + n) % n] * (4 - Math.abs(d)), 0)), todo = peso.reduce((a, b) => a + b, 0), salen = [];
  if (total / cuantos > .012) for (const k of [...liso.keys()].sort((a, b) => liso[b] - liso[a])) {
    if (salen.length === 3 || liso[k] < todo * .12) break; if (salen.some(s => lejos(s.k * 5, k * 5) < 40)) continue;
    let p = 0, c = 0, y = 0, x = 0; for (let d = -3; d <= 3; d++) { const q = (k + d + n) % n; p += peso[q]; c += suma[q][0]; y += suma[q][1]; x += suma[q][2]; }
    if (p) salen.push({k, color: aHex(aRgb(.64, Math.max(.07, Math.min(.19, c / p)), vuelta(Math.atan2(y, x) * 180 / Math.PI)))});
  }
  const r = salen.length ? salen.map(s => s.color) : ["#8a9099"]; vistos.set(rgb, r); return r;
}
// Los que se ofrecen para cada cosa. El botón prefiere el segundo, para no perderse en la barra
export const ofrece = (cosa, rgb) => { const [uno, dos, ...mas] = coloresDe(rgb); return cosa === "boton" && dos ? [dos, uno, ...mas] : coloresDe(rgb); };
export const colorPara = (valor, rgb, cosa) => valor === "fondo" ? ofrece(cosa, rgb)[0] : valor;

// Un color elegido: su tono y qué tan fuerte es junto al azul de Brisa. Uno muy oscuro también oscurece la barra
const tonoDe = hex => { const [L, C, H] = aLch(...deHex(hex)); return {H, k: Math.min(1.35, C / .125), baja: Math.min(0, L - .5) * .7}; };
// El amarillo oscuro se ve sucio: al oscurecerse se va hacia el ámbar
const calido = (H, L) => lejos(H, 95) < 35 ? vuelta(H - (35 - lejos(H, 95)) * Math.max(0, .92 - L) * 1.6) : H;
const pinta = (L, C, t, baja = 0) => { const M = Math.max(0, L + baja * Math.min(1, (1 - L) * 3)); return aRgb(M, C * t.k, calido(t.H, M)); };
// Cuánto tiene de azul de Brisa: nada en el verde del Menú, en la X ni en los grises
const azul = (C, H) => C < .004 ? 0 : Math.max(0, Math.min(1, (H - 188) / 14, (288 - H) / 14));

// Y cuánto del verde del botón Menú
const verde = (C, H) => C < .004 ? 0 : Math.max(0, Math.min(1, (H - 95) / 10, (175 - H) / 14));

// Una capa de 4 bytes por punto, color ya multiplicado y opacidad. deja(i): cuánto cambia ese punto, de 0 a 1
function capa(datos, t, {baja = 0, deja = null, parte = azul} = {}) {
  const o = Uint8Array.from(datos), hechos = new Map();
  for (let i = 0; i < o.length; i += 4) {
    const a = o[i + 3]; if (!a) continue; const fuerza = deja ? deja(i / 4) : 1; if (!fuerza) continue;
    const v = [0, 1, 2].map(k => Math.min(255, Math.round(o[i + k] * 255 / a))), n = v[0] << 16 | v[1] << 8 | v[2]; let c = hechos.get(n);
    if (!c) { const [L, C, H] = aLch(...v), w = parte(C, H), q = w ? pinta(L, C, t, baja) : v; c = v.map((x, k) => x + (q[k] - x) * w); hechos.set(n, c); }
    for (let k = 0; k < 3; k++) o[i + k] = Math.min(a, Math.round((v[k] + (c[k] - v[k]) * fuerza) * a / 255));
  }
  return o;
}

// Lo que tiñe el programa al dibujar dentro de las ventanas: por cada nivel de verde (0 a 63), el color que va en lugar de ese azul. Primero los vivos, luego los azules grises de los textos
const AZULES = ["#000a14", "#0b2f4f", "#07477a", "#1c74b4", "#3f97cf", "#5fb0dc", "#8acbe9", "#b5dff2", "#d2ecf8", "#e9f6fd", "#ffffff"].map(s => { const c = deHex(s), [L, C] = aLch(...c); return [c[1] * 63 / 255, L, C]; });
export const LARGO_TINTA = 257;  // y un 1 al final: hay que teñir
function rampa(t) {
  const niveles = Array.from({length: 64}, (_, g) => { const j = Math.max(1, AZULES.findIndex(a => a[0] >= g)), [a, b] = [AZULES[j - 1], AZULES[j]], q = Math.max(0, Math.min(1, (g - a[0]) / (b[0] - a[0]))); return [a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q]; });
  const fila = f => { const v = niveles.map(([L, C], g) => a565(pinta(L, C * f(g), t))); return [...v.map(c => c >> 8), ...v.map(c => c & 255)]; };
  return [...fila(() => 1), ...fila(g => Math.max(.4, Math.min(1, .4 + (g - 38) * .06))), 1];
}

// Los efectos conservan sus luces y sus sombras. En los Sigilo el cromo sigue siendo metal, y el color va en los destellos
const CROMO = [0, .03, .05, .05, .045, .04, .03, .01];
function efecto(e, hex) {
  const t = tonoDe(hex), deTabla = (lista, fuerza) => lista.map((v, i) => { const [L] = aLch(...de565(v)), M = i ? Math.min(L, .93) : L; return a565(aRgb(M, fuerza[i] * t.k, calido(t.H, M))); });
  if (e.familia === "Sigilo") return {...e, colores: deTabla(e.colores, CROMO), destello: aRgb(.86, .16 * t.k, calido(t.H, .86))};
  const suyos = e.colores.map(v => aLch(...de565(v))), x = suyos.reduce((s, [, C, H]) => s + C * Math.cos(H * Math.PI / 180), 0), y = suyos.reduce((s, [, C, H]) => s + C * Math.sin(H * Math.PI / 180), 0), centro = e.nombre === "Pradera" ? 135 : e.nombre === "Aurora" ? 225 : vuelta(Math.atan2(y, x) * 180 / Math.PI), mayor = Math.max(...suyos.map(c => c[1]));
  const cambia = v => {
    const [L, C, H] = aLch(...de565(v)), d = (H - centro + 540) % 360 - 180; if (C < .01) return v;
    if (e.nombre === "Pradera" && Math.abs(d) > 38) return v;  // las flores, el rocío y la catarina se quedan como son
    return a565(aRgb(L, C * Math.min(1.1, t.k * .125 / Math.max(.125, mayor) + .15 * Math.min(1, t.k)), calido(vuelta(t.H + Math.max(-38, Math.min(38, d * .45))), L)));
  };
  return {...e, colores: e.colores.map(cambia)};
}

// El arte de Brisa con esos colores (ya resueltos: "" o #rrggbb). Lo demás de Brisa lo usa igual que el original
const listos = new Map(), DE_VIDRIO = ["reloj", "cristal", "mes", "pomodoro", "porhacer", "marco", "planta", "lava", "vinil"];
export function conColores(arte, {ventanas, barra, boton, efecto: brilla}) {
  if (!ventanas && !barra && !boton && !brilla) return arte; const clave = [ventanas, barra, boton, brilla].join(); if (listos.has(clave) && listos.get(clave).de === arte) return listos.get(clave).arte;
  const v = ventanas && tonoDe(ventanas), b = barra && tonoDe(barra), m = boton && tonoDe(boton), perezoso = f => { let r; return () => r ??= f(); };
  const piezas = perezoso(() => {
    const p = {...arte.piezas}; if (v) {
      for (const k of DE_VIDRIO) p[k] = capa(p[k], v);
      p.accesos = p.accesos.map(a => ({...a, ...Object.fromEntries(["claro", "oscuro"].map(l => [l, [a[l][0], capa(a[l][1], v, {deja: i => 1 - a[l][0][i * 4 + 3] / 255})]]))}));  // solo el vidrio del elegido, no su icono
    }
    if (b) {  // los iconos de la barra se quedan como son: es barra lo que se parece a una columna sin icono
      const o = p.barra, xs = arte.lugares.barra.map(l => l[1]), lisa = Math.round((xs[0] + xs[1]) / 2);
      p.barra = capa(o, b, {baja: b.baja, deja: i => { const x = i % 320, y = (i - x) / 320, r = (y * 320 + lisa) * 4; return xs.some(c => Math.abs(x - c) < 14) ? Math.max(0, 1 - Math.max(...[0, 1, 2].map(k => Math.abs(o[i * 4 + k] - o[r + k]))) / 40) : 1; }});
    }
    if (m) {  // sale de la barra original, para no confundir el botón con una barra que ahora es verde, y solo suma lo que cambia
      const o = arte.piezas.barra, c = capa(o, {...m, k: m.k * .8}, {parte: verde, baja: m.baja, deja: i => { const x = i % 320, y = (i - x) / 320; return +(x < 88 && y > 6 && y < 36); }});
      p.barra = Uint8Array.from(p.barra, (v, i) => i % 4 === 3 ? v : Math.max(0, Math.min(o[i | 3], v + c[i] - o[i])));
    }
    return p;
  }), adornos = perezoso(() => v ? Object.fromEntries(Object.entries(arte.adornos).map(([k, a]) => [k, a.datos && k !== "disco" ? {...a, datos: capa(a.datos, v)} : a])) : arte.adornos), capas = perezoso(() => v ? {...arte.capas, marco: capa(arte.capas.marco, v)} : arte.capas);
  const nuevo = {...arte, get piezas() { return piezas(); }, get capas() { return capas(); }, get adornos() { return adornos(); }, efectos: brilla ? arte.efectos.map(e => efecto(e, brilla)) : arte.efectos, rampa: v ? rampa(v) : null};
  listos.set(clave, {de: arte, arte: nuevo}); if (listos.size > 8) listos.delete(listos.keys().next().value); return nuevo;
}
