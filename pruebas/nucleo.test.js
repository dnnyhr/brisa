import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {execFileSync} from "node:child_process";
import {ensamblar} from "../web/nucleo/ensamblador.js";
import {abrirArte} from "../web/nucleo/arte.js";
import {armar, empacar} from "../web/nucleo/armar.js";
import {Calc, TECLAS} from "../web/nucleo/emulador.js";
import {fondoDeFoto, vista} from "../web/nucleo/fondos.js";
import {leerDocumento, revisar, vacio, fechaValida, horaValida, limpiarTexto} from "../web/nucleo/datos.js";

const raiz = new URL("../", import.meta.url), leer = f => fs.readFileSync(new URL(f, raiz), "utf8");
const arte = abrirArte(JSON.parse(leer("web/nucleo/arte.json"))), programa = leer("web/nucleo/brisa.asm");
const textos = (d, seccion) => revisar({...vacio(), ...d}, arte).errores.filter(e => e.seccion === seccion).map(e => e.texto);

for (const datos of ["datos.json", "datos-minimos.json", "datos-vacios.json"])
  test(`Brisa completa en el emulador con ${datos}`, () => {
    let salida; try { salida = execFileSync(process.execPath, [new URL("programa.js", import.meta.url).pathname, new URL(datos, import.meta.url).pathname], {encoding: "utf8"}); } catch (e) { assert.fail(e.stdout + e.stderr); }
    assert.match(salida, /Todo correcto/);
  });

test("el ensamblador produce los bytes del Z80 y rechaza lo que no conoce", () => {
  const bytes = t => [...ensamblar(t, 0x4000, {}).codigo];
  assert.deepEqual(bytes("uno: ld hl,uno+2\n ld (hl),0Ah\n jr uno\n ld bc,(1234h)\n sbc hl,de"), [0x21, 0x02, 0x40, 0x36, 0x0A, 0x18, 0xF9, 0xED, 0x4B, 0x34, 0x12, 0xED, 0x52]);
  assert.throws(() => bytes(" otir"), /línea 1/); assert.throws(() => bytes(" ld a,nada"), /falta definir/); assert.throws(() => bytes("a1: nop\na1: nop"), /repetida/);
});

