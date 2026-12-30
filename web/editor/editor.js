import {$, h, icono, hoy, cuanto} from "./util.js";
import {abrirArte} from "../nucleo/arte.js";
import {armar, claveDe, empacar, empacarFoto} from "../nucleo/armar.js";
import {leerDocumento, revisar, vacio, limpiarTexto, limpiarNota, fechaValida, TOPES, TIPOS} from "../nucleo/datos.js";
import {vista} from "../nucleo/fondos.js";
import {leer, respaldar, guardar, exportar, nativo} from "./almacen.js";
import {vigilar, compatible, abrirEnlace} from "./calculadora.js";
import {enviar, explicar} from "./enviar.js";
import {Pantalla, TECLAS, ON, local} from "./pantalla.js";
import {prepararFoto, prepararPaisaje, temaDeFoto} from "./fotos.js";
import {verHorario} from "./horario.js";

const SECCIONES = [["horario", "Horario", "horario"], ["tareas", "Tareas", "tareas"], ["pendientes", "Pendientes", "pendientes"], ["notas", "Notas", "notas"], ["fondos", "Fondos", "fondos"], ["general", "General", "ajustes"]];
let doc, arte, programa, pantalla, seccion = "horario", errores = [], orden = [], armado = "", temas = [], porGuardar = 0, porArmar = 0, ultimoSigno = null, ocupado = false, usb = {modo: "sin", conectada: null}, conectar = null, enviando = "", porEnviar = "", soloDatos = "", foto = null;
const copia = v => structuredClone(v), SIGNOS = [..."áéíóúñ¿¡²³√π±·×÷≤≥≠≈°∞∫∂ΔΣθαβλμωσ→"];
const tituloNota = t => { const s = limpiarNota(t).split("\n")[0].trim(); return s.length > 30 ? s.slice(0, 29) + "…" : s || "la nota"; };
// Una nota que ya está en la calculadora se borra allá en el próximo envío
const anotarBorrada = n => { if (n.casilla) doc.borradas.push({casilla: n.casilla, copia: n.copia}); }, borrarNota = n => { anotarBorrada(n); doc.notas.splice(doc.notas.indexOf(n), 1); };
function deCero() { doc.notas.forEach(anotarBorrada); doc = {...vacio(), nombre: doc.nombre, fotos: doc.fotos, fondo: doc.fondo, paisaje: doc.paisaje, enviado: doc.enviado, foto: doc.foto, borradas: doc.borradas}; }

// ---------------------------------------------------------------- Guardar y rearmar
let guardando = Promise.resolve();
function guardarYa() {
  if (!porGuardar) return guardando; clearTimeout(porGuardar); porGuardar = 0; const texto = JSON.stringify(doc);
  guardando = guardando.then(() => guardar(texto)).then(() => true, e => { avisar(e.message || "No pude guardar los cambios.", null, true); return false; });
  return guardando;
}
function anotar() { clearTimeout(porGuardar); porGuardar = setTimeout(guardarYa, 300); }
// La app de Mac espera esto antes de cerrar
globalThis.brisa = {guardarYa};
addEventListener("pagehide", guardarYa); document.addEventListener("visibilitychange", () => { if (document.hidden) guardarYa(); });

