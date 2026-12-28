// Lleva a la calculadora lo que se escribió en el editor, y trae de vuelta las tareas que se marcaron allá.
import {empacar, claveDe, ENVIADO, RECUERDO, MARCA_RECUERDO, MARCA_ANTERIOR, LARGO_RECUERDO, ramNecesaria} from "../nucleo/armar.js";
import {APP, APPVAR, P} from "./usb.js";

// Las marcas que cambiaron en la calculadora desde el último envío. Devuelve los números de las tareas del editor que hay que poner al día.
export function marcasNuevas(recuerdo, enviado, tareas) {
  const r = recuerdo && {marca: recuerdo[0] | recuerdo[1] << 8, id: recuerdo[2] | recuerdo[3] << 8};
  if (!r || recuerdo.length !== LARGO_RECUERDO || ![MARCA_RECUERDO, MARCA_ANTERIOR].includes(r.marca) || !enviado || r.id !== enviado.id) return [];
  const usadas = new Set(), cambios = [];
  enviado.tareas.forEach(([texto, fecha, hecha], k) => {
    const i = tareas.findIndex((t, i) => !usadas.has(i) && t.texto === texto && t.fecha === fecha); if (i < 0) return; usadas.add(i);
    const ahora = recuerdo[9 + k] === 1; if (ahora !== hecha) cambios.push([i, ahora]);
  });
  return cambios;
}

export const explicar = e => e.message === "tiempo" ? "La calculadora no contesta. Si tiene Brisa u otro programa abierto, sal con CLEAR. Si sigue igual, apágala y enciéndela." : e.message || "No pude enviar los datos.";

// enlace: ya abierto. revisado(): lo que está bien escrito ahora. poner(cambios): aplica marcas al editor. Devuelve qué pasó.
export async function enviar(enlace, {arte, fondo, enviado, revisado, poner, reloj, avance = () => {}}) {
  avance("Leyendo la calculadora…"); const lista = await enlace.variables(), hay = n => lista.find(v => v.tipo === APPVAR && v.nombre === n);
  const app = lista.some(v => v.tipo === APP && v.nombre === "Brisa"); let recuerdo = null;
  if (hay(RECUERDO)) recuerdo = await enlace.leerVariable(RECUERDO);
  if (!app) throw Error("Esta calculadora no tiene Brisa instalada, así que no le envié nada.");
  let limpio = revisado(); const aqui = empacar(limpio, {arte, fondo}), antes = enviado ?? {id: aqui.idTareas, tareas: limpio.tareas.map(t => [t.texto, t.fecha, t.hecha])};
  const cambios = marcasNuevas(recuerdo, antes, limpio.tareas).map(([k, hecha]) => [limpio.tareas[k].i, hecha]); if (cambios.length) { poner(cambios); limpio = revisado(); }
  const {bloque, idTareas} = empacar(limpio, {arte, fondo}), viejo = hay(ENVIADO), libre = (await enlace.parametros(P.RAM))[P.RAM] + (viejo && !viejo.archivada ? viejo.bytes : 0), falta = ramNecesaria(bloque.length) - libre;
  if (falta > 0) throw Error(`A la calculadora le faltan ${falta} bytes de RAM libre. Borra algún programa o archívalo, y vuelve a enviar.`);
  avance("Enviando…"); await enlace.escribirVariable(ENVIADO, bloque);
  avance("Comprobando…"); const vuelta = await enlace.leerVariable(ENVIADO); if (vuelta.length !== bloque.length || vuelta.some((v, i) => v !== bloque[i])) throw Error("Los datos no llegaron completos. Vuelve a enviar.");
  let hora = true; try { await enlace.ponerReloj(reloj()); } catch { hora = false; }
  return {anterior: !!recuerdo && (recuerdo[0] | recuerdo[1] << 8) === MARCA_ANTERIOR, traidas: cambios.length, hora, bytes: bloque.length, enviado: {clave: claveDe(bloque), cuando: Date.now(), id: idTareas, tareas: limpio.tareas.map(t => [t.texto, t.fecha, t.hecha])}};
}
