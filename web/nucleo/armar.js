// Junta programa, letras, fondos y datos en las páginas de memoria que ejecuta la calculadora.
import {ensamblar} from "./ensamblador.js";
import {DIAS, DIAS_LARGOS, TOPES} from "./datos.js";

const PAGINA = 16384, PROG = 0x10, LETRAS = 0x11, PASOS = 0x13, FORMULAS = 0x14, MENU = 0x15, FONDOS = 0x16;  // provisionales: en la calculadora las decide el sistema
const RAM = 0xC000, GUARDADO = 0xC200;  // también provisionales
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const VARS = ("sel fpag pal miant rx ry rw rh cy cn tx ty lim est _1 _2 _3 fletra gp bg bp hd it fy e1 e2 e3 dia ds hr mi ahora dm ms pj pp pn tn tp eh ep ed gro dx dy ax ay " +
  "ln tope lfn lch fl gh gt mn viva tec ritmo cuadro sg sgv mcol borra bx by bs bo bn fila mpag mptr by0 by1 by2 by3 buf").split(" ");
const DIA0 = Date.UTC(1997, 0, 1), minutos = h => +h.slice(0, 2) * 60 + +h.slice(3), corto = f => `${+f.slice(8)} ${MESES[+f.slice(5, 7) - 1].slice(0, 3)}`;
const c565 = s => { const n = parseInt(s.slice(1).replace(/^(.)(.)(.)$/, "$1$1$2$2$3$3"), 16); return Math.round((n >> 16) * 31 / 255) << 11 | Math.round((n >> 8 & 255) * 63 / 255) << 5 | Math.round((n & 255) * 31 / 255); };
// Huella de 16 bits, nunca cero: dice si lo que recuerda la calculadora sigue siendo de estos datos
const huella = v => { let h = 0x811C9DC5; for (const c of JSON.stringify(v)) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0; return (h ^ h >>> 16) & 65535 | 1; };

export function armar(limpio, {programa, arte, fotos = [], fondo = "Paisaje"}) {
  const temas = [...arte.temas, ...fotos], textos = new Map(), cola = [];
  const codigos = s => [...s].map(c => { const k = arte.letras.indexOf(c); if (k < 0) throw Error(`Brisa no puede mostrar «${c}».`); return k; });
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

  cola.push("NOMBRE equ " + texto(limpio.nombre ? ", " + limpio.nombre : ""));
  palabras("DIAS", DIAS.map((_, i) => "D_" + i));
  DIAS.forEach((dia, i) => {
    const filas = limpio.horario.filter(c => c.dia === dia);
    cola.push(`D_${i}: db ${filas.length}`, ...filas.map(c => `        dw ${[minutos(c.inicio), minutos(c.fin), texto(c.materia), texto(c.salon), texto(`${c.inicio}–${c.fin}`), texto(c.inicio)].join(",")}`));
  });
  cola.push("EXAMENES: db " + limpio.examenes.length, ...limpio.examenes.map(e => `        dw ${(Date.parse(e.fecha + "T00:00:00Z") - DIA0) / 864e5},${texto(e.materia)},${texto(corto(e.fecha))}`));
  cola.push("TAREAS: db " + limpio.tareas.length, ...limpio.tareas.map(t => `        dw ${texto(t.texto)},${texto(corto(t.fecha))}\n        db ${+t.hecha}`));
  for (const [nombre, lista] of [["DIALARGO", DIAS_LARGOS], ["DIACORTO", DIAS_LARGOS.map(d => d[0].toUpperCase() + d.slice(1, 3))], ["DIAMIN", DIAS_LARGOS.map(d => d.slice(0, 3))], ["MESLARGO", MESES], ["MESCORTO", MESES.map(m => m.slice(0, 3))]]) palabras(nombre, lista.map(texto));
  cola.push(arte.tablas[0]); palabras("OPCIONES", arte.opciones.map(texto)); cola.push(arte.tablas[1]);

  const paginas = {[LETRAS]: arte.fuentes[0].pagina, [LETRAS + 1]: arte.fuentes[1].pagina, [PASOS]: arte.pasos, [MENU]: arte.menu}, filas = [], colores = ["        align 256"];
  temas.forEach((t, k) => {
    const primera = FONDOS + 9 * k; t.paginas.forEach((p, i) => { paginas[primera + i] = p; });
    filas.push(`        db ${primera},PAL_${k}/256\n        dw ${texto(t.nombre)}`);
    colores.push(`PAL_${k}: db ${t.paleta.map(v => v >> 8).join(",")}\n        db ${t.paleta.map(v => v & 255).join(",")}`);
  });
  cola.push("TEMAS:\n" + filas.join("\n"));
  for (const [s, nombre] of textos) cola.push(`${nombre}: db ${[...codigos(s), 255].join(",")}`);

  // Fórmulas en su propia página: cuántas materias, y de cada una su nombre y su lista
  const cuerpo = [], cabeza = 1 + 4 * limpio.formulas.length, pon = datos => { const a = 0x8000 + cabeza + cuerpo.length; cuerpo.push(...datos); return [a & 255, a >> 8]; }, indice = [];
  for (const g of limpio.formulas) { const donde = g.lineas.flatMap(l => pon([...codigos(l), 255])); indice.push(...pon([...codigos(g.materia), 255]), ...pon([g.lineas.length, ...donde])); }
  paginas[FORMULAS] = Uint8Array.from([limpio.formulas.length, ...indice, ...cuerpo]);

  const ram = Object.fromEntries(VARS.map((n, i) => [n, RAM + 2 * i])); ram.gbuf = ram.buf + 64; ram.lbuf = ram.gbuf + 80;
  Object.assign(ram, {gmag: GUARDADO, gtar: GUARDADO + 2, gtem: GUARDADO + 4, tema: GUARDADO + 6, burb: GUARDADO + 7, anim: GUARDADO + 8, hechas: GUARDADO + 9});
  const inicial = Math.max(0, temas.findIndex(t => t.nombre === fondo)), marcas = huella(limpio.tareas.map(t => [t.texto, t.fecha, t.hecha]));
  const {codigo, simbolos} = ensamblar([...lineas, ...cola, ...colores].join("\n"), 0x4000, {...arte.simbolos, ...ram, LETRAS, ANIMP: PASOS, FORMP: FORMULAS, MENUP: MENU, NTEMAS: temas.length, TEMA0: inicial, IDTEM: huella([inicial, ...temas.map(t => t.nombre)]), IDTAR: marcas});
  if (codigo.length > PAGINA || paginas[FORMULAS].length > PAGINA) throw Error("Son demasiados datos para la memoria de Brisa. Quita algunos.");
  paginas[PROG] = codigo;
  return {paginas, prog: PROG, inicio: simbolos.inicio, espera: simbolos.espera, texto: simbolos.texto, ram, signos: arte.signos, temas: temas.map(t => t.nombre), opciones: arte.opciones, lugarMenu: arte.lugarMenu,
    tareas: limpio.tareas.length, marcas: limpio.tareas.map(t => +t.hecha).join(""), idTareas: marcas, guardado: [GUARDADO, 9 + TOPES.tareas], bytes: codigo.length, total: Object.values(paginas).reduce((n, p) => n + p.length, 0)};
}
