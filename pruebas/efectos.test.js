// El efecto crece una vez, al abrir, y queda como parte del fondo. Los colores y los adornos viajan con él.
import test from "node:test";
import assert from "node:assert/strict";
import {maquina, fondoDe, cambio, arte} from "./maquina.js";
import {TECLAS} from "../web/nucleo/emulador.js";
import {DISENO, ordenarDiseno} from "../web/nucleo/datos.js";
import {conColores, coloresDe, colorPara, aLch, ordenarColores} from "../web/nucleo/tonos.js";
import {conAdornos, renglones} from "../web/nucleo/adornos.js";
const reloj = i => (i % 320 - 257) ** 2 + ((i / 320 | 0) - 42) ** 2 < 31 ** 2, distintos = (a, b) => a.reduce((n, v, i) => n + (v !== b[i] && !reloj(i)), 0);
const vive = (m, n) => { for (; n; n--) m.idle(1); return m; }, acaba = m => { for (let n = 0; n < 20000 && m.v("efest") === 0; n++) m.idle(1); return m; };
const mueve = (fondo, mas = {}) => maquina({fondo, ...mas, sistema: {animaciones: true, ...mas.sistema}}), quieta = (fondo, mas = {}) => maquina({fondo, ...mas});

test("los nueve efectos aparecen creciendo y terminan iguales al fondo; no caen sobre lo escrito", () => {
  const liso = fondoDe(), {NFILAS} = arte.simbolos, punto = (q, x, y) => q.paleta[q.paginas[Math.floor(y / NFILAS)][y % NFILAS * 320 + x]];
  arte.efectos.forEach((e, k) => {
    const f = fondoDe("Paisaje", DISENO, k + 1), m = mueve(f), fin = quieta(f).foto(), antes = distintos(m.foto(), fin); assert.ok(antes > 3000, `${e.nombre}: al abrir no estaba escondido (${antes})`);
    vive(m, 600); const medio = distintos(m.foto(), fin); assert.ok(medio < antes && medio > 500, `${e.nombre}: no crece poco a poco (${antes}, ${medio})`);
    acaba(m); assert.equal(distintos(m.foto(), fin), 0, e.nombre); assert.equal(m.v("efest"), e.familia === "Sigilo" ? 1 : 2);
    const cerca = (a, b) => Math.abs((a >> 11) - (b >> 11)) < 5 && Math.abs((a >> 5 & 63) - (b >> 5 & 63)) < 9; for (let y = 108; y < 142; y++) for (let x = 210; x < 306; x++) assert.ok(cerca(punto(f.q, x, y), punto(liso.q, x, y)), `${e.nombre}: tapa el cristal en ${x},${y}`);
  });
});

test("al elegir iconos, abrir el menú o una app, el efecto se queda entero, aunque no haya terminado", () => {
  for (const cual of [2, 7]) {
    const f = fondoDe("Paisaje", DISENO, cual), m = mueve(f), q = quieta(f); vive(m, 900);
    for (const k of ["F2", "Escape"]) for (const z of [m, q]) z.press(k); assert.notEqual(m.v("efest"), 0); assert.equal(distintos(m.foto(), q.foto()), 0, "una app a medio crecer");
    for (const k of ["ArrowRight", "ArrowRight", "ArrowDown", "ArrowLeft", "F1", "Escape", "Enter", "Escape", "ArrowUp"]) { for (const z of [m, q]) z.press(k); assert.equal(distintos(m.foto(), q.foto()), 0, `${cual}, ${k}`); }
  }
});

test("el cursor puede pasar por encima mientras crece sin dejar rayas", () => {
  for (const cual of [1, 4, 7]) {
    const f = fondoDe("Paisaje", DISENO, cual), m = mueve(f, {sistema: {cursor: true}}), fin = quieta(f).foto(); let s = cual; const azar = n => (s = (s * 1103515245 + 12345) & 0x7fffffff) % n;
    for (let r = 0; r < 50; r++) { m.c.keys.add(TECLAS[["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"][azar(4)]]); vive(m, 1 + azar(40)); m.c.keys.clear(); vive(m, azar(100)); }
    acaba(m); vive(m, 5); const px = m.v("px") | m.c.ram[0][m.D.ram.px - 0xBFFF] << 8, py = m.v("py"); let n = 0; m.foto().forEach((v, i) => { const x = i % 320 - px, y = (i / 320 | 0) - py; if (v !== fin[i] && !reloj(i) && !(x >= 0 && x < 12 && y >= 0 && y < 18)) n++; }); assert.equal(n, 0, `efecto ${cual}`);
  }
});

