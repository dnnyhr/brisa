// El envío a la calculadora, contra una de mentira que habla el mismo protocolo.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {abrirArte} from "../web/nucleo/arte.js";
import {empacar, claveDe, empacarNota, leerNota, ramNecesaria, MARCA_RECUERDO, LARGO_RECUERDO, DE_FABRICA, huellaClave, leerSistema, empacarSistema} from "../web/nucleo/armar.js";
import {leerDocumento, revisar, DISENO} from "../web/nucleo/datos.js";
import {empacarFondo, empacarEfecto} from "../web/nucleo/escritorio.js";
import {fondoDeFoto} from "../web/nucleo/fondos.js";
import {Enlace, APP, APPVAR, P} from "../web/editor/usb.js";
import {enviar, explicar, marcasNuevas} from "../web/editor/enviar.js";
import {abrirEnlace} from "../web/editor/calculadora.js";
import {calculadoraFalsa} from "./calculadora-falsa.js";
const lee = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url))), arte = abrirArte(lee("../web/nucleo/arte.json"));
const brisa = {nombre: "Brisa   ", tipo: APP, bytes: 540672, archivada: true}, otra = {nombre: "OTRA", tipo: APPVAR, datos: new Uint8Array(400), archivada: true};
const recuerdo = (id, marcas, marca = MARCA_RECUERDO) => { const nueva = marca === MARCA_RECUERDO, r = new Uint8Array(nueva ? LARGO_RECUERDO : 29); r.set([marca & 255, marca >> 8, id & 255, id >> 8]); r.set(marcas.map(Number), nueva ? 10 : 9); return {nombre: nueva ? "BrisaAju" : "BrisaCfg", tipo: APPVAR, datos: r}; }, MARCA_ANTERIOR = 0x4232;
const notaEn = (casilla, texto) => ({nombre: "BrisaN" + casilla, tipo: APPVAR, datos: empacarNota(texto, arte), archivada: true}), notasDe = c => Object.fromEntries(c.variables.filter(v => /^BrisaN[A-T]$/.test(v.nombre)).map(v => [v.nombre[6], leerNota(v.datos, arte)]).sort());
function persona(notas = []) {
  const doc = leerDocumento(lee("datos.json")); doc.notas = notas.map(texto => ({texto})); doc.fondo = "Noche"; const x = {doc, avances: []};
  x.op = {arte, get enviado() { return doc.enviado; }, documento: () => doc, revisado: () => revisar(doc, arte).limpio, poner: cs => { for (const [i, h] of cs) doc.tareas[i].hecha = h; }, reloj: () => 947000000, avance: t => x.avances.push(t)};
  x.manda = async (c, fondo = null, efecto = null) => { const e = await abrirEnlace(c.abrir, 0); try { const r = await enviar(e, {...x.op, fondo, efecto}); doc.enviado = r.enviado; return r; } finally { await e.cerrar(); } };
  x.bloque = () => empacar(revisar(doc, arte).limpio, {arte}); return x;
}

