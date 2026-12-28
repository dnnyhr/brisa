// Junta programa, letras, fondos y datos en las páginas de memoria que ejecuta la calculadora.
import {ensamblar} from "./ensamblador.js";
import {DIAS, DIAS_LARGOS, TOPES} from "./datos.js";

const PAGINA = 16384, LETRAS = 1, PASOS = 3, DATOS = 4, MENU = 5, FONDOS = 6;  // la 0 es el programa; en la Flash van hacia abajo desde BASE
const BASE = 0xDA;  // solo para el emulador: en la calculadora la decide el sistema al instalar
// Lo más arriba posible de la RAM libre, para estorbar solo si queda muy poca: datos (hasta NOTA), la nota que se escribe, una fila de la foto, su paleta, variables, lo guardado,
// la ficha de la foto, la de las notas y los renglones a la vista
const NOTA = 0xE8C0, FILAB = 0xECC0, PALF = 0xEE00, RAM = 0xF000, GUARDADO = 0xF240, FTAB = 0xF260, FNOM = 0xF2A0, NTAB = 0xF2C0, NLIS = 0xF300, RENG = 0xF318, RENA = 0xF32A, FIN = 0xF33C, FOTO = 0x80;
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const VARS = ("sel fpag pal miant rx ry rw rh cy cn tx ty lim est _1 _2 _3 fletra gp bg bp hd it fy e1 e2 e3 dia ds hr mi ahora dm ms pj pp pn tn tp eh ep ed gro dx dy ax ay " +
  "ln tope lfn lch mn viva tec ritmo cuadro sg sgv mcol borra bx by bs bo bn fila mpag mptr by0 by1 by2 by3 base vel quieto dhay dmar hayf fid fnid idfo ntem nfil tpag fch fof fcn fde dfps dpag ddir ddes dlar idtar idfon pnom pdia ptar pexa app enapp sig salta rapido condel bat an cald cdi cmes ccol nmod ncas nn nlp nlen nfin ncur ntop notop nmay ncam ncon nren nrl nde nha nfi nx np ndel tecn nrep nsue ra rb rs re buf").split(" ");
const GTOTAL = 10 + TOPES.tareas, DIA0 = Date.UTC(1997, 0, 1), minutos = h => +h.slice(0, 2) * 60 + +h.slice(3), corto = f => `${+f.slice(8)} ${MESES[+f.slice(5, 7) - 1].slice(0, 3)}`;
const c565 = s => { const n = parseInt(s.slice(1).replace(/^(.)(.)(.)$/, "$1$1$2$2$3$3"), 16); return Math.round((n >> 16) * 31 / 255) << 11 | Math.round((n >> 8 & 255) * 63 / 255) << 5 | Math.round((n & 255) * 31 / 255); };
// Huella de 16 bits, nunca cero: dice si lo que recuerda la calculadora sigue siendo de estos datos
const huella = v => { let h = 0x811C9DC5; for (const c of JSON.stringify(v)) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0; return (h ^ h >>> 16) & 65535 | 1; };

const codificador = arte => s => [...s].map(c => { const k = arte.letras.indexOf(c); if (k < 0) throw Error(`Brisa no puede mostrar «${c}».`); return k; });

// Los datos de la persona, listos para que Brisa los copie a la RAM: es el contenido de la AppVar BrisaDat.
//   marca "BD", formato, dirección, largo · huella de las tareas, huella del fondo · nombre, días, tareas, pendientes
export const ENVIADO = "BrisaDat", RECUERDO = "BrisaAju", FORMATO = 2;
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

// La foto de fondo, en 19 AppVars archivadas: 18 trozos de hasta 8 KB y una con la paleta y el nombre, que se envía al final.
//   marca "BG" (era "BF" con la barra anterior, que va dibujada en la foto), número, huella de la foto · puntos, o paleta (512), huella del nombre y nombre
export const FOTO_ENVIADA = "BrisaF";
export function empacarFoto({nombre, paleta, paginas}, arte) {
  const id = huella([paleta, ...paginas.map(p => [...p])]), w = n => [n & 255, n >> 8 & 255], codigos = codificador(arte)(nombre).slice(0, 20);
  const partes = [...paginas.flatMap(p => [p.subarray(0, 8192), p.subarray(8192)]), [...paleta.map(v => v >> 8), ...paleta.map(v => v & 255), ...w(huella(nombre)), ...codigos, 255]];
  return {id, trozos: partes.map((p, k) => ({nombre: FOTO_ENVIADA + String.fromCharCode(65 + k), datos: Uint8Array.from([0x42, 0x47, k, ...w(id), ...p])}))};
}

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

