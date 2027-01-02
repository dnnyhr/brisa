// Lleva a la calculadora lo que se escribió en el editor, y trae de vuelta las tareas que se marcaron y las notas que se escribieron allá.
import {PERFIL, SISTEMA, DE_FABRICA, EFECTOS, empacarSistema, leerSistema, empacar, empacarNota, leerNota, claveDe, CASILLAS, ENVIADO, NOTA_ENVIADA, RECUERDO, MARCA_RECUERDO, LARGO_RECUERDO, PRIMERA_MARCA, ramNecesaria} from "../nucleo/armar.js";
import {limpiarNota} from "../nucleo/datos.js";
import {EFECTO_ENVIADO, TROZOS_EFECTO} from "../nucleo/escritorio.js";
import {APP, APPVAR, ErrorCalculadora, INCOMPLETA, P} from "./usb.js";

// Lo que recuerda la calculadora: marca, largo y dónde empiezan las tareas marcadas. Hasta la 1.3 se llamaba BrisaCfg y no tenía el inicio automático
export const RECUERDO_ANTERIOR = "BrisaCfg";
const FORMAS = {[MARCA_RECUERDO]: [LARGO_RECUERDO, PRIMERA_MARCA], 0x4232: [29, 9], 0x4231: [29, 9]};
const identidad = r => r && r.length > 3 ? {forma: FORMAS[r[0] | r[1] << 8], id: r[2] | r[3] << 8} : {};

// Las marcas que cambiaron en la calculadora desde el último envío. Devuelve los números de las tareas del editor que hay que poner al día.
export function marcasNuevas(recuerdo, enviado, tareas) {
  const {forma, id} = identidad(recuerdo); if (!forma || recuerdo.length !== forma[0] || !enviado || id !== enviado.id) return [];
  const usadas = new Set(), cambios = [];
  enviado.tareas.forEach(([texto, fecha, hecha], k) => {
    const i = tareas.findIndex((t, i) => !usadas.has(i) && t.texto === texto && t.fecha === fecha); if (i < 0) return; usadas.add(i);
    const ahora = recuerdo[forma[1] + k] === 1; if (ahora !== hecha) cambios.push([i, ahora]);
  });
  return cambios;
}

