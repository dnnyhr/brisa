// Limpia y revisa lo que se escribe en el editor. Nunca lanza errores: devuelve lo que sirve y la lista de lo que falta.
import {COLORES, ordenarColores} from "./tonos.js";
export const DIAS = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"];
export const DIAS_LARGOS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
export const TOPES = {clasesPorDia: 7, tareas: 20, pendientes: 20, notas: 20, nota: 999, fotos: 3};
export const DIBUJOS = ["Hoja", "Flor", "Pez", "Globo", "Cohete", "Planeta"];  // los que se pueden usar en lugar de una foto de usuario
export const TIPOS = ["Prueba", "Trabajo", "Expo", "Evento"];
const CAMBIOS = {"’": "'", "‘": "'", "“": '"', "”": '"', "−": "-", "—": "–", "…": "...", "µ": "μ", "∑": "Σ", "∆": "Δ", "º": "°", "\u00a0": " "};

export const plano = s => String(s ?? "").normalize("NFD").replace(/[^a-z]/gi, "").toLowerCase();
export function limpiarTexto(s) { return String(s ?? "").normalize("NFC").replace(/[’‘“”−—…µ∑∆º\u00a0]/g, c => CAMBIOS[c]).split(/\s+/).filter(Boolean).join(" "); }
// Una nota conserva sus renglones y sus espacios
export const limpiarNota = s => String(s ?? "").normalize("NFC").replace(/\r\n?/g, "\n").replace(/\t/g, " ").replace(/[’‘“”−—…µ∑∆º\u00a0]/g, c => CAMBIOS[c]).replace(/\s+$/, "");
export function fechaValida(s) {
  if (!/^\d{4}-\d\d-\d\d$/.test(s ?? "")) return false;
  const d = new Date(s + "T00:00:00Z"); return !isNaN(d) && d.toISOString().slice(0, 10) === s && s >= "1997-01-01" && s <= "2099-12-31";
}
export const horaValida = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s ?? "");

// Los ajustes de Brisa que también se cambian desde el editor
// Lo que se mueve en el escritorio, en el orden que conoce el programa
export const EFECTOS = ["Ninguno", "Aero: Aurora", "Aero: Pradera", "Aero: Gotas", "Metro: Caligrafía", "Metro: Mata", "Metro: Cintas", "Sigilo: Cromo líquido", "Sigilo: Espinas", "Sigilo: Esquinas"];
export const DE_FABRICA = {cursor: false, inicio: true, efecto: 1, animaciones: true, directo: true, despierta: false, sonidos: false, clave: 0, apagados: 0};  // apagados: un bit por cada módulo que no se usa (modulos.js)
// Los ajustes que trae un respaldo, o null si no trae
export const ordenarSistema = v => v && typeof v === "object" ? Object.fromEntries(Object.entries(DE_FABRICA).map(([k, d]) => [k, typeof v[k] !== typeof d || typeof d === "number" && !(Number.isInteger(v[k]) && v[k] >= 0 && v[k] < (k === "efecto" ? EFECTOS.length : k === "apagados" ? 256 : 65536)) ? d : v[k]])) : null;

// El escritorio: los accesos directos y los widgets que hay, y dónde va cada uno. En el orden en que los conoce el programa
export const ACCESOS = [["apps", "Apps"], ["hoy", "Hoy"], ["horario", "Horario"], ["notas", "Notas"], ["tareas", "Tareas"], ["ajustes", "Ajustes"], ["pendientes", "Pendientes"], ["archivos", "Archivos"], ["calculadora", "Cálculos"]].map(([id, nombre]) => ({id, nombre, w: 60, h: 80}));
export const WIDGETS = [{id: "reloj", nombre: "Reloj y fecha", w: 108, h: 88}, {id: "clase", nombre: "Próxima clase", w: 108, h: 44}, {id: "pendiente", nombre: "Próximo pendiente", w: 108, h: 44},
  {id: "pomodoro", nombre: "Pomodoro", w: 108, h: 44, modulo: "pomodoro"}, {id: "pecera", nombre: "Pecera", w: 108, h: 88}, {id: "porhacer", nombre: "Tareas por hacer", w: 108, h: 44}, {id: "luna", nombre: "Luna de hoy", w: 108, h: 88}, {id: "mes", nombre: "Este mes", w: 108, h: 88},
  // Los de adorno: el programa no los cuenta entre los lugares, así que las flechas no se detienen en ellos
  ...[["foto", "Portarretratos", 108, 88], ["frase", "Frase", 108, 44], ["planta", "Planta", 76, 88], ["lava", "Lámpara de lava", 52, 88], ["disco", "CD", 72, 72], ["vinil", "Vinil", 72, 72]].map(([id, nombre, w, h]) => ({id, nombre, w, h, adorno: true}))];  // en el orden en que el programa los conoce
