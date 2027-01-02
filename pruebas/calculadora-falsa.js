// Una calculadora de mentira que habla por USB como la real, para probar el envío sin tocar ninguna.
// variables: [{nombre, tipo, datos, archivada}]. fallas: {mudo, corte: n, pierde, borde: {nombre: veces}}. borde: las primeras veces que se escribe queda entre dos páginas, y la real devuelve otra cosa al leerla
export function calculadoraFalsa({variables = [], ram = 21000, flash = 3000000, fallas = {}} = {}) {
  const w = n => [n >> 8 & 255, n & 255], dw = n => [n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255], num = b => b.reduce((n, v) => n * 256 + v, 0);
  const c = {variables, reloj: null, sesiones: 0, escrito: [], borrado: [], abiertas: 0}; let salida, porConfirmar, junto, rts, ultimo;
  const crudo = (clase, d) => salida.push(...dw(d.length), clase, ...d);
  const sigue = () => { if (porConfirmar.length) crudo(...porConfirmar.shift()); };
  const manda = (tipo, d) => { const m = [...dw(d.length), ...w(tipo), ...d], libre = !porConfirmar.enviando; for (let i = 0; i < m.length; i += 250) porConfirmar.push([i + 250 < m.length ? 3 : 4, m.slice(i, i + 250)]); if (libre) { porConfirmar.enviando = true; sigue(); } };
  const ficha = v => { const n = [...new TextEncoder().encode(v.nombre)], bytes = v.datos ? v.datos.length + 2 : v.bytes; return [0, n.length, ...n, 0, ...w(3), ...w(1), 0, ...w(4), ...dw(bytes), ...w(2), 0, ...w(4), 0xF0, 7, 0, v.tipo, ...w(3), 0, ...w(1), +!!v.archivada]; };
  const mensaje = (tipo, d) => {
    if (tipo === 1) { c.sesiones++; return manda(0x12, [0, 0, 0, 0, 0, 0]); }
    if (tipo === 9) { for (const v of c.variables) manda(0x0A, ficha(v)); return manda(0xDD00, []); }
    if (tipo === 7) { const r = []; for (let i = 2; i < d.length; i += 2) { const id = num(d.slice(i, i + 2)); r.push(...w(id), ...(id === 0x25 && c.reloj !== null && !fallas.relojMudo ? [0, ...w(4), ...dw(c.reloj + (fallas.relojMal ?? 0))] : id === 0x0E || id === 0x11 ? [0, ...w(8), 0, 0, 0, 0, ...dw(id === 0x0E ? ram : flash)] : [1])); } return manda(8, [...d.slice(0, 2), ...r]); }
    if (tipo === 0x0C) { const n = new TextDecoder().decode(Uint8Array.from(d.slice(2, 2 + d[1]))), v = c.variables.find(v => v.nombre === n && v.tipo === d.at(-3)); if (!v) return manda(0xEE00, [0, 0x0D]); manda(0x0A, ficha(v)); if (v.borde) return manda(0x0D, [21, 21, 0, 0, 1, 64, 32, 7, ...v.datos].slice(0, v.datos.length + 2)); return manda(0x0D, [v.datos.length & 255, v.datos.length >> 8, ...v.datos]); }
    if (tipo === 0x0B) { const l = d[1]; rts = {nombre: new TextDecoder().decode(Uint8Array.from(d.slice(2, 2 + l))), bytes: num(d.slice(3 + l, 7 + l)), tipo: d[17 + l], archivada: !!d[22 + l]}; manda(0xBB00, dw(1000)); return manda(0xAA00, [1]); }
    if (tipo === 0x0D) {
      if (!rts || d.length !== rts.bytes || (d[0] | d[1] << 8) !== d.length - 2) return manda(0xEE00, [0, 8]);
      const datos = Uint8Array.from(d.slice(2)); if (fallas.pierde) datos[30] ^= 1; c.variables = [...c.variables.filter(v => v.nombre !== rts.nombre || v.tipo !== rts.tipo), {nombre: rts.nombre, tipo: rts.tipo, datos, archivada: rts.archivada, borde: fallas.borde?.[rts.nombre] > 0 && fallas.borde[rts.nombre]-- > 0}]; c.escrito.push(rts.nombre); if (fallas.lleno && c.escrito.length > fallas.lleno) throw Error("La calculadora se desconectó."); return manda(0xAA00, [1]);
    }
    if (tipo === 0x0E) { if (fallas.reloj) return manda(0xEE00, [0, 4]); c.reloj = num(d.slice(4)); return manda(0xAA00, [1]); }
    if (tipo === 0x10) { const n = new TextDecoder().decode(Uint8Array.from(d.slice(2, 2 + d[1]))), v = c.variables.find(v => v.nombre === n && v.tipo === d[d[1] + 12]); if (!v) return manda(0xEE00, [0, 0x0D]); if (!fallas.noBorra) c.variables = c.variables.filter(x => x !== v); c.borrado.push(n); return manda(0xAA00, [1]); }
    if (tipo !== 0xDD00) throw Error("mensaje desconocido " + tipo.toString(16));
  };
  c.crudos = []; let entregas = 0;
  c.abrir = async reiniciar => {
    salida = []; porConfirmar = []; junto = []; ultimo = 0; c.abiertas++; c.reinicio = reiniciar;
    return {
      escribir: async b => {
        b = [...b]; c.crudos.push(b); if (fallas.mudo || fallas.trabada && !reiniciar) return; const n = num(b.slice(0, 4)), clase = b[4], d = b.slice(5); if (n !== d.length || n > 250) throw Error("paquete mal hecho");
        if (clase === 1) return crudo(2, dw(1023)); if (clase === 5) { if (num(d) !== 0xE000) throw Error("confirmación mal hecha"); if (porConfirmar.length) sigue(); else porConfirmar.enviando = false; return; }
        if (porConfirmar.enviando) throw Error("habló sin esperar"); junto.push(...d); crudo(5, [0xE0, 0]); if (clase === 4) { const m = junto; junto = []; if (num(m.slice(0, 4)) !== m.length - 6) throw Error("mensaje mal hecho"); mensaje(num(m.slice(4, 6)), m.slice(6)); }
      },
      // entrega en pedazos de 64 bytes, como el cable
      leer: async () => { if (fallas.corte && ++entregas > fallas.corte) throw Error("La calculadora se desconectó."); if (!salida.length) throw Error("tiempo"); return Uint8Array.from(salida.splice(0, 64)); },
      cerrar: async () => { c.abiertas--; }
    };
  };
  return c;
}
