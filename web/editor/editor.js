import {$, h, icono, hoy, cuanto} from "./util.js";
import {abrirArte} from "../nucleo/arte.js";
import {armar, claveDe, empacar, empacarPerfil, huellaClave, DE_FABRICA, EFECTOS} from "../nucleo/armar.js";
import {leerDocumento, revisar, vacio, limpiarTexto, limpiarNota, fechaValida, TOPES, TIPOS, DIBUJOS, DISENO} from "../nucleo/datos.js";
import {fondoDeFoto, muestra} from "../nucleo/fondos.js";
import {empacarFondo, empacarEfecto} from "../nucleo/escritorio.js";
import {conColores, colorPara, ofrece, COLORES} from "../nucleo/tonos.js";
import {conAdornos, renglones, FRASE} from "../nucleo/adornos.js";
import {MODULOS, escritorioVisible} from "../nucleo/modulos.js";
import {leer, respaldar, guardar, exportar, nativo} from "./almacen.js";
import {vigilar, compatible, abrirEnlace} from "./calculadora.js";
import {enviar, explicar} from "./enviar.js";
import {Pantalla, TECLAS, ON, local} from "./pantalla.js";
import {ponerTeclado} from "./teclado.js";
import {prepararFoto, prepararPaisaje, prepararPerfil, prepararRetrato, puntosDeRetrato, rgbDe, letrasDe, hojaDePerfil, pintarPerfil} from "./fotos.js";
import {verEscritorio} from "./escritorio.js";
import {verHorario} from "./horario.js";

const SECCIONES = [["horario", "Horario", "horario"], ["tareas", "Tareas", "tareas"], ["pendientes", "Pendientes", "pendientes"], ["notas", "Notas", "notas"], ["escritorio", "Escritorio", "pantalla"], ["fondos", "Fondos", "fondos"], ["modulos", "Módulos", "modulos"], ["general", "Ajustes", "ajustes"]];
let doc, arte, programa, pantalla, seccion = "horario", errores = [], orden = [], armado = "", porGuardar = 0, porArmar = 0, ultimoSigno = null, ocupado = false, usb = {modo: "sin", conectada: null}, conectar = null, enviando = "", porEnviar = "", soloDatos = "", fondo = null, efecto = null, rgbs = new Map(), perfil = null, hojaPerfil = null, poniendoClave = false;
const copia = v => structuredClone(v), SIGNOS = [..."áéíóúñ¿¡²³√π±·×÷≤≥≠≈°∞∫∂ΔΣθαβλμωσ→"];
const tituloNota = t => { const s = limpiarNota(t).split("\n")[0].trim(); return s.length > 30 ? s.slice(0, 29) + "…" : s || "la nota"; };
// Una nota que ya está en la calculadora se borra allá en el próximo envío
const anotarBorrada = n => { if (n.casilla) doc.borradas.push({casilla: n.casilla, copia: n.copia}); }, borrarNota = n => { anotarBorrada(n); doc.notas.splice(doc.notas.indexOf(n), 1); };
function deCero() { doc.notas.forEach(anotarBorrada); doc = {...vacio(), nombre: doc.nombre, fotos: doc.fotos, fondo: doc.fondo, diseno: doc.diseno, letras: doc.letras, colores: doc.colores, retrato: doc.retrato, frase: doc.frase, dibujo: doc.dibujo, paisaje: doc.paisaje, enviado: doc.enviado, borradas: doc.borradas, sistema: doc.sistema, perfil: doc.perfil}; }

// ---------------------------------------------------------------- Guardar y rearmar
let guardando = Promise.resolve();
function guardarYa() {
  if (!porGuardar) return guardando; clearTimeout(porGuardar); porGuardar = 0; const texto = JSON.stringify(doc);
  guardando = guardando.then(() => guardar(texto)).then(() => true, e => { avisar(e.message || "No pude guardar los cambios.", null, true); return false; });
  return guardando;
}
function anotar() { clearTimeout(porGuardar); porGuardar = setTimeout(guardarYa, 300); }
// La app de Mac espera esto antes de cerrar
globalThis.brisa = {guardarYa, pendiente: () => pendiente(), mandar: () => mandar()};
addEventListener("pagehide", guardarYa); document.addEventListener("visibilitychange", () => { if (document.hidden) guardarYa(); });