export const DISENO = {accesos: [["apps", 8, 13], ["hoy", 70, 13], ["horario", 132, 13], ["notas", 8, 95], ["tareas", 70, 95], ["ajustes", 132, 95]].map(([id, x, y]) => ({id, x, y})), widgets: [["reloj", 204, 8], ["clase", 204, 102], ["pendiente", 204, 152]].map(([id, x, y]) => ({id, x, y}))};
export const TOPE_ACCESOS = 6, ANCHO_ESCRITORIO = 320, ALTO_ESCRITORIO = 205;
const medida = id => ACCESOS.find(a => a.id === id) ?? WIDGETS.find(a => a.id === id);
// Si ahí cabe, sin tapar a los demás ni a la barra
export function cabeEn({id, x, y}, otros) {
  const {w, h} = medida(id); if (![x, y].every(Number.isInteger) || x < 0 || y < 0 || x + w > ANCHO_ESCRITORIO || y + h > ALTO_ESCRITORIO) return false;
  return otros.every(o => { const m = medida(o.id); return o.id !== id && (x + w <= o.x || o.x + m.w <= x || y + h <= o.y || o.y + m.h <= y); });
}
// El lugar libre más cerca de donde se soltó; null si ya no hay
export function lugarLibre({id, x, y}, otros) {
  const {w, h} = medida(id); let mejor = null, menos = Infinity;
  for (let b = 0; b <= ALTO_ESCRITORIO - h; b++) for (let a = 0; a <= ANCHO_ESCRITORIO - w; a++) { const d = (a - x) ** 2 + (b - y) ** 2; if (d < menos && cabeEn({id, x: a, y: b}, otros)) { menos = d; mejor = {id, x: a, y: b}; } }
  return mejor;
}
// Cuántas cosas se pueden elegir con las flechas: los adornos no cuentan, y siempre tiene que haber una
export const seUsan = d => d.accesos.length + d.widgets.filter(w => !medida(w.id).adorno).length;
// El que trae un respaldo. Lo que no sirve se quita; si no queda nada, o no trae, el de fábrica
export function ordenarDiseno(v) {
  const sale = {accesos: [], widgets: []}, todos = []; if (!v || typeof v !== "object") return structuredClone(DISENO);
  for (const [k, lista, tope] of [["accesos", ACCESOS, TOPE_ACCESOS], ["widgets", WIDGETS, WIDGETS.length]]) for (const a of Array.isArray(v[k]) ? v[k] : []) {
    if (!a || !lista.some(l => l.id === a.id) || sale[k].length >= tope) continue;
    const b = cabeEn(a, todos) ? {id: a.id, x: a.x, y: a.y} : medida(a.id).adorno && !todos.some(t => t.id === a.id) && [a.x, a.y].every(Number.isInteger) ? lugarLibre(a, todos) : null; if (!b) continue;  // un adorno se recorre al hueco más cercano
    sale[k].push(b); todos.push(b);
  }
  return seUsan(sale) ? sale : structuredClone(DISENO);
}

export const vacio = () => ({formato: 2, ejemplo: false, nombre: "", horario: [], tareas: [], pendientes: [], notas: [], fondo: "Paisaje", borradas: [], fotos: [], paisaje: "", recuerdo: null, sistema: null, diseno: structuredClone(DISENO), colores: {...COLORES}, retrato: "", frase: "", letras: "", dibujo: 1, perfil: "", enviado: null, foto: ""});