// Iguala las notas de los dos lados sin perder ninguna. Cambia doc al momento con lo que hay allá, y devuelve lo que falta escribir o borrar en la calculadora.
//   limpias: las del editor que están bien escritas. alla: casilla -> texto, o null si no se entiende y no hay que tocarla. sabe: si una que falta allá se borró a propósito
export function igualarNotas(doc, limpias, alla, sabe) {
  const r = {traidas: 0, quitadas: [], poner: [], borrar: [], sinLugar: 0}, vistas = new Set(), fuera = new Set(), nuevas = [], buenas = new Map(limpias.map(n => [doc.notas[n.i], n.texto]));
  const soltar = n => { delete n.casilla; delete n.copia; }, traer = (c, t) => { nuevas.push({texto: t, casilla: c, copia: t}); r.traidas++; };
  for (const n of doc.notas) {
    const c = n.casilla; if (!c) continue; const t = alla.get(c), aqui = limpiarNota(n.texto);
    if (vistas.has(c) || t === null) { soltar(n); continue; }
    if (t === undefined) { if (sabe && aqui === n.copia) { fuera.add(n); r.quitadas.push(n.texto); } else soltar(n); continue; }
    vistas.add(c); if (t === aqui) n.copia = t; else if (t !== n.copia) { if (aqui === n.copia) { n.texto = n.copia = t; buenas.delete(n); r.traidas++; } else { soltar(n); traer(c, t); } }  // cambiaron en los dos lados: quedan las dos
  }
  for (const b of doc.borradas) if (alla.get(b.casilla) === b.copia && !vistas.has(b.casilla)) { vistas.add(b.casilla); r.borrar.push(b.casilla); }
  doc.borradas = doc.borradas.filter(b => r.borrar.includes(b.casilla));
  for (const [c, t] of alla) if (t !== null && !vistas.has(c)) { const n = doc.notas.find(n => !n.casilla && !fuera.has(n) && limpiarNota(n.texto) === t); if (n) { n.casilla = c; n.copia = t; } else traer(c, t); }
  doc.notas = [...doc.notas.filter(n => !fuera.has(n)), ...nuevas];
  const libres = CASILLAS.filter(c => !alla.has(c) || r.borrar.includes(c));
  for (const n of doc.notas) { const texto = buenas.get(n); if (texto === undefined || n.casilla && texto === n.copia) continue; const casilla = n.casilla ?? libres.shift(); if (casilla) r.poner.push({nota: n, casilla, texto}); else r.sinLugar++; }
  return r;
}
// Los ajustes cambian en los dos lados. Lo que no se tocó aquí desde el último envío queda como esté allá; si se tocó, manda lo de aquí
export function juntarAjustes(aqui, alla, base) {
  const b = base ?? DE_FABRICA; return Object.fromEntries(Object.keys(DE_FABRICA).map(k => [k, alla && aqui[k] === b[k] ? alla[k] : aqui[k]]));
}
// Antes de la 1.8 los ajustes iban en lo que recuerda la calculadora
const ajustesViejos = r => r?.length === LARGO_RECUERDO && (r[0] | r[1] << 8) === MARCA_RECUERDO ? {...DE_FABRICA, efecto: Math.min(EFECTOS.length - 1, r[7]), animaciones: !!r[8], directo: !!r[9]} : null;
const iguales = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
// Si el encabezado de una variable archivada cae entre dos páginas de la Flash, el sistema la devuelve por USB desde otro lugar. Está bien guardada, y Brisa la lee; aquí llega sin sentido: null
const leerArchivada = (enlace, n) => enlace.leerVariable(n).catch(e => { if (e.message !== INCOMPLETA) throw e; return null; });
const estaIgual = async (enlace, n, datos) => { const v = await leerArchivada(enlace, n); return !!v && iguales(v, datos); };
// Escrita otra vez, queda en otro lugar y ya se puede comprobar
async function archivarComprobada(enlace, n, datos) { for (let vez = 0; vez < 3; vez++) { await enlace.escribirVariable(n, datos, true); if (await estaIgual(enlace, n, datos)) return true; } return false; }

export const explicar = e => e.message === "tiempo" ? "La calculadora no contesta. Si tiene Brisa u otro programa abierto, sal desde su menú. Si sigue igual, apágala y enciéndela." : e.message || "No pude enviar los datos.";

