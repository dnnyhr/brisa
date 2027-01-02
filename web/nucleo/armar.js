// Junta programa, letras, fondos y datos en las páginas de memoria que ejecuta la calculadora.
import {ensamblar} from "./ensamblador.js";
import {TABLAS_SONIDO} from "./sonido.js";
import {DIAS, DIAS_LARGOS, EFECTOS, TOPES} from "./datos.js";
const PASOSEF = 72;  // los efectos que crecen: pasos de cada uno
export {DE_FABRICA, EFECTOS, ordenarSistema} from "./datos.js";

const PAGINA = 16384, PARTES = 5, LETRAS = 5, PASOS = 6, MENU = 7, DATOS = 8, BOLA = 9, FONDOS = 10;  // de la 0 a la 4 es el programa; en la Flash van hacia abajo desde BASE
const BASE = 0xDA;  // solo para el emulador: en la calculadora la decide el sistema al instalar
// Lo más arriba posible de la RAM libre, para estorbar solo si queda muy poca: datos (hasta NOTA), la nota que se escribe, una fila de la foto, su paleta, variables, lo guardado,
// la ficha de la foto, la de las notas, los renglones a la vista, mas variables, las zonas donde se hace clic y lo que tapa el cursor
const NOTA = 0xE8C0, FILAB = 0xECC0, PALF = 0xEE00, RAM = 0xF000, GUARDADO = 0xF240, FTAB = 0xF260, FNOM = 0xF2A4, NTAB = 0xF2C0, NLIS = 0xF300, RENG = 0xF318, RENA = 0xF32A, OTRAS = 0xF33C, ZONAS = 0xF440, TAPADO = 0xF4D0, FIN = 0xF5FC, FOTO = 0x80;
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
// Las del Pomodoro, el salvapantallas y el sonido. Las once primeras se guardan en la AppVar BrisaPom
const VARS2 = "pmag siem soni pmt pmd fase pfin pfinh prest pnum pmday pagp son solo desp volver enpom regreso sgp psel bolx boly bonda nivel dig dig1 dig2 dcor lx bsrc dgl colf colo svx svy spag sfpag sfa sfin kini fij curs inic clave clavN encal pvis px py pofu pace pcod prow pcol lcdk lcdr todas enini nzon zhov zant pie carp unclic pcel psub alca anc kx ky kh kn smag s2 s3 s4 s5 s6 s7 s8 efsuc efcual efest efpas efcon efvue efesp efacu efrep efstp efsit efcol efnib efdes efhay efpag efpt efy efgr efmod efq efgua efvel efotr g2 g3 g4 g5 g6 g7 g8 g9 sa slo shi sdel spag sfe mfi mfe mpp".split(" "), LARGO_POM = 22;
const VARS = ("sel fpag pal miant rx ry rw rh cy cn tx ty lim est _1 _2 _3 dibus gp bg bp hd it fy e1 e2 e3 dia ds hr mi ahora dm ms pj pp pn tn tp eh ep ed gro dx dy ax ay " +
  "ln tope lfn lch mn viva tec ritmo cuadro sg sgv mcol borra mpag mptr base vel quieto dhay dmar hayf fid fnid idfo ntem nfil tpag fch fof fcn fde dfps dpag ddir ddes dlar idtar idfon pnom pdia ptar pexa app enapp sig salta rapido condel napp axx ayy aik qx qw qy qh gtab bat an cald cdi cmes ccol nmod ncas nn nlp nlen nfin ncur ntop notop nmay ncam ncon nren nrl nde nha nfi nx np ndel tecn nrep nsue ra rb rs re gent gres psp fres falta fpf buf").split(" ");
const GTOTAL = 10 + TOPES.tareas, DIA0 = Date.UTC(1997, 0, 1), minutos = h => +h.slice(0, 2) * 60 + +h.slice(3), corto = f => `${+f.slice(8)} ${MESES[+f.slice(5, 7) - 1].slice(0, 3)}`;
const c565 = s => { const n = parseInt(s.slice(1).replace(/^(.)(.)(.)$/, "$1$1$2$2$3$3"), 16); return Math.round((n >> 16) * 31 / 255) << 11 | Math.round((n >> 8 & 255) * 63 / 255) << 5 | Math.round((n & 255) * 31 / 255); };
// Huella de 16 bits, nunca cero: dice si lo que recuerda la calculadora sigue siendo de estos datos
const huella = v => { let h = 0x811C9DC5; for (const c of JSON.stringify(v)) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0; return (h ^ h >>> 16) & 65535 | 1; };

const codificador = arte => s => [...s].map(c => { const k = arte.letras.indexOf(c); if (k < 0) throw Error(`Brisa no puede mostrar «${c}».`); return k; });