const IMAGEN = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/;
// Acepta un respaldo de esta app o de versiones anteriores: los exámenes pasan a pendientes y las fórmulas de cada materia, a una nota
export function leerDocumento(j) {
  if (!j || typeof j !== "object" || Array.isArray(j) || !["horario", "tareas", "pendientes", "notas", "examenes", "formulas"].some(k => k in j)) throw Error("Ese archivo no es un respaldo de Brisa.");
  const d = vacio(), lista = v => Array.isArray(v) ? v.filter(x => x && typeof x === "object") : [], t = v => typeof v === "string" ? v : "";
  d.ejemplo = j.ejemplo === true; d.nombre = t(j.nombre);
  d.horario = lista(j.horario).map(c => ({dia: DIAS.includes(plano(c.dia)) ? plano(c.dia) : "lunes", inicio: t(c.inicio), fin: t(c.fin), materia: t(c.materia), salon: t(c.salon)}));
  d.tareas = lista(j.tareas).map(c => ({texto: t(c.texto), fecha: t(c.fecha), hecha: c.hecha === true}));
  d.pendientes = [...lista(j.pendientes).map(c => ({tipo: t(c.tipo), detalle: t(c.detalle), fecha: t(c.fecha)})), ...lista(j.examenes).map(c => ({tipo: "Prueba", detalle: t(c.materia), fecha: t(c.fecha)}))];
  // casilla y copia: en cuál de las 20 está en la calculadora y cómo estaba la última vez que se igualaron
  d.notas = lista(j.notas).map(n => ({texto: t(n.texto), ...(/^[A-T]$/.test(n.casilla ?? "") ? {casilla: n.casilla, copia: t(n.copia)} : {})}));
  d.borradas = lista(j.borradas).filter(n => /^[A-T]$/.test(n.casilla ?? "")).map(n => ({casilla: n.casilla, copia: t(n.copia)}));
  const f = Array.isArray(j.formulas) ? lista(j.formulas).map(g => [g.materia, g.lineas]) : Object.entries(j.formulas ?? {});
  for (const [materia, lineas] of f) d.notas.push({texto: [t(materia), ...(Array.isArray(lineas) ? lineas.map(t) : [])].join("\n")});
  d.fotos = lista(j.fotos).filter(x => IMAGEN.test(x.imagen ?? "")).slice(0, TOPES.fotos).map(x => ({nombre: t(x.nombre) || "Mi foto", imagen: x.imagen}));
  if (["Paisaje", "Noche", ...d.fotos.map(x => x.nombre)].includes(j.fondo)) d.fondo = j.fondo;
  if (j.paisaje === "dibujo" || IMAGEN.test(j.paisaje ?? "")) d.paisaje = j.paisaje;
  if (Array.isArray(j.recuerdo) && j.recuerdo.every(n => Number.isInteger(n) && n >= 0 && n < 256)) d.recuerdo = j.recuerdo;
  d.sistema = ordenarSistema(j.sistema); d.diseno = ordenarDiseno(j.diseno); d.colores = ordenarColores(j.colores); d.retrato = typeof j.retrato === "string" && IMAGEN.test(j.retrato) ? j.retrato : ""; d.frase = typeof j.frase === "string" ? j.frase.slice(0, 60) : ""; d.dibujo = Number.isInteger(j.dibujo) && j.dibujo >= 0 && j.dibujo < EFECTOS.length ? j.dibujo : d.sistema?.efecto ?? 1;  // dibujo: el efecto que se envía; sistema.efecto es 0 si está apagado
  if (["claro", "oscuro"].includes(j.letras)) d.letras = j.letras;  // letras: vacío es lo que mejor se lea en ese fondo
  // La foto de usuario: una imagen, el nombre de un dibujo, o nada si no se ha elegido
  if (DIBUJOS.includes(j.perfil) || IMAGEN.test(j.perfil ?? "")) d.perfil = j.perfil;
  d.foto = t(j.foto);  // la última que se usó de fondo: es la que lleva la calculadora
  // Lo último que se envió a la calculadora: sirve para saber qué tareas se marcaron allá
  const e = j.enviado; if (e && Number.isInteger(e.id) && Array.isArray(e.tareas) && e.tareas.every(x => Array.isArray(x) && x.length === 3)) d.enviado = {id: e.id, tareas: e.tareas.map(([a, b, c]) => [t(a), t(b), c === true]), clave: t(e.clave), anterior: e.anterior === true, cuando: Number(e.cuando) || 0, sistema: ordenarSistema(e.sistema), perfil: Number.isInteger(e.perfil) ? e.perfil : 0};
  return d;
}