test("los bytes son los mismos que manda el programa que ya funcionó con la calculadora real", async () => {
  const c = calculadoraFalsa({variables: [brisa, otra]}), e = await Enlace.abrir(await c.abrir(false), 0), datos = Uint8Array.from({length: 600}, (_, i) => i * 7 & 255);
  await e.variables(); await e.parametros(P.RAM); await e.leerVariable("OTRA"); await e.escribirVariable("BrisaDat", datos); await e.ponerReloj(947000000); await e.cerrar();
  assert.deepEqual(c.crudos.map(b => Buffer.from(b).toString("hex")), lee("envio-bytes.json"));
});
test("envía los datos, los comprueba, pone el reloj y no toca lo demás", async () => {
  const c = calculadoraFalsa({variables: [brisa, otra]}), x = persona(), r = await x.manda(c), v = c.variables.find(v => v.nombre === "BrisaDat");
  assert.deepEqual([...v.datos], [...x.bloque().bloque]); assert.deepEqual(c.escrito, ["BrisaDat", "BrisaSis"]); assert.equal(c.reloj, 947000000); assert.equal(c.abiertas, 0); assert.ok(c.variables.includes(brisa) && c.variables.includes(otra));
  assert.equal(r.traidas, 0); assert.equal(r.anterior, false); assert.equal(r.enviado.clave, claveDe(x.bloque().bloque)); assert.equal(x.avances.at(-1), "Comprobando…");
  await x.manda(c); assert.equal(c.variables.filter(v => v.nombre === "BrisaDat").length, 1, "reemplaza, no duplica");
});
test("trae las tareas marcadas en la calculadora, aunque aquí hayan cambiado de lugar", async () => {
  const c = calculadoraFalsa({variables: [brisa]}), x = persona(); await x.manda(c);
  const t = x.doc.enviado.tareas, marcas = t.map(([, , h], k) => k === 1 ? !h : h); c.variables.push(recuerdo(x.doc.enviado.id, marcas));
  x.doc.tareas.reverse(); x.doc.tareas.unshift({texto: "Nueva", fecha: "2027-02-01", hecha: false}); const r = await x.manda(c);
  assert.equal(r.traidas, 1); for (const [k, [texto, fecha]] of t.entries()) assert.equal(x.doc.tareas.find(y => y.texto === texto && y.fecha === fecha).hecha, marcas[k], texto);
  assert.equal(x.doc.tareas[0].hecha, false); assert.equal(r.enviado.id, x.bloque().idTareas, "lo enviado ya lleva las marcas");
  assert.equal((await x.manda(c)).traidas, 0, "no las vuelve a aplicar");
});
test("una marca hecha aquí después del envío no se pierde", async () => {
  const c = calculadoraFalsa({variables: [brisa]}), x = persona(); await x.manda(c); const t = x.doc.enviado.tareas; c.variables.push(recuerdo(x.doc.enviado.id, t.map(y => y[2])));
  const i = x.doc.tareas.findIndex(y => !y.hecha); x.doc.tareas[i].hecha = true; assert.equal((await x.manda(c)).traidas, 0); assert.equal(x.doc.tareas[i].hecha, true);
});
test("recuerdos de otros datos, de otro tamaño o de otra versión", () => {
  const t = [{texto: "a", fecha: "2027-01-01"}], env = {id: 7, tareas: [["a", "2027-01-01", false]]}, prueba = (r, e = env) => marcasNuevas(r?.datos ?? null, e, t).length;
  assert.equal(prueba(recuerdo(7, [1])), 1); assert.equal(prueba(recuerdo(7, [1], MARCA_ANTERIOR)), 1); assert.equal(prueba(recuerdo(9, [1])), 0); assert.equal(prueba(recuerdo(7, [1], 0x1111)), 0); assert.equal(prueba(null), 0); assert.equal(prueba(recuerdo(7, [1]), null), 0); assert.equal(prueba({datos: recuerdo(7, [1]).datos.slice(0, 12)}), 0);
});
test("avisa de una Brisa anterior y trae lo marcado en ella", async () => {
  const x = persona(), t = x.op.revisado().tareas, c = calculadoraFalsa({variables: [brisa, recuerdo(x.bloque().idTareas, t.map(y => !y.hecha), MARCA_ANTERIOR)]}), r = await x.manda(c);
  assert.equal(r.anterior, true); assert.equal(leerDocumento({...x.doc}).enviado.anterior, true); assert.equal(r.traidas, t.length);
});
test("sin Brisa o sin memoria no escribe nada", async () => {
  const x = persona(); let c = calculadoraFalsa({variables: [otra]}); await assert.rejects(x.manda(c), /no tiene Brisa/); assert.deepEqual([c.escrito, c.abiertas], [[], 0]);
  const pide = ramNecesaria(x.bloque().bloque.length); c = calculadoraFalsa({variables: [brisa], ram: pide - 1}); await assert.rejects(x.manda(c), /faltan 1 bytes/); assert.deepEqual([c.escrito, c.reloj, x.doc.enviado], [[], null, null]);
  await x.manda(calculadoraFalsa({variables: [brisa], ram: pide}));
});
const rgb = semilla => Uint8Array.from({length: 230400}, (_, i) => i * semilla >> 5 & 255), hazFondo = (nombre, semilla, cual = 0) => { const q = {nombre, ...fondoDeFoto(rgb(semilla), arte, DISENO, "claro", cual)}; return {...empacarFondo(q, arte), q, efecto: empacarEfecto(q)}; }, gato = hazFondo("Gato", 3), perro = hazFondo("Perro", 5), conEfecto = arte.efectos.map((_, k) => hazFondo("Gato", 3, k + 1).efecto), [aurora, , , , mata] = conEfecto, cortoYlargo = [...conEfecto].sort((a, b) => a.trozos.length - b.trozos.length);
test("los ajustes: lo cambiado en un lado pasa al otro, y si no cambian no se escriben", async () => {
  const c = calculadoraFalsa({variables: [brisa]}), x = persona(); x.doc.sistema = {...DE_FABRICA, efecto: 8, clave: huellaClave("1234")}; await x.manda(c); const v = () => c.variables.find(v => v.nombre === "BrisaSis"), alla = () => leerSistema(v().datos);
  assert.deepEqual([alla().efecto, alla().clave], [8, huellaClave("1234")]); c.escrito.length = 0; let r = await x.manda(c); assert.deepEqual([c.escrito, r.trajo], [["BrisaDat"], false]);
  v().datos = empacarSistema({...alla(), efecto: 5, clave: 0}); x.doc.sistema.cursor = true; r = await x.manda(c); assert.ok(r.trajo); for (const s of [alla(), x.doc.sistema]) assert.deepEqual([s.efecto, s.clave, s.cursor], [5, 0, true], "se juntan");
});