const claveVista = limpio => JSON.stringify([{...limpio, notas: limpio.notas.map(n => n.texto)}, doc.fondo, doc.fotos]);
async function rearmar(forzar = false) {
  clearTimeout(porArmar); porArmar = 0;
  const {limpio, errores: nuevos} = revisar(doc, arte); errores = nuevos; marcarErrores();
  const clave = claveVista(limpio); if (clave === armado && !forzar) return;
  try {
    const propios = []; for (const f of doc.fotos) propios.push(await temaDeFoto(f, arte));
    if (porArmar) return;  // hubo otro cambio mientras tanto
    const r = armar(limpio, {programa, arte, fondo: doc.fondo}); armado = clave; orden = limpio.tareas.map(t => t.i);
    const faltaban = propios.some(p => !temas.some(t => t.nombre === p.nombre)); temas = [...arte.temas, ...propios]; const elegida = propios.find(p => p.nombre === doc.fondo) ?? propios.find(p => p.nombre === doc.foto); if (!elegida) foto = null; else if (foto?.de !== elegida.paginas || foto.nombre !== elegida.nombre) foto = {...empacarFoto(elegida, arte), de: elegida.paginas, nombre: elegida.nombre};
    alDia(); if (faltaban && seccion === "fondos") dibujar();
    pantalla.cargar(r, doc.recuerdo, seccion, foto);
  } catch (e) { console.error(e); avisar(e.message, null, true); }
}
// Compara lo de ahora con lo último que se envió. También cuenta lo que se cambia desde la vista previa
function alDia() { const {bloque} = empacar(revisar(doc, arte).limpio, {arte, fondo: doc.fondo}); soloDatos = claveDe(bloque); porEnviar = claveDe(bloque, fotoElegida() && foto); verEnvio(); }
function tocar() { doc.ejemplo = false; anotar(); clearTimeout(porArmar); porArmar = setTimeout(rearmar, 450); }
// Un cambio que redibuja la sección; si se pasa un texto, ofrece deshacerlo
function cambiar(fn, deshacer) {
  const antes = deshacer ? copia(doc) : null; fn(); tocar(); errores = revisar(doc, arte).errores; dibujar();
  if (deshacer) avisar(deshacer, () => { doc = {...antes, enviado: doc.enviado}; const e = doc.ejemplo; tocar(); doc.ejemplo = e; errores = revisar(doc, arte).errores; dibujar(); });
}
function avisar(texto, volver, malo = false) {
  const a = $("aviso"); clearTimeout(a.reloj); a.className = "aviso" + (malo ? " malo" : ""); a.hidden = false;
  a.replaceChildren(h("span", {}, texto), volver ? h("button", {type: "button", onclick: () => { a.hidden = true; volver(); }}, "Deshacer") : h("button", {type: "button", ariaLabel: "Cerrar aviso", onclick: () => { a.hidden = true; }}, "Cerrar"));
  a.reloj = setTimeout(() => { a.hidden = true; }, malo ? 15000 : volver ? 9000 : 6000);
}
function marcarErrores() {
  document.querySelectorAll("[data-campo]").forEach(e => {
    const [s, i, campo, linea] = e.dataset.campo.split("|"), x = errores.find(o => o.seccion === s && o.i === +i && o.campo === campo && (o.linea === undefined || o.linea === +linea));
    // una fila recién creada no se regaña hasta que se deja
    if (x && !(e === document.activeElement && !e.value)) { e.ariaInvalid = "true"; e.title = x.texto; } else { e.removeAttribute("aria-invalid"); e.title = ""; }
  });
  document.querySelectorAll("[data-errores]").forEach(e => { const [s, i] = e.dataset.errores.split("|"), x = errores.filter(o => o.seccion === s && o.i === +i).filter(o => document.querySelector(`[data-campo^="${s}|${i}|${o.campo}"][aria-invalid]`)); e.textContent = x[0]?.texto ?? ""; });
}
const entrada = (obj, k, campo, props = {}, tag = "input") => h(tag, {value: obj[k] ?? "", autocomplete: "off", "data-campo": campo, oninput: e => { obj[k] = e.target.value; tocar(); }, onblur: marcarErrores, ...props});
const quitar = (que, fn) => h("button", {type: "button", className: "x", ariaLabel: "Quitar " + que, title: "Quitar", onclick: fn}, "×");
const cabeza = (titulo, texto, ...mas) => h("header", {className: "cabeza"}, h("div", {}, h("h1", {}, titulo), h("p", {}, texto)), mas);
const nada = texto => h("p", {className: "nada"}, texto);

