// El escritorio que arma cada quien en la app: lugares, widgets y módulos, y cómo llega a la calculadora.
import {test} from "node:test";
import assert from "node:assert/strict";
import {ACCESOS, WIDGETS, DISENO, cabeEn, lugarLibre, ordenarDiseno, seUsan} from "../web/nucleo/datos.js";
import {animaciones, empacarFondo, lugares, mover, TITULO_9} from "../web/nucleo/escritorio.js";
import {armar} from "../web/nucleo/armar.js";
import {MODULOS, escritorioVisible} from "../web/nucleo/modulos.js";
import {arte, BRISA, cambio, fondoDe, limpio, maquina, programa} from "./maquina.js";
const TODOS = {accesos: [{id: "apps", x: 6, y: 4}, {id: "notas", x: 6, y: 110}], widgets: [{id: "luna", x: 70, y: 6}, {id: "pecera", x: 70, y: 106}, {id: "mes", x: 190, y: 6}, {id: "pomodoro", x: 190, y: 100}, {id: "porhacer", x: 190, y: 150}]}, fondo = fondoDe("Paisaje", TODOS);
const sitio = id => lugares(TODOS)[6 + WIDGETS.findIndex(w => w.id === id)], dentro = (c, {x, y, w, h}) => c.x0 >= x && c.y0 >= y && c.x1 < x + w && c.y1 < y + h;
const ir = (m, id) => { const meta = 6 + WIDGETS.findIndex(w => w.id === id), L = mover(TODOS), cola = [[m.v("sel"), []]], vistos = new Set(); while (cola.length) { const [s, k] = cola.shift(); if (s === meta) return m.press(...k); if (vistos.has(s)) continue; vistos.add(s); ["ArrowDown", "ArrowLeft", "ArrowRight", "ArrowUp"].forEach((t, i) => { const j = L[s * 4 + i]; if (j < 200) cola.push([j, [...k, t]]); }); } throw Error("no se llega a " + id); };

// Escritorios al azar, siempre los mismos
function* alAzar(cuantos) {
  let s = 1; const az = () => (s = s * 48271 % 2147483647) / 2147483647;
  for (let i = 0; i < cuantos; i++) {
    const d = {accesos: [], widgets: []}, todo = [...ACCESOS, ...WIDGETS].map(t => [az(), t]).sort((a, b) => a[0] - b[0]).slice(0, 1 + i % 17);
    for (const [, t] of todo) { const lista = t.w === 60 ? d.accesos : d.widgets; if (t.w === 60 && lista.length >= 6) continue; const p = lugarLibre({id: t.id, x: az() * 260 | 0, y: az() * 160 | 0}, [...d.accesos, ...d.widgets]); if (p) lista.push(p); }
    if (seUsan(d)) yield d;  // solo con adornos no es un escritorio
  }
}

test("los lugares: nada se encima ni se sale, y un respaldo raro no rompe el escritorio", () => {
  assert.ok(cabeEn({id: "hoy", x: 0, y: 0}, [])); assert.ok(!cabeEn({id: "hoy", x: 261, y: 0}, [])); assert.ok(!cabeEn({id: "hoy", x: 0, y: 126}, [])); assert.ok(!cabeEn({id: "hoy", x: 1.5, y: 0}, []));
  assert.ok(!cabeEn({id: "hoy", x: 30, y: 30}, [{id: "apps", x: 0, y: 0}])); assert.ok(cabeEn({id: "hoy", x: 60, y: 0}, [{id: "apps", x: 0, y: 0}]));
  assert.deepEqual(lugarLibre({id: "hoy", x: 10, y: 0}, [{id: "apps", x: 0, y: 0}]), {id: "hoy", x: 60, y: 0}); assert.equal(lugarLibre({id: "pecera", x: 0, y: 0}, DISENO.accesos.concat(DISENO.widgets)), null);
  for (const v of [null, 5, {}, {accesos: "x"}, {accesos: [null, {id: "nada", x: 0, y: 0}]}]) assert.deepEqual(ordenarDiseno(v), DISENO);
  assert.deepEqual(ordenarDiseno({accesos: [{id: "hoy", x: 0, y: 0, otra: 1}, {id: "hoy", x: 90, y: 0}, {id: "apps", x: 5, y: 5}], widgets: [{id: "reloj", x: 300, y: 0}]}), {accesos: [{id: "hoy", x: 0, y: 0}], widgets: []});
});

test("con cualquier escritorio se llega a todo con las flechas, y las animaciones caben", () => {
  for (const d of alAzar(400)) {
    const L = lugares(d), M = mover(d), hay = L.flatMap((p, i) => p ? [i] : []);
    for (const de of hay) { const visto = new Set([de]); for (const i of visto) for (let k = 0; k < 4; k++) if (M[i * 4 + k] < 200) visto.add(M[i * 4 + k]); assert.deepEqual([...visto].sort((a, b) => a - b), hay, `desde ${de} no se llega a todo: ${JSON.stringify(d)}`); } assert.ok(hay.some(i => M[i * 4] === 255), "no se llega al menú"); assert.ok(animaciones(arte, d).length + 5 * 26 + 6 * 122 <= TITULO_9);
  }
});