// Una Brisa sin datos que recibe los de la persona debe verse igual que una armada con ellos
{
  const T = Date.parse("2026-12-28T10:41:00Z") / 1000 - Date.UTC(1997, 0, 1) / 1000, lee = f => revisar(leerDocumento(JSON.parse(leer(f))), arte).limpio;
  const A = armar(lee("pruebas/datos.json"), {programa, arte, fondo: "Noche"}), V = armar(revisar(vacio(), arte).limpio, {programa, arte}), {bloque, idTareas} = empacar(lee("pruebas/datos.json"), {arte, fondo: "Noche"});
  const abre = (D, antes = () => {}) => { const c = new Calc({...D.paginas}, D.prog, () => T); c.pc = D.inicio; antes(c); let n = 0; do c.step(); while (c.pc !== D.espera && c.done === null && ++n < 3e7); return c; };
  const pasea = (D, antes) => {
    const c = abre(D, antes), idle = () => { let n = 0; do { c.step(); if (++n > 3e7) throw Error("no termina, en " + c.pc.toString(16)); } while (c.pc !== D.espera && c.pc !== D.salir); }; assert.equal(c.done, null); assert.equal(c.pc, D.espera); c.ram[0][D.ram.anim - 0xC000] = 0; const fotos = [];
    for (const k of ["ArrowRight", "Enter", "Escape", "ArrowRight", "Enter", "ArrowRight", "Escape", "ArrowDown", "ArrowLeft", "Enter", "ArrowDown", "Enter", "Escape", "ArrowLeft", "Enter", "ArrowDown", "Enter", "ArrowDown", "Escape"]) { c.keys.add(TECLAS[k]); idle(); c.keys.clear(); if (c.pc === D.salir) break; idle(); fotos.push(c.lcd.slice()); }
    return fotos;
  };
  const iguales = (a, b) => a.length === b.length && a.every((f, i) => f.every((v, j) => v === b[i][j])), bien = pasea(A);
  const danos = {vacia: new Uint8Array(0), "sin marca": bloque.map((v, i) => i ? v : 0), "otro formato": bloque.map((v, i) => i === 2 ? 2 : v), "otra dirección": bloque.map((v, i) => i === 5 ? 0x90 : v), "largo imposible": bloque.map((v, i) => i === 7 ? 0xFF : v)};

  test("los datos enviados se ven igual que los que trae la app", () => {
    assert.ok(!iguales(pasea(V), bien)); assert.equal(A.idTareas, idTareas);
    assert.ok(iguales(pasea(V, c => c.ponVariable("BrisaDat", bloque)), bien), "en la RAM");
    for (const [pagina, dir] of [[0x30, 0x4100], [0x90, 0x5000], [0x7F, 0x7FF0], [0x30, 0x7FE8], [0x30, 0x8000 - 25], [0x30, 0x7F00], [0x30, 0xBE00]]) assert.ok(iguales(pasea(V, c => c.archivaVariable("BrisaDat", bloque, pagina, dir)), bien), `archivada en ${pagina.toString(16)}:${dir.toString(16)}`);
  });
  test("unos datos dañados no se usan y no rompen nada", () => { const nada = pasea(V); for (const [n, d] of Object.entries(danos)) assert.ok(iguales(pasea(V, c => c.ponVariable("BrisaDat", d)), nada), n); });
  test("si los datos no caben en la RAM, avisa y deja todo como estaba", () => {
    const c = abre(V, c => { c.ponVariable("BrisaDat", bloque); const f = 0xF000 - bloque.length + 1; c.ram[1][0x1E05] = f & 255; c.ram[1][0x1E06] = f >> 8; });
    assert.equal(c.done, 0x44B0); assert.deepEqual([c.p7, c.pf, c.p20, c.sp], [0x81, 0, 0, 0xFFF0]);
    const justo = abre(V, c => { c.ponVariable("BrisaDat", bloque); const f = 0xF000 - bloque.length - 1; c.ram[1][0x1E05] = f & 255; c.ram[1][0x1E06] = f >> 8; }); assert.equal(justo.done, null);
  });
  test("al llegar datos nuevos usa su fondo y sus marcas; si no cambian, respeta lo de la calculadora", () => {
    const sal = c => { c.keys.add(TECLAS.Escape); c.run(1e6); c.keys.clear(); c.run(5e6); return c.variable("BrisaCfg"); }, v = (c, n) => c.ram[0][A.ram[n] - 0xC000], pon = b => c => c.ponVariable("BrisaDat", b);
    let c = abre(V, pon(bloque)); assert.equal(v(c, "tema"), 1); c.ram[0][V.ram.tema - 0xC000] = 0; c.ram[0][V.ram.hechas - 0xC000] ^= 1; const marca = v(c, "hechas"), cfg = sal(c); assert.equal(cfg[2] | cfg[3] << 8, idTareas);
    c = abre(V, c => { pon(bloque)(c); c.ponVariable("BrisaCfg", cfg); }); assert.equal(v(c, "tema"), 0); assert.equal(v(c, "hechas"), marca);
    const l = lee("pruebas/datos.json"); l.tareas = l.tareas.map((t, i) => ({...t, hecha: i === 1})); const otro = empacar(l, {arte, fondo: "No está"}).bloque;
    c = abre(V, c => { pon(otro)(c); c.ponVariable("BrisaCfg", cfg); }); assert.equal(v(c, "tema"), 0); assert.deepEqual([...c.ram[0].slice(V.ram.hechas - 0xC000, V.ram.hechas - 0xC000 + 3)], [0, 1, 0]);
  });
}

test("fechas, horas y textos", () => {
  assert.ok(fechaValida("2028-02-29")); for (const f of ["2027-02-29", "2027-13-01", "1996-12-31", "2100-01-01", "", undefined, "1/2/2027"]) assert.ok(!fechaValida(f), f);
  assert.ok(horaValida("23:59")); for (const h of ["24:00", "8:00", "", undefined]) assert.ok(!horaValida(h), h);
  assert.equal(limpiarTexto("  “x”  −  1… "), '"x" - 1...');
});

test("lo incompleto o lo que no cabe se avisa y no llega a Brisa", () => {
  const clase = {dia: "lunes", inicio: "08:00", fin: "09:00", materia: "Física", salon: ""};
  assert.deepEqual(textos({horario: [{...clase, fin: "07:00"}]}, "horario"), ["Debe terminar después de empezar."]);
  assert.match(textos({horario: Array(8).fill(clase)}, "horario")[0], /Caben 7/);
  assert.match(textos({tareas: [{texto: "😀", fecha: "2027-01-01"}]}, "tareas")[0], /no puede mostrar/);
  assert.match(textos({tareas: [{texto: "M".repeat(60), fecha: "2027-01-01"}]}, "tareas")[0], /No cabe/);
  assert.match(textos({formulas: [{materia: "A", lineas: ["i".repeat(37)]}]}, "formulas")[0], /Caben 36/);
  const r = revisar({...vacio(), tareas: [{texto: "", fecha: ""}, {texto: "Bien", fecha: "2027-01-01"}]}, arte); assert.deepEqual(r.limpio.tareas.map(t => [t.i, t.texto]), [[1, "Bien"]]);
});