// Los datos de la persona, listos para que Brisa los copie a la RAM: es el contenido de la AppVar BrisaDat.
//   marca "BD", formato, dirección, largo · huella de las tareas, huella del fondo · nombre, días, tareas, pendientes
export const ENVIADO = "BrisaDat", RECUERDO = "BrisaAju", FORMATO = 2;
// Cómo quiere cada quien su Brisa: va en su propia AppVar, que escriben los dos lados.
//   marca "BS", formato, un byte por opción en el orden de OPCIONES, huella de la clave (0: sin clave) y cuatro libres
export const SISTEMA = "BrisaSis", LARGO_SISTEMA = 16, OPCIONES = ["cursor", "inicio", "efecto", "animaciones", "directo", "despierta", "sonidos"];
// La clave no se guarda: solo esta huella de 16 bits, la misma que calcula la calculadora
export const huellaClave = s => s ? [...s].reduce((h, c) => h * 33 + +c & 65535 || 1, 0x1505) : 0;
export const empacarSistema = v => Uint8Array.from([0x42, 0x53, 1, ...OPCIONES.map(k => +v[k]), v.clave & 255, v.clave >> 8, 0, 0, 0, 0]);
export function leerSistema(b) {
  if (!b || b.length !== LARGO_SISTEMA || b[0] !== 0x42 || b[1] !== 0x53 || b[2] !== 1) return null;
  const v = Object.fromEntries(OPCIONES.map((k, i) => [k, k === "efecto" ? Math.min(EFECTOS.length - 1, b[3 + i]) : !!b[3 + i]])); return {...v, clave: b[10] | b[11] << 8};
}
export const VERSION = "1.8.0";
// Las medidas de la Calculadora: cada una, cuánto mide en la primera, y lo que se le suma antes si no empieza en cero
const MEDIDAS = [
  ["Longitud", [["metros", 1], ["centímetros", .01], ["kilómetros", 1000], ["pulgadas", .0254], ["pies", .3048], ["millas", 1609.344]]],
  ["Masa", [["kilogramos", 1], ["gramos", .001], ["toneladas", 1000], ["libras", .45359237], ["onzas", .028349523125]]],
  ["Temperatura", [["°C", 1, 273.15], ["°F", "0.55555555555556", 459.67], ["kelvin", 1]]],
  ["Volumen", [["litros", 1], ["mililitros", .001], ["metros cúbicos", 1000], ["galones", 3.785411784], ["tazas", .2365882365], ["onzas líquidas", .0295735295625]]],
  ["Área", [["metros²", 1], ["kilómetros²", 1e6], ["hectáreas", 1e4], ["pies²", .09290304], ["acres", 4046.8564224]]],
  ["Velocidad", [["m/s", 1], ["km/h", "0.27777777777778"], ["millas/h", .44704], ["nudos", "0.51444444444444"]]],
  ["Tiempo", [["segundos", 1], ["minutos", 60], ["horas", 3600], ["días", 86400], ["semanas", 604800]]],
  ["Datos", [["bytes", 1], ["KB", 1024], ["MB", 1048576], ["GB", 1073741824], ["TB", 1099511627776]]],
];
const flotante = v => { const [m, e] = (+v).toExponential(13).split("e"), c = m.replace(/[-.]/g, ""); return [v < 0 ? 128 : 0, +v ? 128 + +e : 128, ...c.match(/../g).map(x => parseInt(x, 16))]; };
// El cursor: X es la orilla, o el relleno
const FLECHA = ["X", "XX", "XoX", "XooX", "XoooX", "XooooX", "XoooooX", "XooooooX", "XoooooooX", "XooooooooX", "XoooooXXXXX", "XooXooX", "XoX XooX", "XX  XooX", "X    XooX", "     XooX", "      XX"];
// La marca de lo que recuerda la calculadora
export const MARCA_RECUERDO = 0x4233, LARGO_RECUERDO = GTOTAL, PRIMERA_MARCA = 10;
// RAM libre antes de enviar: los datos guardados, su copia al abrir Brisa, lo que usa el programa y un margen para lo que recuerda
// Una huella de lo que se envía, para saber si algo cambió desde entonces
export const claveDe = (bloque, foto) => `${bloque.length}-${huella([...bloque])}-${huella([...bloque].reverse())}${foto ? "-" + foto.id : ""}`;
export const ramNecesaria = largo => 2 * largo + (0xFB84 - NOTA) + 128;
export function empacar(limpio, {arte, fondo = "Paisaje"}) {
  const codigos = codificador(arte), idTareas = huella(limpio.tareas.map(t => [t.texto, t.fecha, t.hecha]));
  const hacer = base => {
    const o = new Array(20).fill(0), vistos = new Map(), w = n => [n & 255, n >> 8 & 255], pon = bytes => { const a = base + o.length; for (const b of bytes) o.push(b); return a; };
    const texto = s => { if (!vistos.has(s)) vistos.set(s, pon([...codigos(s), 255])); return vistos.get(s); };
    const nombre = texto(limpio.nombre ? ", " + limpio.nombre : "");
    const dias = DIAS.map(dia => { const f = limpio.horario.filter(c => c.dia === dia).map(c => [minutos(c.inicio), minutos(c.fin), texto(c.materia), texto(c.salon), texto(`${c.inicio}–${c.fin}`), texto(c.inicio)].flatMap(w)); return pon([f.length, ...f.flat()]); });
    const tareas = limpio.tareas.map(t => [...w(texto(t.texto)), ...w(texto(corto(t.fecha))), +t.hecha]), pendientes = limpio.pendientes.map(e => [(Date.parse(e.fecha + "T00:00:00Z") - DIA0) / 864e5, texto(e.tipo), texto(e.detalle), texto(corto(e.fecha))].flatMap(w));
    const donde = [nombre, pon(dias.flatMap(w)), pon([tareas.length, ...tareas.flat()]), pon([pendientes.length, ...pendientes.flat()])];
    o.splice(0, 20, 0x42, 0x44, ...[FORMATO, base, o.length, idTareas, huella(fondo), ...donde].flatMap(w)); return o;
  };
  const largo = hacer(0).length; if (largo > NOTA - 0xC000) throw Error("Son demasiados datos para la memoria de la calculadora. Quita algunas tareas o pendientes.");
  return {bloque: Uint8Array.from(hacer(NOTA - largo)), idTareas};  // pegado a lo que usa el programa, para ocupar lo menos posible
}