const enCalc = (c, f) => f.trozos.every(t => { const v = c.variables.filter(v => v.nombre === t.nombre); return v.length === 1 && v[0].archivada && Buffer.compare(v[0].datos, t.datos) === 0; });
test("el fondo viaja completo, no se repite si ya está, y se puede cambiar por otro", async () => {
  const c = calculadoraFalsa({variables: [brisa, otra]}), x = persona(); let r = await x.manda(c, gato);
  assert.equal(gato.trozos.length, 26); assert.ok(gato.trozos.every(t => t.datos.length <= 8197)); assert.ok(enCalc(c, gato)); assert.equal(r.enviado.clave, claveDe(x.bloque().bloque, gato, null)); assert.ok(x.avances.some(t => /Enviando el fondo… \d\d %/.test(t)));
  c.escrito.length = 0; await x.manda(c, gato); assert.deepEqual(c.escrito, ["BrisaDat"], "el mismo fondo no se envía otra vez");
  c.escrito.length = 0; r = await x.manda(c, perro); assert.equal(c.escrito.length, 28); assert.equal(c.escrito[1], "BrisaFZ", "primero anula el anterior"); assert.ok(enCalc(c, perro)); assert.notEqual(gato.id, perro.id); assert.ok(c.variables.includes(otra)); assert.equal(c.variables.filter(v => /^BrisaF.$/.test(v.nombre)).length, 26, "solo hay un fondo");
});
test("un fondo a medias no se da por enviado y se completa al repetir", async () => {
  const c = calculadoraFalsa({variables: [brisa], fallas: {lleno: 9}}), x = persona(); let r = await x.manda(c, gato); assert.match(r.fallo, /desconectó/); assert.equal(r.conFondo, false); assert.equal(x.doc.enviado.clave, claveDe(x.bloque().bloque), "los datos sí llegaron y queda anotado, sin el fondo"); assert.ok(!enCalc(c, gato));
  const d = calculadoraFalsa({variables: c.variables}); r = await x.manda(d, gato); assert.ok(r.conFondo && !r.fallo && enCalc(d, gato));
  // Se corta al cambiar de fondo y la persona vuelve al de antes: no debe creer que sigue entero
  const e = calculadoraFalsa({variables: d.variables, fallas: {lleno: 6}}); assert.ok((await x.manda(e, perro)).fallo); const f = calculadoraFalsa({variables: e.variables}); r = await x.manda(f, gato); assert.ok(r.conFondo && enCalc(f, gato), "el anterior se repara");
});
test("lo que queda entre dos páginas de la Flash se escribe otra vez, en lugar de darlo por perdido", async () => {
  const c = calculadoraFalsa({variables: [brisa, otra], fallas: {borde: {BrisaFZ: 1, BrisaNA: 2}}}), x = persona(["uno"]), r = await x.manda(c, gato); assert.deepEqual([r.conFondo, r.fallo, r.falloNotas], [true, "", ""]); assert.ok(enCalc(c, gato)); assert.deepEqual(notasDe(c), {A: "uno"});
  assert.deepEqual(["BrisaFZ", "BrisaNA"].map(n => c.escrito.filter(e => e === n).length), [2, 3]);
  c.variables.find(v => v.nombre === "BrisaNA").borde = true; x.doc.notas.push({texto: "dos"}); await x.manda(c, gato); assert.deepEqual(notasDe(c), {A: "uno", B: "dos"}, "una que ya estaba ahí no detiene el envío ni se toca");
});
test("si el fondo no cabe lo dice, y una Brisa anterior no lo recibe", async () => {
  const x = persona(); for (const [falta, dice] of [[{flash: 150000}, /no cabe/], [{ram: 8300}, /falta RAM/]]) { const r = await x.manda(calculadoraFalsa({variables: [brisa], ...falta}), gato); assert.match(r.fallo, dice); assert.equal(r.conFondo, false); }
  const c = calculadoraFalsa({variables: [brisa, recuerdo(5, [], MARCA_ANTERIOR)]}), r = await x.manda(c, gato); assert.equal(r.anterior, true); assert.deepEqual(c.escrito, ["BrisaDat"]);
});
test("en la calculadora hay un solo efecto: el nuevo reemplaza al de antes y no deja sobras", async () => {
  const c = calculadoraFalsa({variables: [brisa, otra]}), x = persona(), son = () => c.variables.filter(v => /^BrisaE.$/.test(v.nombre)).map(v => v.nombre).sort(), corto = cortoYlargo[0], largo = cortoYlargo.at(-1); assert.ok(corto.trozos.length < largo.trozos.length, "hacen falta dos de distinto largo");
  let r = await x.manda(c, gato, largo); assert.ok(r.conFondo && enCalc(c, largo)); assert.equal(r.enviado.clave, claveDe(x.bloque().bloque, gato, largo)); c.escrito.length = 0; await x.manda(c, gato, largo); assert.deepEqual(c.escrito, ["BrisaDat"]);
  c.borrado.length = 0; await x.manda(c, gato, corto); assert.ok(enCalc(c, corto)); assert.deepEqual(son(), corto.trozos.map(t => t.nombre)); assert.deepEqual(c.borrado, largo.trozos.slice(corto.trozos.length).map(t => t.nombre));
  await x.manda(c, gato, null); assert.deepEqual(son(), [], "sin efecto, no queda ninguno"); assert.ok(enCalc(c, gato) && c.variables.includes(otra)); assert.notEqual(aurora.id, mata.id);
  const d = calculadoraFalsa({variables: [brisa], fallas: {noBorra: true}}); await x.manda(d, gato, largo); r = await x.manda(d, gato, null); assert.match(r.fallo, /no se borró/); assert.equal(r.conFondo, false);
});
test("el reloj solo se da por puesto si al leerlo está en hora", async () => {
  for (const [fallas, hora] of [[{}, true], [{relojMal: 3600}, false], [{relojMudo: true}, false], [{reloj: true}, false]]) assert.equal((await persona().manda(calculadoraFalsa({variables: [brisa], fallas}))).hora, hora, JSON.stringify(fallas));
});
test("dice cuando no puede saber qué Brisa hay", async () => {
  assert.equal((await persona().manda(calculadoraFalsa({variables: [brisa]}))).sinRecuerdo, true); assert.equal((await persona().manda(calculadoraFalsa({variables: [brisa, recuerdo(5, [])]}))).sinRecuerdo, false);
});
test("si algo falla lo dice, cierra la conexión y no lo da por enviado", async () => {
  let c = calculadoraFalsa({fallas: {mudo: true}}); await assert.rejects(persona().manda(c), e => /sal desde su menú/.test(explicar(e))); assert.deepEqual([c.abiertas, c.reinicio], [0, true]);
  c = calculadoraFalsa({variables: [brisa], fallas: {trabada: true}}); await persona().manda(c); assert.equal(c.escrito.length, 2, "se recupera reiniciando la conexión");
  c = calculadoraFalsa({variables: [brisa], fallas: {pierde: true}}); let x = persona(); await assert.rejects(x.manda(c), /no llegaron completos/); assert.equal(x.doc.enviado, null); assert.equal(c.abiertas, 0);
  for (let corte = 1; corte < 30; corte += 3) { c = calculadoraFalsa({variables: [brisa], fallas: {corte}}); x = persona(); await x.manda(c).catch(e => assert.match(e.message, /desconectó/)); assert.equal(c.abiertas, 0); }
  c = calculadoraFalsa({variables: [brisa], fallas: {reloj: true}}); assert.equal((await persona().manda(c)).hora, false);
});