// enlace: ya abierto. revisado(): lo que está bien escrito ahora. poner(cambios): aplica marcas al editor. Devuelve qué pasó.
export async function enviar(enlace, {arte, fondo, efecto, perfil, enviado, documento, revisado, poner, reloj, avance = () => {}}) {
  avance("Leyendo la calculadora…"); const lista = await enlace.variables(), hay = n => lista.find(v => v.tipo === APPVAR && v.nombre === n);
  const app = lista.some(v => v.tipo === APP && v.nombre === "Brisa"); let recuerdo = null;
  const anterior = !hay(RECUERDO) && !!hay(RECUERDO_ANTERIOR); if (hay(RECUERDO) || anterior) recuerdo = await enlace.leerVariable(anterior ? RECUERDO_ANTERIOR : RECUERDO);
  if (!app) throw Error("Esta calculadora no tiene Brisa instalada, así que no le envié nada.");
  let limpio = revisado(); const aqui = empacar(limpio, {arte}), antes = enviado ?? {id: aqui.idTareas, tareas: limpio.tareas.map(t => [t.texto, t.fecha, t.hecha])};
  const cambios = marcasNuevas(recuerdo, antes, limpio.tareas).map(([k, hecha]) => [limpio.tareas[k].i, hecha]); if (cambios.length) { poner(cambios); limpio = revisado(); }
  let notas = {traidas: 0, quitadas: [], poner: [], borrar: [], sinLugar: 0}, falloNotas = "";
  if (!anterior) {
    const alla = new Map(); for (const c of CASILLAS) if (hay(NOTA_ENVIADA + c)) { 
      const v = await leerArchivada(enlace, NOTA_ENVIADA + c), t = v && leerNota(v, arte); alla.set(c, limpiarNota(t ?? "") || null);
      if (!v) { const n = documento().notas.find(n => n.casilla === c); if (n && limpiarNota(n.texto) === n.copia) alla.set(c, n.copia); }  // no se puede leer, pero aquí no cambió: no hay nada que llevar
    }
    notas = igualarNotas(documento(), revisado().notas, alla, !!hay(ENVIADO) && !!enviado && identidad(recuerdo).id === enviado.id);
  }
  const {bloque, idTareas} = empacar(limpio, {arte}), viejo = hay(ENVIADO), libre = (await enlace.parametros(P.RAM))[P.RAM] + (viejo && !viejo.archivada ? viejo.bytes : 0), falta = ramNecesaria(bloque.length) - libre;
  if (falta > 0) throw Error(`A la calculadora le faltan ${falta} bytes de RAM libre. Borra algún programa o archívalo, y vuelve a guardar.`);
  avance("Enviando…"); await enlace.escribirVariable(ENVIADO, bloque);
  avance("Comprobando…"); const vuelta = await enlace.leerVariable(ENVIADO); if (!iguales(vuelta, bloque)) throw Error("Los datos no llegaron completos. Vuelve a guardar.");
  let hora = false; try { await enlace.ponerReloj(reloj()); const v = (await enlace.parametros(P.RELOJ))[P.RELOJ]; hora = v !== null && Math.abs(v - reloj()) <= 5; } catch (e) { if (!(e instanceof ErrorCalculadora)) throw e; }
  if (notas.borrar.length || notas.poner.length) try { await enviarNotas(enlace, notas, documento(), arte, avance); } catch (e) { falloNotas = porque(e); }
  let ajustes = null, trajo = false, falloAjustes = ""; if (!anterior) try {
    const d = documento(), puesto = hay(SISTEMA) ? await enlace.leerVariable(SISTEMA) : null, alla = puesto ? leerSistema(puesto) : ajustesViejos(recuerdo), aqui = d.sistema ?? DE_FABRICA; ajustes = juntarAjustes(aqui, alla, enviado?.sistema);
    const datos = empacarSistema(ajustes); if (!puesto || !iguales(puesto, datos)) { await enlace.escribirVariable(SISTEMA, datos); if (!iguales(await enlace.leerVariable(SISTEMA), datos)) throw Error("no llegaron completos"); }
    trajo = Object.keys(ajustes).some(k => ajustes[k] !== aqui[k]); d.sistema = {...ajustes};
  } catch (e) { ajustes = null; falloAjustes = porque(e); }
  // La foto de usuario solo se pone desde aquí
  let conPerfil = false, falloPerfil = ""; if (perfil && !anterior) try {
    const v = hay(PERFIL); if (!v?.archivada || !await estaIgual(enlace, PERFIL, perfil.datos)) {
      avance("Enviando tu foto de perfil…"); const tope = enlace.tope; enlace.tope = 30000;
      try { if (!await archivarComprobada(enlace, PERFIL, perfil.datos)) throw Error("no llegó completa"); } finally { enlace.tope = tope; }
    }
    conPerfil = true;
  } catch (e) { falloPerfil = porque(e); }
  // El fondo y el efecto van de últimos: si fallan, los datos ya llegaron y así queda anotado. Una Brisa anterior no los leería.
  let conFondo = false, fallo = ""; if (fondo && !anterior) try { await enviarTrozos(enlace, fondo, lista, t => avance("Enviando el fondo… " + t)); await ponerEfecto(enlace, efecto, lista, avance); conFondo = true; } catch (e) { fallo = porque(e); }
  return {anterior, notas, falloNotas, trajo, falloAjustes, conPerfil, falloPerfil, conFondo, fallo, sinRecuerdo: !recuerdo, traidas: cambios.length, hora, bytes: bloque.length, enviado: {anterior, clave: conFondo ? claveDe(bloque, fondo, efecto) : claveDe(bloque), cuando: Date.now(), sistema: ajustes ?? enviado?.sistema ?? null, perfil: conPerfil ? perfil.id : enviado?.perfil ?? 0, id: idTareas, tareas: limpio.tareas.map(t => [t.texto, t.fecha, t.hecha])}};
}