test("los cinco widgets nuevos dicen lo que deben y se usan con ENTER", () => {
  const m = maquina({fondo}), quedan = limpio.tareas.filter(t => !t.hecha);
  for (const t of ["Menguante", "diciembre", "Pomodoro", "25:00", `${quedan.length} por hacer`]) assert.ok(m.log.includes(t), `falta ${t}: ${m.log.join(" | ")}`);
  ir(m, "luna").press("Enter"); assert.match(m.log.join(" "), /Llena en/); m.press("Enter"); assert.ok(m.log.includes("Menguante"));
  ir(m, "pomodoro").press("Enter"); assert.ok(m.log.includes("25 min"), m.log.join()); m.press("Enter"); m.press("Escape"); assert.ok(m.log.includes("Trabajo"), m.log.join());
  let antes = m.foto(); m.t += 1; m.idle(4); let c = cambio(antes, m.foto()); assert.ok(c.n && dentro(c, sitio("pomodoro")), "un segundo solo cambia el reloj del Pomodoro: " + JSON.stringify(c)); m.t += 1501; m.idle(4); assert.ok(m.log.includes("Descanso"), m.log.join());
  ir(m, "porhacer").press("Enter"); assert.ok(m.log.includes("ENTER: marcar o desmarcar")); m.press("Enter", "Escape"); assert.ok(m.log.includes(`${quedan.length + (limpio.tareas[0].hecha ? 1 : -1)} por hacer`), m.log.join());
  ir(m, "mes").press("Enter"); assert.notEqual(m.v("enapp"), undefined); m.press("Escape");
  // La pecera: nada sale de su cristal, y ENTER asusta a los peces
  const p = maquina({fondo, sistema: {animaciones: true, efecto: 0}}); antes = p.foto(); for (let i = 0; i < 40; i++) p.c.run(6e5); p.idle(); c = cambio(antes, p.foto()); assert.ok(c.n > 200 && dentro(c, sitio("pecera")), JSON.stringify(c));
  ir(p, "pecera").press("Enter"); assert.ok(p.v("pzm") > 0);
});

test("moverse, el menú y las ventanas no dejan rastro en un escritorio cambiado", () => {
  for (const d of [TODOS, ...[...alAzar(40)].filter(d => d.accesos.length > 2 && d.widgets.length > 1).slice(0, 4)]) {
    const m = maquina({fondo: fondoDe("Noche", d)}), base = m.foto(), de = m.v("sel"), M = mover(d); m.press("F1", "Escape"); assert.equal(cambio(base, m.foto()).n, 0, "menú");
    for (const [i, k, vuelta] of [[0, "ArrowDown", 3], [2, "ArrowRight", 1]]) { const a = M[de * 4 + i]; if (a < 200 && M[a * 4 + vuelta] === de) { m.press(k); assert.equal(m.v("sel"), a); m.press(["ArrowDown", "ArrowLeft", "ArrowRight", "ArrowUp"][vuelta]); assert.equal(cambio(base, m.foto()).n, 0, k); } }
    for (const k of ["F2", "F3", "F4", "F5"]) { m.press(k, "Escape"); assert.equal(cambio(base, m.foto()).n, 0, k); }
    const con = maquina({fondo: fondoDe("Noche", d), sistema: {animaciones: true, efecto: 0}}); con.press("F3"); con.press("Escape"); const reloj = lugares(d)[6], pecera = lugares(d)[10], libre = (x, y) => [reloj, pecera].every(p => !p || x < p.x || y < p.y || x >= p.x + p.w || y >= p.y + p.h);
    assert.equal(con.c.lcd.reduce((n, v, i) => n + (v !== base[i] && libre(i % 320, i / 320 | 0)), 0), 0, "con animaciones: " + JSON.stringify(d));
  }
});

test("la luna cae en sus fechas", () => {
  // Lunas llenas de 2027, 2028 y 2030, en hora universal
  for (const f of ["2027-01-22", "2027-02-20", "2027-03-22", "2027-04-20", "2027-05-20", "2027-06-19", "2027-07-18", "2027-08-17", "2027-09-15", "2027-10-15", "2027-11-14", "2027-12-13", "2028-01-12", "2028-07-06", "2028-12-31", "2030-06-15"]) {
    const dia = new Date(Date.parse(f) - 864e5).toISOString().slice(0, 10), m = [f, dia].map(d => maquina({fondo, iso: d + "T20:00:00"})); assert.ok(m.some(m => m.log.includes("Luna llena")), `${f}: ${m.map(m => m.log.filter(t => /llena|ante|nueva|uarto/.test(t)))}`);  // en América puede caer un día antes
    ir(m[1], "luna").press("Enter"); assert.match(m[1].log.join(""), /Llena hoy|Llena mañana/, f);
  }
});