// Las notas: en los dos lados se escriben, se cambian y se borran, y ninguna se pierde
const abierta = (c, x) => { c.variables = [...c.variables.filter(v => v.nombre !== "BrisaAju"), recuerdo(x.doc.enviado.id, [])]; };
test("las notas llegan archivadas, y una que no cambia no se vuelve a enviar", async () => {
  const c = calculadoraFalsa({variables: [brisa, otra]}), x = persona(["Física\nv = d/t", "Compras"]); let r = await x.manda(c); assert.deepEqual(notasDe(c), {A: "Física\nv = d/t", B: "Compras"}); assert.ok(c.variables.filter(v => /^BrisaN.$/.test(v.nombre)).every(v => v.archivada)); assert.deepEqual(x.doc.notas.map(n => [n.casilla, n.copia]), [["A", "Física\nv = d/t"], ["B", "Compras"]]);
  c.escrito.length = 0; await x.manda(c); assert.deepEqual(c.escrito, ["BrisaDat"]); x.doc.notas[1].texto = "Compras: pan"; c.escrito.length = 0; await x.manda(c); assert.deepEqual(c.escrito, ["BrisaDat", "BrisaNB"]); assert.equal(notasDe(c).B, "Compras: pan"); assert.equal(leerDocumento(JSON.parse(JSON.stringify(x.doc))).notas[1].casilla, "B");
});
test("trae las notas escritas o cambiadas en la calculadora", async () => {
  const c = calculadoraFalsa({variables: [brisa, notaEn("A", "de clase")]}), x = persona(["mía"]); let r = await x.manda(c); assert.equal(r.notas.traidas, 1); assert.deepEqual(notasDe(c), {A: "de clase", B: "mía"}, "no pisa la que ya estaba"); assert.deepEqual(x.doc.notas.map(n => n.texto), ["mía", "de clase"]);
  c.variables.find(v => v.nombre === "BrisaNB").datos = empacarNota("mía, cambiada allá", arte); r = await x.manda(c); assert.deepEqual([r.notas.traidas, x.doc.notas[0].texto, notasDe(c).B], [1, "mía, cambiada allá", "mía, cambiada allá"]);
});
test("si una nota cambió en los dos lados, quedan las dos", async () => {
  const c = calculadoraFalsa({variables: [brisa]}), x = persona(["uno"]); await x.manda(c); x.doc.notas[0].texto = "uno aquí"; c.variables.find(v => v.nombre === "BrisaNA").datos = empacarNota("uno allá", arte); await x.manda(c); assert.deepEqual(notasDe(c), {A: "uno allá", B: "uno aquí"}); assert.deepEqual(x.doc.notas.map(n => n.texto).sort(), ["uno allá", "uno aquí"].sort());
});
test("borrar aquí borra allá, salvo que allá haya cambiado", async () => {
  const c = calculadoraFalsa({variables: [brisa]}), x = persona(["uno", "dos"]); await x.manda(c); x.doc.borradas = x.doc.notas.map(n => ({casilla: n.casilla, copia: n.copia})); x.doc.notas = []; c.variables.find(v => v.nombre === "BrisaNB").datos = empacarNota("dos y más", arte);
  await x.manda(c); assert.deepEqual([c.borrado, notasDe(c), x.doc.notas.map(n => n.texto), x.doc.borradas], [["BrisaNA"], {B: "dos y más"}, ["dos y más"], []]);
});
test("borrar allá borra aquí solo si se sabe que fue a propósito", async () => {
  const quita = c => { c.variables = c.variables.filter(v => v.nombre !== "BrisaNA"); }; let c = calculadoraFalsa({variables: [brisa]}), x = persona(["uno", "dos"]); await x.manda(c); abierta(c, x); quita(c); let r = await x.manda(c); assert.deepEqual([r.notas.quitadas, x.doc.notas.map(n => n.texto), notasDe(c)], [["uno"], ["dos"], {B: "dos"}]);
  c = calculadoraFalsa({variables: [brisa]}); x = persona(["uno", "dos"]); await x.manda(c); quita(c); r = await x.manda(c); assert.deepEqual([r.notas.quitadas, notasDe(c)], [[], {A: "uno", B: "dos"}], "sin recuerdo no se sabe: la vuelve a enviar");
  c = calculadoraFalsa({variables: [brisa]}); r = await x.manda(c); assert.deepEqual([x.doc.notas.length, notasDe(c)], [2, {A: "uno", B: "dos"}], "una calculadora borrada no borra las del editor");
  abierta(c, x); quita(c); x.doc.notas[0].texto = "uno, con cambios"; await x.manda(c); assert.deepEqual(notasDe(c), {A: "uno, con cambios", B: "dos"}, "si aquí cambió, vuelve");
});
test("notas que no se entienden, que no caben o que están mal escritas", async () => {
  const rara = {nombre: "BrisaNA", tipo: APPVAR, datos: Uint8Array.from([1, 2, 3, 4]), archivada: true}, c = calculadoraFalsa({variables: [brisa, rara, ...[..."BCDEFGHIJKLMNOPQRS"].map(l => notaEn(l, "allá " + l))]}), x = persona(["una", "dos"]), r = await x.manda(c);
  assert.equal(r.notas.sinLugar, 1); assert.ok(c.variables.includes(rara)); assert.equal(notasDe(c).T, "una"); assert.equal(x.doc.notas.length, 20);
  const d = calculadoraFalsa({variables: [brisa]}), y = persona(["bien"]); await y.manda(d); y.doc.notas[0].texto = "mal 😀"; await y.manda(d); assert.deepEqual([notasDe(d), y.doc.notas[0].texto], [{A: "bien"}, "mal 😀"], "una mal escrita no se envía ni se pierde");
});
test("una nota que no llega o no se borra no se da por hecha", async () => {
  let c = calculadoraFalsa({variables: [brisa], fallas: {lleno: 1}}), x = persona(["uno"]), r = await x.manda(c); assert.match(r.falloNotas, /desconectó/); assert.equal(x.doc.notas[0].casilla, undefined); assert.ok(x.doc.enviado, "los datos sí llegaron");
  c = calculadoraFalsa({variables: [brisa], fallas: {noBorra: true}}); x = persona(["uno"]); await x.manda(c); x.doc.borradas = [{casilla: "A", copia: "uno"}]; x.doc.notas = []; r = await x.manda(c); assert.match(r.falloNotas, /no se borró/); assert.equal(x.doc.borradas.length, 1);
});
test("los dos lados al azar: nada escrito se pierde y al final quedan iguales", async () => {
  let s = 5; const azar = n => (s = s * 48271 % 2147483647) % n; const c = calculadoraFalsa({variables: [brisa]}), x = persona(["cero"]); let k = 0;
  for (let v = 0; v < 60; v++) {
    const vivas = new Set(); for (let q = azar(4); q--;) { const o = azar(6), nuevo = `n${++k}`, d = x.doc, libre = [..."ABCDEFGHIJKLMNOPQRST"].find(l => !notasDe(c)[l]), suyas = c.variables.filter(v => /^BrisaN[A-T]$/.test(v.nombre)), i = azar(Math.max(1, d.notas.length));
      if (o === 0 && d.notas.length < 12) d.notas.push({texto: nuevo}); else if (o === 1 && d.notas[i]) d.notas[i].texto = nuevo; else if (o === 2 && d.notas[i]) { const [n] = d.notas.splice(i, 1); if (n.casilla) d.borradas.push({casilla: n.casilla, copia: n.copia}); vivas.delete(n.texto); continue; }
      else if (o === 3 && suyas.length < 12) c.variables.push(notaEn(libre, nuevo)); else if (o === 4 && suyas.length) { const e = suyas[azar(suyas.length)]; vivas.delete(leerNota(e.datos, arte)); e.datos = empacarNota(nuevo, arte); } else if (o === 5 && suyas.length && x.doc.enviado) { abierta(c, x); const e = suyas[azar(suyas.length)]; vivas.delete(leerNota(e.datos, arte)); c.variables = c.variables.filter(v => v !== e); continue; } else continue; vivas.add(nuevo); }
    const enlaEd = new Set(x.doc.notas.map(n => n.texto)), enCal = new Set(Object.values(notasDe(c))); await x.manda(c); const a = x.doc.notas.map(n => n.texto).sort(), b = Object.values(notasDe(c)).sort(); assert.deepEqual(a, b, "vuelta " + v); for (const n of vivas) if (enlaEd.has(n) || enCal.has(n)) assert.ok(a.includes(n), `se perdió ${n} en la vuelta ${v}`); assert.deepEqual(x.doc.borradas, []);
  }
});