// ---------------------------------------------------------------- Secciones
let tipoNuevo = TIPOS[0];
// Renglón de arriba para agregar: así nunca queda una fila a medias
function agregar(lista, campo, {ejemplo, boton, tope, conLista, tipos}) {
  if (lista.length >= tope) return h("p", {className: "nada"}, `Caben ${tope}. Quita alguna para agregar otra.`);
  const tipo = tipos && h("input", {placeholder: "Tipo", ariaLabel: "Tipo", value: tipoNuevo, maxLength: 20, autocomplete: "off", className: "tipo"});
  const texto = h("input", {placeholder: ejemplo, ariaLabel: ejemplo, maxLength: 60, autocomplete: "off", className: "nuevo", list: conLista ? "materias" : undefined}), fecha = h("input", {type: "date", value: conLista ? "" : hoy(), ariaLabel: "Fecha", min: "1997-01-01", max: "2099-12-31"}), mal = h("p", {className: "error", role: "alert"});
  return h("form", {className: "agregar" + (tipos ? " con-tipo" : ""), noValidate: true, onsubmit: e => {
    e.preventDefault(); const s = limpiarTexto(texto.value), t = tipos && limpiarTexto(tipo.value), falta = tipos && !t ? tipo : !tipos && !s ? texto : !fechaValida(fecha.value) ? fecha : null;
    if (falta) { mal.textContent = falta === tipo ? "Escribe el tipo." : falta === texto ? "Escribe el nombre." : "Elige la fecha."; falta.focus(); return; } if (tipos) tipoNuevo = t;
    cambiar(() => lista.push({[campo]: s, fecha: fecha.value, ...(tipos ? {tipo: t} : {hecha: false})})); document.querySelector(".nuevo")?.focus();
  }}, tipo, texto, fecha, h("button", {className: "principal"}, boton), tipos ? h("div", {className: "tipos"}, tipos.map(t => h("button", {type: "button", onclick: () => { tipo.value = tipoNuevo = t; texto.focus(); }}, t))) : null, mal);
}
const porFecha = lista => lista.map((x, i) => [x, i]).sort(([a, i], [b, j]) => (a.fecha || "9") < (b.fecha || "9") ? -1 : (a.fecha || "9") > (b.fecha || "9") ? 1 : i - j);
const plazo = fecha => h("span", {className: "plazo" + (fecha < hoy() ? " tarde" : cuanto(fecha) === "hoy" || cuanto(fecha) === "mañana" ? " cerca" : "")}, cuanto(fecha));

