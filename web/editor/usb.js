// Habla con la calculadora por USB (protocolo DirectUSB de la TI-84 Plus C Silver Edition). No sabe cómo viajan los bytes: eso lo hace
// un transporte con escribir(bytes), leer(milisegundos) y cerrar(). El formato sale de la documentación pública de Benjamin Moody y del proyecto tilibs.
export const INCOMPLETA = "Llegó una variable incompleta.";
const PING = 1, PEDIR = 7, PARAMETROS = 8, LISTA = 9, FICHA = 0x0A, AVISO = 0x0B, PEDIR_VAR = 0x0C, DATOS = 0x0D, PONER = 0x0E, CAMBIAR = 0x10, MODO = 0x12, BIEN = 0xAA00, ESPERA = 0xBB00, FIN = 0xDD00, FALLA = 0xEE00;
const TAMANO = 1, TIPO = 2, ARCHIVADA = 3, VERSION = 8, CLASE = 0x11;
export const APPVAR = 0x15, APP = 0x24, P = {RAM: 0x0E, FLASH: 0x11, BATERIA: 0x2D, RELOJ: 0x25};
const w = n => [n >> 8 & 255, n & 255], dw = n => [n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255], num = b => b.reduce((n, v) => n * 256 + v, 0);
const nombre = n => { const b = [...new TextEncoder().encode(n)]; return [0, b.length, ...b, 0]; }, pausa = ms => new Promise(r => setTimeout(r, ms));

export class ErrorCalculadora extends Error { constructor(codigo) { super(`La calculadora respondió con el error ${codigo.toString(16)}.`); this.codigo = codigo; } }

export class Enlace {
  constructor(transporte, descanso = 300) { this.t = transporte; this.buf = []; this.max = 250; this.descanso = descanso; this.tope = 2500; }
  static async abrir(transporte, descanso) {
    const e = new Enlace(transporte, descanso);
    await e.crudo(1, dw(1024)); const [k, d] = await e.recibirCrudo(); if (k !== 2) throw Error("La calculadora no contestó como se esperaba.");
    e.max = Math.min(num(d), 250); await e.enviar(PING, [3, 1, 0, 0, 0x07D0].flatMap(w)); await e.recibir(MODO); e.tope = 8000; return e;
  }
  // Paquetes: largo, clase y contenido
  crudo(clase, datos) { return this.t.escribir(Uint8Array.from([...dw(datos.length), clase, ...datos])); }
  async leer(n) { while (this.buf.length < n) this.buf.push(...await this.t.leer(this.tope)); return this.buf.splice(0, n); }
  async recibirCrudo() { const c = await this.leer(5), n = num(c.slice(0, 4)); if (n > 1024) throw Error("Llegó un paquete dañado."); return [c[4], await this.leer(n)]; }
  // Mensajes: uno o varios paquetes; cada uno se confirma
  async enviar(tipo, datos = []) {
    const m = [...dw(datos.length), ...w(tipo), ...datos];
    for (let i = 0; i < m.length; i += this.max) { await this.crudo(i + this.max < m.length ? 3 : 4, m.slice(i, i + this.max)); const [k] = await this.recibirCrudo(); if (k !== 5) throw Error("La calculadora no confirmó los datos."); }
  }
  async recibir(...esperados) {
    for (;;) {
      const m = []; for (;;) { const [k, d] = await this.recibirCrudo(); if (k !== 3 && k !== 4) throw Error("Llegó un paquete inesperado."); await this.crudo(5, [0xE0, 0]); m.push(...d); if (k === 4) break; }
      const n = num(m.slice(0, 4)), tipo = num(m.slice(4, 6)), datos = m.slice(6); if (datos.length !== n) throw Error("Llegó un mensaje incompleto.");
      if (tipo === ESPERA) { await pausa(Math.min(num(datos.slice(0, 4)), 400000) / 1000); continue; }
      if (tipo === FALLA) throw new ErrorCalculadora(num(datos.slice(0, 2)));
      if (!esperados.includes(tipo)) throw Error("La calculadora contestó otra cosa."); return [tipo, datos];
    }
  }
  respiro() { return pausa(this.descanso); }  // se traba si dos operaciones van sin pausa

  async parametros(...ids) {
    await this.respiro(); await this.enviar(PEDIR, [...w(ids.length), ...ids.flatMap(w)]); const [, d] = await this.recibir(PARAMETROS), r = {}; let i = 2;
    for (let n = num(d.slice(0, 2)); n--;) { const id = num(d.slice(i, i + 2)), mal = d[i + 2]; i += 3; r[id] = null; if (!mal) { const t = num(d.slice(i, i + 2)); r[id] = num(d.slice(i + 2, i + 2 + t)); i += 2 + t; } }
    return r;
  }
  async variables() {
    await this.respiro(); await this.enviar(LISTA, [...dw(3), ...[TAMANO, TIPO, ARCHIVADA].flatMap(w), 0, 1, 0, 1, 0, 1, 1]); const out = [];
    for (;;) {
      const [tipo, d] = await this.recibir(FICHA, FIN); if (tipo === FIN) return out;
      let i = 1 + (d[0] ? d[0] + 1 : 0); const largo = d[i], n = new TextDecoder().decode(Uint8Array.from(d.slice(i + 1, i + 1 + largo))).trimEnd(), a = {}; i += 1 + (largo ? largo + 1 : 0);
      let k = num(d.slice(i, i + 2)); i += 2; while (k--) { const id = num(d.slice(i, i + 2)), mal = d[i + 2]; i += 3; if (!mal) { const t = num(d.slice(i, i + 2)); a[id] = d.slice(i + 2, i + 2 + t); i += 2 + t; } }
      out.push({nombre: n, tipo: a[TIPO]?.at(-1), bytes: num(a[TAMANO] ?? []), archivada: !!a[ARCHIVADA]?.[0]});
    }
  }
  // El contenido de una AppVar, sin los dos bytes de tamaño con que viaja
  async leerVariable(n) {
    await this.respiro(); await this.enviar(PEDIR_VAR, [...nombre(n), 1, 255, 255, 255, 255, ...[3, ARCHIVADA, VERSION, TAMANO, 1, CLASE, 4].flatMap(w), 0xF0, 7, 0, APPVAR, 0, 0]);
    await this.recibir(FICHA); const [, d] = await this.recibir(DATOS), t = d[0] | d[1] << 8; if (t !== d.length - 2) throw Error(INCOMPLETA); return Uint8Array.from(d.slice(2));
  }
  async escribirVariable(n, datos, archivada = false) {
    const d = [datos.length & 255, datos.length >> 8, ...datos];
    await this.respiro(); await this.enviar(AVISO, [...nombre(n), ...dw(d.length), 1, ...[3, TIPO, 4].flatMap(w), 0xF0, 0x0B, 0, APPVAR, ...w(ARCHIVADA), ...w(1), +archivada, ...w(VERSION), ...w(4), 0, 0, 0, 0]);
    await this.recibir(BIEN); await this.enviar(DATOS, d); await this.recibir(BIEN); await this.enviar(FIN);
  }
  async borrarVariable(n) { await this.respiro(); await this.enviar(CAMBIAR, [...nombre(n), ...[1, TIPO, 4].flatMap(w), 0xF0, 0x0B, 0, APPVAR, 1, 0, 0, 0, 0]); await this.recibir(BIEN); }
  async ponerReloj(segundos) { await this.respiro(); await this.enviar(PONER, [...w(P.RELOJ), ...w(4), ...dw(segundos)]); await this.recibir(BIEN); }
  async cerrar() { await this.respiro(); await this.t.cerrar(); }
}
