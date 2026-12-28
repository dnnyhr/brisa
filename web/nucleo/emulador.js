// Emulador minimo de la TI-84 Plus C SE: Z80, pantalla ILI9335, teclado y paginas de memoria.
// No incluye el sistema de la calculadora: imita las cuatro llamadas que usa Brisa y cualquier otra detiene el programa.
export class Calc {
  constructor(pages, codePage, clock = () => 0) {
    this.clock = clock;  // segundos desde el 1 de enero de 1997, como el reloj de la calculadora
    this.flash = {}; for (const [n, b] of Object.entries(pages)) { const p = new Uint8Array(16384); p.set(b); this.flash[n] = p; }
    this.ram = Array.from({length: 8}, () => new Uint8Array(16384));
    this.p6 = codePage & 127; this.p7 = 0x81; this.pe = codePage >> 7; this.pf = 0; this.p20 = 0; this.variables = {}; this.t = 0; this.keys = new Set(); this.group = 255; this.done = null;
    this.a = this.f = this.b = this.c = this.d = this.e = this.h = this.l = 0; this.pc = 0x4000; this.sp = 0xFFF0;
    this.lcd = new Uint16Array(320 * 240); this.reg = {3: 0x1038, 0x50: 0, 0x51: 239, 0x52: 0, 0x53: 319}; this.idx = 0; this.hi = null; this.hiC = null;
    this.row = this.col = 0; this.pixels = 0; this.map();
    this.ram[1].set([0x20, 0xAD, 0, 0, 0x84, 0xFB], 0x1E05);  // RAM libre de AD20h a FB84h, como en una calculadora casi vacía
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
    if (p === 0x10) this.idx = (this.idx << 8 | v) & 0xFFFF, this.hi = null;
    else if (p === 0x11) { if (this.hi === null) this.hi = v; else { this.lcdWrite(this.idx & 255, this.hi << 8 | v); this.hi = null; } }
    else if (p === 1) this.group = v === 255 ? 255 : this.group & v;
    else if (p === 6) { this.p6 = v; this.map(); } else if (p === 7) { this.p7 = v; this.map(); }
    else if (p === 0x0F) { this.pf = v; this.map(); } else if (p === 0x20) this.p20 = v;
    else throw Error("puerto " + p.toString(16));
  }
  in(p) {
    if (p >= 0x45 && p <= 0x48) return this.clock() >>> 8 * (p - 0x45) & 255;
    if (p === 6) return this.p6; if (p === 0x0E) return this.pe; if (p === 0x20) return this.p20;
    if (p !== 1) throw Error("lee el puerto " + p.toString(16));
    let v = 255;
    for (const k of this.keys) if (!(this.group >> (k >> 4) & 1)) v &= ~(1 << (k & 15));
    return v;
  }
  lcdWrite(r, v) {
    const R = this.reg;
    if (r !== 0x22) { if (![3, 0x20, 0x21, 0x50, 0x51, 0x52, 0x53].includes(r)) throw Error("registro de pantalla " + r); R[r] = v; if (r === 0x20) this.row = v; if (r === 0x21) this.col = v; return; }
    if (R[3] !== 0x1038) throw Error("modo de pantalla no previsto");
    if (this.row > 239 || this.col > 319) throw Error("pixel fuera de la pantalla");
    this.lcd[this.row * 320 + this.col] = v; this.pixels++;
    if (this.col++ >= R[0x53]) { this.col = R[0x52]; if (this.row++ >= R[0x51]) this.row = R[0x50]; }
  }
  // Una variable de la calculadora, en la RAM: dos bytes de tamaño y sus datos
  ponVariable(nombre, datos) { const a = nombre === "BrisaCfg" ? 0xB000 : 0xB000 - datos.length - 2; this.variables[nombre] = a; this.ram[1].set([datos.length & 255, datos.length >> 8, ...datos], a - 0x8000); return a; }
  // Archivada: en la Flash, tras un encabezado con su nombre; puede seguir en la página siguiente
  archivaVariable(nombre, datos, pagina, dir) {
    const n = [...nombre].map(c => c.charCodeAt(0)), b = [0xFC, 0, 0, 0x15, 0, 0, dir & 255, dir >> 8, pagina, n.length, ...n, datos.length & 255, datos.length >> 8, ...datos]; let i = dir & 16383;
    for (const v of b) { (this.flash[pagina] ??= new Uint8Array(16384).fill(255))[i] = v; if (++i === 16384) { i = 0; pagina++; } }
    this.variables[nombre] = {pagina: b[8], dir};
  }
  variable(nombre) { const a = this.variables[nombre]; if (!a) return null; const m = this.ram[1], i = a - 0x8000, n = m[i] | m[i + 1] << 8; return m.slice(i + 2, i + 2 + n); }
  sistema(n) {
    const nombre = () => String.fromCharCode(...this.ram[1].subarray(0x4AF, 0x4B7)).split("\0")[0];
    if (n === 0x42E8) { const a = this.variables[nombre()]; this.f = a ? 0 : 1; this.b = a?.pagina ?? 0; if (a) this.srr(1, a.dir ?? a); }  // _ChkFindSym
    else if (n === 0x4E4F) this.srr(1, this.ponVariable(nombre(), new Uint8Array(this.rr(2))));  // _CreateAppVar
    else if (n !== 0x54F4) this.done = n;  // _DrawStatusBar no dibuja nada aquí
  }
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
    const o = this.n(), y = o >> 3 & 7, z = o & 7, p = y >> 1;
    if (o >= 0x40 && o < 0x80) { if (o === 0x76) throw Error("halt"); this.s(y, this.g(z)); this.t += y === 6 || z === 6 ? 7 : 4; return; }
    if (o >= 0x80 && o < 0xC0) { this.alu(y, this.g(z)); this.t += z === 6 ? 7 : 4; return; }
    if (o < 0x40) switch (z) {
      case 0: {
        if (o === 0) { this.t += 4; return; }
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
      case 0x37: this.f |= 1; this.t += 4; return;
      case 0x3F: this.f ^= 1; this.t += 4; return;
      case 0xF3: case 0xFB: this.t += 4; return;
      case 0xEF: this.sistema(this.nn()); return;
      case 0xF5: this.push(this.a << 8 | this.f); this.t += 11; return;
      case 0xF1: { const v = this.pop(); this.a = v >> 8; this.f = v & 255; this.t += 10; return; }
      case 0xCB: {
        const q = this.n(), v = this.g(q & 7), k = q >> 3 & 7; this.t += (q & 7) === 6 ? 15 : 8;
        if (q >> 6 === 1) { this.f = this.f & 1 | (v >> k & 1 ? 0 : 64); return; }
        if (q >> 6 === 0 && [2, 3, 4, 7].includes(k)) {  // rl rr sla srl
          const cy = this.f & 1, left = !(k & 1), r = left ? v << 1 & 255 | (k === 2 ? cy : 0) : v >> 1 | (k === 3 ? cy << 7 : 0);
          this.f = (r ? 0 : 64) | (left ? v >> 7 : v & 1); this.s(q & 7, r); return;
        }
        break;
      }
      case 0xED: {
        const q = this.n();
        if (q === 0xB0) {
          let n = this.rr(0) || 65536, a = this.rr(2), d = this.rr(1); this.t += 21 * n - 5;
          while (n--) this.wr(d++, this.rd(a++));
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
  run(ticks) { const end = this.t + ticks; while (this.t < end && this.done === null) this.step(); }
}
// tecla = grupo * 16 + bit
export const TECLAS = {ArrowDown: 0x00, ArrowLeft: 0x01, ArrowRight: 0x02, ArrowUp: 0x03, Enter: 0x10, Escape: 0x16, m: 0x46, M: 0x46};