// La foto de fondo, en 22 AppVars archivadas: 21 trozos de hasta 8 KB y una con la paleta y el nombre, que se envía al final.
//   marca "BI" (cambia cuando cambian los iconos, que van dibujados en la foto, o lo que trae; antes, "BF" a "BH"), número, huella de la foto · puntos, o paleta (512), huella del nombre y nombre
export const FOTO_ENVIADA = "BrisaF";
export function empacarFoto({nombre, paleta, paginas: nueve, limpio}, arte) {
  const paginas = [...nueve, limpio.subarray(0, 16000), limpio.subarray(16000)];  // las dos últimas, el fondo sin nada encima, para la pantalla de inicio
  const id = huella([paleta, ...paginas.map(p => [...p])]), w = n => [n & 255, n >> 8 & 255], codigos = codificador(arte)(nombre).slice(0, 20);
  const partes = [...paginas.flatMap(p => [p.subarray(0, 8192), p.subarray(8192)]).filter(p => p.length), [...paleta.map(v => v >> 8), ...paleta.map(v => v & 255), ...w(huella(nombre)), ...codigos, 255]];
  return {id, trozos: partes.map((p, k) => ({nombre: FOTO_ENVIADA + String.fromCharCode(65 + k), datos: Uint8Array.from([0x42, 0x49, k, ...w(id), ...p])}))};
}

// La foto de usuario, de 60 por 60 puntos: una AppVar archivada. Marca "BU", formato 1, colores (512) y puntos
export const PERFIL = "BrisaUsu";
export const empacarPerfil = hoja => { const datos = Uint8Array.from([0x42, 0x55, 1, ...hoja]); return {datos, id: huella([...datos])}; };

// Las notas: cada una es una AppVar archivada, de BrisaNA a BrisaNT, y se escriben aquí o en la calculadora.
//   marca "BN", formato 1, letras (FEh = otro renglón) y FFh
export const NOTA_ENVIADA = "BrisaN", CASILLAS = [..."ABCDEFGHIJKLMNOPQRST"].slice(0, TOPES.notas);
export const empacarNota = (texto, arte) => Uint8Array.from([0x42, 0x4E, 1, ...texto.split("\n").map(codificador(arte)).reduce((a, r, i) => i ? [...a, 254, ...r] : r, []), 255]);
export function leerNota(datos, arte) {
  if (datos.length < 4 || datos[0] !== 0x42 || datos[1] !== 0x4E || datos[2] !== 1) return null;
  const fin = datos.indexOf(255, 3); return fin < 0 ? null : [...datos.subarray(3, fin)].map(c => c === 254 ? "\n" : arte.letras[c] ?? "?").join("");
}
// El teclado al escribir, en el orden de la calculadora: ocho teclas por grupo; un punto alto marca las que no escriben
const TECLADO = ["········" + "·\"wrmh··" + "?θvqlg-·" + ".zupkfc:" + " ytojeb," + "·xsnida·", "········" + "·\"WRMH··" + "?ΘVQLG-·" + ".ZUPKFC:" + " YTOJEB," + "·XSNIDA·", "········" + "·+-×÷^··" + "-369)π%·" + ".258(°>:" + "0147,∫<x" + "·→ΔΣ²√=·"];
const VARIANTES = ["aáα@", "eé", "ií", "oóº", "uúü", "nñ", "AÁ", "EÉ", "IÍ", "OÓ", "UÚÜ", "NÑ", "bβ", "lλ", "mμ", "wω", "sσ", "d∂", "?¿!¡", ".;·", ",'", "-_~", "+±", "×*", "÷/", "=≠≈", "<≤", ">≥", "²³", "([{", ")]}", "→∞", "\"#&", "%$", ":|\\"];

