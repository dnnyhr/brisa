// Ensamblador Z80 mínimo: solo las instrucciones que usa Brisa. Lo que no conoce, da error.
const R8 = {b: 0, c: 1, d: 2, e: 3, h: 4, l: 5, "(hl)": 6, a: 7}, R16 = {bc: 0, de: 1, hl: 2, sp: 3}, PP = {bc: 0, de: 1, hl: 2, af: 3};
const CC = {nz: 0, z: 1, nc: 2, c: 3}, ALU = {add: 0, adc: 1, sub: 2, sbc: 3, and: 4, xor: 5, or: 6, cp: 7};
const SOLAS = {nop: [0], di: [0xF3], ei: [0xFB], halt: [0x76], ret: [0xC9], ldir: [0xED, 0xB0], lddr: [0xED, 0xB8], scf: [0x37], ccf: [0x3F], rrca: [0x0F], rlca: [0x07], rra: [0x1F], rla: [0x17]};
const en = (tabla, x) => Object.hasOwn(tabla, x);
const de = (tabla, x) => { if (!en(tabla, x)) throw Error(`no conozco "${x}"`); return tabla[x]; };

// Expresiones: números (también 1Fh), nombres, $, + - * / & y paréntesis; ^nombre es la dirección de algo que está en otra página
function calcular(texto, valorDe, pc) {
  const partes = texto.match(/[0-9][0-9A-Fa-f]*h\b|\d+|[A-Za-z_]\w*|\S/g) ?? []; let i = 0;
  const atomo = () => {
    const t = partes[i++];
    if (t === undefined) throw Error("falta un valor");
    if (t === "(") { const v = y(); if (partes[i++] !== ")") throw Error("falta cerrar un paréntesis"); return v; }
    if (t === "-") return -atomo();
    if (t === "$") return pc;
    if (t === "^") return valorDe(partes[i++], true);
    if (/^[0-9][0-9A-Fa-f]*h$/.test(t)) return parseInt(t, 16);
    if (/^\d+$/.test(t)) return +t;
    if (/^[A-Za-z_]/.test(t)) return valorDe(t);
    throw Error(`no entiendo "${t}"`);
  };
  const por = () => { let v = atomo(); while (partes[i] === "*" || partes[i] === "/") v = partes[i++] === "*" ? v * atomo() : Math.trunc(v / atomo()); return v; };
  const mas = () => { let v = por(); while (partes[i] === "+" || partes[i] === "-") v = partes[i++] === "+" ? v + por() : v - por(); return v; };
  const y = () => { let v = mas(); while (partes[i] === "&") { i++; v &= mas(); } return v; };
  const v = y(); if (i < partes.length) throw Error(`sobra "${partes[i]}"`); return v;
}