const porque = e => e.message === "tiempo" ? "la calculadora dejó de contestar. Mira si su pantalla te pregunta algo" : e.message.replace(/\.$/, "");

// Las notas van al archivo, cada una en su casilla. Una se da por enviada solo si al leerla de vuelta está igual
async function enviarNotas(enlace, {borrar, poner}, doc, arte, avance) {
  const tope = enlace.tope; enlace.tope = 30000; avance("Enviando tus notas…");  // archivar tarda
  for (const c of borrar) { await enlace.borrarVariable(NOTA_ENVIADA + c); if ((await enlace.variables()).some(v => v.tipo === APPVAR && v.nombre === NOTA_ENVIADA + c)) throw Error("una nota no se borró"); doc.borradas = doc.borradas.filter(b => b.casilla !== c); }
  for (const {nota, casilla, texto} of poner) {
    const datos = empacarNota(texto, arte), n = NOTA_ENVIADA + casilla;
    if (!await archivarComprobada(enlace, n, datos)) throw Error("una nota no llegó completa"); nota.casilla = casilla; nota.copia = texto;
  }
  enlace.tope = tope;
}

// El fondo y el efecto van al archivo, en trozos: así no ocupan la RAM. Todos dicen de qué son, así que Brisa no usa uno a medias. Si ya están allá, no se repiten
async function enviarTrozos(enlace, {trozos}, lista, avance) {
  const buscar = (l, n) => l.find(v => v.tipo === APPVAR && v.nombre === n), completa = l => trozos.every(t => { const v = buscar(l, t.nombre); return v?.archivada && v.bytes >= t.datos.length; }), ficha = trozos.at(-1);
  if (completa(lista) && await estaIgual(enlace, ficha.nombre, ficha.datos)) return;
  const total = trozos.reduce((n, t) => n + t.datos.length, 0), libre = await enlace.parametros(P.RAM, P.FLASH);
  if (libre[P.FLASH] < total + 65536) throw Error("no cabe en la memoria de la calculadora. Borra alguna aplicación que no uses");
  if (libre[P.RAM] < Math.max(...trozos.map(t => t.datos.length)) + 256) throw Error("falta RAM libre para pasarlo. Borra o archiva algún programa");
  const tope = enlace.tope; enlace.tope = 30000;  // archivar tarda
  if (trozos.length > 1 && buscar(lista, ficha.nombre)) await enlace.escribirVariable(ficha.nombre, new Uint8Array(1), true);  // si esto se corta a la mitad, que lo anterior no parezca entero
  let van = 0;
  for (const t of trozos.slice(0, -1)) { avance(`${Math.floor(van * 100 / total)} %`); await enlace.escribirVariable(t.nombre, t.datos, true); van += t.datos.length; }
  const bien = await archivarComprobada(enlace, ficha.nombre, ficha.datos); enlace.tope = tope; avance("comprobando");
  if (!bien || !completa(await enlace.variables())) throw Error("no llegó completo");
}
// Solo hay un efecto en la calculadora: el nuevo reemplaza al de antes, y se borra lo que sobre de él
async function ponerEfecto(enlace, efecto, lista, avance) {
  if (efecto) await enviarTrozos(enlace, efecto, lista, t => avance("Enviando el efecto… " + t));
  for (let k = efecto?.trozos.length ?? 0; k < TROZOS_EFECTO; k++) { const n = EFECTO_ENVIADO + String.fromCharCode(65 + k); if (lista.some(v => v.tipo === APPVAR && v.nombre === n)) { await enlace.borrarVariable(n); if ((await enlace.variables()).some(v => v.tipo === APPVAR && v.nombre === n)) throw Error("el efecto anterior no se borró"); } }
}
