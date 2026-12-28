// Junta programa, letras, fondos y datos en las páginas de memoria que ejecuta la calculadora.
import {ensamblar} from "./ensamblador.js";
import {DIAS, DIAS_LARGOS, TOPES} from "./datos.js";

const PAGINA = 16384, LETRAS = 1, PASOS = 3, DATOS = 4, MENU = 5, FONDOS = 6;  // la 0 es el programa; en la Flash van hacia abajo desde BASE
const BASE = 0xDA;  // solo para el emulador: en la calculadora la decide el sistema al instalar
const RAM = 0xF000, GUARDADO = 0xF200;  // lo más arriba posible de la RAM libre: solo estorba si queda muy poca
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const VARS = ("sel fpag pal miant rx ry rw rh cy cn tx ty lim est _1 _2 _3 fletra gp bg bp hd it fy e1 e2 e3 dia ds hr mi ahora dm ms pj pp pn tn tp eh ep ed gro dx dy ax ay " +
  "ln tope lfn lch fl gh gt mn viva tec ritmo cuadro sg sgv mcol borra bx by bs bo bn fila mpag mptr by0 by1 by2 by3 base vel quieto dhay dfps dpag ddir ddes dlar idtar idfon pnom pdia ptar pexa pfor buf").split(" ");
const GTOTAL = 9 + TOPES.tareas, DIA0 = Date.UTC(1997, 0, 1), minutos = h => +h.slice(0, 2) * 60 + +h.slice(3), corto = f => `${+f.slice(8)} ${MESES[+f.slice(5, 7) - 1].slice(0, 3)}`;
const c565 = s => { const n = parseInt(s.slice(1).replace(/^(.)(.)(.)$/, "$1$1$2$2$3$3"), 16); return Math.round((n >> 16) * 31 / 255) << 11 | Math.round((n >> 8 & 255) * 63 / 255) << 5 | Math.round((n & 255) * 31 / 255); };
// Huella de 16 bits, nunca cero: dice si lo que recuerda la calculadora sigue siendo de estos datos
const huella = v => { let h = 0x811C9DC5; for (const c of JSON.stringify(v)) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0; return (h ^ h >>> 16) & 65535 | 1; };

const codificador = arte => s => [...s].map(c => { const k = arte.letras.indexOf(c); if (k < 0) throw Error(`Brisa no puede mostrar «${c}».`); return k; });

// Los datos de la persona, listos para que Brisa los copie a la RAM: es el contenido de la AppVar BrisaDat.
//   marca "BD", formato, dirección, largo · huella de las tareas, huella del fondo · nombre, días, tareas, exámenes, fórmulas
export const ENVIADO = "BrisaDat", RECUERDO = "BrisaCfg", FORMATO = 1;
// La marca de lo que recuerda la calculadora. La anterior es de cuando Brisa todavía no leía los datos enviados
export const MARCA_RECUERDO = 0x4232, MARCA_ANTERIOR = 0x4231, LARGO_RECUERDO = GTOTAL;
// RAM libre antes de enviar: los datos guardados, su copia al abrir Brisa, lo que usa el programa y un margen para lo que recuerda
// Una huella de lo que se envía, para saber si algo cambió desde entonces
export const claveDe = bloque => `${bloque.length}-${huella([...bloque])}-${huella([...bloque].reverse())}`;
export const ramNecesaria = largo => 2 * largo + (0xFB84 - RAM) + 128;
export function empacar(limpio, {arte, fondo = "Paisaje"}) {
  const codigos = codificador(arte), idTareas = huella(limpio.tareas.map(t => [t.texto, t.fecha, t.hecha]));
  const hacer = base => {
    const o = new Array(22).fill(0), vistos = new Map(), w = n => [n & 255, n >> 8 & 255], pon = bytes => { const a = base + o.length; for (const b of bytes) o.push(b); return a; };
    const texto = s => { if (!vistos.has(s)) vistos.set(s, pon([...codigos(s), 255])); return vistos.get(s); };
    const nombre = texto(limpio.nombre ? ", " + limpio.nombre : "");
    const dias = DIAS.map(dia => { const f = limpio.horario.filter(c => c.dia === dia).map(c => [minutos(c.inicio), minutos(c.fin), texto(c.materia), texto(c.salon), texto(`${c.inicio}–${c.fin}`), texto(c.inicio)].flatMap(w)); return pon([f.length, ...f.flat()]); });
    const tareas = limpio.tareas.map(t => [...w(texto(t.texto)), ...w(texto(corto(t.fecha))), +t.hecha]), examenes = limpio.examenes.map(e => [(Date.parse(e.fecha + "T00:00:00Z") - DIA0) / 864e5, texto(e.materia), texto(corto(e.fecha))].flatMap(w));
    const formulas = limpio.formulas.map(g => { const l = g.lineas.map(texto); return [...w(texto(g.materia)), ...w(pon([l.length, ...l.flatMap(w)]))]; });
    const donde = [nombre, pon(dias.flatMap(w)), pon([tareas.length, ...tareas.flat()]), pon([examenes.length, ...examenes.flat()]), pon([formulas.length, ...formulas.flat()])];
    o.splice(0, 22, 0x42, 0x44, ...[FORMATO, base, o.length, idTareas, huella(fondo), ...donde].flatMap(w)); return o;
  };
  const largo = hacer(0).length; if (largo > RAM - 0xC000) throw Error("Son demasiados datos para la memoria de la calculadora. Quita algunas fórmulas.");
  return {bloque: Uint8Array.from(hacer(RAM - largo)), idTareas};  // pegado a lo que usa el programa, para ocupar lo menos posible
}

