// Emulador minimo de la TI-84 Plus C SE: Z80, pantalla ILI9335, teclado y paginas de memoria.
// No incluye el sistema de la calculadora: imita las llamadas que usa Brisa y cualquier otra detiene el programa.
// Al cambiar de grupo, una línea del teclado que estaba en cero tarda en volver a uno. En la calculadora real 50 ciclos no
// alcanzaron, y F2 a F5 se leían como flechas; KnightOS espera unos 120
const SUBE = 100;
const ENCENDIDO = new Set([1, 2, 6, 8, 9, 0xA, 0xC, 0xD, 0x11, 0x12, 0x13, 0x29, 0x2B, 0x30, 0x31, 0x32, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3C, 0x3D, 0x60, 0x61, 0x6A, 0x90, 0x92, 0x95, 0x97]);
// Las sumas y restas en decimal exacto, como la calculadora; lo demás, con la precisión de aquí
const decimal = (a, b) => { const s = a + b, e = Math.max(Math.abs(a), Math.abs(b)); return e && Math.abs(s) < e * 1e-13 ? 0 : s ? +s.toPrecision(Math.max(1, Math.min(15, 14 + Math.floor(Math.log10(Math.abs(s))) - Math.floor(Math.log10(e))))) : 0; };
const limpiaTrig = v => Math.abs(v) < 1e-14 ? 0 : v;
const CUENTAS = {
  0x406F: (a, b) => decimal(a, b), 0x406C: (a, b) => decimal(a, -b), 0x4081: (a, b) => a * b, 0x4096: (a, b) => b ? a / b : "cero", 0x4093: a => a ? 1 / a : "cero", 0x4099: a => Math.sqrt(a),
  0x40BA: (a, b, g) => limpiaTrig(Math.sin(a * g)), 0x40BD: (a, b, g) => limpiaTrig(Math.cos(a * g)), 0x40C0: (a, b, g) => limpiaTrig(Math.cos(a * g)) ? limpiaTrig(Math.tan(a * g)) : NaN,
  0x40E1: (a, b, g) => Math.asin(a) / g, 0x40DB: (a, b, g) => Math.acos(a) / g, 0x40DE: (a, b, g) => Math.atan(a) / g, 0x40A8: a => a > 0 ? Math.log(a) : NaN, 0x40AB: a => a > 0 ? Math.log10(a) : NaN, 0x40B1: a => Math.exp(a),
};
export class Calc {
  constructor(pages, codePage, clock = () => 0) {
    this.clock = clock;  // segundos desde el 1 de enero de 1997, como el reloj de la calculadora
    this.flash = {}; for (const [n, b] of Object.entries(pages)) { const p = new Uint8Array(16384); p.set(b); this.flash[n] = p; }
    this.ram = Array.from({length: 8}, () => new Uint8Array(16384));
    this.p6 = codePage & 127; this.p7 = 0x81; this.pe = codePage >> 7; this.pf = 0; this.p20 = 0; this.p3 = 0x0B; this.pg = 0x20; this.variables = {}; this.simbolos = []; this.iy = 0x8B26; this.apps = []; this.gancho = null;
    this.libre = 0x30 << 14; this.bateria = 4; this.apagada = false; this.ei = false;  // sitio libre en la Flash, carga de 0 a 4, y si hay interrupciones
    this.t = 0; this.keys = new Set(); this.leidas = new Map(); this.group = 255; this.baja = new Array(8).fill(0); this.done = null;
    this.a = this.f = this.b = this.c = this.d = this.e = this.h = this.l = 0; this.pc = 0x4000; this.sp = 0xFFF0; this.otros = [0, 0, 0, 0, 0, 0]; this.otroAF = 0;
    this.lcd = new Uint16Array(320 * 240); this.dormida = 0; this.reg = {3: 0x1038, 7: 0x133, 0x10: 0x1190, 0x50: 0, 0x51: 239, 0x52: 0, 0x53: 319}; this.idx = 0; this.hi = null; this.hiC = null; this.leidos = 0; this.lectura = {vacias: 2, cambia: false};
    this.row = this.col = 0; this.pixels = 0; this.map();
    this.ram[1].set([0x20, 0xAD, 0, 0, 0x84, 0xFB], 0x1E05);  // RAM libre de AD20h a FB84h, como en una calculadora casi vacía
    this.finRam = 0xA800;  // las variables, una tras otra
  }
  page(n) { return this.flash[n] ?? null; }  // leer una página vacía es un error, pasar por ella al cambiar de puerto no
  map() { const de = (p, alto) => p & 128 ? this.ram[p & 7] : this.page((alto & 1) << 7 | p); this.m1 = de(this.p6, this.pe); this.m2 = de(this.p7, this.pf); }
  rd(a) { a &= 65535; if (a < 0x4000) throw Error("lee el sistema en " + a.toString(16)); return a < 0x8000 ? this.m1[a & 16383] : a < 0xC000 ? this.m2[a & 16383] : this.ram[0][a & 16383]; }
  wr(a, v) {
    a &= 65535;
    if (a >= 0xC000) this.ram[0][a & 16383] = v;
    else if (a >= 0x8000 && this.p7 & 0x80) this.m2[a & 16383] = v;
    else throw Error("escribe fuera de la RAM en " + a.toString(16));
  }
  out(p, v) {
    if (p === 0) this.enlace?.(this.t, v & 3 ? 0 : 1);  // el puerto de enlace: 1 es el cable suelto. Quien quiera oírlo pone aquí una función
    else if (p === 0x10) this.idx = (this.idx << 8 | v) & 0xFFFF, this.hi = null, this.leidos = 0;
    else if (p === 0x11) { if (this.hi === null) this.hi = v; else { this.lcdWrite(this.idx & 255, this.hi << 8 | v); this.hi = null; } }
    else if (p === 1) { const v0 = this.lineas(); for (let i = 0; i < 8; i++) if (!(v0 >> i & 1)) this.baja[i] = this.t + SUBE; this.group = v === 255 ? 255 : this.group & v; }
    else if (p === 6) { this.p6 = v; this.map(); } else if (p === 7) { this.p7 = v; this.map(); } else if (p === 0x0E) { this.pe = v; this.map(); }
    else if (p === 0x0F) { this.pf = v; this.map(); } else if (p === 3) this.p3 = v; else if (p === 0x3A) this.pg = v; else if (p === 0x20) this.p20 = v;
    else throw Error("puerto " + p.toString(16));
  }
  in(p) {
    if (p >= 0x45 && p <= 0x48) return this.clock() >>> 8 * (p - 0x45) & 255;
    if (p === 0x11) return this.lcdLee();
    if (p === 4) return this.keys.has(ON) ? 0 : 8;
    if (p === 3) return this.p3; if (p === 0x3A) return this.pg; if (p === 6) return this.p6; if (p === 0x0E) return this.pe; if (p === 0x20) return this.p20;
    if (p !== 1) throw Error("lee el puerto " + p.toString(16));
    let v = this.lineas(); for (let i = 0; i < 8; i++) if (this.baja[i] > this.t) v &= ~(1 << i);
    return v;
  }
  lineas() { let v = 255; for (const k of this.keys) if (k !== ON && !(this.group >> (k >> 4) & 1)) { v &= ~(1 << (k & 15)); if (!this.leidas.has(k)) this.leidas.set(k, this.t); } return v; }  // leidas: cuándo vio el programa cada tecla
  // Leer un punto: primero salen unos bytes que no sirven y luego los dos del color. No se sabe con certeza cuántos son en la calculadora real, ni si el rojo y el azul vuelven
  // cambiados; por eso Brisa lo averigua al abrir, y aquí se puede probar de varias maneras. vacias: null es una pantalla que no se deja leer
  lcdLee() {
    const i = this.leidos++, {vacias, cambia} = this.lectura; if (vacias === null || i < vacias) return 0xEE;
    let v = this.lcd[this.row * 320 + this.col]; if (cambia) v = (v & 31) << 11 | v & 0x7E0 | v >> 11; return i === vacias ? v >> 8 : i === vacias + 1 ? v & 255 : 0xEE;
  }
  lcdWrite(r, v) {
    const R = this.reg;
    if (r !== 0x22) { if (r === 7 || r === 0x10) this.energia(r, v); else if (![3, 0x20, 0x21, 0x50, 0x51, 0x52, 0x53].includes(r) && !(this.reg[7] === 0 && ENCENDIDO.has(r))) throw Error("registro de pantalla " + r); R[r] = v; if (r === 0x20) this.row = v; if (r === 0x21) this.col = v; return; }
    if (R[3] !== 0x1038) throw Error("modo de pantalla no previsto");
    if (this.row > 239 || this.col > 319) throw Error("pixel fuera de la pantalla");
    this.lcd[this.row * 320 + this.col] = v; this.pixels++;
    if (this.col++ >= R[0x53]) { this.col = R[0x52]; if (this.row++ >= R[0x51]) this.row = R[0x50]; }
  }
  // La pantalla necesita sus pausas al dormir y al despertar: cada paso espera al anterior
  energia(r, v) {
    const antes = r === 7 ? this.reg[7] : this.reg[0x10], pasos = r === 7 ? {0: [0x133, 0], 1: [0], 0x23: [1], 0x133: [0x23]} : {0x7F0: [0x1190], 0x7F1: [0x7F0], 0x190: [0x7F1], 0x1190: [0x190]};
    if (!pasos[v]?.includes(antes)) throw Error(`pantalla: registro ${r.toString(16)} de ${antes.toString(16)} a ${v.toString(16)}`);
    if (r === 7 && v === 1 && this.reg[0x10] !== 0x1190 || r === 0x10 && this.reg[7] !== 0) throw Error("pantalla: orden de encendido");
    if (v !== 1 && v !== 0 && this.t - this.dormida < 0.1 * 15e6) throw Error("pantalla: sin pausa"); this.dormida = this.t;
  }
  get visible() { return this.reg[7] === 0x133 && this.reg[0x10] === 0x1190 && !!(this.pg & 0x20); }
  // Una variable de la calculadora, en la RAM: dos bytes de tamaño y sus datos
  ponVariable(nombre, datos) {
    this.quitaVariable(nombre); const a = this.finRam; if (a + datos.length + 2 > 0xC000) throw Error("no cabe en la RAM del emulador");
    this.variables[nombre] = a; this.ram[1].set([datos.length & 255, datos.length >> 8, ...datos], a - 0x8000); this.finRam += datos.length + 2; this.ajusta(); return a;
  }
  ajusta() { const n = Math.max(0xAD20, this.finRam), m = this.ram[1]; if ((m[0x1E05] | m[0x1E06] << 8) <= 0xC000) { m[0x1E05] = n & 255; m[0x1E06] = n >> 8; } }
  quitaVariable(nombre) {
    const a = this.variables[nombre]; delete this.variables[nombre]; if (typeof a !== "number") return;
    const m = this.ram[1], n = (m[a - 0x8000] | m[a - 0x7FFF] << 8) + 2; m.copyWithin(a - 0x8000, a - 0x8000 + n, this.finRam - 0x8000); this.finRam -= n;
    for (const k in this.variables) if (this.variables[k] > a) this.variables[k] -= n;  // las que seguían se corren
    this.ajusta();
  }
  // Archivada: en la Flash, tras un encabezado con su nombre; puede seguir en la página siguiente
  archivaVariable(nombre, datos, pagina, dir) {
    const n = [...nombre].map(c => c.charCodeAt(0)), b = [0xFC, 0, 0, 0x15, 0, 0, dir & 255, dir >> 8, pagina, n.length, ...n, datos.length & 255, datos.length >> 8, ...datos]; let i = dir & 16383;
    for (const v of b) { (this.flash[pagina] ??= new Uint8Array(16384).fill(255))[i] = v; if (++i === 16384) { i = 0; pagina++; } }
    this.variables[nombre] = {pagina: b[8], dir};
  }
  // Pasa una variable a la parte libre de la Flash. Si mueve es cierto, además cambia de lugar las que ya estaban, como cuando el sistema junta el espacio libre
  archiva(nombre) {
    const datos = this.variable(nombre), poner = (n, d) => { this.archivaVariable(n, d, this.libre >> 14, 0x4000 | this.libre & 16383); this.libre += d.length + 12 + n.length; };
    if (this.mueve) { const otras = Object.keys(this.variables).filter(k => this.variables[k].dir).map(k => [k, this.variable(k)]); this.libre = (this.libre >> 14 < 0x50 ? 0x50 : 0x30) << 14; for (const [k, d] of otras) poner(k, d); }
    this.quitaVariable(nombre); poner(nombre, datos);
  }
  // La foto, como la deja el envío: archivada, un trozo tras otro
  ponFoto({trozos}, pagina = 0x20) { let n = 0x100; for (const {nombre, datos} of trozos) { this.archivaVariable(nombre, datos, pagina + (n >> 14), 0x4000 + (n & 16383)); n += datos.length + 12 + nombre.length; } }
  variable(nombre) {
    const a = this.variables[nombre]; if (!a) return null;
    if (a.dir) { let i = a.pagina << 14 | a.dir & 16383; const b = () => this.flash[i >> 14][i++ & 16383]; i += 9; const largo = b(); i += largo; const n = b() | b() << 8; return Uint8Array.from({length: n}, b); }
    const m = this.ram[1], i = a - 0x8000, n = m[i] | m[i + 1] << 8; return m.slice(i + 2, i + 2 + n);
  }
  enciende() { this.apagada = false; this.ram[1][(this.iy & 16383) + 9] |= 16; this.p3 = 0x0B; }  // ON despierta al procesador, y la interrupción del sistema deja su bandera
  sistema(n) {
    const nombre = () => String.fromCharCode(...this.ram[1].subarray(0x4AF, 0x4B7)).split("\0")[0];
    if (n === 0x42E8) { const a = this.variables[nombre()]; this.f = a ? 0 : 1; this.b = a?.pagina ?? 0; if (a) { this.srr(1, a.dir ?? a); this.simbolos.push(nombre()); this.srr(2, 0xD000 + this.simbolos.length); } }  // _ChkFindSym
    else if (n === 0x4E4F) this.srr(1, this.ponVariable(nombre(), new Uint8Array(this.rr(2))));  // _CreateAppVar
    else if (n === 0x4FAB) { const v = this.simbolos[this.rr(2) - 0xD001]; if (!this.variables[v]) throw Error("borra algo que no existe"); this.quitaVariable(v); this.ei = true; }  // _DelVarArc
    else if (n === 0x4FBD) { this.ei = true; if (this.sinFlash === "error") { if (!this.trampa) throw Error("error del sistema sin atender"); [this.sp, this.pc] = this.trampa; this.trampa = null; } else if (!this.sinFlash) this.archiva(nombre()); }  // _Arc_Unarc
    else if (n === 0x42DC) { const m = this.ram[1], w = i => m[i] | m[i + 1] << 8; this.srr(2, w(0x1E09) - w(0x1E05)); }  // _MemChk
    else if (CUENTAS[n]) {  // las cuentas del sistema: OP1 y a veces OP2, en decimal y con 14 cifras
      const r = CUENTAS[n](this.flotante(0x84AE), this.flotante(0x84B9), this.ram[1][(this.iy & 16383)] & 4 ? Math.PI / 180 : 1);
      if (typeof r === "string" || Number.isNaN(r) || Math.abs(r) >= 1e100) { if (!this.trampa) throw Error("error del sistema sin atender"); this.a = 0x80 | (r === "cero" ? 2 : Number.isNaN(r) ? 4 : 1); [this.sp, this.pc] = this.trampa; this.trampa = null; }
      else this.ponFlotante(0x84AE, r);
    }
    else if (n === 0x5509) this.a = this.bateria;  // _GetBatteryLevel
    else if (n === 0x4C33) {  // _FindAppUp: la app que sigue a la de OP1; acarreo si ya no hay
      const v = [...this.ram[1].subarray(0x4AF, 0x4B7)], t = b => String.fromCharCode(...b), s = this.apps.map(x => x.padEnd(8)).sort().find(x => x > t(v)); this.ei = true;
      this.f = s ? 0 : 1; if (s) this.ram[1].set([...s].map(x => x.charCodeAt(0)), 0x4AF);
    }
    else if (n === 0x5011) { this.gancho = [this.a, this.rr(2)]; this.ram[1][(this.iy & 16383) + 0x36] |= 4; }  // _SetAppChangeHook
    else if (n !== 0x54F4) this.done = n;  // _DrawStatusBar no dibuja nada aquí
  }
  flotante(a) { const b = this.ram[1].subarray(a - 0x8000, a - 0x7FF7), c = [...b.slice(2)].map(x => x.toString(16).padStart(2, "0")).join(""); if (/\D/.test(c)) throw Error("número mal hecho: " + c); return Number(`${b[0] & 128 ? "-" : ""}${c[0]}.${c.slice(1)}e${b[1] - 128}`); }
  ponFlotante(a, v) { if (Math.abs(v) < 1e-99) v = 0; const [m, e] = Math.abs(v).toExponential(13).split("e"); this.ram[1].set([v < 0 ? 128 : 0, v ? 128 + +e : 128, ...m.replace(".", "").match(/../g).map(x => parseInt(x, 16))], a - 0x8000); }
  g(i) { return i === 6 ? this.rd(this.h << 8 | this.l) : this["bcdehl a"[i]]; }
  s(i, v) { if (i === 6) this.wr(this.h << 8 | this.l, v); else this["bcdehl a"[i]] = v; }
  rr(i) { return [this.b << 8 | this.c, this.d << 8 | this.e, this.h << 8 | this.l, this.sp][i]; }
  srr(i, v) { v &= 65535; const h = v >> 8, l = v & 255; if (i === 0) [this.b, this.c] = [h, l]; else if (i === 1) [this.d, this.e] = [h, l]; else if (i === 2) [this.h, this.l] = [h, l]; else this.sp = v; }
  n() { return this.rd(this.pc++); }
  nn() { const l = this.n(); return this.n() << 8 | l; }
  push(v) { this.sp -= 2; this.wr(this.sp, v & 255); this.wr(this.sp + 1, v >> 8); }
  pop() { const v = this.rd(this.sp) | this.rd(this.sp + 1) << 8; this.sp += 2; return v; }
  cc(i) { return [!(this.f & 64), !!(this.f & 64), !(this.f & 1), !!(this.f & 1)][i]; }
  alu(o, v) {
    const a = this.a, cy = this.f & 1; let r;
    if (o < 2) r = a + v + (o & cy); else if (o === 2 || o === 7) r = a - v; else if (o === 3) r = a - v - cy;
    else r = o === 4 ? a & v : o === 5 ? a ^ v : a | v;
    this.f = (r & 255 ? 0 : 64) | (o < 4 || o === 7 ? r >> 8 & 1 : 0) | r & 128;
    if (o !== 7) this.a = r & 255;
  }
  step() {
    if (this.pc === 0x59) { const v = this.pop(); this.trampa = [this.sp, this.rr(2)]; this.push(0x5C5C); this.pc = v; return; }  // APP_PUSH_ERRORH: a dónde seguir si el sistema da un error
    if (this.pc === 0x5C) { const v = this.pop(); if (this.pop() !== 0x5C5C) throw Error("la pila cambió entre APP_PUSH_ERRORH y APP_POP_ERRORH"); this.trampa = null; this.pc = v; return; }
    if (this.sp < 0xC000 && this.ei) throw Error("usa la pila para leer con las interrupciones encendidas");
    if (this.ei && (this.p7 !== 0x81 || this.pf & 1)) throw Error("interrupciones con la memoria cambiada en " + this.pc.toString(16));
    const o = this.n(), y = o >> 3 & 7, z = o & 7, p = y >> 1;
    if (o >= 0x40 && o < 0x80) { if (o === 0x76) { if (!this.ei || this.p3 !== 1 || this.reg[7] || this.reg[0x10] !== 0x7F1 || this.pg & 0x20 || this.p20) throw Error("se detiene sin estar apagada"); this.apagada = true; return; } this.s(y, this.g(z)); this.t += y === 6 || z === 6 ? 7 : 4; return; }
    if (o >= 0x80 && o < 0xC0) { this.alu(y, this.g(z)); this.t += z === 6 ? 7 : 4; return; }
    if (o < 0x40) switch (z) {
      case 0: {
        if (o === 0) { this.t += 4; return; }
        if (o === 8) { [this.a, this.f, this.otroAF] = [this.otroAF >> 8, this.otroAF & 255, this.a << 8 | this.f]; this.t += 4; return; }  // ex af,af'
        const d = this.n() << 24 >> 24;
        if (o === 0x10) { this.b = this.b - 1 & 255; if (this.b) { this.pc += d; this.t += 13; } else this.t += 8; return; }
        if (o === 0x18 || y >= 4 && this.cc(y - 4)) { this.pc += d; this.t += 12; return; }
        if (y >= 4) { this.t += 7; return; } break;
      }
      case 1: if (o & 8) { const r = this.rr(2) + this.rr(p); this.f = this.f & ~1 | r >> 16; this.srr(2, r); this.t += 11; } else { this.srr(p, this.nn()); this.t += 10; } return;
      case 2: {
        if (y === 1 || y === 3) { this.a = this.rd(this.rr(p)); this.t += 7; return; }
        if (y === 0 || y === 2) { this.wr(this.rr(p), this.a); this.t += 7; return; }
        const n = this.nn();
        if (y === 6) this.wr(n, this.a); else if (y === 7) this.a = this.rd(n);
        else if (y === 4) { this.wr(n, this.l); this.wr(n + 1, this.h); this.t += 3; } else { this.l = this.rd(n); this.h = this.rd(n + 1); this.t += 3; }
        this.t += 13; return;
      }
      case 3: this.srr(p, this.rr(p) + (o & 8 ? -1 : 1)); this.t += 6; return;
      case 4: case 5: { const r = this.g(y) + (z === 4 ? 1 : -1) & 255; this.s(y, r); this.f = this.f & 1 | (r ? 0 : 64) | r & 128; this.t += y === 6 ? 11 : 4; return; }
      case 6: this.s(y, this.n()); this.t += y === 6 ? 10 : 7; return;
      case 7: if (y < 4) {
        const a = this.a, cy = this.f & 1, out = y & 1 ? a & 1 : a >> 7;
        this.a = y & 1 ? a >> 1 | (y === 1 ? out : cy) << 7 : a << 1 & 255 | (y === 0 ? out : cy);
        this.f = this.f & ~1 | out; this.t += 4; return;
      }
    }
    switch (o) {
      case 0xC3: this.pc = this.nn(); this.t += 10; return;
      case 0xCD: { const n = this.nn(); this.push(this.pc); this.pc = n; this.t += 17; return; }
      case 0xC9: this.pc = this.pop(); this.t += 10; return;
      case 0xD3: this.out(this.n(), this.a); this.t += 11; return;
      case 0xDB: this.a = this.in(this.n()); this.t += 11; return;
      case 0xE9: this.pc = this.h << 8 | this.l; this.t += 4; return;
      case 0xEB: [this.d, this.e, this.h, this.l] = [this.h, this.l, this.d, this.e]; this.t += 4; return;
      case 0xF9: this.sp = this.rr(2); this.t += 6; return;
      case 0xD9: { const v = [this.b, this.c, this.d, this.e, this.h, this.l]; [this.b, this.c, this.d, this.e, this.h, this.l] = this.otros; this.otros = v; this.t += 4; return; }  // exx
      case 0xFD: { const q = this.n(); if (q === 0xE5) this.push(this.iy); else break; this.t += 15; return; }  // push iy
      case 0x37: this.f |= 1; this.t += 4; return;
      case 0x3F: this.f ^= 1; this.t += 4; return;
      case 0xF3: case 0xFB: this.ei = o === 0xFB; this.t += 4; return;
      case 0xEF: this.sistema(this.nn()); return;
      case 0xF5: this.push(this.a << 8 | this.f); this.t += 11; return;
      case 0xF1: { const v = this.pop(); this.a = v >> 8; this.f = v & 255; this.t += 10; return; }
      case 0xCB: {
        const q = this.n(), v = this.g(q & 7), k = q >> 3 & 7; this.t += (q & 7) === 6 ? 15 : 8;
        if (q >> 6 === 1) { this.f = this.f & 1 | (v >> k & 1 ? 0 : 64); return; }
        if (q >> 6 > 1) { this.s(q & 7, q >> 6 === 2 ? v & ~(1 << k) : v | 1 << k); return; }  // res, set
        if (q >> 6 === 0 && [2, 3, 4, 7].includes(k)) {  // rl rr sla srl
          const cy = this.f & 1, left = !(k & 1), r = left ? v << 1 & 255 | (k === 2 ? cy : 0) : v >> 1 | (k === 3 ? cy << 7 : 0);
          this.f = (r ? 0 : 64) | (left ? v >> 7 : v & 1); this.s(q & 7, r); return;
        }
        break;
      }
      case 0xED: {
        const q = this.n();
        if ((q & 0xC7) === 0x41) { this.out(this.c, this.g(q >> 3 & 7)); this.t += 12; return; }  // out (c),r
        if (q === 0xB0) {
          let n = this.rr(0) || 65536, a = this.rr(2), d = this.rr(1); this.t += 21 * n - 5;
          while (n--) this.wr(d++, this.rd(a++));
          this.srr(0, 0); this.srr(1, d); this.srr(2, a); return;
        }
        if (q === 0xB8) {
          let n = this.rr(0) || 65536, a = this.rr(2), d = this.rr(1); this.t += 21 * n - 5;
          while (n--) this.wr(d--, this.rd(a--));
          this.srr(0, 0); this.srr(1, d); this.srr(2, a); return;
        }
        if ((q & 0xCF) === 0x42) { const r = this.rr(2) - this.rr(q >> 4 & 3) - (this.f & 1); this.srr(2, r); this.f = (r & 65535 ? 0 : 64) | (r < 0 ? 1 : 0); this.t += 15; return; }
        if ((q & 0xCF) === 0x43) { const n = this.nn(), v = this.rr(q >> 4 & 3); this.wr(n, v & 255); this.wr(n + 1, v >> 8); this.t += 20; return; }
        if ((q & 0xCF) === 0x4B) { const n = this.nn(); this.srr(q >> 4 & 3, this.rd(n) | this.rd(n + 1) << 8); this.t += 20; return; }
        break;
      }
    }
    if (o >= 0xC0) {
      if (z === 6) { this.alu(y, this.n()); this.t += 7; return; }
      if (z === 0 && y < 4) { if (this.cc(y)) { this.pc = this.pop(); this.t += 11; } else this.t += 5; return; }
      if (z === 2 && y < 4) { const n = this.nn(); if (this.cc(y)) this.pc = n; this.t += 10; return; }
      if (z === 4 && y < 4) { const n = this.nn(); if (this.cc(y)) { this.push(this.pc); this.pc = n; this.t += 17; } else this.t += 10; return; }
      if (z === 1 && !(o & 8)) { this.srr(p & 3, this.pop()); this.t += 10; return; }
      if (z === 5 && !(o & 8)) { this.push(this.rr(p & 3)); this.t += 11; return; }
    }
    throw Error("instruccion no prevista " + o.toString(16) + " en " + (this.pc - 1).toString(16));
  }
  run(ticks) { const end = this.t + ticks; while (this.t < end && this.done === null && !this.apagada) this.step(); }
}
// tecla = grupo * 16 + bit; ON no está en el teclado, tiene su propia línea
export const ON = 0x100;
export const TECLAS = {F1: 0x64, F2: 0x63, F3: 0x62, F4: 0x61, F5: 0x60, Delete: 0x67, Backspace: 0x67, ArrowDown: 0x00, ArrowLeft: 0x01, ArrowRight: 0x02, ArrowUp: 0x03, Enter: 0x10, Escape: 0x16, m: 0x46, M: 0x46};