// La pantalla al encender: registro y valor, en orden; null es una pausa. Son los que usa KnightOS (MIT), y coinciden con los que se leyeron en una calculadora real
const ENCENDER = [[6, 0], [0x11, 7], [0x12, 0x8C], [0x13, 0x1800], [0x29, 0x30], null, [0x10, 0x190], [0x11, 0x227], [6, 1], null, null, [1, 0], [2, 0x200], [3, 0x1038], [8, 0x202], [9, 0], [0xA, 0], [0xC, 0], [0xD, 0],
  [0x60, 0x2700], [0x61, 1], [0x6A, 0], [0x90, 0x10], [0x92, 0x600], [0x95, 0x200], [0x97, 0xC00], [0x30, 0], [0x31, 0x305], [0x32, 2], [0x35, 0x301], [0x36, 4], [0x37, 0x507], [0x38, 0x204], [0x39, 0x707], [0x3C, 0x103], [0x3D, 4], [0x2B, 0xB],
  [0x10, 0x1190], [7, 1], null, null, [7, 0x23], null, null, [7, 0x133]].flatMap(x => x ? [x[0], x[1] >> 8, x[1] & 255] : [255]).concat(254);

// Cómo se escribe una letra en la calculadora: tecla del emulador, capa (0 abc, 1 ABC, 2 123) y cuántas veces 2ND. Si está en varias capas, prefiere la puesta
export function comoEscribir(letra, puesta = 0) {
  const grupo = VARIANTES.find(v => v.includes(letra)), buscar = l => { for (const capa of [puesta, 0, 1, 2]) { const k = TECLADO[capa].indexOf(l); if (k >= 0 && l !== "·") return {capa, tecla: k >> 3 << 4 | k & 7}; } return null; };
  const directa = buscar(letra); if (directa) return {...directa, vueltas: 0};
  const letras = [...grupo ?? ""]; for (let i = 0; i < letras.length; i++) { const b = buscar(letras[i]); if (b) return {...b, vueltas: (letras.indexOf(letra) - i + letras.length) % letras.length}; }
  return null;
}

// Pone cada dibujo suelto en el hueco más justo, del más grande al más chico, y agrega páginas solo si ya no hay. En la última cabe todavía la firma
function acomoda(paginas, sueltos, indice) {
  const usado = Object.values(paginas).map(p => p.length), partes = usado.map(() => []), tope = PAGINA - 80, fijas = usado.length;
  for (const s of sueltos.toSorted((a, b) => b.datos.length - a.datos.length)) {
    const n = s.datos.length; let en = -1; usado.forEach((u, i) => { if (u + n <= (i < fijas ? PAGINA : tope) && (en < 0 || u > usado[en])) en = i; });
    if (en < 0) { en = usado.length; usado.push(0); partes.push([]); }
    indice.set([en, usado[en] & 255, 0x80 + (usado[en] >> 8), s.ancho], s.ficha); partes[en].push(s.datos); usado[en] += n;
  }
  partes.forEach((l, i) => { if (!l.length) return; const p = new Uint8Array(usado[i]), antes = paginas[i] ?? []; p.set(antes); let d = antes.length; for (const x of l) { p.set(x, d); d += x.length; } paginas[i] = p; });
}

