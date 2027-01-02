import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {execFileSync} from "node:child_process";
import {ensamblar} from "../web/nucleo/ensamblador.js";
import {abrirArte} from "../web/nucleo/arte.js";
import {armar, comoEscribir, empacar, empacarFoto, empacarSistema, DE_FABRICA} from "../web/nucleo/armar.js";
import {Calc, TECLAS} from "../web/nucleo/emulador.js";
import {fondoDeFoto, vista} from "../web/nucleo/fondos.js";
import {leerDocumento, revisar, vacio, fechaValida, horaValida, limpiarTexto} from "../web/nucleo/datos.js";

// Se sale desde el menú de Brisa, no con CLEAR
const porMenu = c => { for (const k of ["m", "ArrowUp"]) { c.keys.add(TECLAS[k]); c.run(6e6); c.keys.clear(); c.run(2e6); } c.keys.add(TECLAS.Enter); c.run(1e6); c.keys.clear(); c.run(8e6); };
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
  assert.deepEqual(bytes(" ex af,af'"), [8]);
  assert.throws(() => bytes(" otir"), /línea 1/); assert.throws(() => bytes(" ld a,nada"), /falta definir/); assert.throws(() => bytes("a1: nop\na1: nop"), /repetida/);
  assert.deepEqual(bytes(" repite 2\nb#: out (c),d\n djnz b#\n fin\n exx"), [0xED, 0x51, 0x10, 0xFC, 0xED, 0x51, 0x10, 0xFC, 0xD9]);
  const dos = " seccion comun\nuno: ld hl,^dos\n ret\n seccion 0\ncero: jp uno\n seccion 1\n nop\ndos: jp uno", {codigo, secciones} = ensamblar(dos, 0x4080, {});
  assert.deepEqual([[...codigo], [...secciones[0]], [...secciones[1]]], [[0x21, 0x85, 0x40, 0xC9], [0xC3, 0x80, 0x40], [0, 0xC3, 0x80, 0x40]]);
  assert.throws(() => bytes(dos.replace("^dos", "dos")), /está en la página 1/); assert.throws(() => bytes(dos.replace("jp uno\n seccion 1", "jp dos\n seccion 1")), /está en la página 1/); assert.throws(() => bytes(dos.replace("ret\n", "nop\n")), /no termina/);
});