const claveVista = limpio => JSON.stringify([{...limpio, notas: limpio.notas.map(n => n.texto)}, doc.fondo, doc.fotos, doc.diseno, doc.letras, doc.colores, doc.retrato, doc.frase, doc.dibujo, doc.sistema, doc.perfil]);
// Los fondos que hay para elegir: los de Brisa y las fotos. Sus puntos se preparan una vez
const fondos = () => [...arte.fondos, ...doc.fotos], elFondo = () => fondos().find(f => f.nombre === doc.fondo) ?? arte.fondos[0], puntosDe = f => rgbs.get(f.imagen ?? f.nombre), visible = () => escritorioVisible(doc.diseno, ajustes().apagados), letrasEn = f => letrasDe(f, puntosDe(f), visible(), doc.letras);
async function prepararFondos() { let nuevos = false; for (const f of fondos()) if (!puntosDe(f)) { rgbs.set(f.imagen ?? f.nombre, await rgbDe(f)); nuevos = true; } if (doc.retrato && !rgbs.has(doc.retrato)) { rgbs.set(doc.retrato, await puntosDeRetrato(doc.retrato)); nuevos = true; } return nuevos; }
// El arte de Brisa con los colores que le tocan a ese fondo, y con los adornos de quien lo usa
const deVerdad = f => Object.fromEntries(Object.keys(COLORES).map(k => [k, colorPara(doc.colores[k], puntosDe(f), k)])), arteDe = f => conAdornos(conColores(arte, deVerdad(f)), {foto: rgbs.get(doc.retrato), frase: doc.frase});
// El fondo y el efecto que van a la calculadora: dependen de dónde está cada cosa en el escritorio
let hechos = {};
function armarEscritorio() {
  const f = elFondo(), d = visible(), letras = letrasEn(f), clave = JSON.stringify([f.nombre, f.imagen ?? "", d, letras, deVerdad(f), doc.retrato, doc.frase, doc.dibujo]);
  if (hechos.fondo === clave) return; const a = arteDe(f), q = fondoDeFoto(puntosDe(f), a, d, letras, doc.dibujo); fondo = empacarFondo({nombre: f.nombre, ...q}, a); efecto = empacarEfecto(q); hechos = {fondo: clave};
}
async function rearmar(forzar = false) {
  clearTimeout(porArmar); porArmar = 0;
  const {limpio, errores: nuevos} = revisar(doc, arte); errores = nuevos; marcarErrores();
  const clave = claveVista(limpio); if (clave === armado && !forzar) return;
  try {
    const faltaban = await prepararFondos();
    hojaPerfil = await hojaDePerfil(doc.perfil, arte); perfil = hojaPerfil && empacarPerfil(hojaPerfil);
    if (porArmar) return;  // hubo otro cambio mientras tanto
    const r = armar(limpio, {programa, arte}); armarEscritorio(); armado = clave; orden = limpio.tareas.map(t => t.i);
    alDia(); if (faltaban && ["fondos", "escritorio"].includes(seccion)) dibujar();
    pantalla.cargar(r, doc.recuerdo, seccion, {fondo, efecto, sistema: doc.sistema, perfil, escritorio: alEscritorio}); alEscritorio = false; verPerfil();
  } catch (e) { console.error(e); avisar(e.message, null, true); }
}
// Compara lo de ahora con lo último que se envió. También cuenta lo que se cambia desde la vista previa
function alDia() { const {bloque} = empacar(revisar(doc, arte).limpio, {arte}); soloDatos = claveDe(bloque); porEnviar = claveDe(bloque, fondo, efecto); verEnvio(); }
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
    return [cabeza("Notas", "También puedes escribirlas en la calculadora. Al guardar los cambios, las de los dos lados quedan iguales.", h("button", {type: "button", className: "principal", disabled: doc.notas.length >= TOPES.notas, onclick: () => { cambiar(() => doc.notas.push({texto: ""})); [...document.querySelectorAll(".papel")].at(-1)?.focus(); }}, "Escribir una nota")),
      doc.notas.length ? h("div", {className: "signos", role: "toolbar", ariaLabel: "Signos"}, SIGNOS.map(s => h("button", {type: "button", ariaLabel: `Signo ${s}`, onmousedown: e => e.preventDefault(), onclick: () => {
        if (!ultimoSigno?.isConnected) return avisar("Primero haz clic en la nota donde lo quieres."); const x = ultimoSigno; x.focus(); x.setRangeText(s, x.selectionStart, x.selectionEnd, "end"); x.dispatchEvent(new Event("input")); }}, s))) : nada("Fórmulas, apuntes, lo que quieras tener a mano. Escribe la primera."), lista];
  },
  escritorio: () => {
    const f = elFondo(), rgb = puntosDe(f), letras = rgb && letrasEn(f);
    return [cabeza("Escritorio", "Pon lo que uses y acomódalo a tu gusto. Llega a la calculadora con «Guardar cambios», sin volver a instalar Brisa.", h("button", {type: "button", id: "de-fabrica", disabled: JSON.stringify(doc.diseno) === JSON.stringify(DISENO), onclick: () => cambiar(() => { doc.diseno = copia(DISENO); }, "Volví al acomodo de fábrica.")}, "Como venía")),
      h("section", {className: "tarjeta escritorio"}, rgb ? verEscritorio({arte: arteDe(f), diseno: doc.diseno, apagados: ajustes().apagados, letras, rgb, avisar, cambiar: (fn, deshacer) => fn ? cambiar(() => { doc.diseno = copia(doc.diseno); fn(doc.diseno); }, deshacer) : dibujar()}) : h("p", {className: "nada"}, "Preparando tu fondo…")),
      deAdorno(),
      h("section", {className: "tarjeta colores"}, h("h2", {}, "Colores"), h("p", {}, "Cambia lo que es azul en Brisa, y el verde del botón Menú. La claridad de cada color se queda igual, para que todo se siga leyendo."),
        h("div", {className: "botones"}, h("button", {type: "button", ariaPressed: String(Object.values(doc.colores).every(v => v === "fondo")), onclick: () => cambiar(() => { for (const k in COLORES) doc.colores[k] = "fondo"; })}, "Todo según el fondo"), h("button", {type: "button", ariaPressed: String(Object.values(doc.colores).every(v => !v)), onclick: () => cambiar(() => { doc.colores = {...COLORES}; })}, "Todo como siempre")),
        rgb ? [["ventanas", "Ventanas y widgets"], ["barra", "Barra de tareas"], ["boton", "Botón Menú"], ["efecto", "Efecto"]].map(([k, t]) => filaDeColor(k, t, ofrece(k, rgb))) : null),
      h("section", {className: "tarjeta"}, h("h2", {}, "Letras de los iconos"), h("div", {className: "botones"}, [["", "Automáticas"], ["claro", "Claras"], ["oscuro", "Oscuras"]].map(([v, t]) => h("button", {type: "button", ariaPressed: String(doc.letras === v), onclick: () => cambiar(() => { doc.letras = v; })}, t)))),
      h("section", {className: "tarjeta"}, h("h2", {}, "Efecto"), h("div", {className: "botones"}, botonEfecto(0)),
      FAMILIAS.map(f => h("div", {className: "familia", role: "group", ariaLabel: f}, h("h3", {}, f), h("div", {className: "botones"}, EFECTOS.flatMap((t, v) => t.startsWith(f + ": ") ? [botonEfecto(v)] : [])))),
      h("p", {}, ["El fondo se queda como es.", "Listones de luz que cruzan la pantalla.", "Pasto que crece desde abajo, con margaritas, rocío y una catarina.", "Gotas de agua que van cayendo en el vidrio.", "Trazos de tinta que crecen desde los costados, al estilo Frutiger Metro.", "Una mata de dos tintas que crece desde los costados, con una flor y mariposas.", "Cintas de colores planos que crecen con dianas y hojas.", "Cromo que escurre por los lados, se junta abajo y se levanta en puntas.", "Cromo trenzado: las garras salen disparadas de una en una.", "Gotas de cromo que se hinchan y se funden en un marco."][doc.dibujo], !doc.dibujo ? "" : !ajustes().animaciones ? " Las animaciones están apagadas, así que aparece ya completo." : doc.dibujo >= 7 ? " Crece al abrir Brisa y se queda como parte del fondo. Después solo se mueve un destello, que espera mientras usas la calculadora." : " Crece al abrir Brisa y se queda como parte del fondo."))];
  },
  modulos: () => [cabeza("Módulos", "Piezas de Brisa que puedes quitar y poner. Lo que apagues desaparece de la calculadora con «Guardar cambios», sin volver a instalarla, y vuelve igual cuando lo enciendas."),
    MODULOS.map((m, i) => { const bit = 1 << i, puesto = !(ajustes().apagados & bit); return h("section", {className: "tarjeta modulo" + (puesto ? "" : " apagado")},
      h("label", {className: "ajuste"}, h("input", {type: "checkbox", id: `modulo-${m.id}`, checked: puesto, onchange: () => { ajustar(s => { s.apagados ^= bit; }); $(`modulo-${m.id}`)?.focus(); }}), h("span", {}, h("strong", {}, m.nombre), m.dice)),
      puesto && m.id === "sonido" ? interruptor("sonidos", "Que suene", "Déjalo apagado si no tienes una bocina conectada. Esta vista previa no suena.") : null); })],
  fondos: () => {
    const quedan = TOPES.fotos - doc.fotos.length, archivo = h("input", {type: "file", accept: "image/*,.heic", onchange: e => subir(e.target.files[0])});
    const zona = h("label", {className: "subir"}, archivo, icono("fondos", 40), h("strong", {}, "Agregar una foto"), h("span", {}, `Haz clic o arrástrala aquí. ${quedan === 1 ? "Cabe 1 más" : `Caben ${quedan} más`}.`));
    zona.ondragover = e => { e.preventDefault(); zona.classList.add("encima"); }; zona.ondragleave = () => zona.classList.remove("encima"); zona.ondrop = e => { e.preventDefault(); zona.classList.remove("encima"); subir(e.dataTransfer.files[0]); };
    return [cabeza("Fondos", "La calculadora guarda solo el que elijas, así que no gasta espacio en los demás. Cambiarlo tarda más que enviar tus datos."),
      h("div", {className: "galeria"}, fondos().map(t => {
        const foto = t.imagen && t, lienzo = h("canvas", {width: 320, height: 240}), listo = puntosDe(t); if (listo) lienzo.getContext("2d").putImageData(new ImageData(muestra(listo, arteDe(t), visible(), letrasEn(t), doc.dibujo), 320, 240), 0, 0); const usado = doc.fondo === t.nombre;
        return h("div", {className: "fondo" + (usado ? " usado" : "")}, h("button", {type: "button", className: "mini", ariaPressed: String(usado), ariaLabel: `Usar ${t.nombre}`, onclick: () => cambiar(() => { doc.fondo = t.nombre; })}, lienzo),
          h("div", {className: "pie"}, foto ? h("input", {value: foto.nombre, ariaLabel: "Nombre de la foto", maxLength: 20, autocomplete: "off", onchange: e => renombrar(foto, e.target)}) : h("strong", {}, t.nombre), usado ? h("span", {className: "plazo cerca"}, "En uso") : null,
            foto ? quitar(foto.nombre, () => cambiar(() => { doc.fotos = doc.fotos.filter(x => x !== foto); if (doc.fondo === foto.nombre) doc.fondo = "Paisaje"; }, `Quité «${foto.nombre}».`)) : null));
      }), quedan ? zona : null),
      h("section", {className: "tarjeta"}, h("h2", {}, "Fondo de este editor"),
        h("div", {className: "botones"}, [["", "Foto de la colina"], ["dibujo", "Colinas dibujadas"]].map(([v, t]) => h("button", {type: "button", ariaPressed: String(doc.paisaje === v), onclick: () => cambiar(() => { doc.paisaje = v; })}, t)),
          h("label", {className: "boton" + (doc.paisaje.length > 9 ? " puesto" : "")}, doc.paisaje.length > 9 ? "Cambiar mi imagen" : "Usar una imagen mía", h("input", {type: "file", accept: "image/*,.heic", id: "paisaje", onchange: e => vestir(e.target.files[0])}))))];
  },
  general: () => [cabeza("Ajustes", "Lo mismo que el panel de control de tu calculadora. Tu nombre y tu foto solo se cambian aquí."),
    h("section", {className: "tarjeta cuenta"}, h("div", {className: "retrato"}, h("canvas", {id: "retrato", width: 60, height: 60, role: "img", ariaLabel: "Tu foto de perfil"})),
      h("div", {className: "datos"}, h("label", {}, "Tu nombre", entrada(doc, "nombre", "general|0|nombre", {maxLength: 30})), h("p", {className: "error", "data-errores": "general|0"}),
        h("div", {}, h("strong", {}, "Tu foto de perfil"), h("div", {className: "botones"},
          h("label", {className: "boton" + (doc.perfil.startsWith("data:") ? " puesto" : "")}, doc.perfil.startsWith("data:") ? "Cambiar mi foto" : "Usar una foto mía", h("input", {type: "file", accept: "image/*,.heic", id: "perfil", onchange: e => retratar(e.target.files[0])})),
          DIBUJOS.map(d => h("button", {type: "button", ariaPressed: String((doc.perfil || DIBUJOS[0]) === d), onclick: () => cambiar(() => { doc.perfil = d; })}, d)))))),
    h("section", {className: "tarjeta"}, h("h2", {}, "Inicio de sesión"),
      interruptor("inicio", "Pedir inicio de sesión al abrir Brisa", "Con tu foto, tu nombre y el mismo fondo de tu escritorio.", v => { if (!v) doc.sistema.clave = 0; }), claveDeEntrada()),
    h("section", {className: "tarjeta"}, h("h2", {}, "Manejo"), h("div", {className: "botones", role: "group", ariaLabel: "Manejo"}, [[false, "Con las flechas"], [true, "Con un cursor"]].map(([v, t]) => h("button", {type: "button", ariaPressed: String(ajustes().cursor === v), onclick: () => ajustar(s => { s.cursor = v; })}, t))),
      h("p", {}, "Con el cursor, las flechas mueven un puntero por la pantalla y ENTER hace clic.")),
    h("section", {className: "tarjeta"}, h("h2", {}, "Movimiento"), interruptor("animaciones", "Animaciones", "Las ventanas se abren y se cierran con movimiento, y crece el efecto del escritorio.")),
    h("section", {className: "tarjeta"}, h("h2", {}, "Energía"), interruptor("directo", "Abrir Brisa al encender la calculadora", "Si lo quitas, la abres desde APPS."), interruptor("despierta", "Pantalla siempre encendida", "En lugar de apagarse sola, muestra el salvapantallas. Gasta más batería.")),
    h("section", {className: "tarjeta"}, h("h2", {}, "Respaldo"), h("p", {}, nativo ? "Todo se guarda solo en este equipo. Un respaldo te sirve para llevarlo a otro." : "Todo se guarda solo en este navegador. Si borras sus datos, se pierde: exporta un respaldo de vez en cuando."),
      h("div", {className: "botones"}, h("button", {type: "button", onclick: async () => { try { if (await exportar(`Brisa ${hoy()}.json`, JSON.stringify(doc, null, 1))) avisar(nativo ? "Respaldo guardado." : "El navegador está descargando el respaldo."); } catch (e) { avisar(e.message || "No pude guardar el respaldo.", null, true); } }}, "Exportar respaldo"),
        h("label", {className: "boton"}, "Importar respaldo", h("input", {type: "file", accept: ".json,application/json", onchange: e => importar(e.target.files[0])})),
        h("button", {type: "button", className: "peligro", onclick: () => cambiar(deCero, "Vacié horario, tareas, pendientes y notas.")}, "Empezar de cero"))),
    h("section", {className: "tarjeta"}, h("h2", {}, "Sobre Brisa"), h("p", {}, "Brisa es un escritorio para la TI-84 Plus C Silver Edition. Lo que ves a la derecha es el programa real, corriendo en un emulador."),
      h("p", {}, "Lo que escribes se guarda solo aquí. «Guardar cambios» lo lleva a una calculadora que ya tenga Brisa, con tus fotos y tus ajustes; trae las tareas que marcaste, las notas que escribiste y los ajustes que cambiaste allá, y pone el reloj en hora. El editor todavía no instala Brisa. El Chat llega en una próxima versión."))],
};
// ---------------------------------------------------------------- Colores y adornos
function filaDeColor(k, titulo, delFondo) {
  const v = doc.colores[k], poner = c => cambiar(() => { doc.colores[k] = c; }), mio = v.startsWith("#"), gota = (c, solo) => h("span", {className: "tono" + (solo ? " solo" : ""), style: `background:${c}`});
  return h("div", {className: "familia", role: "group", ariaLabel: titulo}, h("h3", {}, titulo), h("div", {className: "botones"},
    h("button", {type: "button", ariaPressed: String(!v), onclick: () => poner("")}, "El de siempre"), h("button", {type: "button", ariaPressed: String(v === "fondo"), onclick: () => poner("fondo")}, gota(delFondo[0]), "Según el fondo"),
    delFondo.slice(1).map((c, i) => h("button", {type: "button", ariaPressed: String(v === c), ariaLabel: `${titulo}: otro color del fondo, ${i + 2}`, title: "Otro color del fondo", onclick: () => poner(c)}, gota(c, true))),
    h("label", {className: "boton" + (mio && !delFondo.slice(1).includes(v) ? " puesto" : "")}, mio ? gota(v) : null, "Elegir color", h("input", {type: "color", id: `color-${k}`, ariaLabel: `${titulo}: elegir color`, value: mio ? v : delFondo[0], onchange: e => poner(e.target.value)}))));
}
// La foto y la frase, si están puestas
function deAdorno() {
  const hay = id => doc.diseno.widgets.some(w => w.id === id), foto = hay("foto"), frase = hay("frase"); if (!foto && !frase) return null; const aviso = h("p", {className: "error"}), revisa = () => { const no = [...doc.frase].find(c => !arte.letras.includes(c)); aviso.textContent = !doc.frase.trim() ? "" : no ? `Brisa no puede mostrar «${no}».` : renglones(arte, doc.frase) ? "" : "No cabe en el widget: usa menos palabras, o más cortas."; }; revisa();
  return h("section", {className: "tarjeta"}, h("h2", {}, "Tus adornos"),
    foto ? h("div", {}, h("strong", {}, "La foto del portarretratos"), h("div", {className: "botones"}, h("label", {className: "boton" + (doc.retrato ? " puesto" : "")}, doc.retrato ? "Cambiar mi foto" : "Usar una foto mía", h("input", {type: "file", accept: "image/*,.heic", id: "marco", onchange: e => enmarcar(e.target.files[0])})), doc.retrato ? h("button", {type: "button", onclick: () => cambiar(() => { doc.retrato = ""; }, "Quité la foto del portarretratos.")}, "Quitarla") : null)) : null,
    frase ? h("label", {}, "Tu frase", h("input", {id: "frase", value: doc.frase, maxLength: 60, autocomplete: "off", placeholder: FRASE, oninput: e => { doc.frase = e.target.value; revisa(); tocar(); }, onchange: () => cambiar(() => {})})) : null, frase ? aviso : null);
}
async function enmarcar(archivo) { if (!archivo) return; try { const imagen = await prepararRetrato(archivo); cambiar(() => { doc.retrato = imagen; }); } catch (e) { avisar(e.message, null, true); } }