const VISTAS = {
  horario: () => verHorario({doc, arte, cambiar, errores}),
  tareas: () => {
    const faltan = doc.tareas.filter(t => !t.hecha).length, hechas = doc.tareas.length - faltan;
    return [cabeza("Tareas", faltan ? `Te ${faltan === 1 ? "falta 1" : `faltan ${faltan}`}. También puedes marcarlas en Brisa.` : doc.tareas.length ? "Todo listo." : "Escribe la primera aquí abajo.",
        hechas ? h("button", {type: "button", onclick: () => cambiar(() => { doc.tareas = doc.tareas.filter(t => !t.hecha); }, hechas === 1 ? "Quité 1 tarea hecha." : `Quité ${hechas} tareas hechas.`)}, "Quitar las hechas") : null),
      agregar(doc.tareas, "texto", {ejemplo: "Nueva tarea", boton: "Agregar", tope: TOPES.tareas}),
      h("ul", {className: "lista"}, porFecha(doc.tareas).map(([t, i]) => h("li", {className: t.hecha ? "hecha" : ""},
        h("input", {type: "checkbox", checked: t.hecha, ariaLabel: `Hecha: ${t.texto}`, onchange: e => cambiar(() => { t.hecha = e.target.checked; })}),
        entrada(t, "texto", `tareas|${i}|texto`, {ariaLabel: "Tarea", maxLength: 60}), t.hecha ? h("span") : plazo(t.fecha),
        entrada(t, "fecha", `tareas|${i}|fecha`, {type: "date", ariaLabel: "Fecha de entrega"}), quitar(t.texto || "tarea", () => cambiar(() => doc.tareas.splice(i, 1), `Quité «${t.texto}».`)), h("p", {className: "error", "data-errores": `tareas|${i}`}))))];
  },
  pendientes: () => {
    const tipos = [...new Set([...TIPOS, ...doc.pendientes.map(p => limpiarTexto(p.tipo)).filter(Boolean)])];
    return [cabeza("Pendientes", doc.pendientes.length ? "El más cercano aparece en tu escritorio, con los días que faltan." : "Pruebas, trabajos, exposiciones, eventos: anota el primero y Brisa contará los días."),
      agregar(doc.pendientes, "detalle", {ejemplo: "Materia o descripción", boton: "Agregar", tope: TOPES.pendientes, conLista: true, tipos}),
      h("datalist", {id: "tipos"}, tipos.map(value => h("option", {value}))),
      h("ul", {className: "lista con-tipo"}, porFecha(doc.pendientes).map(([x, i]) => h("li", {className: x.fecha < hoy() ? "pasado" : ""}, icono("pendientes", 24),
        entrada(x, "tipo", `pendientes|${i}|tipo`, {ariaLabel: "Tipo", list: "tipos", maxLength: 20}), entrada(x, "detalle", `pendientes|${i}|detalle`, {ariaLabel: "Materia o descripción", list: "materias", maxLength: 80}), plazo(x.fecha),
        entrada(x, "fecha", `pendientes|${i}|fecha`, {type: "date", ariaLabel: "Fecha"}), quitar(`${x.tipo} ${x.detalle}`, () => cambiar(() => doc.pendientes.splice(i, 1), `Quité «${[x.tipo, x.detalle].filter(Boolean).join(": ")}».`)), h("p", {className: "error", "data-errores": `pendientes|${i}`}))))];
  },
  notas: () => {
    const alto = e => { e.style.height = "auto"; e.style.height = `${Math.max(76, e.scrollHeight + 2)}px`; };
    const lista = doc.notas.map((n, i) => h("section", {className: "tarjeta nota"}, entrada(n, "texto", `notas|${i}|texto`, {className: "papel", ariaLabel: `Nota ${i + 1}`, rows: 3, spellcheck: false, placeholder: "Escribe tu nota. El primer renglón es su título.",
      oninput: e => { n.texto = e.target.value; alto(e.target); tocar(); }, onfocus: e => { ultimoSigno = e.target; }}, "textarea"),
      quitar("nota", () => cambiar(() => borrarNota(n), `Quité «${tituloNota(n.texto)}».`)), h("p", {className: "error", "data-errores": `notas|${i}`})));
    setTimeout(() => document.querySelectorAll(".papel").forEach(alto));
    return [cabeza("Notas", "También puedes escribirlas en la calculadora. Al enviar, las de los dos lados quedan iguales.", h("button", {type: "button", className: "principal", disabled: doc.notas.length >= TOPES.notas, onclick: () => { cambiar(() => doc.notas.push({texto: ""})); [...document.querySelectorAll(".papel")].at(-1)?.focus(); }}, "Escribir una nota")),
      doc.notas.length ? h("div", {className: "signos", role: "toolbar", ariaLabel: "Signos"}, SIGNOS.map(s => h("button", {type: "button", ariaLabel: `Signo ${s}`, onmousedown: e => e.preventDefault(), onclick: () => {
        if (!ultimoSigno?.isConnected) return avisar("Primero haz clic en la nota donde lo quieres."); const x = ultimoSigno; x.focus(); x.setRangeText(s, x.selectionStart, x.selectionEnd, "end"); x.dispatchEvent(new Event("input")); }}, s))) : nada("Fórmulas, apuntes, lo que quieras tener a mano. Escribe la primera."), lista];
  },
  fondos: () => {
    const quedan = TOPES.fotos - doc.fotos.length, archivo = h("input", {type: "file", accept: "image/*,.heic", onchange: e => subir(e.target.files[0])});
    const zona = h("label", {className: "subir"}, archivo, icono("fondos", 40), h("strong", {}, "Agregar una foto"), h("span", {}, `Haz clic o arrástrala aquí. ${quedan === 1 ? "Cabe 1 más" : `Caben ${quedan} más`}.`));
    zona.ondragover = e => { e.preventDefault(); zona.classList.add("encima"); }; zona.ondragleave = () => zona.classList.remove("encima"); zona.ondrop = e => { e.preventDefault(); zona.classList.remove("encima"); subir(e.dataTransfer.files[0]); };
    return [cabeza("Fondos", "El que elijas aparece al abrir Brisa. Una foto tarda más en enviarse que los demás datos, y la calculadora guarda una a la vez."),
      h("div", {className: "galeria"}, [...arte.temas, ...doc.fotos].map(t => {
        const foto = t.imagen && t, lienzo = h("canvas", {width: 320, height: 240}), listo = temas.find(x => x.nombre === t.nombre); if (listo) lienzo.getContext("2d").putImageData(new ImageData(vista(listo), 320, 240), 0, 0); const usado = doc.fondo === t.nombre;
        return h("div", {className: "fondo" + (usado ? " usado" : "")}, h("button", {type: "button", className: "mini", ariaPressed: String(usado), ariaLabel: `Usar ${t.nombre}`, onclick: () => cambiar(() => { doc.fondo = t.nombre; })}, lienzo),
          h("div", {className: "pie"}, foto ? h("input", {value: foto.nombre, ariaLabel: "Nombre de la foto", maxLength: 20, autocomplete: "off", onchange: e => renombrar(foto, e.target)}) : h("strong", {}, t.nombre), usado ? h("span", {className: "plazo cerca"}, "En uso") : null,
            foto ? quitar(foto.nombre, () => cambiar(() => { doc.fotos = doc.fotos.filter(x => x !== foto); if (doc.fondo === foto.nombre) doc.fondo = "Paisaje"; }, `Quité «${foto.nombre}».`)) : null));
      }), quedan ? zona : null),
      h("section", {className: "tarjeta"}, h("h2", {}, "Fondo de este editor"),
        h("div", {className: "botones"}, [["", "Foto de la colina"], ["dibujo", "Colinas dibujadas"]].map(([v, t]) => h("button", {type: "button", ariaPressed: String(doc.paisaje === v), onclick: () => cambiar(() => { doc.paisaje = v; })}, t)),
          h("label", {className: "boton" + (doc.paisaje.length > 9 ? " puesto" : "")}, doc.paisaje.length > 9 ? "Cambiar mi imagen" : "Usar una imagen mía", h("input", {type: "file", accept: "image/*,.heic", id: "paisaje", onchange: e => vestir(e.target.files[0])}))))];
  },
  general: () => [cabeza("General", "Tu nombre, tus respaldos y un poco sobre Brisa."),
    h("section", {className: "tarjeta"}, h("label", {}, "Tu nombre, para el saludo", entrada(doc, "nombre", "general|0|nombre", {maxLength: 30})), h("p", {className: "error", "data-errores": "general|0"})),
    h("section", {className: "tarjeta"}, h("h2", {}, "Respaldo"), h("p", {}, nativo ? "Todo se guarda solo en este equipo. Un respaldo te sirve para llevarlo a otro." : "Todo se guarda solo en este navegador. Si borras sus datos, se pierde: exporta un respaldo de vez en cuando."),
      h("div", {className: "botones"}, h("button", {type: "button", onclick: async () => { try { if (await exportar(`Brisa ${hoy()}.json`, JSON.stringify(doc, null, 1))) avisar(nativo ? "Respaldo guardado." : "El navegador está descargando el respaldo."); } catch (e) { avisar(e.message || "No pude guardar el respaldo.", null, true); } }}, "Exportar respaldo"),
        h("label", {className: "boton"}, "Importar respaldo", h("input", {type: "file", accept: ".json,application/json", onchange: e => importar(e.target.files[0])})),
        h("button", {type: "button", className: "peligro", onclick: () => cambiar(deCero, "Vacié horario, tareas, pendientes y notas.")}, "Empezar de cero"))),
    h("section", {className: "tarjeta"}, h("h2", {}, "Sobre Brisa"), h("p", {}, "Brisa es un escritorio para la TI-84 Plus C Silver Edition. Lo que ves a la derecha es el programa real, corriendo en un emulador."),
      h("p", {}, "«Enviar a la calculadora» lleva tu horario, tareas, pendientes, notas, nombre y la foto de fondo a una calculadora que ya tenga Brisa, trae las tareas que marcaste y las notas que escribiste allá, y pone el reloj en hora. El editor todavía no instala Brisa. El Chat llega en una próxima versión."))],
};
function renombrar(foto, campo) {
  const otros = [...arte.temas, ...doc.fotos.filter(f => f !== foto)].map(t => t.nombre.toLowerCase()), n = nombreFoto(campo.value, otros);
  cambiar(() => { if (doc.fondo === foto.nombre) doc.fondo = n; const t = temas.find(x => x.nombre === foto.nombre); foto.nombre = n; if (t) t.nombre = n; });
}
function nombreFoto(s, otros) {
  const base = limpiarTexto([...s.normalize("NFC")].filter(c => arte.letras.includes(c)).join("")).slice(0, 20).trim() || "Mi foto"; let n = base;
  for (let k = 2; otros.includes(n.toLowerCase()); k++) n = `${base.slice(0, 17).trim()} ${k}`; return n;
}
async function subir(archivo) {
  if (!archivo || ocupado) return; if (doc.fotos.length >= TOPES.fotos) return avisar(`Caben ${TOPES.fotos} fotos. Quita una primero.`);
  ocupado = true; avisar("Preparando la foto...");
  try {
    const imagen = await prepararFoto(archivo), nombre = nombreFoto(archivo.name.replace(/\.[^.]*$/, ""), [...arte.temas, ...doc.fotos].map(t => t.nombre.toLowerCase()));
    temas = [...temas, await temaDeFoto({nombre, imagen}, arte)]; cambiar(() => { doc.fotos.push({nombre, imagen}); doc.fondo = nombre; }); avisar("Foto agregada. Para verla en la calculadora, presiona «Enviar a la calculadora».");
  } catch (e) { avisar(e.message, null, true); }
  ocupado = false;
}
async function vestir(archivo) {
  if (!archivo) return;
  try { const imagen = await prepararPaisaje(archivo); cambiar(() => { doc.paisaje = imagen; }); } catch (e) { avisar(e.message, null, true); }
}
async function importar(archivo) {
  if (!archivo) return;
  try { const nuevo = leerDocumento(JSON.parse(await archivo.text())); nuevo.borradas = []; for (const n of nuevo.notas) { delete n.casilla; delete n.copia; }  // las casillas eran de aquel momento: al enviar se emparejan otra vez
    cambiar(() => { doc = {...nuevo, enviado: doc.enviado}; }, "Respaldo importado."); doc.ejemplo = nuevo.ejemplo; await rearmar(); dibujar(); }
  catch (e) { avisar(e instanceof SyntaxError ? "Ese archivo no es un respaldo de Brisa." : e.message, null, true); }
}