// Los sonidos no vienen con Brisa: quien la arma puede dar los suyos, ya comprimidos (sonido.js). Cada uno empieza y termina en un múltiplo de 256
export const SONIDOS = ["clic", "abrir", "cerrar", "aviso", "borrar", "apagar", "inicio"];
export function armar(limpio, {programa, arte, fondo = "Paisaje", sonidos = null}) {
  // El programa va en cinco páginas que empiezan con la misma parte común: 0, el escritorio; 1, las aplicaciones; 2, Horario, Pomodoro, salvapantallas y sonido; 3, cursor, Ajustes y pantalla de inicio; 4, Calculadora. Cada texto o tabla va en la parte que lo usa
  const temas = arte.temas, secciones_ = ["comun", ...Array(PARTES).keys()], textos = Object.fromEntries(secciones_.map(p => [p, new Map()])), cola = Object.fromEntries(secciones_.map(p => [p, []])); let parte = "comun";
  const codigos = codificador(arte);
  const texto = s => { const t = textos[parte]; if (!t.has(s)) { codigos(s); t.set(s, `T${parte}_${t.size}`); } return t.get(s); };
  const palabras = (donde, nombre, lista) => { parte = donde; cola[parte].push(`${nombre}:\n        dw ${lista.map(texto).join(",")}`); };

  // Órdenes propias del programa: @t escribe, @p prepara estilo y lugar, @s texto en hl, @c rectángulo
  const expandir = linea => {
    const cambio = /^\s+seccion (\w+)/.exec(linea); if (cambio) { parte = cambio[1]; return linea; }
    const m = /^(\w+:)?\s*@(\w)\s+(.*)$/.exec(linea.split(";")[0].trimEnd()); if (!m) return linea;
    const [, etiqueta, clase, resto] = m; let out;
    if (clase === "s") out = ["ld hl," + texto(resto.slice(1, -1))];
    else if (clase === "t" || clase === "p") {
      const [, estilo, x, y, , frase] = /^(\S+) (\S+) (\S+)( "(.*)")?$/.exec(resto);
      out = ["ld hl,E_" + estilo, "call estilo", "ld de," + x, "ld a," + y, "call en", ...(clase === "t" ? ["ld hl," + texto(frase), "call texto"] : [])];
    } else {
      const [x, y, w, h, color] = resto.split(/\s+/), nombre = `R${parte}_${cola[parte].length}`;
      cola[parte].push(`${nombre}: db 1`, `        dw ${x}\n        db ${y},${h}\n        dw ${w},${c565(color)}`); out = ["ld hl," + nombre, "call cajas"];
    }
    return [...(etiqueta ? [etiqueta] : []), ...out.map(o => "        " + o)].join("\n");
  };
  const lineas = programa.split("\n").map(expandir);

  const mes3 = MESES.map(m => m.slice(0, 3)), dia3 = DIAS_LARGOS.map(d => d.slice(0, 3));
  palabras(1, "DIALARGO", DIAS_LARGOS); palabras("comun", "DIACORTO", dia3.map(d => d[0].toUpperCase() + d.slice(1))); palabras(0, "DIAMIN", dia3); palabras("comun", "MESLARGO", MESES); palabras("comun", "MESCORTO", mes3);
  // Del dibujo, solo el escritorio usa las manecillas, los lugares de los iconos y el menú
  const [, generales, manecillas, marcos, sitios] = /^([^]*?)(^UNIDAD:[^]*?)(^TIRAS:[^]*?)(^SITIOS:[^]*)$/m.exec(arte.tablas[0]);
  cola.comun.push(generales, marcos); cola[0].push(manecillas, sitios, arte.tablas[1]); palabras(0, "OPCIONES", arte.opciones);

  if (arte.fuentes.some(f => f.pagina.some((v, i) => v !== arte.fuentes[0].pagina[i]))) throw Error("Brisa solo lleva una clase de letra.");
  const paginas = {[LETRAS]: arte.fuentes[0].pagina, [PASOS]: arte.pasos, [MENU]: arte.menu, [BOLA]: arte.bola}, filas = [], colores = ["        align 256"];
  const indice = c => arte.letras.indexOf(c), sigue = [...arte.signos].map((_, k) => k);
  for (const v of VARIANTES) { const k = [...v].map(indice).filter(n => n >= 0); k.forEach((n, i) => { sigue[n] = k[(i + 1) % k.length]; }); }
  cola[1].push(`ANCHOS: db ${arte.fuentes[0].anchos.join(",")}`);
  // Tablas que no caben con el programa: van en la página del menú, que se ve desde 8000h
  const tablas = {LETRERO: TECLADO.flatMap(m => [...m].map(c => c === "·" ? 255 : indice(c === "Θ" ? "θ" : c))), VARIANTE: sigue, PANT: ENCENDER}, lugares = {}; let pie = [...arte.menu];
  // Dibujos sueltos, DPF por fondo: seis iconos elegidos, los títulos y las tiras; página, lugar y ancho. Los de la foto van en orden dentro de sus páginas; los de los fondos se acomodan al final, en los huecos
  const {NPAGS, PW, PH, TW, TH, TX, TY} = arte.simbolos, porHoja = 3, sueltos = [], [tx, ty, tw, tth] = arte.tiras[0], NT = arte.nTitulos, DPF = 7 + NT, fichas = temas.length * DPF * 4;
  tablas.DIBUJOS = [...new Array(fichas).fill(0), ...Array.from({length: DPF}, (_, i) => i < 6 ? [NPAGS + Math.floor(i / porHoja), i % porHoja * PW * PH, PW] : i < 6 + NT ? [NPAGS + 3, (i - 6) * TW * TH, TW] : [NPAGS + 2, 0, 0]).flatMap(([p, d, w]) => [FOTO + p, d & 255, 0x80 + (d >> 8), w])]; tablas.JUEGOS = [0, 0, 0, 0]; tablas.FEFEC = new Array(arte.efectos.length * 16).fill(0); tablas.FPOMO = [0, 0, 0, 0]; tablas.HOJAS = new Array(arte.hojas.length * 4).fill(0); tablas.LIMPIO = new Array(temas.length * 8).fill(0);
  for (const [n, t] of Object.entries(tablas)) { lugares[n] = 0x8000 + pie.length; pie = pie.concat(t); } paginas[MENU] = Uint8Array.from(pie);
  palabras(1, "MODOS", ["abc", "ABC", "123"]); palabras(0, "INICIAL", [..."LMMJVSD"]);
  palabras(3, "AJNOM", ["Encender directo en Brisa", "Siempre encendida", "Sonidos"]);
  palabras(3, "EFNOM", [...EFECTOS.map(e => e.split(": ").at(-1)), "Animaciones"]); palabras(3, "AJDICE", ["Encender directo: ON vuelve aquí.", "Salen por el puerto de enlace:"]); palabras(3, "AJDICE2", ["Siempre encendida gasta más pila.", "hace falta conectar una bocina."]);
  palabras(3, "PANELN", ["Pantalla", "Cursor", "Cuenta", "Efectos", "Energía", "Equipo", "Sonidos"]); palabras(3, "CUENTAN", ["Inicio de sesión", "Clave"]);
  cola[3].push("FLECHA: db " + [...FLECHA.flatMap((f, y) => [...f.matchAll(/\S+/g)].flatMap(m => [y, m.index, m[0].length, ...[...m[0]].map(c => +(c === "o"))])), 255].join(","), `VERSION: db ${[...codigos("Brisa " + VERSION), 255].join(",")}`);
  // Colores de la pantalla de inicio: el marco de la foto, el círculo que gira y las letras de la clave
  const mezcla = (a, b, t) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
  cola[3].push("B_MAR:\n        dw " + Array.from({length: 66}, (_, y) => c565(y < 26 ? mezcla("#f4fdff", "#c4e6f2", y / 25) : mezcla("#8fc6dc", "#d2f0f8", (y - 26) / 39))).join(","));
// Los iconos que llegan volando al entrar: dónde empieza cada uno en el fondo, qué puntos tiene cada fila, y su lugar en cada cuadro
  const [IXF, IYF, IWF, IHF] = [8, 8, 46, 61], CUADROS = [[68, 50, 26], [53, 88, 41], [43, 120, 0], [36, 0, 0], [32, 0, 0]], opaco = (x, y) => arte.capas.fondo[(y * 320 + x) * 4 + 3] > 110;
  const orillas = ([a, b]) => Array.from({length: IHF}, (_, r) => { const on = Array.from({length: IWF}, (_, x) => x).filter(x => opaco(a + IXF + x, b + IYF + r)); return on.length ? [on[0], on.at(-1) + 1] : [0, 0]; });
  cola[3].push("FUENTE: db " + arte.sitios.slice(0, 6).flatMap(([x, y]) => [x + IXF, y + IYF]).join(","), "SILUETA: db " + arte.sitios.slice(0, 6).flatMap(s => orillas(s).flat()).join(","));
  cola[3].push("VUELO:", ...CUADROS.map(([k, w, h]) => `        db ${w},${h}\n        dw ` + arte.sitios.slice(0, 6).flatMap(([x, y]) => [Math.round(160 + (x + IXF + IWF / 2 - 160) * k / 32 - IWF / 2), Math.round(105 + (y + IYF + IHF / 2 - 105) * k / 32 - IHF / 2)]).map(v => v & 65535).join(",")));
  for (const [n, fuerte, f, l] of [["CAMPO", 1, "#ffffff", "#0b2f4f"], ["VAC", 0, "#ffffff", "#7d94a6"]]) cola[3].push(`E_${n}: db ${fuerte},0\n        dw ${c565(f)},${c565(mezcla(f, l, .5))},${c565(l)}`);
  // Calculadora: los signos que se escriben, en el orden que conoce el programa, y las medidas. Los números van como los guarda el sistema: signo, exponente y 14 cifras
  palabras(4, "QTOK", [..."0123456789.E+–×÷^()-²", "√(", "sin(", "cos(", "tan(", "asin(", "acos(", "atan(", "ln(", "log(", "π", "e", "Ans", "x", "!"]);
  palabras(4, "QTABS", ["Calcular", "Gráfica", "Convertir"]); palabras(4, "QCUAD", ["1 cuadro = 5", "1 cuadro = 5", ...Array(4).fill("1 cuadro = 1")]);
  parte = 4; MEDIDAS.forEach(([, unidades], i) => cola[4].push(`QU_${i}:`, ...unidades.map(([n, mide, suma = 0]) => `        dw ${texto(n)}\n        db ${[...flotante(suma), ...flotante(mide)].join(",")}`)));
  cola[4].push("QCATS:", ...MEDIDAS.map(([n, u], i) => `        dw ${texto(n)}\n        db ${u.length}\n        dw QU_${i}`));
  for (const [n, fuerte, l] of [["CAM", 1, "#0b2f4f"], ["CAM2", 1, "#1c74b4"], ["CAMG", 0, "#4a6d8c"]]) cola[4].push(`E_${n}: db ${fuerte},0\n        dw ${c565("#ffffff")},${c565(mezcla("#ffffff", l, .5))},${c565(l)}`);
  palabras(2, "ETIQ", ["", "Trabajo", "Descanso"]);
  // El cielo del salvapantallas, un color por fila, y las tablas del sonido
  cola[2].push("CIELOS:\n        dw " + Array.from({length: 240}, (_, y) => { const t = y / 239, [a, b, u] = t < .62 ? [[8, 52, 104], [26, 122, 176], t / .62] : [[26, 122, 176], [120, 214, 206], (t - .62) / .38]; return c565("#" + a.map((v, i) => Math.round(v + (b[i] - v) * u).toString(16).padStart(2, "0")).join("")); }).join(","));
  cola[2].push("        align 256\nTABLAS: db " + [...TABLAS_SONIDO].join(",")); parte = "comun";
  temas.forEach((t, k) => {
    const primera = FONDOS + (NPAGS + 1) * k, guarda = (i, datos, ancho) => sueltos.push({datos, ancho, ficha: lugares.DIBUJOS - 0x8000 + (DPF * k + i) * 4});
    t.paginas.slice(0, NPAGS).forEach((p, i) => { paginas[primera + i] = p; }); const tiras = paginas[primera + NPAGS] = t.paginas[NPAGS + 2]; paginas[MENU].set([primera + NPAGS, 0, 0x80, 0], lugares.DIBUJOS - 0x8000 + (DPF * k + DPF - 1) * 4);
    for (let i = 0; i < 6; i++) { const d = i % porHoja * PW * PH; guarda(i, t.paginas[NPAGS + Math.floor(i / porHoja)].subarray(d, d + PW * PH), PW); }
    // El título va encima de la primera tira: a la derecha, lo que es igual a ella no se guarda
    for (let i = 0; i < NT; i++) {
      const d = t.titulos.subarray(i * TW * TH, (i + 1) * TW * TH), igual = x => { for (let y = 0; y < TH; y++) if (d[y * TW + x] !== tiras[(TY - ty + y) * tw + TX - tx + x]) return false; return true; };
      let w = TW; while (w > 1 && igual(w - 1)) w--; guarda(6 + i, Uint8Array.from({length: w * TH}, (_, n) => d[Math.floor(n / w) * TW + n % w]), w);
    }
    [t.limpio.subarray(0, 16000), t.limpio.subarray(16000)].forEach((datos, i) => sueltos.push({datos, ancho: 0, ficha: lugares.LIMPIO - 0x8000 + k * 8 + i * 4}));
    filas.push(`        db ${primera},PAL_${k}/256\n        dw ${texto(t.nombre)}`);
    colores.push(`PAL_${k}: db ${t.paleta.map(v => v >> 8).join(",")}\n        db ${t.paleta.map(v => v & 255).join(",")}`);
  });
  // Los sonidos van juntos en sus propias páginas, seguidos
  const fichas2 = []; if (sonidos) {
    const todo = SONIDOS.map(n => sonidos[n]), largo = todo.reduce((n, d) => n + d.length, 0), una = Math.max(...Object.keys(paginas).map(Number)) + 1, junto = new Uint8Array(largo); let d = 0;
    for (const x of todo) { if (!x?.length || x.length & 255) throw Error("cada sonido debe medir un múltiplo de 256."); junto.set(x, d); const f = d + x.length; fichas2.push(una + (d >> 14), 0x80 + (d >> 8 & 63), una + (f - 1 >> 14), 0x81 + (f - 1 >> 8 & 63)); d = f; }
    for (let i = 0; i < largo; i += PAGINA) paginas[una + i / PAGINA] = junto.slice(i, i + PAGINA);
  }
  cola[2].push("SONES: db " + (fichas2.length ? fichas2 : [0]).join(","));
  // Los efectos que crecen: cada uno va en uno a cuatro trozos. Aquí, sus colores: los de siempre y los del brillo. El programa les reserva el mismo lugar a todos
  arte.efectos.forEach((e, i) => e.datos.forEach((datos, k) => sueltos.push({datos, ancho: 0, ficha: lugares.FEFEC - 0x8000 + i * 16 + k * 4})));
  // Cada punto que crece es el fondo por lo que se ve de él, más su color por lo que cubre: esto último ya va multiplicado, los bytes altos de los 32 puntos posibles y luego los bajos
  const cubre = (c, n) => { const de = n === 1 ? Math.floor : Math.ceil; return de((c >> 11) * n / 4) << 11 | de((c >> 5 & 63) * n / 4) << 5 | de((c & 31) * n / 4); };
  const mezclas = l => { const t = Array.from({length: 32}, (_, v) => cubre(l[v >> 2] ?? 0, v & 3 || 4)); return [...t.map(c => c >> 8), ...t.map(c => c & 255)]; };
  cola[0].push("        align 128", "EFCOLS:", ...arte.efectos.map(e => `        db ${[...mezclas(e.colores), ...mezclas(e.brillo)].join(",")}`), "EFNIB:", ...arte.efectos.map(e => `        db ${e.usados.join(",")}`));
  sueltos.push({datos: arte.pomo, ancho: 0, ficha: lugares.FPOMO - 0x8000});
  sueltos.push({datos: arte.apps, ancho: 0, ficha: lugares.JUEGOS - 0x8000});
  arte.hojas.forEach((datos, i) => sueltos.push({datos, ancho: 0, ficha: lugares.HOJAS - 0x8000 + i * 4}));
  cola.comun.push("TEMAS:\n" + filas.join("\n")); cola[0].push(`IDFONDOS:\n        dw ${temas.map(t => huella(t.nombre)).join(",")}`);
  for (const p in textos) for (const [s, nombre] of textos[p]) cola[p].push(`${nombre}: db ${[...codigos(s), 255].join(",")}`);
  cola.comun.push(...colores);

  const ram = Object.fromEntries(VARS.map((n, i) => [n, RAM + 2 * i])); VARS2.forEach((n, i) => { ram[n] = OTRAS + 2 * i; }); if (OTRAS + 2 * VARS2.length > ZONAS) throw Error("Las otras variables no caben en su lugar."); ram.gbuf = ram.buf + 64; ram.lbuf = ram.gbuf + 80;
  Object.assign(ram, {gmag: GUARDADO, gtar: GUARDADO + 2, gtem: GUARDADO + 4, tema: GUARDADO + 6, burb: GUARDADO + 7, anim: GUARDADO + 8, auto: GUARDADO + 9, hechas: GUARDADO + PRIMERA_MARCA});
  if (ram.lbuf + 60 > GUARDADO) throw Error("Las variables de Brisa no caben en su lugar.");
  const {bloque, idTareas} = empacar(limpio, {arte, fondo}); paginas[DATOS] = bloque;
  const {codigo, secciones, simbolos} = ensamblar([...lineas, ...Object.entries(cola).flatMap(([p, l]) => ["        seccion " + p, ...l])].join("\n"), 0x4080, {...arte.simbolos, ...ram, ...lugares, RAMI: NOTA, RAMF: FIN, NOTA, NMAX: TOPES.nota, NOTASM: TOPES.notas, NTAB, NLIS, RENG, RENA, FILAB, PALF, FTAB, FNOM, FOTO, GTOTAL, FORMATO, DPF, APAL: 0xE900, ALIS: 0xEB00, NAPPS: 40, PASOSF: PASOSEF, EFCOLA: 5, EFSIG: EFECTOS.findIndex(e => e.startsWith("Sigilo")), EFTOT: EFECTOS.length, LETRAS, BOLAP: BOLA, NPANEL: sonidos ? 7 : 6, NCATS: MEDIDAS.length, C_PUNTO: arte.letras.indexOf("."), C_MENOS: arte.letras.indexOf("-"), C_EXP: arte.letras.indexOf("E"), ZONAS, NZONAS: 24, PBUF: TAPADO, SLARGO: LARGO_SISTEMA, MARCAS: 0x5342, IWF, IHF, NVUELO: CUADROS.length, C_FRANJA: c565("#082a4a"), C_FILO: c565("#8fd0ee"), C_MARO: c565("#1b5a80"), C_MARC: c565("#d5f2fb"), C_SOMBRA: c565("#0a2f4c"), NSON: fichas2.length / 4, CALLADO: sonidos ? 3 : 0, CONSON: +!!sonidos, PLARGO: LARGO_POM, MARCAP: 0x5042, LAB: NOTA, LANCHO: 72, LALTO: 14, RBUF: FIN - 96, DIGY: 28, LABY: 58, ORILLA: c565("#aae1f5") >> 1 & 0x7BEF, S_CLIC: 1, S_ABRE: 2, S_CIERRA: 3, S_NOTI: 4, S_BORRA: 5, S_APAGA: 6, S_INI: 7, ANIMP: PASOS, DATOSP: DATOS, MENUP: MENU, NTEMAS: temas.length, MARCAG: MARCA_RECUERDO, IDLISTA: huella(temas.map(t => t.nombre))});
  // Las demás no llevan encabezado: el sistema solo debe ver una app
  const programas = [secciones.cabeza, ...Array(PARTES - 1).fill(new Uint8Array(128))].map((cabeza, p) => Uint8Array.from([...cabeza, ...codigo, ...secciones[p]])); programas.forEach((p, n) => { paginas[n] = p; });
  if (programas.some(p => p.length > PAGINA)) throw Error("El programa no cabe en sus páginas.");
  acomoda(paginas, sueltos, paginas[MENU]); paginas[0][simbolos.cuantas - 0x4000] = Object.keys(paginas).length;
  if (Object.values(paginas).some(p => p[0] === 255)) throw Error("Una página empieza con FFh y la calculadora la creería vacía.");
  const orden = Object.keys(paginas).map(Number).sort((a, b) => a - b);
  return {paginas: Object.fromEntries(orden.map(n => [BASE - n, paginas[n]])), app: orden.map(n => paginas[n]), prog: BASE, inicio: simbolos.inicio, espera: simbolos.esB, salir: simbolos.fuera, teclaN: simbolos.teclaN, simbolos, texto: simbolos.texto, ram, signos: arte.signos, temas: temas.map(t => t.nombre), opciones: arte.opciones, lugarMenu: arte.lugarMenu,
    tareas: limpio.tareas.length, marcas: limpio.tareas.map(t => +t.hecha).join(""), idTareas, bloque, guardado: [GUARDADO, GTOTAL], recuerdo: RECUERDO, bytes: programas.map(p => p.length), comun: codigo.length, total: Object.values(paginas).reduce((n, p) => n + p.length, 0)};
}