export function armar(limpio, {programa, arte, fotos = [], fondo = "Paisaje"}) {
  const temas = [...arte.temas, ...fotos], textos = new Map(), cola = [];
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
  temas.forEach((t, k) => {
    const primera = FONDOS + 9 * k; t.paginas.forEach((p, i) => { paginas[primera + i] = p; });
    filas.push(`        db ${primera},PAL_${k}/256\n        dw ${texto(t.nombre)}`);
    colores.push(`PAL_${k}: db ${t.paleta.map(v => v >> 8).join(",")}\n        db ${t.paleta.map(v => v & 255).join(",")}`);
  });
  cola.push("TEMAS:\n" + filas.join("\n")); palabras("IDFONDOS", temas.map(t => huella(t.nombre)));
  for (const [s, nombre] of textos) cola.push(`${nombre}: db ${[...codigos(s), 255].join(",")}`);

  const ram = Object.fromEntries(VARS.map((n, i) => [n, RAM + 2 * i])); ram.gbuf = ram.buf + 64; ram.lbuf = ram.gbuf + 80;
  Object.assign(ram, {gmag: GUARDADO, gtar: GUARDADO + 2, gtem: GUARDADO + 4, tema: GUARDADO + 6, burb: GUARDADO + 7, anim: GUARDADO + 8, hechas: GUARDADO + 9});
  const {bloque, idTareas} = empacar(limpio, {arte, fondo}); paginas[DATOS] = bloque;
  const {codigo, simbolos} = ensamblar([...lineas, ...cola, ...colores].join("\n"), 0x4000, {...arte.simbolos, ...ram, RAMI: RAM, RAMF: GUARDADO + GTOTAL, GTOTAL, PAGINAS: FONDOS + 9 * temas.length, LETRAS, ANIMP: PASOS, DATOSP: DATOS, MENUP: MENU, NTEMAS: temas.length, MARCAG: MARCA_RECUERDO, IDLISTA: huella(temas.map(t => t.nombre))});
  if (codigo.length > PAGINA) throw Error("Son demasiados datos para la memoria de Brisa. Quita algunos.");
  if (Object.values(paginas).some(p => p[0] === 255)) throw Error("Una página empieza con FFh y la calculadora la creería vacía.");
  paginas[0] = codigo; const orden = Object.keys(paginas).map(Number).sort((a, b) => a - b);
  return {paginas: Object.fromEntries(orden.map(n => [BASE - n, paginas[n]])), app: orden.map(n => paginas[n]), prog: BASE, inicio: simbolos.inicio, espera: simbolos.espera, salir: simbolos.salir, texto: simbolos.texto, ram, signos: arte.signos, temas: temas.map(t => t.nombre), opciones: arte.opciones, lugarMenu: arte.lugarMenu,
    tareas: limpio.tareas.length, marcas: limpio.tareas.map(t => +t.hecha).join(""), idTareas, bloque, guardado: [GUARDADO, GTOTAL], recuerdo: RECUERDO, bytes: codigo.length, total: Object.values(paginas).reduce((n, p) => n + p.length, 0)};
}