// ---------------------------------------------------------------- Dibujar
function dibujar() {
  document.body.style.backgroundImage = doc.paisaje ? `url(${doc.paisaje === "dibujo" ? "marca/paisaje.svg" : doc.paisaje})` : "";
  $("nav").replaceChildren(...SECCIONES.map(([k, t, o]) => h("button", {type: "button", "aria-current": k === seccion ? "page" : undefined, onclick: () => ir(k)}, icono(o), h("span", {}, t))));
  const ejemplo = doc.ejemplo && !["fondos", "general"].includes(seccion) ? h("div", {className: "ejemplo"}, h("p", {}, "Estos datos son de ejemplo, para que veas cómo queda."), h("button", {type: "button", onclick: () => cambiar(deCero, "Quité los ejemplos.")}, "Empezar con lo mío")) : null;
  $("vista").replaceChildren(...[ejemplo, ...VISTAS[seccion]().flat()].filter(Boolean)); $("vista").className = seccion;
  $("materias").replaceChildren(...[...new Set([...doc.horario].map(x => limpiarTexto(x.materia)))].filter(Boolean).sort((a, b) => a.localeCompare(b, "es")).map(value => h("option", {value})));
  marcarErrores();
}
function ir(k) { seccion = k; dibujar(); $("hoja").scrollTop = 0; document.querySelector("[aria-current]")?.focus({preventScroll: true}); rearmar(true); }