test("solo los sigilo tienen destello: espera mientras se usa la calculadora, y no deja rastro", () => {
  const f = fondoDe("Paisaje", DISENO, 8), m = acaba(mueve(f)), fin = quieta(f).foto(); let brilla = 0; for (let n = 0; n < 15000 && !brilla; n++) { m.idle(1); if (m.v("efcon") > 20 && m.v("efcon") < 60) brilla = distintos(m.foto(), fin); } assert.ok(brilla > 20, "nunca brilló");
  m.press("ArrowRight"); const va = m.v("efcon"); vive(m, 800); assert.equal(m.v("efcon"), va, "no esperó"); m.press("ArrowLeft"); for (let n = 0; n < 9000 && m.v("efcon") < 77; n++) m.idle(1); vive(m, 60); assert.equal(distintos(m.foto(), fin), 0);
  const a = acaba(mueve(fondoDe("Paisaje", DISENO, 1))), b = a.foto(); vive(a, 9000); assert.equal(distintos(a.foto(), b), 0, "un aero ya crecido no se mueve");
});

test("mientras crece, el teclado nunca espera más de 5 milésimas", () => {
  const m = mueve(fondoDe("Paisaje", DISENO, 9)), c = m.c; let antes = c.t, larga = 0, toca = false; const fin = c.t + 15e6 * 3; while (c.t < fin) { c.step(); if (c.pc === m.D.simbolos.leer) { if (toca) larga = Math.max(larga, c.t - antes); antes = c.t; toca = true; } } assert.ok(larga / 15e3 < 5, `${larga / 15e3} ms`);
});

test("sin un efecto completo el fondo se ve igual, ya terminado; y da lo mismo dónde quede en la Flash", () => {
  const f = fondoDe("Paisaje", DISENO, 8), fin = quieta(f).foto(), otro = fondoDe("Paisaje", DISENO, 1).efecto;
  for (const [n, efecto] of [["ninguno", null], ["de otro fondo", otro], ["le falta un trozo", {trozos: f.efecto.trozos.slice(1)}]]) { const m = mueve({...f, efecto}); vive(m, 50); assert.equal(m.v("efnum"), 0, n); assert.equal(distintos(m.foto(), fin), 0, n); }
  for (const [pagina, dir] of [[0x40, 0x7F00], [0x5E, 0x6B33], [0x7F, 0x7FF0]]) { const m = mueve({...f, efecto: null}, {antes: c => { let n = (pagina << 14) + (dir & 16383); for (const {nombre, datos} of f.efecto.trozos) { c.archivaVariable(nombre, datos, n >> 14, 0x4000 | n & 16383); n += datos.length + 12 + nombre.length; } }}); assert.ok(distintos(m.foto(), fin) > 3000); acaba(m); assert.equal(distintos(m.foto(), fin), 0, pagina.toString(16)); }
});