export function revisar(d, arte) {
  const errores = [], anchos = arte.fuentes[1].anchos, falla = (seccion, i, campo, texto, linea) => { errores.push({seccion, i, campo, texto, linea}); return null; };
  // cabe: puntos disponibles en la pantalla, con la letra en negrita
  const texto = (valor, cabe, donde, falta, largo = "No cabe en la pantalla. Acórtalo un poco.") => {
    const s = limpiarTexto(valor); if (!s) return falta ? falla(...donde, falta) : "";
    let ancho = 0; for (const c of s) { const k = arte.letras.indexOf(c); if (k < 0) return falla(...donde, `Brisa no puede mostrar «${c}».`); ancho += anchos[k]; }
    return ancho > cabe ? falla(...donde, largo) : s;
  };
  const out = {nombre: texto(d.nombre, 160, ["general", 0, "nombre"]) ?? "", horario: [], tareas: [], pendientes: [], notas: []};
  const porDia = {};
  d.horario.forEach((c, i) => {
    const en = campo => ["horario", i, campo], materia = texto(c.materia, 118, en("materia"), "Falta la materia."), salon = texto(c.salon, 68, en("salon"));
    const a = horaValida(c.inicio) || falla(...en("inicio"), "Falta la hora de inicio."), b = horaValida(c.fin) || falla(...en("fin"), "Falta la hora de fin.");
    const orden = !a || !b || c.fin > c.inicio || falla(...en("fin"), "Debe terminar después de empezar.");
    if (materia === null || salon === null || !a || !b || !orden) return;
    if ((porDia[c.dia] = (porDia[c.dia] ?? 0) + 1) > TOPES.clasesPorDia) return falla(...en("dia"), `Caben ${TOPES.clasesPorDia} clases por día.`);
    out.horario.push({i, dia: c.dia, inicio: c.inicio, fin: c.fin, materia, salon});
  });
  for (const [clave, campo, falta] of [["tareas", "texto", "Falta el texto de la tarea."], ["pendientes", "detalle", ""]]) d[clave].forEach((t, i) => {
    const tipo = clave === "tareas" ? "" : texto(t.tipo, 62, [clave, i, "tipo"], "Falta el tipo.", "Ese tipo no cabe en el escritorio. Usa uno más corto, como Expo.");
    const s = texto(t[campo], clave === "tareas" ? 220 : 280, [clave, i, campo], falta), f = fechaValida(t.fecha) || falla(clave, i, "fecha", t.fecha ? "Esa fecha no parece correcta." : "Falta la fecha.");
    if (s === null || tipo === null || !f) return;
    if (out[clave].length >= TOPES[clave]) return falla(clave, i, campo, `Caben ${TOPES[clave]}.`);
    out[clave].push({i, [campo]: s, fecha: t.fecha, ...(clave === "tareas" ? {hecha: !!t.hecha} : {tipo})});
  });
  d.notas.forEach((n, i) => {
    const s = limpiarNota(n.texto), mala = [...s].find(c => c !== "\n" && !arte.letras.includes(c));
    if (!s.trim()) return falla("notas", i, "texto", "Esta nota está vacía.");
    if (mala) return falla("notas", i, "texto", `Brisa no puede mostrar «${mala}».`);
    if ([...s].length > TOPES.nota) return falla("notas", i, "texto", `Caben ${TOPES.nota} letras y tiene ${[...s].length}.`);
    if (out.notas.length >= TOPES.notas) return falla("notas", i, "texto", `Caben ${TOPES.notas} notas.`);
    out.notas.push({i, texto: s, casilla: n.casilla ?? "", copia: n.copia ?? ""});
  });
  const antes = f => (a, b) => { const x = f(a), y = f(b); return x < y ? -1 : x > y ? 1 : a.i - b.i; };
  out.horario.sort(antes(c => DIAS.indexOf(c.dia) + c.inicio + c.fin)); out.tareas.sort(antes(t => t.fecha)); out.pendientes.sort(antes(t => t.fecha));
  return {limpio: out, errores};
}