// ---------------------------------------------------------------- Enviar a la calculadora
const fotoElegida = () => doc.fotos.some(f => f.nombre === doc.fondo), notasPorEnviar = () => doc.borradas.length > 0 || revisar(doc, arte).limpio.notas.some(n => !n.casilla || n.texto !== n.copia);
function verEnvio() {
  const b = $("enviar"), e = doc.enviado; b.disabled = !!enviando; b.setAttribute("aria-busy", String(!!enviando));
  $("envio").textContent = enviando || (!e?.cuando ? "" : ![porEnviar, soloDatos].includes(e.clave) ? "Hay cambios sin enviar" : e.anterior ? "Enviado, pero tu Brisa es anterior y no lo lee" : notasPorEnviar() ? "Hay cambios sin enviar" : e.clave !== porEnviar ? "Enviado, menos tu foto" : errores.length ? "Enviado, menos lo marcado en rojo" : "Todo enviado");
}
async function mandar() {
  if (enviando) return; const fijo = globalThis.brisa.transporte;  // las pruebas ponen aquí una calculadora de mentira
  if (!fijo) {
    if (!usb.conectada && conectar) try { await conectar(); } catch { return avisar("El navegador no pudo buscarla.", null, true); }
    if (!usb.conectada) return avisar(usb.modo === "sin" ? "Este navegador no puede usar la calculadora. Usa la app de Mac, Chrome o Edge." : "No veo la calculadora. Conéctala por USB y enciéndela.", null, true);
    if (!compatible(usb.conectada.nombre)) return avisar("Brisa está hecha para la TI-84 Plus C Silver Edition.", null, true);
  }
  const avance = t => { enviando = t; verEnvio(); }; let enlace, faltan = 0; avance("Conectando…");
  try {
    enlace = await abrirEnlace(fijo);
    await rearmar();  // por si hay un cambio de hace un instante
    if (fotoElegida() && foto?.nombre !== doc.fondo) throw Error(`No pude preparar la foto «${doc.fondo}», así que no envié nada. Elige otro fondo.`);
    const r = await enviar(enlace, {arte, fondo: doc.fondo, foto: fotoElegida() ? foto : null, enviado: doc.enviado, documento: () => doc, avance, reloj: () => local(Date.now()),
      revisado: () => { const x = revisar(doc, arte); faltan = x.errores.length; return x.limpio; },
      poner: cambios => { for (const [i, hecha] of cambios) doc.tareas[i].hecha = hecha; }});
    doc.enviado = r.enviado; if (r.conFoto) doc.foto = doc.fondo; anotar(); const n = r.notas; if (r.traidas || n.traidas || n.quitadas.length) { await rearmar(); if (["tareas", "notas"].includes(seccion)) dibujar(); }
    const que = r.anterior ? `Los datos llegaron, pero la última Brisa que abriste en la calculadora es anterior y no los lee${fotoElegida() ? "; por eso no envié la foto" : ""}. Si ya instalaste la nueva, ábrela una vez y vuelve a enviar.`
      : r.fallo ? `Tus datos llegaron, pero la foto no: ${r.fallo}. Después vuelve a enviar.`
      : `${r.conFoto ? "Tus datos y tu foto" : "Tus datos"} ya están en la calculadora. ${r.sinRecuerdo ? "No pude saber qué versión de Brisa tiene: si al abrirla no los ves, es una anterior." : "Los verás al abrir Brisa."}`;
    avisar([que, r.traidas ? `Traje ${r.traidas === 1 ? "1 tarea" : `${r.traidas} tareas`} que cambiaste allá.` : "", n.traidas ? `Traje ${n.traidas === 1 ? "1 nota" : `${n.traidas} notas`} que escribiste allá.` : "",
      n.quitadas.length ? `Quité ${n.quitadas.length === 1 ? "1 nota" : `${n.quitadas.length} notas`} que borraste allá.` : "", r.falloNotas ? `Faltaron notas por enviar: ${r.falloNotas}. Vuelve a enviar.` : "", n.sinLugar ? `En la calculadora caben ${TOPES.notas} notas: ${n.sinLugar === 1 ? "1 se quedó" : `${n.sinLugar} se quedaron`} aquí.` : "", faltan ? "Lo marcado en rojo no se envió." : "", r.hora ? "" : "No pude confirmar que el reloj quedó en hora."].filter(Boolean).join(" "), n.quitadas.length ? () => { cambiar(() => doc.notas.push(...n.quitadas.map(texto => ({texto})))); } : null, r.anterior || !!r.fallo || !!r.falloNotas);
  } catch (e) { console.error(e); avisar(explicar(e), null, true); }
  finally { await enlace?.cerrar().catch(() => {}); avance(""); }
}