// Una Brisa sin datos que recibe los de la persona debe verse igual que una armada con ellos
{
  const T = Date.parse("2026-12-28T10:41:00Z") / 1000 - Date.UTC(1997, 0, 1) / 1000, lee = f => revisar(leerDocumento(JSON.parse(leer(f))), arte).limpio;
  const A = armar(lee("pruebas/datos.json"), {programa, arte, fondo: "Noche"}), V = armar(revisar(vacio(), arte).limpio, {programa, arte}), {bloque, idTareas} = empacar(lee("pruebas/datos.json"), {arte, fondo: "Noche"});
  const abre = (D, antes = () => {}) => { const c = new Calc({...D.paginas}, D.prog, () => T); c.pc = D.inicio; antes(c); if (c.done === null && !c.variables.BrisaSis && !antes.justo) c.ponVariable("BrisaSis", empacarSistema({...DE_FABRICA, inicio: false, efecto: 0})); let n = 0; do c.step(); while (c.pc !== D.espera && c.done === null && ++n < 3e7); return c; };
  const pasea = (D, antes) => {
    const c = abre(D, antes), idle = () => { let n = 0; do { c.step(); if (++n > 3e7) throw Error("no termina, en " + c.pc.toString(16)); } while (c.pc !== D.espera && c.pc !== D.teclaN && c.pc !== D.salir); }; assert.equal(c.done, null); assert.equal(c.pc, D.espera); c.ram[0][D.ram.anim - 0xC000] = 0; const fotos = [];
    for (const k of ["ArrowRight", "Enter", "Escape", "ArrowRight", "Enter", "ArrowRight", "Escape", "ArrowDown", "ArrowLeft", "Enter", "ArrowDown", "Enter", "Escape", "ArrowLeft", "Enter", "ArrowDown", "Enter", "ArrowDown", "Escape"]) { c.keys.add(TECLAS[k]); idle(); c.keys.clear(); if (c.pc === D.salir) break; idle(); fotos.push(c.lcd.slice()); }
    return fotos;
  };
  const iguales = (a, b) => a.length === b.length && a.every((f, i) => f.every((v, j) => v === b[i][j])), bien = pasea(A);
  const danos = {vacia: new Uint8Array(0), "sin marca": bloque.map((v, i) => i ? v : 0), "otro formato": bloque.map((v, i) => i === 2 ? 1 : v), "otra dirección": bloque.map((v, i) => i === 5 ? 0x90 : v), "largo imposible": bloque.map((v, i) => i === 7 ? 0xFF : v)};

  test("los datos enviados se ven igual que los que trae la app", () => {
    assert.ok(!iguales(pasea(V), bien)); assert.equal(A.idTareas, idTareas);
    assert.ok(iguales(pasea(V, c => c.ponVariable("BrisaDat", bloque)), bien), "en la RAM");
    for (const [pagina, dir] of [[0x30, 0x4100], [0x90, 0x5000], [0x7F, 0x7FF0], [0x30, 0x7FE8], [0x30, 0x8000 - 25], [0x30, 0x7F00], [0x30, 0xBE00]]) assert.ok(iguales(pasea(V, c => c.archivaVariable("BrisaDat", bloque, pagina, dir)), bien), `archivada en ${pagina.toString(16)}:${dir.toString(16)}`);
  });
  test("unos datos dañados no se usan y no rompen nada", () => { const nada = pasea(V); for (const [n, d] of Object.entries(danos)) assert.ok(iguales(pasea(V, c => c.ponVariable("BrisaDat", d)), nada), n); });
  test("si los datos no caben en la RAM, avisa y deja todo como estaba", () => {
    const c = abre(V, c => { c.ponVariable("BrisaDat", bloque); const f = 0xE8C0 - bloque.length + 1; c.ram[1][0x1E05] = f & 255; c.ram[1][0x1E06] = f >> 8; });
    assert.equal(c.done, 0x44B0); assert.deepEqual([c.p7, c.pf, c.p20, c.sp], [0x81, 0, 0, 0xFFF0]);
    const justo = abre(V, c => { c.ponVariable("BrisaDat", bloque); const f = 0xE8C0 - bloque.length - 1; c.ram[1][0x1E05] = f & 255; c.ram[1][0x1E06] = f >> 8; }); assert.equal(justo.done, null);
  });
  // La misma foto, metida en el programa como un fondo más, sirve de referencia
  test("la foto enviada se ve idéntica en todas las pantallas, esté donde esté en la Flash", () => {
    const rgb = Uint8Array.from({length: 230400}, (_, i) => { const x = Math.floor(i / 3) % 320, y = Math.floor(i / 960); return [x * .8, y, (x ^ y) & 255][i % 3]; }), f = {nombre: "Gato", ...fondoDeFoto(rgb, arte)}, foto = empacarFoto(f, arte), otra = empacarFoto({...f, paginas: f.paginas.map(p => p.map(v => 254 - v))}, arte);
    const l = lee("pruebas/datos.json"), dentro = armar(l, {programa, arte: {...arte, temas: [arte.temas[0], {...f, paginas: f.paginas.slice(0, -1), titulos: f.paginas.at(-1)}]}, fondo: "Gato"}), fuera = armar(l, {programa, arte, fondo: "Gato"}), sin = pasea(fuera);
    const teclas = ["ArrowRight", "ArrowDown", "Enter", "ArrowDown", "Escape", "ArrowLeft", "Enter", "ArrowUp", "Escape", "F2", "Escape", "F1", "ArrowDown", "Escape", "m", "ArrowDown", "Escape"];
    const anda = (D, antes) => { const c = abre(D, antes), fotos = [], idle = () => { do c.step(); while (c.pc !== D.espera); }; for (const k of teclas) { c.keys.add(TECLAS[k]); idle(); c.keys.clear(); idle(); fotos.push(c.lcd.slice()); } return fotos; }, bien = anda(dentro);
    for (const p of [0x20, 0x7C, 0x90]) assert.ok(iguales(anda(fuera, c => c.ponFoto(foto, p)), bien), `con animaciones, desde la página ${p.toString(16)}`);
    // Los trozos regados: cada uno en su par de páginas, en otro orden y empezando en cualquier lugar
    for (const s of [3, 7, 13, 19]) assert.ok(iguales(anda(fuera, c => foto.trozos.forEach(({nombre, datos}, k) => c.archivaVariable(nombre, datos, 0x20 + (k * s + s) % 23 * 2, 0x4000 + (k * 2731 * s + 97 * s) % 16384))), bien), `con los trozos regados, ${s}`);
    assert.ok(iguales(pasea(fuera, c => c.ponFoto(foto)), pasea(dentro)), "sin animaciones"); assert.ok(!iguales(sin, pasea(dentro)));
    const rota = cambia => c => { const t = foto.trozos.map(x => ({...x})); cambia(t); c.ponFoto({trozos: t}); };
    for (const [n, cambia] of [["falta uno", t => t.splice(7, 1)], ["falta la ficha", t => t.pop()], ["mezcla de dos fotos", t => { t[4] = otra.trozos[4]; }], ["trozos cambiados", t => { [t[2].datos, t[3].datos] = [t[3].datos, t[2].datos]; }], ["vacío", t => { t[0].datos = new Uint8Array(0); }]]) assert.ok(iguales(pasea(fuera, rota(cambia)), sin), n);
    assert.ok(iguales(pasea(fuera, c => { c.ponFoto(foto); c.ponVariable("BrisaFD", foto.trozos[3].datos.slice(0, 400)); }), sin), "un trozo sin archivar");
  });
  test("al llegar otra foto con el mismo nombre se vuelve a mostrar, aunque se hubiera elegido otro fondo", () => {
    const f = (nombre, s) => empacarFoto({nombre, ...fondoDeFoto(Uint8Array.from({length: 230400}, (_, i) => i * s >> 6 & 255), arte)}, arte), D = armar(lee("pruebas/datos.json"), {programa, arte, fondo: "Gato"}), tema = c => c.ram[0][D.ram.tema - 0xC000], sal = c => { porMenu(c); return c.variable("BrisaAju"); };
    let c = abre(D, c => c.ponFoto(f("Gato", 3))); assert.equal(tema(c), 2); c.ram[0][D.ram.tema - 0xC000] = 1; const cfg = sal(c);
    c = abre(D, c => { c.ponFoto(f("Gato", 3)); c.ponVariable("BrisaAju", cfg); }); assert.equal(tema(c), 1, "respeta lo elegido allá");
    c = abre(D, c => { c.ponFoto(f("Gato", 5)); c.ponVariable("BrisaAju", cfg); }); assert.equal(tema(c), 2, "foto nueva");
    const conFoto = sal(c); c = abre(D, c => c.ponVariable("BrisaAju", conFoto)); assert.equal(tema(c), 0, "sin la foto vuelve al primero");
  });
  test("al llegar datos nuevos usa su fondo y sus marcas; si no cambian, respeta lo de la calculadora", () => {
    const sal = c => { porMenu(c); return c.variable("BrisaAju"); }, v = (c, n) => c.ram[0][A.ram[n] - 0xC000], pon = b => c => c.ponVariable("BrisaDat", b);
    let c = abre(V, pon(bloque)); assert.equal(v(c, "tema"), 1); c.ram[0][V.ram.tema - 0xC000] = 0; c.ram[0][V.ram.hechas - 0xC000] ^= 1; const marca = v(c, "hechas"), cfg = sal(c); assert.equal(cfg[2] | cfg[3] << 8, idTareas);
    c = abre(V, c => { pon(bloque)(c); c.ponVariable("BrisaAju", cfg); }); assert.equal(v(c, "tema"), 0); assert.equal(v(c, "hechas"), marca);
    const l = lee("pruebas/datos.json"); l.tareas = l.tareas.map((t, i) => ({...t, hecha: i === 1})); const otro = empacar(l, {arte, fondo: "No está"}).bloque;
    c = abre(V, c => { pon(otro)(c); c.ponVariable("BrisaAju", cfg); }); assert.equal(v(c, "tema"), 0); assert.deepEqual([...c.ram[0].slice(V.ram.hechas - 0xC000, V.ram.hechas - 0xC000 + 3)], [0, 1, 0]);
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
  const cuando = "2027-01-01"; assert.deepEqual(textos({pendientes: [{tipo: "", detalle: "x", fecha: cuando}]}, "pendientes"), ["Falta el tipo."]); assert.deepEqual(textos({pendientes: [{tipo: "Expo", detalle: "", fecha: cuando}]}, "pendientes"), []); assert.match(textos({pendientes: [{tipo: "Presentaciones", detalle: "", fecha: cuando}]}, "pendientes")[0], /no cabe/);
  assert.deepEqual(textos({notas: [{texto: "a".repeat(999)}]}, "notas"), []); assert.match(textos({notas: [{texto: "a".repeat(1000)}]}, "notas")[0], /Caben 999/); assert.match(textos({notas: [{texto: " \n "}]}, "notas")[0], /vacía/); assert.match(textos({notas: [{texto: "a\n😀"}]}, "notas")[0], /no puede mostrar/);
  const r = revisar({...vacio(), tareas: [{texto: "", fecha: ""}, {texto: "Bien", fecha: "2027-01-01"}]}, arte); assert.deepEqual(r.limpio.tareas.map(t => [t.i, t.texto]), [[1, "Bien"]]);
});

test("los respaldos: formato anterior, basura y datos raros", () => {
  assert.deepEqual(leerDocumento({formulas: {Álgebra: ["a"]}}).notas, [{texto: "Álgebra\na"}]);
  const v = JSON.parse(leer("pruebas/datos-1.2.json")), n = leerDocumento(v), materias = Array.isArray(v.formulas) ? v.formulas.map(f => f.materia) : Object.keys(v.formulas); assert.deepEqual(revisar(n, arte).errores, []); assert.deepEqual(n.pendientes.map(p => [p.tipo, p.detalle, p.fecha]), v.examenes.map(e => ["Prueba", e.materia, e.fecha])); assert.deepEqual(n.notas.map(x => x.texto.split("\n")[0]), materias);
  const con = leerDocumento({notas: [{texto: "a", casilla: "C", copia: "b"}, {texto: "c", casilla: "Z", copia: "d"}], borradas: [{casilla: "D", copia: "e"}, {casilla: 5}]}); assert.deepEqual([con.notas, con.borradas], [[{texto: "a", casilla: "C", copia: "b"}, {texto: "c"}], [{casilla: "D", copia: "e"}]]);
  for (const x of [null, [], 3, "x", {}]) assert.throws(() => leerDocumento(x), /respaldo/);
  const d = leerDocumento({horario: [null, 5, {dia: "Miércoles"}], tareas: "x", fotos: [{nombre: "a", imagen: "https://ejemplo.com/a.png"}], paisaje: "javascript:x", fondo: "No existe", recuerdo: [999]});
  assert.equal(d.horario[0].dia, "miercoles"); assert.deepEqual([d.tareas, d.fotos, d.paisaje, d.fondo, d.recuerdo], [[], [], "", "Paisaje", null]);
});

test("una foto se vuelve un fondo que Brisa puede usar", () => {
  const rgb = new Uint8Array(230400).map((_, i) => (i * 7 + (i >> 9)) & 255), t = {nombre: "Foto", ...fondoDeFoto(rgb, arte)};
  assert.equal(t.paleta.length, 256); assert.deepEqual(t.paginas.map(p => p.length), [...arte.temas[0].paginas, arte.temas[0].titulos].map(p => p.length)); assert.throws(() => fondoDeFoto(new Uint8Array(3), arte));
  const {trozos} = empacarFoto(t, arte); assert.equal(trozos.length, 22); assert.deepEqual(trozos.map(x => x.nombre).sort(), trozos.map(x => x.nombre)); assert.ok(trozos.every(x => x.nombre.length <= 8 && x.datos.length <= 8197));
  assert.deepEqual(t.paginas.map((_, k) => [...trozos[2 * k].datos.slice(5), ...trozos[2 * k + 1].datos.slice(5)]), t.paginas.map(p => [...p]));
  assert.deepEqual(armar(revisar(vacio(), arte).limpio, {programa, arte, fondo: "Foto"}).temas, ["Paisaje", "Noche"], "la foto no va en el programa");
});

test("una foto de fondo blanco no deja páginas que empiecen con FFh", () => {
  const rgb = new Uint8Array(230400).map((_, i) => { const x = i / 3 % 320 | 0, y = i / 960 | 0; return x > 60 && x < 260 && y > 50 && y < 180 ? (x * 3 + y * (1 + i % 3)) & 127 : 255; });
  const t = fondoDeFoto(rgb, arte); assert.ok(t.paginas.every(p => p[0] !== 255)); assert.ok(t.paginas.some(p => p.includes(255)));
  const v = vista(t); for (const i of [0, 100 * 320 + 5, 60 * 320 + 270]) assert.ok(v.slice(i * 4, i * 4 + 3).every(c => c > 240));
});

test("cabe el máximo de todo", () => {
  const d = vacio(), dias = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"]; d.nombre = "Maximiliano";
  dias.forEach((dia, k) => { for (let i = 0; i < 7; i++) d.horario.push({dia, inicio: `${10 + i}:00`, fin: `${10 + i}:50`, materia: `Materia ${k}${i}`, salon: `S-${k}${i}`}); });
  for (let i = 0; i < 20; i++) { d.tareas.push({texto: `Tarea con nombre largo ${i}`, fecha: "2027-01-01"}); d.pendientes.push({tipo: `Tipo ${i}`, detalle: `Descripción de algo ${i}`, fecha: "2027-01-01"}); d.notas.push({texto: "i".repeat(999)}); }
  const {limpio, errores} = revisar(d, arte); assert.deepEqual(errores, []); const r = armar(limpio, {programa, arte}); assert.ok(r.bytes.every(n => n <= 16384) && r.bloque.length <= 0x3000, `${r.bytes} ${r.bloque.length}`);
  // Los dibujos sueltos llenan los huecos: ninguna página se pasa, y en la última cabe la firma
  for (const [D, max] of [[r, 46], [armar(revisar(vacio(), arte).limpio, {programa, arte}), 46]]) assert.ok(D.app.length <= max && D.app.every(p => p.length <= 16384) && D.app.at(-1).length <= 16384 - 70 && D.paginas[D.prog][D.simbolos.cuantas - 0x4000] === D.app.length, D.app.map(p => p.length).join());
});

test("el ejemplo es válido y la app sin conexión guarda todos los archivos", () => {
  const e = JSON.parse(leer("web/ejemplo.json")); for (const x of [...e.tareas, ...e.pendientes]) { assert.match(x.fecha, /^\+\d+$/); x.fecha = "2027-01-01"; }
  assert.deepEqual(revisar(leerDocumento(e), arte).errores, []);
  const lista = JSON.parse(/const ARCHIVOS = (\[[^\]]*\])/.exec(leer("web/sw.js"))[1]).sort(), hay = fs.readdirSync(new URL("web", raiz), {recursive: true, withFileTypes: true}).filter(f => f.isFile() && !f.name.startsWith(".") && f.name !== "sw.js").map(f => (f.parentPath + "/" + f.name).split("/web/").at(-1)).sort();
  assert.deepEqual(lista, hay);
});

test("cada letra de Brisa se puede escribir en la calculadora, y dice cómo", () => {
  const no = [...arte.letras].filter(l => !comoEscribir(l)); console.log("       sin tecla: " + no.join(" ")); for (const l of "aAñÑ 0123456789áéíóúü¿?¡!@#%()[]{}<>=+-×÷*/.,;:'\"_²³√π∞") { const q = comoEscribir(l); assert.ok(q, l); assert.ok(q.capa < 3 && q.vueltas < 5); }
});