test("los colores cambian lo azul sin cambiar su claridad, y sin elegir ninguno todo queda como siempre", () => {
  assert.equal(conColores(arte, {ventanas: "", barra: "", boton: "", efecto: ""}), arte); assert.deepEqual(ordenarColores({ventanas: "fondo", barra: "rojo", efecto: "#12ab3f"}), {ventanas: "fondo", barra: "", boton: "", efecto: "#12ab3f"});
  for (const f of arte.fondos) { const c = coloresDe(f.rgb); assert.ok(c.length >= 1 && c.length <= 3 && c.every(v => /^#[0-9a-f]{6}$/.test(v))); } assert.deepEqual(coloresDe(new Uint8Array(230400).fill(120)), ["#8a9099"], "una foto gris da gris");
  const rojo = conColores(arte, {ventanas: "#c8402c", barra: "#2f8f4a", efecto: ""}), de = v => aLch((v >> 11) * 255 / 31, (v >> 5 & 63) * 255 / 63, (v & 31) * 255 / 31), casa = quieta(fondoDe()), otra = quieta(fondoDe("Paisaje", DISENO, 0, rojo)); let azules = 0, mal = 0;
  for (const z of [casa, otra]) z.press("F2"); const a = casa.foto(), b = otra.foto(); for (let y = 36; y < 190; y++) for (let x = 14; x < 300; x++) { const p = de(a[y * 320 + x]), q = de(b[y * 320 + x]); if (Math.abs(p[0] - q[0]) > .09) mal++; if (p[1] > .05 && p[2] > 215 && p[2] < 260) { azules++; if (q[2] > 180 && q[2] < 290 && q[1] > .05) mal++; } }
  assert.ok(azules > 300); assert.ok(mal < 12, `${mal} puntos con otra claridad, o todavía azules, de ${azules}`);
  const barra = z => z.q.paleta[z.q.paginas[4][(222 - 204) * 320 + 228]], [, , tono] = de(barra(fondoDe("Paisaje", DISENO, 0, rojo))); assert.ok(tono > 120 && tono < 175, `la barra salió de tono ${tono}`);
});

test("los adornos: la frase y la foto se ven, y la lámpara, el CD y el vinil se mueven sin salirse", () => {
  const d = {accesos: DISENO.accesos.slice(0, 1), widgets: [["lava", 100, 20], ["vinil", 160, 20], ["disco", 240, 20], ["planta", 20, 110], ["frase", 90, 120], ["foto", 205, 110]].map(([id, x, y]) => ({id, x, y}))}, foto = new Uint8Array(108 * 88 * 3).map((_, i) => i % 3 ? 20 : 240);
  assert.equal(renglones(arte, "Todo pasa").filas.length, 1); assert.equal(renglones(arte, "Hoy es un buen día").filas.length, 2); assert.equal(renglones(arte, "supercalifragilisticoespialidoso"), null); assert.doesNotThrow(() => conAdornos(arte, {frase: "漢字 hola"}).piezas);
  const con = conAdornos(arte, {foto, frase: "Hola"}), f = fondoDe("Noche", d, 0, con), q = quieta(f).foto(), rojo = q[(110 + 44) * 320 + 205 + 54]; assert.ok(rojo >> 11 > 25 && (rojo >> 5 & 63) < 20, "la foto"); const letras = Array.from({length: 44 * 108}, (_, i) => q[(120 + (i / 108 | 0)) * 320 + 90 + i % 108]).filter(v => v >> 11 > 28 && (v >> 5 & 63) > 57 && (v & 31) > 28).length; assert.ok(letras > 40, "la frase");
  const m = mueve(f, {sistema: {cursor: true}}), suma = {n: 0}; for (let n = 0; n < 40; n++) { vive(m, 15); m.c.keys.add(TECLAS[["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"][n >> 3 & 3]]); vive(m, 6); m.c.keys.clear(); }
  for (let n = 0; n < 12; n++) { vive(m, 25); const t = m.foto(), px = m.v("px") | m.c.ram[0][m.D.ram.px - 0xBFFF] << 8, py = m.v("py"); t.forEach((v, i) => { if (v === q[i]) return; const x = i % 320, y = i / 320 | 0, en = (a, b, w, h) => x >= a && x < a + w && y >= b && y < b + h; if (en(px, py, 12, 18)) return; assert.ok(en(113, 40, 26, 45) || en(182, 42, 28, 28) || en(262, 42, 28, 28), `algo se movió en ${x},${y}`); suma.n++; suma[x < 140 ? "lava" : x < 230 ? "vinil" : "cd"] = 1; }); } assert.ok(suma.n > 500 && suma.lava && suma.vinil && suma.cd, "no se mueven los tres");
  assert.equal(distintos(quieta(f).press("ArrowRight").foto(), q), 0, "las flechas no se detienen en los adornos");
});

test("el efecto pasa por detrás de la planta, la lámpara y los discos, que se siguen moviendo sin romperlo", () => {
  const d = {accesos: DISENO.accesos.slice(0, 1), widgets: [["lava", 10, 110], ["disco", 80, 120], ["planta", 160, 110], ["vinil", 240, 120]].map(([id, x, y]) => ({id, x, y}))};
  for (const cual of [2, 8]) {
    const f = fondoDe("Paisaje", d, cual), m = mueve(f), fin = quieta(f).foto(); assert.ok([...f.efecto ? fondoDeCerca(f, 160, 110, 76, 88) : []].some(Boolean), "no pasa por detrás de la planta");
    acaba(m); vive(m, 300); const gira = (x, y) => [[23, 130, 26, 45], [102, 142, 28, 28], [262, 142, 28, 28]].some(([a, b, w, h]) => x >= a && x < a + w && y >= b && y < b + h); let n = 0; m.foto().forEach((v, i) => { if (v !== fin[i] && !gira(i % 320, i / 320 | 0)) n++; }); assert.equal(n, 0, `efecto ${cual}`);
  }
});
test("el botón Menú cambia solo, sin tocar la barra, y las letras siguen blancas", () => {
  const antes = arte.piezas.barra, {barra} = conColores(arte, {ventanas: "", barra: "", boton: "#d94f8a", efecto: ""}).piezas; let rosas = 0, verdes = 0;
  for (let y = 0; y < 40; y++) for (let x = 0; x < 320; x++) { const i = (y * 320 + x) * 4, [L, C, H] = aLch(barra[i], barra[i + 1], barra[i + 2]), cambia = [0, 1, 2, 3].some(k => barra[i + k] !== antes[i + k]); if (x > 88 || y < 7 || y > 35) assert.ok(!cambia, `cambió la barra en ${x},${y}`); else if (barra[i + 3] === 255 && C > .08) { if (H > 330 || H < 30) rosas++; if (H > 110 && H < 160) verdes++; } if (Math.min(...antes.subarray(i, i + 3)) === 255) assert.ok(!cambia); }
  assert.ok(rosas > 600 && !verdes, `${rosas} rosas, ${verdes} verdes`);
  const sola = conColores(arte, {ventanas: "", barra: "#57a303", boton: "", efecto: ""}).piezas.barra, dos = conColores(arte, {ventanas: "", barra: "#57a303", boton: "#3695cd", efecto: ""}).piezas.barra; for (let y = 0; y < 40; y++) for (let x = 0; x < 320; x++) if (x < 8 || x > 84 || y < 9 || y > 32) for (let k = 0; k < 4; k++) assert.equal(dos[(y * 320 + x) * 4 + k], sola[(y * 320 + x) * 4 + k], `el botón se sale en ${x},${y}`);
  const rgb = arte.fondos[0].rgb; assert.notEqual(colorPara("fondo", rgb, "boton"), colorPara("fondo", rgb, "barra"), "se distingue de la barra");
});
test("ningún adorno sale cortado, y uno guardado donde ya no cabe se recorre", () => {
  for (const [id, w, h] of [["planta", 76, 88], ["lava", 52, 88], ["disco", 72, 72], ["vinil", 72, 72]]) { const p = arte.piezas[id]; assert.equal(p.length, w * h * 4); for (let y = 0; y < h; y++) for (const x of [0, w - 1]) assert.ok(p[(y * w + x) * 4 + 3] < 90, `${id} llega a la orilla en ${x},${y}`); for (let x = 0; x < w; x++) for (const y of [0, h - 1]) assert.ok(p[(y * w + x) * 4 + 3] < 90, `${id} llega a la orilla en ${x},${y}`); }
  const d = ordenarDiseno({accesos: [{id: "apps", x: 8, y: 13}], widgets: [{id: "planta", x: 268, y: 100}]}); assert.deepEqual(d.widgets, [{id: "planta", x: 244, y: 100}]);
});
// Qué puntos de ese cuadro cambian por el efecto
function fondoDeCerca(f, x, y, w, h) { const {nacen} = f.q.efecto; return Array.from({length: w * h}, (_, i) => nacen.has((y + (i / w | 0)) * 320 + x + i % w)); }