function verCalculadora() {
  const {modo, conectada: c} = usb, caja = $("calculadora"), buena = c && compatible(c.nombre);
  caja.className = "calculadora" + (buena ? " si" : c ? " otra" : "");
  caja.replaceChildren(h("i", {ariaHidden: "true"}), h("div", {}, h("strong", {}, c ? c.nombre : modo === "sin" ? "Calculadora" : "Sin calculadora"),
    h("span", {}, buena ? "Conectada" : c ? "Conectada. Brisa está hecha para la TI-84 Plus C Silver Edition." : modo === "app" ? "Conéctala y enciéndela. Si tiene Brisa abierta, sal con CLEAR." : modo === "web" ? "Conéctala por USB y búscala" : "Este navegador no puede buscarla. Usa la app de Mac, Chrome o Edge."),
    !c && conectar ? h("button", {type: "button", onclick: () => conectar().catch(() => avisar("El navegador no pudo buscarla.", null, true))}, "Buscar") : null));
}

// Las fechas del ejemplo son "+días desde hoy", para que siempre se vea vigente
async function ejemplo() {
  const j = await fetch("ejemplo.json").then(r => r.json()), hoyMs = Date.parse(hoy());
  for (const x of [...j.tareas, ...j.pendientes]) x.fecha = new Date(hoyMs + x.fecha * 864e5).toISOString().slice(0, 10);
  return leerDocumento(j);
}