// ---------------------------------------------------------------- Ajustes
const ajustes = () => doc.sistema ?? DE_FABRICA;
const FAMILIAS = [...new Set(EFECTOS.filter(t => t.includes(": ")).map(t => t.split(": ")[0]))];
const botonEfecto = v => h("button", {type: "button", ariaPressed: String(doc.dibujo === v), onclick: () => { alEscritorio = true; ajustar(s => { doc.dibujo = s.efecto = v; if (v) s.animaciones = true; }); }}, EFECTOS[v].split(": ").at(-1));
let alEscritorio = false;  // al elegir un efecto, la vista previa va al escritorio para que se vea
function ajustar(fn) { cambiar(() => { doc.sistema = {...ajustes()}; fn(doc.sistema); }); }
function interruptor(k, titulo, texto, ademas = () => {}) {
  return h("label", {className: "ajuste"}, h("input", {type: "checkbox", id: `ajuste-${k}`, checked: ajustes()[k], onchange: e => { const v = e.target.checked; ajustar(s => { s[k] = v; ademas(v); }); $(`ajuste-${k}`)?.focus(); }}), h("span", {}, h("strong", {}, titulo), texto));
}
// La clave son números, para poder escribirla en la calculadora. Aquí solo queda su huella
function claveDeEntrada() {
  const hay = !!ajustes().clave;
  if (!poniendoClave) return h("div", {className: "clave"}, h("p", {}, hay ? "Tu calculadora pide una clave para entrar." : "Sin clave: se entra con ENTER."),
    h("div", {className: "botones"}, h("button", {type: "button", id: "poner-clave", onclick: () => { poniendoClave = true; dibujar(); $("clave-1").focus(); }}, hay ? "Cambiar la clave" : "Poner una clave"), hay ? h("button", {type: "button", className: "peligro", onclick: () => ajustar(s => { s.clave = 0; })}, "Quitar la clave") : null),
    hay ? h("p", {className: "nada"}, "Si se te olvida, deja la calculadora unos minutos sin tocar en la pantalla de la clave: Brisa se cierra sola. Entonces conéctala, quita la clave aquí y guarda los cambios.") : null);
  const campo = (id, t) => h("label", {}, t, h("input", {id, type: "password", inputMode: "numeric", maxLength: 8, autocomplete: "new-password"})), una = campo("clave-1", "Clave nueva, de 1 a 8 números"), dos = campo("clave-2", "Otra vez"), mal = h("p", {className: "error", role: "alert"});
  return h("form", {className: "clave", noValidate: true, onsubmit: e => {
    e.preventDefault(); const [a, b] = [una, dos].map(x => x.querySelector("input")); mal.textContent = !/^\d{1,8}$/.test(a.value) ? "Usa de 1 a 8 números." : a.value !== b.value ? "Las dos no son iguales." : "";
    if (mal.textContent) return (a.value === b.value || !/^\d{1,8}$/.test(a.value) ? a : b).focus(); poniendoClave = false; const clave = huellaClave(a.value); ajustar(s => { s.clave = clave; s.inicio = true; }); $("poner-clave")?.focus();
  }}, h("div", {className: "dos"}, una, dos), mal, h("div", {className: "botones"}, h("button", {className: "principal"}, "Poner la clave"), h("button", {type: "button", onclick: () => { poniendoClave = false; dibujar(); }}, "Cancelar")));
}
function verPerfil() { const c = $("retrato"); if (c) pintarPerfil(c, hojaPerfil ?? arte.usuarios[0][1]); }
async function retratar(archivo) {
  if (!archivo) return;
  try { const imagen = await prepararPerfil(archivo); cambiar(() => { doc.perfil = imagen; }); } catch (e) { avisar(e.message, null, true); }
}