test("los respaldos: formato anterior, basura y datos raros", () => {
  assert.deepEqual(leerDocumento({formulas: {Álgebra: ["a"]}}).formulas, [{materia: "Álgebra", lineas: ["a"]}]);
  for (const x of [null, [], 3, "x", {}]) assert.throws(() => leerDocumento(x), /respaldo/);
  const d = leerDocumento({horario: [null, 5, {dia: "Miércoles"}], tareas: "x", fotos: [{nombre: "a", imagen: "https://ejemplo.com/a.png"}], paisaje: "javascript:x", fondo: "No existe", recuerdo: [999]});
  assert.equal(d.horario[0].dia, "miercoles"); assert.deepEqual([d.tareas, d.fotos, d.paisaje, d.fondo, d.recuerdo], [[], [], "", "Paisaje", null]);
});

test("una foto se vuelve un fondo que Brisa puede usar", () => {
  const rgb = new Uint8Array(230400).map((_, i) => (i * 7 + (i >> 9)) & 255), t = {nombre: "Foto", ...fondoDeFoto(rgb, arte)};
  assert.equal(t.paleta.length, 256); assert.deepEqual(t.paginas.map(p => p.length), arte.temas[0].paginas.map(p => p.length)); assert.throws(() => fondoDeFoto(new Uint8Array(3), arte));
  const r = armar(revisar(vacio(), arte).limpio, {programa, arte, fotos: [t], fondo: "Foto"}); assert.deepEqual(r.temas, ["Paisaje", "Noche", "Foto"]);
});

test("una foto de fondo blanco no deja páginas que empiecen con FFh", () => {
  const rgb = new Uint8Array(230400).map((_, i) => { const x = i / 3 % 320 | 0, y = i / 960 | 0; return x > 60 && x < 260 && y > 50 && y < 180 ? (x * 3 + y * (1 + i % 3)) & 127 : 255; });
  const t = fondoDeFoto(rgb, arte); assert.ok(t.paginas.every(p => p[0] !== 255)); assert.ok(t.paginas.some(p => p.includes(255)));
  const v = vista(t); for (const i of [0, 100 * 320 + 5, 60 * 320 + 270]) assert.ok(v.slice(i * 4, i * 4 + 3).every(c => c > 240));
});

test("cabe el máximo de todo", () => {
  const d = vacio(), dias = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"]; d.nombre = "Maximiliano";
  dias.forEach((dia, k) => { for (let i = 0; i < 7; i++) d.horario.push({dia, inicio: `${10 + i}:00`, fin: `${10 + i}:50`, materia: `Materia ${k}${i}`, salon: `S-${k}${i}`}); });
  for (let i = 0; i < 20; i++) { d.tareas.push({texto: `Tarea con nombre largo ${i}`, fecha: "2027-01-01"}); d.examenes.push({materia: `Examen de algo ${i}`, fecha: "2027-01-01"}); }
  for (let i = 0; i < 10; i++) d.formulas.push({materia: `Materia ${i}`, lineas: Array.from({length: 20}, (_, k) => `${i}${k}`.padEnd(36, "i"))});
  const {limpio, errores} = revisar(d, arte); assert.deepEqual(errores, []); const r = armar(limpio, {programa, arte}); assert.ok(r.bytes <= 16384 && r.bloque.length <= 0x3000, `${r.bytes} ${r.bloque.length}`);
});

test("el ejemplo es válido y la app sin conexión guarda todos los archivos", () => {
  const e = JSON.parse(leer("web/ejemplo.json")); for (const x of [...e.tareas, ...e.examenes]) { assert.match(x.fecha, /^\+\d+$/); x.fecha = "2027-01-01"; }
  assert.deepEqual(revisar(leerDocumento(e), arte).errores, []);
  const lista = JSON.parse(/const ARCHIVOS = (\[[^\]]*\])/.exec(leer("web/sw.js"))[1]).sort(), hay = fs.readdirSync(new URL("web", raiz), {recursive: true, withFileTypes: true}).filter(f => f.isFile() && !f.name.startsWith(".") && f.name !== "sw.js").map(f => (f.parentPath + "/" + f.name).split("/web/").at(-1)).sort();
  assert.deepEqual(lista, hay);
});