async function empezar() {
  const [j, asm] = await Promise.all([fetch("nucleo/arte.json").then(r => r.json()), fetch("nucleo/brisa.asm").then(r => r.text())]); arte = abrirArte(j); programa = asm;
  const guardados = await leer(); let dañado = 0;
  for (const t of guardados) { try { doc = leerDocumento(JSON.parse(t)); break; } catch { dañado++; } }
  if (doc && !dañado) await respaldar(guardados[0]);
  if (!doc) doc = await ejemplo();
  temas = [...arte.temas]; errores = revisar(doc, arte).errores;
  pantalla = new Pantalla($("pantalla"), {arte, notas: () => { const l = revisar(doc, arte).limpio.notas; return l.map(n => ({nota: doc.notas[n.i], texto: n.texto})); },
    nota: (cual, antes, texto) => {  // una nota escrita, cambiada o borrada en la vista previa
      let n = cual && (doc.notas.includes(cual) ? cual : doc.notas.find(x => limpiarNota(x.texto) === antes)); if (texto === null) { if (n) borrarNota(n); n = null; } else if (n) n.texto = texto; else doc.notas.push(n = {texto});
      doc.ejemplo = false; armado = claveVista(revisar(doc, arte).limpio); alDia(); anotar(); if (seccion === "notas") dibujar(); return n; },
    estado: t => { $("estado").textContent = t; },
    recuerdo: m => { doc.recuerdo = m; const t = m[6] === arte.temas.length ? foto?.nombre : arte.temas[m[6]]?.nombre; if (t && t !== doc.fondo) { doc.fondo = t; alDia(); if (seccion === "fondos") dibujar(); } anotar(); },
    tareas: m => { m.forEach((hecha, k) => { const t = doc.tareas[orden[k]]; if (t) t.hecha = hecha; }); alDia(); anotar(); if (seccion === "tareas") dibujar(); }});
  const bajar = e => { if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && pantalla.escribiendo()) { e.preventDefault(); pantalla.letra(e.key); } else if (e.key in TECLAS && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); if (!e.repeat) pantalla.bajar(e.key); } };
  $("pantalla").addEventListener("keydown", bajar); $("pantalla").addEventListener("keyup", e => { if (e.key in TECLAS) pantalla.subir(e.key); }); $("pantalla").addEventListener("blur", () => Object.keys(TECLAS).forEach(k => pantalla.subir(k)));
  for (const [t, k, clase, l] of [["▲", "ArrowUp", "ar", "Arriba"], ["◀", "ArrowLeft", "iz", "Izquierda"], ["▶", "ArrowRight", "de", "Derecha"], ["▼", "ArrowDown", "ab", "Abajo"], ["apps", "m", "ap", "APPS, abre el menú"], ["clear", "Escape", "cl", "CLEAR, volver"], ["enter", "Enter", "en", "ENTER, abrir"], ["del", "Delete", "dl", "DEL, borrar"], ["on", ON, "on", "ON, apagar o encender"],
    ["f1", "F1", "f1", "F1, menú"], ["f2", "F2", "f2", "F2, archivos"], ["f3", "F3", "f3", "F3, horario"], ["f4", "F4", "f4", "F4, tareas"], ["f5", "F5", "f5", "F5, notas"]])
    $("teclas").append(h("button", {type: "button", className: clase, ariaLabel: l, onclick: e => { if (e.detail) $("pantalla").focus({preventScroll: true}); pantalla.bajar(k); pantalla.subir(k); }}, t));
  $("cuando").onchange = e => { if (e.target.value) { pantalla.hora(+new Date(e.target.value)); rearmar(true); } }; $("ahora").onclick = () => { $("cuando").value = ""; pantalla.hora(null); rearmar(true); };
  addEventListener("dragover", e => e.preventDefault()); addEventListener("drop", e => e.preventDefault());
  dibujar(); await rearmar(); if (seccion === "fondos") dibujar();
  if (dañado) avisar(guardados.length > dañado ? "El último guardado estaba dañado. Recuperé la copia anterior." : "No pude leer lo guardado. Empecé con los datos de ejemplo.", null, true);
  $("enviar").onclick = mandar; const ver = e => { usb = e; verCalculadora(); };
  try { conectar = await vigilar(ver); ver(usb); } catch (e) { console.error(e); ver({modo: "sin", conectada: null}); }
  if (!nativo && "serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
}
empezar().catch(e => { console.error(e); document.body.append(h("p", {className: "aviso malo"}, "Brisa no pudo abrir: " + e.message)); });