function renombrar(foto, campo) {
  const otros = [...arte.fondos, ...doc.fotos.filter(f => f !== foto)].map(t => t.nombre.toLowerCase()), n = nombreFoto(campo.value, otros);
  cambiar(() => { if (doc.fondo === foto.nombre) doc.fondo = n; foto.nombre = n; });
}
function nombreFoto(s, otros) {
  const base = limpiarTexto([...s.normalize("NFC")].filter(c => arte.letras.includes(c)).join("")).slice(0, 20).trim() || "Mi foto"; let n = base;
  for (let k = 2; otros.includes(n.toLowerCase()); k++) n = `${base.slice(0, 17).trim()} ${k}`; return n;
}
async function subir(archivo) {
  if (!archivo || ocupado) return; if (doc.fotos.length >= TOPES.fotos) return avisar(`Caben ${TOPES.fotos} fotos. Quita una primero.`);
  ocupado = true; avisar("Preparando la foto...");
  try {
    const imagen = await prepararFoto(archivo), nombre = nombreFoto(archivo.name.replace(/\.[^.]*$/, ""), fondos().map(t => t.nombre.toLowerCase()));
    rgbs.set(imagen, await rgbDe({imagen})); cambiar(() => { doc.fotos.push({nombre, imagen}); doc.fondo = nombre; }); avisar("Foto agregada. Para verla en la calculadora, presiona «Guardar cambios».");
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
  const ejemplo = doc.ejemplo && !["escritorio", "fondos", "modulos", "general"].includes(seccion) ? h("div", {className: "ejemplo"}, h("p", {}, "Estos datos son de ejemplo, para que veas cómo queda."), h("button", {type: "button", onclick: () => cambiar(deCero, "Quité los ejemplos.")}, "Empezar con lo mío")) : null;
  $("vista").replaceChildren(...[ejemplo, ...VISTAS[seccion]().flat()].filter(Boolean)); $("vista").className = seccion;
  $("materias").replaceChildren(...[...new Set([...doc.horario].map(x => limpiarTexto(x.materia)))].filter(Boolean).sort((a, b) => a.localeCompare(b, "es")).map(value => h("option", {value})));
  marcarErrores(); verPerfil();
}
function ir(k) { seccion = k; poniendoClave = false; dibujar(); $("hoja").scrollTop = 0; document.querySelector("[aria-current]")?.focus({preventScroll: true}); rearmar(true); }

// ---------------------------------------------------------------- Enviar a la calculadora
const notasPorEnviar = () => doc.borradas.length > 0 || revisar(doc, arte).limpio.notas.some(n => !n.casilla || n.texto !== n.copia);
const ajustesPorEnviar = () => !!doc.sistema && Object.keys(DE_FABRICA).some(k => doc.sistema[k] !== doc.enviado?.sistema?.[k]), perfilPorEnviar = () => !!perfil && perfil.id !== doc.enviado?.perfil;
// Si la calculadora todavía no tiene lo último que se hizo aquí. Con los datos de ejemplo no hay nada que guardar
function pendiente() { const e = doc?.enviado; if (!doc) return false; if (!e?.cuando) return !doc.ejemplo;
  return e.anterior ? ![porEnviar, soloDatos].includes(e.clave) : e.clave !== porEnviar || notasPorEnviar() || ajustesPorEnviar() || perfilPorEnviar();  // una Brisa anterior no lee el fondo: no cuenta como pendiente
 }
function verEnvio() {
  const b = $("enviar"), e = doc.enviado, falta = pendiente(); b.disabled = !!enviando; b.setAttribute("aria-busy", String(!!enviando)); b.textContent = enviando ? "Guardando…" : "Guardar cambios";
  const t = enviando || (falta ? e?.cuando && e.clave === soloDatos && !notasPorEnviar() && !ajustesPorEnviar() && !perfilPorEnviar() && !e.anterior ? "Guardado, menos tu fondo" : "Cambios sin guardar" : !e?.cuando ? "" : e.anterior ? "Guardado, pero tu Brisa es anterior y no lo lee" : errores.length ? "Guardado, menos lo marcado en rojo" : "Todo guardado");
  $("envio").textContent = t; $("envio").className = enviando || !t ? "" : falta ? "falta" : "listo";
}
// En el navegador, avisa antes de cerrar si falta pasar algo. En la app de Mac pregunta la ventana
if (!nativo) addEventListener("beforeunload", e => { if (arte && usb.modo !== "sin" && pendiente()) e.preventDefault(); });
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
    if (!fondo) throw Error(`No pude preparar el fondo «${doc.fondo}», así que no pasé nada a la calculadora. Elige otro.`);
    const r = await enviar(enlace, {arte, fondo, efecto, perfil, enviado: doc.enviado, documento: () => doc, avance, reloj: () => local(Date.now()),
      revisado: () => { const x = revisar(doc, arte); faltan = x.errores.length; return x.limpio; },
      poner: cambios => { for (const [i, hecha] of cambios) doc.tareas[i].hecha = hecha; }});
    doc.enviado = r.enviado; anotar(); const n = r.notas; if (r.traidas || n.traidas || n.quitadas.length || r.trajo) { await rearmar(); if (["tareas", "notas", "escritorio", "modulos", "general"].includes(seccion)) dibujar(); }
    const que = r.anterior ? `Los datos llegaron, pero la última Brisa que abriste en la calculadora es anterior y no los lee; por eso no envié tu fondo. Si ya instalaste la nueva, ábrela una vez y vuelve a guardar.`
      : r.fallo ? `Tus datos llegaron, pero tu escritorio no: ${r.fallo}. Después vuelve a guardar.`
      : `Tus datos y tu escritorio ya están guardados en la calculadora. ${r.sinRecuerdo ? "No pude saber qué versión de Brisa tiene: si al abrirla no los ves, es una anterior." : "Los verás al abrir Brisa."}`;
    avisar([que, r.traidas ? `Traje ${r.traidas === 1 ? "1 tarea" : `${r.traidas} tareas`} que cambiaste allá.` : "", n.traidas ? `Traje ${n.traidas === 1 ? "1 nota" : `${n.traidas} notas`} que escribiste allá.` : "",
      n.quitadas.length ? `Quité ${n.quitadas.length === 1 ? "1 nota" : `${n.quitadas.length} notas`} que borraste allá.` : "", r.falloNotas ? `Faltaron notas por guardar: ${r.falloNotas}. Vuelve a guardar.` : "", r.trajo ? "Traje los ajustes que cambiaste allá." : "", r.falloAjustes ? `Tus ajustes no llegaron: ${r.falloAjustes}. Vuelve a guardar.` : "", r.falloPerfil ? `Tu foto de perfil no llegó: ${r.falloPerfil}. Vuelve a guardar.` : "", n.sinLugar ? `En la calculadora caben ${TOPES.notas} notas: ${n.sinLugar === 1 ? "1 se quedó" : `${n.sinLugar} se quedaron`} aquí.` : "", faltan ? "Lo marcado en rojo no se guardó allá." : "", r.hora ? "" : "No pude confirmar que el reloj quedó en hora."].filter(Boolean).join(" "), n.quitadas.length ? () => { cambiar(() => doc.notas.push(...n.quitadas.map(texto => ({texto})))); } : null, r.anterior || !!(r.fallo || r.falloNotas || r.falloAjustes || r.falloPerfil)); return !(r.anterior || r.fallo || r.falloNotas || r.falloAjustes || r.falloPerfil);
  } catch (e) { console.error(e); avisar(explicar(e), null, true); }
  finally { await enlace?.cerrar().catch(() => {}); avance(""); }
}

