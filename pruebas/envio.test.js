// El envío a la calculadora, contra una de mentira que habla el mismo protocolo.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {abrirArte} from "../web/nucleo/arte.js";
import {empacar, claveDe, ramNecesaria, MARCA_RECUERDO, MARCA_ANTERIOR, LARGO_RECUERDO} from "../web/nucleo/armar.js";
import {leerDocumento, revisar} from "../web/nucleo/datos.js";
import {Enlace, APP, APPVAR, P} from "../web/editor/usb.js";
import {enviar, explicar, marcasNuevas} from "../web/editor/enviar.js";
import {abrirEnlace} from "../web/editor/calculadora.js";
import {calculadoraFalsa} from "./calculadora-falsa.js";
const lee = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url))), arte = abrirArte(lee("../web/nucleo/arte.json"));
const brisa = {nombre: "Brisa   ", tipo: APP, bytes: 540672, archivada: true}, otra = {nombre: "OTRA", tipo: APPVAR, datos: new Uint8Array(400), archivada: true};
const recuerdo = (id, marcas, marca = MARCA_RECUERDO) => { const r = new Uint8Array(LARGO_RECUERDO); r.set([marca & 255, marca >> 8, id & 255, id >> 8]); r.set(marcas.map(Number), 9); return {nombre: "BrisaCfg", tipo: APPVAR, datos: r}; };
function persona() {
  const doc = leerDocumento(lee("datos.json")); doc.fondo = "Noche"; const x = {doc, avances: []};
  x.op = {arte, get fondo() { return doc.fondo; }, get enviado() { return doc.enviado; }, revisado: () => revisar(doc, arte).limpio, poner: cs => { for (const [i, h] of cs) doc.tareas[i].hecha = h; }, reloj: () => 947000000, avance: t => x.avances.push(t)};
  x.manda = async c => { const e = await abrirEnlace(c.abrir, 0); try { const r = await enviar(e, {...x.op}); doc.enviado = r.enviado; return r; } finally { await e.cerrar(); } };
  x.bloque = () => empacar(revisar(doc, arte).limpio, {arte, fondo: doc.fondo}); return x;
}

test("los bytes son los mismos que manda el programa que ya funcionó con la calculadora real", async () => {
  const c = calculadoraFalsa({variables: [brisa, otra]}), e = await Enlace.abrir(await c.abrir(false), 0), datos = Uint8Array.from({length: 600}, (_, i) => i * 7 & 255);
  await e.variables(); await e.parametros(P.RAM); await e.leerVariable("OTRA"); await e.escribirVariable("BrisaDat", datos); await e.ponerReloj(947000000); await e.cerrar();
  assert.deepEqual(c.crudos.map(b => Buffer.from(b).toString("hex")), lee("envio-bytes.json"));
});
test("envía los datos, los comprueba, pone el reloj y no toca lo demás", async () => {
  const c = calculadoraFalsa({variables: [brisa, otra]}), x = persona(), r = await x.manda(c), v = c.variables.find(v => v.nombre === "BrisaDat");
  assert.deepEqual([...v.datos], [...x.bloque().bloque]); assert.deepEqual(c.escrito, ["BrisaDat"]); assert.equal(c.reloj, 947000000); assert.equal(c.abiertas, 0); assert.ok(c.variables.includes(brisa) && c.variables.includes(otra));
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
  assert.equal(r.anterior, true); assert.equal(r.traidas, t.length);
});
test("sin Brisa o sin memoria no escribe nada", async () => {
  const x = persona(); let c = calculadoraFalsa({variables: [otra]}); await assert.rejects(x.manda(c), /no tiene Brisa/); assert.deepEqual([c.escrito, c.abiertas], [[], 0]);
  const pide = ramNecesaria(x.bloque().bloque.length); c = calculadoraFalsa({variables: [brisa], ram: pide - 1}); await assert.rejects(x.manda(c), /faltan 1 bytes/); assert.deepEqual([c.escrito, c.reloj, x.doc.enviado], [[], null, null]);
  await x.manda(calculadoraFalsa({variables: [brisa], ram: pide}));
});
test("si algo falla lo dice, cierra la conexión y no lo da por enviado", async () => {
  let c = calculadoraFalsa({fallas: {mudo: true}}); await assert.rejects(persona().manda(c), e => /sal con CLEAR/.test(explicar(e))); assert.deepEqual([c.abiertas, c.reinicio], [0, true]);
  c = calculadoraFalsa({variables: [brisa], fallas: {trabada: true}}); await persona().manda(c); assert.equal(c.escrito.length, 1, "se recupera reiniciando la conexión");
  c = calculadoraFalsa({variables: [brisa], fallas: {pierde: true}}); let x = persona(); await assert.rejects(x.manda(c), /no llegaron completos/); assert.equal(x.doc.enviado, null); assert.equal(c.abiertas, 0);
  for (let corte = 1; corte < 30; corte += 3) { c = calculadoraFalsa({variables: [brisa], fallas: {corte}}); x = persona(); await x.manda(c).catch(e => assert.match(e.message, /desconectó/)); assert.equal(c.abiertas, 0); }
  c = calculadoraFalsa({variables: [brisa], fallas: {reloj: true}}); assert.equal((await persona().manda(c)).hora, false);
});