test("un módulo apagado desaparece de la calculadora", () => {
  const apagados = 1 << MODULOS.findIndex(m => m.id === "pomodoro"), visible = escritorioVisible(TODOS, apagados); assert.ok(!visible.widgets.some(w => w.id === "pomodoro") && visible.widgets.length === TODOS.widgets.length - 1);
  const m = maquina({fondo: fondoDe("Paisaje", visible), sistema: {apagados}}); assert.ok(!m.log.includes("Pomodoro")); m.press("Enter"); assert.ok(m.log.includes("Cálculos") && !m.log.includes("Pomodoro"), m.log.join()); m.press("Enter"); assert.ok(!m.log.includes("25 min"), "abre la Calculadora, no el Pomodoro");
  assert.deepEqual(escritorioVisible({accesos: [], widgets: [{id: "pomodoro", x: 0, y: 0}]}, apagados), DISENO);
});

test("un módulo nuevo es una ficha y su código: sale en Apps, abre y se apaga", () => {
  const control = {id: "control", nombre: "Control", dice: "", app: {nombre: "Control", empieza: "control", pagina: 2, hoja: 2, suelto: 1, elegido: 4}, programa: "        seccion 2\ncontrol: @t NEG 40 84 \"Hola, soy un control\"\nctr1:   call espera\n        cp 5\n        jp z,cerrar\n        jr ctr1"};
  const modulos = [...MODULOS, control], D = armar(limpio, {programa, arte, modulos}), m = maquina({D, fondo}); m.press("Enter"); assert.ok(m.log.includes("Control"), m.log.join()); m.press("ArrowRight", "ArrowRight", "Enter"); if (!m.log.includes("Hola, soy un control")) { m.press("Escape", "Enter", "ArrowRight", "Enter"); } assert.ok(m.log.includes("Hola, soy un control"), m.log.join());
  const base = maquina({D, fondo}).foto(); m.press("Escape"); assert.equal(cambio(base, m.foto()).n, 0); const x = maquina({D, fondo, sistema: {apagados: 1 << modulos.length - 1}}); x.press("Enter"); assert.ok(x.log.includes("Pomodoro") && !x.log.includes("Control"));
  assert.throws(() => armar(limpio, {programa, arte, modulos: Array(9).fill(control)}), /demasiados/);
});

test("sin un fondo entero lo dice, en vez de mostrar basura", () => {
  const otro = fondoDe("Noche", TODOS), casos = {ninguno: null, "falta uno": {trozos: fondo.trozos.toSpliced(7, 1)}, "falta la ficha": {trozos: fondo.trozos.slice(0, -1)}, mezclado: {trozos: fondo.trozos.with(4, otro.trozos[4])}, "de antes": {trozos: fondo.trozos.map(t => ({...t, datos: t.datos.with(1, 0x49)}))}, "a medio enviar": {trozos: fondo.trozos.with(23, {...fondo.trozos[23], datos: new Uint8Array(1)})}};
  for (const [n, f] of Object.entries(casos)) { const m = maquina({fondo: f, basta: "Falta el fondo de Brisa"}); assert.ok(m.log.includes("Falta el fondo de Brisa"), n + ": " + m.log.join()); }
  const suelto = maquina({fondo, basta: "Falta el fondo de Brisa", antes: c => c.ponVariable("BrisaFD", fondo.trozos[3].datos.slice(0, 400))}); assert.ok(suelto.log.includes("Falta el fondo de Brisa"), "uno sin archivar");
});

test("el fondo se ve igual esté donde esté en la Flash", () => {
  const recorre = antes => { const m = maquina({fondo: null, antes}), v = [m.foto()]; for (const k of ["ArrowDown", "Enter", "Escape", "m", "Escape", "F2", "Escape"]) v.push(m.press(k).foto()); return v; }, pon = (c, {nombre, datos}, p, d) => c.archivaVariable(nombre, datos, p, d);
  const bien = recorre(c => c.ponFoto(fondo)); for (const p of [0x7C, 0x90]) assert.deepEqual(recorre(c => c.ponFoto(fondo, p)).map((v, i) => cambio(v, bien[i]).n), bien.map(() => 0), p.toString(16));
  for (const s of [3, 7, 13]) assert.deepEqual(recorre(c => fondo.trozos.forEach((t, k) => pon(c, t, 0x20 + (k * s + s) % 29 * 2, 0x4000 + (k * 2731 * s + 97 * s) % 16384))).map((v, i) => cambio(v, bien[i]).n), bien.map(() => 0), "regados, " + s);
});
test("el fondo se ve igual aunque el encabezado de una pieza quede partido entre dos páginas", () => {
  const fondo = fondoDe(), bien = maquina({fondo}).foto(), {trozos} = fondo;
  for (let d = 1; d < 22; d++) for (const cual of [4, 23]) {
    const f = maquina({antes: c => { let n = 0x100; trozos.forEach(({nombre, datos}, i) => { if (i === cual) n = (n + 16383 & ~16383) - d; c.archivaVariable(nombre, datos, 0x20 + (n >> 14), 0x4000 + (n & 16383)); n += datos.length + 12 + nombre.length; }); }}).foto();
    assert.equal(cambio(bien, f).n, 0, `pieza ${cual}, a ${d} del borde`);
  }
});