export function armar(limpio, {programa, arte, fondo = "Paisaje"}) {
  const temas = arte.temas, textos = new Map(), cola = [];
  const codigos = codificador(arte);
  const texto = s => { if (!textos.has(s)) { codigos(s); textos.set(s, "T_" + textos.size); } return textos.get(s); };
  const palabras = (nombre, lista) => cola.push(`${nombre}:\n        dw ${lista.join(",")}`);

  // Órdenes propias del programa: @t escribe, @p prepara estilo y lugar, @s texto en hl, @c rectángulo
  const expandir = linea => {
    const m = /^(\w+:)?\s*@(\w)\s+(.*)$/.exec(linea.split(";")[0].trimEnd()); if (!m) return linea;
    const [, etiqueta, clase, resto] = m; let out;
    if (clase === "s") out = ["ld hl," + texto(resto.slice(1, -1))];
    else if (clase === "t" || clase === "p") {
      const [, estilo, x, y, , frase] = /^(\S+) (\S+) (\S+)( "(.*)")?$/.exec(resto);
      out = ["ld hl,E_" + estilo, "call estilo", "ld de," + x, "ld a," + y, "call en", ...(clase === "t" ? ["ld hl," + texto(frase), "call texto"] : [])];
    } else {
      const [x, y, w, h, color] = resto.split(/\s+/), nombre = "R_" + cola.length;
      cola.push(`${nombre}: db 1`, `        dw ${x}\n        db ${y},${h}\n        dw ${w},${c565(color)}`); out = ["ld hl," + nombre, "call cajas"];
    }
    return [...(etiqueta ? [etiqueta] : []), ...out.map(o => "        " + o)].join("\n");
  };
  const lineas = programa.split("\n").map(expandir);

  for (const [nombre, lista] of [["DIALARGO", DIAS_LARGOS], ["DIACORTO", DIAS_LARGOS.map(d => d[0].toUpperCase() + d.slice(1, 3))], ["DIAMIN", DIAS_LARGOS.map(d => d.slice(0, 3))], ["MESLARGO", MESES], ["MESCORTO", MESES.map(m => m.slice(0, 3))]]) palabras(nombre, lista.map(texto));
  cola.push(arte.tablas[0]); palabras("OPCIONES", arte.opciones.map(texto)); cola.push(arte.tablas[1]);

  const paginas = {[LETRAS]: arte.fuentes[0].pagina, [LETRAS + 1]: arte.fuentes[1].pagina, [PASOS]: arte.pasos, [MENU]: arte.menu}, filas = [], colores = ["        align 256"];
  const indice = c => arte.letras.indexOf(c), sigue = [...arte.signos].map((_, k) => k);
  for (const v of VARIANTES) { const k = [...v].map(indice).filter(n => n >= 0); k.forEach((n, i) => { sigue[n] = k[(i + 1) % k.length]; }); }
  cola.push(`ANCHOS: db ${arte.fuentes[0].anchos.join(",")}`);
  // Tablas que no caben con el programa: van en la página del menú, que se ve desde 8000h
  const tablas = {LETRERO: TECLADO.flatMap(m => [...m].map(c => c === "·" ? 255 : indice(c === "Θ" ? "θ" : c))), VARIANTE: sigue, PANT: ENCENDER}, lugares = {}; let pie = [...arte.menu];
  for (const [n, t] of Object.entries(tablas)) { lugares[n] = 0x8000 + pie.length; pie = pie.concat(t); } paginas[MENU] = Uint8Array.from(pie);
  palabras("MODOS", ["abc", "ABC", "123"].map(texto)); palabras("INICIAL", [..."LMMJVSD"].map(texto));
  temas.forEach((t, k) => {
    const primera = FONDOS + 9 * k; t.paginas.forEach((p, i) => { paginas[primera + i] = p; });
    filas.push(`        db ${primera},PAL_${k}/256\n        dw ${texto(t.nombre)}`);
    colores.push(`PAL_${k}: db ${t.paleta.map(v => v >> 8).join(",")}\n        db ${t.paleta.map(v => v & 255).join(",")}`);
  });
  cola.push("TEMAS:\n" + filas.join("\n")); palabras("IDFONDOS", temas.map(t => huella(t.nombre)));
  for (const [s, nombre] of textos) cola.push(`${nombre}: db ${[...codigos(s), 255].join(",")}`);

  const ram = Object.fromEntries(VARS.map((n, i) => [n, RAM + 2 * i])); ram.gbuf = ram.buf + 64; ram.lbuf = ram.gbuf + 80;
  Object.assign(ram, {gmag: GUARDADO, gtar: GUARDADO + 2, gtem: GUARDADO + 4, tema: GUARDADO + 6, burb: GUARDADO + 7, anim: GUARDADO + 8, auto: GUARDADO + 9, hechas: GUARDADO + PRIMERA_MARCA});
  if (ram.lbuf + 60 > GUARDADO) throw Error("Las variables de Brisa no caben en su lugar.");
  const {bloque, idTareas} = empacar(limpio, {arte, fondo}); paginas[DATOS] = bloque;
  const {codigo, simbolos} = ensamblar([...lineas, ...cola, ...colores].join("\n"), 0x4000, {...arte.simbolos, ...ram, ...lugares, RAMI: NOTA, RAMF: FIN, NOTA, NMAX: TOPES.nota, NOTASM: TOPES.notas, NTAB, NLIS, RENG, RENA, FILAB, PALF, FTAB, FNOM, FOTO, GTOTAL, FORMATO, PAGINAS: FONDOS + 9 * temas.length, LETRAS, ANIMP: PASOS, DATOSP: DATOS, MENUP: MENU, NTEMAS: temas.length, MARCAG: MARCA_RECUERDO, IDLISTA: huella(temas.map(t => t.nombre))});
  if (codigo.length > PAGINA) throw Error("Son demasiados datos para la memoria de Brisa. Quita algunos.");
  if (Object.values(paginas).some(p => p[0] === 255)) throw Error("Una página empieza con FFh y la calculadora la creería vacía.");
  paginas[0] = codigo; const orden = Object.keys(paginas).map(Number).sort((a, b) => a - b);
  return {paginas: Object.fromEntries(orden.map(n => [BASE - n, paginas[n]])), app: orden.map(n => paginas[n]), prog: BASE, inicio: simbolos.inicio, espera: simbolos.espera, salir: simbolos.salir, teclaN: simbolos.teclaN, simbolos, texto: simbolos.texto, ram, signos: arte.signos, temas: temas.map(t => t.nombre), opciones: arte.opciones, lugarMenu: arte.lugarMenu,
    tareas: limpio.tareas.length, marcas: limpio.tareas.map(t => +t.hecha).join(""), idTareas, bloque, guardado: [GUARDADO, GTOTAL], recuerdo: RECUERDO, bytes: codigo.length, total: Object.values(paginas).reduce((n, p) => n + p.length, 0)};
}
