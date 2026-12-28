import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {execFileSync} from "node:child_process";
import {ensamblar} from "../web/nucleo/ensamblador.js";
import {abrirArte} from "../web/nucleo/arte.js";
import {armar} from "../web/nucleo/armar.js";
import {fondoDeFoto} from "../web/nucleo/fondos.js";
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

test("cabe el máximo de todo", () => {
  const d = vacio(), dias = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"]; d.nombre = "Maximiliano";
  dias.forEach((dia, k) => { for (let i = 0; i < 7; i++) d.horario.push({dia, inicio: `${10 + i}:00`, fin: `${10 + i}:50`, materia: `Materia ${k}${i}`, salon: `S-${k}${i}`}); });
  for (let i = 0; i < 20; i++) { d.tareas.push({texto: `Tarea con nombre largo ${i}`, fecha: "2027-01-01"}); d.examenes.push({materia: `Examen de algo ${i}`, fecha: "2027-01-01"}); }
  for (let i = 0; i < 10; i++) d.formulas.push({materia: `Materia ${i}`, lineas: Array.from({length: 20}, (_, k) => `${i}${k}`.padEnd(36, "i"))});
  const {limpio, errores} = revisar(d, arte); assert.deepEqual(errores, []); const r = armar(limpio, {programa, arte}); assert.ok(r.bytes <= 16384, `${r.bytes}`);
});

test("el ejemplo es válido y la app sin conexión guarda todos los archivos", () => {
  const e = JSON.parse(leer("web/ejemplo.json")); for (const x of [...e.tareas, ...e.examenes]) { assert.match(x.fecha, /^\+\d+$/); x.fecha = "2027-01-01"; }
  assert.deepEqual(revisar(leerDocumento(e), arte).errores, []);
  const lista = JSON.parse(/const ARCHIVOS = (\[[^\]]*\])/.exec(leer("web/sw.js"))[1]).sort(), hay = fs.readdirSync(new URL("web", raiz), {recursive: true, withFileTypes: true}).filter(f => f.isFile() && !f.name.startsWith(".") && f.name !== "sw.js").map(f => (f.parentPath + "/" + f.name).split("/web/").at(-1)).sort();
  assert.deepEqual(lista, hay);
});