function verCalculadora() {
  const {modo, conectada: c} = usb, caja = $("calculadora"), buena = c && compatible(c.nombre);
  caja.className = "calculadora" + (buena ? " si" : c ? " otra" : "");
  caja.replaceChildren(h("i", {ariaHidden: "true"}), h("div", {}, h("strong", {}, c ? c.nombre : modo === "sin" ? "Calculadora" : "Sin calculadora"),
    h("span", {}, buena ? "Conectada" : c ? "Conectada. Brisa está hecha para la TI-84 Plus C Silver Edition." : modo === "app" ? "Conéctala y enciéndela. Si tiene Brisa abierta, sal desde su menú." : modo === "web" ? "Conéctala por USB y búscala" : "Este navegador no puede buscarla. Usa la app de Mac, Chrome o Edge."),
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
  errores = revisar(doc, arte).errores;
  pantalla = new Pantalla($("pantalla"), {arte, notas: () => { const l = revisar(doc, arte).limpio.notas; return l.map(n => ({nota: doc.notas[n.i], texto: n.texto})); },
    nota: (cual, antes, texto) => {  // una nota escrita, cambiada o borrada en la vista previa
      let n = cual && (doc.notas.includes(cual) ? cual : doc.notas.find(x => limpiarNota(x.texto) === antes)); if (texto === null) { if (n) borrarNota(n); n = null; } else if (n) n.texto = texto; else doc.notas.push(n = {texto});
      doc.ejemplo = false; armado = claveVista(revisar(doc, arte).limpio); alDia(); anotar(); if (seccion === "notas") dibujar(); return n; },
    estado: t => { $("estado").textContent = t; },
    sistema: v => { doc.sistema = v; armado = claveVista(revisar(doc, arte).limpio); alDia(); anotar(); if (["general", "escritorio", "modulos"].includes(seccion) && !poniendoClave) dibujar(); },
    recuerdo: m => { doc.recuerdo = m; anotar(); },
    tareas: m => { m.forEach((hecha, k) => { const t = doc.tareas[orden[k]]; if (t) t.hecha = hecha; }); alDia(); anotar(); if (seccion === "tareas") dibujar(); }});
  const pulsados = new Map(), bajar = e => { if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && pantalla.escribiendo()) { e.preventDefault(); pantalla.letra(e.key); } else if (!e.metaKey && !e.ctrlKey && !e.altKey && pantalla.numero(e.key) !== undefined) { e.preventDefault(); if (!e.repeat) { pulsados.set(e.key, pantalla.numero(e.key)); pantalla.bajar(pulsados.get(e.key)); } } else if (e.key in TECLAS && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); if (!e.repeat) pantalla.bajar(e.key); } };
  $("pantalla").addEventListener("keydown", bajar); $("pantalla").addEventListener("keyup", e => { if (pulsados.has(e.key)) { pantalla.subir(pulsados.get(e.key)); pulsados.delete(e.key); } else if (e.key in TECLAS) pantalla.subir(e.key); }); $("pantalla").addEventListener("blur", () => { [...pulsados.values(), ...Object.keys(TECLAS)].forEach(k => pantalla.subir(k)); pulsados.clear(); });
  pantalla.avisos.teclas = ponerTeclado($("teclas"), $("pantalla"), pantalla);
  // Con el cursor encendido, el ratón lo lleva
  const lugar = e => { const c = $("pantalla"), r = c.getBoundingClientRect(); return [(e.clientX - r.left - c.clientLeft) * 320 / c.clientWidth, (e.clientY - r.top - c.clientTop) * 240 / c.clientHeight]; };
  $("pantalla").addEventListener("pointermove", e => { $("pantalla").style.cursor = pantalla.raton(...lugar(e)) ? "none" : ""; }); $("pantalla").addEventListener("pointerdown", e => { if (!e.button) pantalla.raton(...lugar(e), true); });
  $("cuando").onchange = e => { if (e.target.value) { pantalla.hora(+new Date(e.target.value)); rearmar(true); } }; $("ahora").onclick = () => { $("cuando").value = ""; pantalla.hora(null); rearmar(true); };
  addEventListener("dragover", e => e.preventDefault()); addEventListener("drop", e => e.preventDefault());
  dibujar(); await rearmar(); if (["fondos", "escritorio"].includes(seccion)) dibujar();
  if (dañado) avisar(guardados.length > dañado ? "El último guardado estaba dañado. Recuperé la copia anterior." : "No pude leer lo guardado. Empecé con los datos de ejemplo.", null, true);
  $("enviar").onclick = mandar; const ver = e => { usb = e; verCalculadora(); };
  try { conectar = await vigilar(ver); ver(usb); } catch (e) { console.error(e); ver({modo: "sin", conectada: null}); }
  if (!nativo && "serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
}
empezar().catch(e => { console.error(e); document.body.append(h("p", {className: "aviso malo"}, "Brisa no pudo abrir: " + e.message)); });
