// Prepara arte.json (dibujos y letras ya hechos por arte/dibujar.py)
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
// Una capa con mucho vacío: cuántos puntos vacíos, cuántos no (tres bytes cada número), y estos con sus cuatro bytes
function ralo(s, puntos) { const d = bytes(s), o = new Uint8Array(puntos * 4), n = i => d[i] | d[i + 1] << 8 | d[i + 2] << 16; for (let i = 0, k = 0; i < d.length;) { k += n(i) * 4; const m = n(i + 3) * 4; o.set(d.subarray(i + 6, i + 6 + m), k); k += m; i += 6 + m; } return o; }
export function abrirArte(j) {
  const p = j.piezas;
  return {...j, menu: bytes(j.menu), apps: bytes(j.apps), pomo: bytes(j.pomo), bola: bytes(j.bola), hojas: j.hojas.map(bytes), usuarios: j.usuarios.map(([n, b]) => [n, bytes(b)]),
    efectos: j.efectos.map(e => ({...e, puntos: bytes(e.puntos)})),
    fuentes: j.fuentes.map(f => ({...f, pagina: bytes(f.pagina)})),
    fondos: j.fondos.map(f => ({...f, rgb: bytes(f.rgb)})),
    piezas: {accesos: p.accesos.map(a => ({...a, claro: a.claro.map(s => ralo(s, 4800)), oscuro: a.oscuro.map(s => ralo(s, 4800))})), ...Object.fromEntries(["reloj", "pecera", "luna", "mes"].map(k => [k, ralo(p[k], 108 * 88)])), ...Object.fromEntries(["cristal", "pomodoro", "porhacer"].map(k => [k, ralo(p[k], 108 * 44)])), barra: ralo(p.barra, 320 * 40), marco: ralo(p.marco, 108 * 88), planta: ralo(p.planta, 76 * 88), lava: ralo(p.lava, 52 * 88), disco: ralo(p.disco, 72 * 72), vinil: ralo(p.vinil, 72 * 72)},
    adornos: {marco: {mascara: bytes(j.adornos.marco.mascara), brillo: ralo(j.adornos.marco.brillo, 108 * 88)}, ...Object.fromEntries(["lava", "disco", "vinil"].map(k => { const a = j.adornos[k]; return [k, {...a, datos: ralo(a.datos, a.cuadros * a.parte[2] * a.parte[3])}]; }))},
    peces: {...j.peces, datos: bytes(j.peces.datos)},
    capas: Object.fromEntries(Object.entries(j.capas).map(([k, v]) => [k, bytes(v)]))};
}