// Un programa puede ir en varias páginas: "seccion comun" va en todas, desde el origen, y "seccion n" sigue después de ella en la página n.
// Antes de cambiar de sección, el código debe haber terminado. Lo común no puede usar lo de una página, ni una página lo de otra, salvo que lo pida con ^
export function ensamblar(texto, origen, simbolos) {
  const sim = new Map(Object.entries(simbolos)), donde = new Map(), lineas = [];
  // "repite n" ... "fin" escribe ese trozo n veces; # es el número de vez, para que cada una tenga sus etiquetas
  const crudas = texto.split("\n").map((l, n) => [l, n]);
  for (let i; (i = crudas.findIndex(([l]) => /^(\w+:)?\s+repite\s+\d+/.test(l))) >= 0;) {
    const f = crudas.findIndex(([l], k) => k > i && /^\s+fin\b/.test(l)); if (f < 0) throw Error(`línea ${crudas[i][1] + 1}: falta "fin"`);
    const cuerpo = crudas.slice(i + 1, f), [, etiqueta = "", veces] = /^(\w+:)?\s+repite\s+(\d+)/.exec(crudas[i][0]); crudas.splice(i, f - i + 1, [etiqueta, crudas[i][1]], ...Array.from({length: +veces}, (_, k) => cuerpo.map(([l, n]) => [l.replaceAll("#", k), n])).flat());
  }
  crudas.forEach(([cruda, n]) => {
    let s = cruda.split(";")[0].trimEnd(), m;
    if ((m = /^(\w+)\s*equ\s+(.+)$/.exec(s))) { lineas.push([n + 1, "equ", m[1], m[2]]); return; }
    if ((m = /^(\w+):\s*(.*)$/.exec(s))) { lineas.push([n + 1, "etiqueta", m[1]]); s = m[2]; }
    s = s.trim(); if (!s) return;
    const k = s.search(/\s/), op = (k < 0 ? s : s.slice(0, k)).toLowerCase(), resto = k < 0 ? "" : s.slice(k).trim();
    lineas.push([n + 1, "op", op, resto ? resto.split(",").map(a => a.trim()) : []]);
  });
  let pc, final, seccion;
  const v = e => calcular(e, (nombre, lejos) => {
    const s = donde.get(nombre); if (final && !lejos && s !== undefined && s !== "comun" && s !== seccion) throw Error(`"${nombre}" está en la página ${s}`);
    if (sim.has(nombre)) return sim.get(nombre); if (final) throw Error(`falta definir "${nombre}"`); return 0;
  }, pc);
  const b = e => [v(e) & 255], w = e => { const x = v(e); return [x & 255, x >> 8 & 255]; };
  const dentro = x => x.startsWith("(") && x.endsWith(")");
  function codificar(op, a) {
    const low = a.map(x => x.toLowerCase());
    if (op === "db") return a.map(x => v(x) & 255);
    if (op === "dw") return a.flatMap(w);
    if (op === "align") { const n = v(a[0]); return new Array((n - pc % n) % n).fill(0); }
    if (en(SOLAS, op) && !a.length) return SOLAS[op];
    if (op === "ret") return [0xC0 | de(CC, low[0]) << 3];
    if (op === "rst") return [0xC7 | v(a[0])];
    if (op === "push" || op === "pop") return low[0] === "iy" ? [0xFD, op === "push" ? 0xE5 : 0xE1] : [(op === "push" ? 0xC5 : 0xC1) | de(PP, low[0]) << 4];
    if (op === "ex" && low.join() === "de,hl") return [0xEB];
    if (op === "ex" && low.join() === "af,af'") return [8];
    if (op === "inc" || op === "dec") { const d = op === "dec" ? 1 : 0; return en(R16, low[0]) ? [3 | R16[low[0]] << 4 | d << 3] : [4 | de(R8, low[0]) << 3 | d]; }
    if (op === "jp" || op === "call") {
      if (low[0] === "(hl)" && op === "jp") return [0xE9];
      const [siempre, si] = op === "jp" ? [0xC3, 0xC2] : [0xCD, 0xC4];
      return a.length === 1 ? [siempre, ...w(a[0])] : [si | de(CC, low[0]) << 3, ...w(a[1])];
    }
    if (op === "jr" || op === "djnz") {
      const d = v(a.at(-1)) - pc - 2; if (final && (d < -128 || d > 127)) throw Error("salto muy largo");
      return [op === "djnz" ? 0x10 : a.length === 1 ? 0x18 : 0x20 | de(CC, low[0]) << 3, d & 255];
    }
    if (op === "out") return low[0] === "(c)" ? [0xED, 0x41 | de(R8, low[1]) << 3] : [0xD3, ...b(a[0].slice(1, -1))];
    if (op === "in") return [0xDB, ...b(a[1].slice(1, -1))];
    const giros = {rl: 0x10, rr: 0x18, sla: 0x20, srl: 0x38};
    if (en(giros, op)) return [0xCB, giros[op] | de(R8, low[0])];
    if (op === "bit" || op === "res" || op === "set") return [0xCB, {bit: 0x40, res: 0x80, set: 0xC0}[op] | v(a[0]) << 3 | de(R8, low[1])];
    if (op === "exx") return [0xD9];
    if (op === "add" && low[0] === "hl") return [9 | de(R16, low[1]) << 4];
    if (op === "sbc" && low[0] === "hl") return [0xED, 0x42 | de(R16, low[1]) << 4];
    if (en(ALU, op)) { const x = a.at(-1); return en(R8, x.toLowerCase()) ? [0x80 | ALU[op] << 3 | R8[x.toLowerCase()]] : [0xC6 | ALU[op] << 3, ...b(x)]; }
    if (op === "ld") {
      const [d, s] = low;
      if (en(R8, d) && en(R8, s) && !(d === "(hl)" && s === "(hl)")) return [0x40 | R8[d] << 3 | R8[s]];
      if (d === "a" && (s === "(bc)" || s === "(de)")) return [s === "(bc)" ? 0x0A : 0x1A];
      if (s === "a" && (d === "(bc)" || d === "(de)")) return [d === "(bc)" ? 0x02 : 0x12];
      if (d === "sp" && s === "hl") return [0xF9];
      if (dentro(d)) return d === "(hl)" ? [0x36, ...b(a[1])] : [...de({a: [0x32], hl: [0x22], de: [0xED, 0x53], bc: [0xED, 0x43], sp: [0xED, 0x73]}, s), ...w(a[0].slice(1, -1))];
      if (dentro(s)) return [...de({a: [0x3A], hl: [0x2A], de: [0xED, 0x5B], bc: [0xED, 0x4B], sp: [0xED, 0x7B]}, d), ...w(a[1].slice(1, -1))];
      if (en(R16, d)) return [1 | R16[d] << 4, ...w(a[1])];
      return [6 | de(R8, d) << 3, ...b(a[1])];
    }
    throw Error(`no conozco la instrucción "${op}"`);
  }
  let salidas = {}, ultima = true;
  const dadas = new Set(sim.keys());  // las que pone armar.js: repetir una haría que dos cosas distintas compartan memoria sin avisar
  for (final of [false, false, true]) {
    const fin = origen + (salidas.comun?.length ?? 0), pcs = {}; salidas = {comun: []}; seccion = "comun"; pc = origen; const vistas = new Set();
    for (const [n, clase, x, y] of lineas) {
      const salida = salidas[seccion];
      try {
        if (clase === "op" && x !== "seccion") ultima = !/^(ret|jp|jr)$/.test(x) || y.length > (x === "ret" ? 0 : 1) ? /^(db|dw|align)$/.test(x) : true;
        if (x === "seccion") { if (!ultima) throw Error("lo anterior no termina aquí: seguiría en otra página"); pcs[seccion] = pc; seccion = y[0]; salidas[seccion] ??= []; pc = pcs[seccion] ?? (seccion === "cabeza" ? origen - 128 : fin); }
        else if (clase === "equ") { if (dadas.has(x)) throw Error("ya es el nombre de otra variable"); sim.set(x, v(y)); }
        else if (clase === "etiqueta") { if (vistas.has(x)) throw Error("etiqueta repetida"); vistas.add(x); sim.set(x, pc); donde.set(x, seccion); }
        else { const c = codificar(x, y); for (const i of c) salida.push(i); pc += c.length; }
      } catch (e) { throw Error(`línea ${n}: ${x} ${y ?? ""} → ${e.message}`); }
    }
  }
  const {comun, ...otras} = salidas;
  return {codigo: Uint8Array.from(comun), secciones: Object.fromEntries(Object.entries(otras).map(([k, s]) => [k, Uint8Array.from(s)])), simbolos: Object.fromEntries(sim)};
}
