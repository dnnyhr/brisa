// Prepara arte.json (dibujos y letras ya hechos por arte/dibujar.py)
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export function abrirArte(j) {
  return {...j, pasos: bytes(j.pasos), menu: bytes(j.menu), apps: bytes(j.apps),
    fuentes: j.fuentes.map(f => ({...f, pagina: bytes(f.pagina)})),
    temas: j.temas.map(t => ({...t, paginas: t.paginas.map(bytes), titulos: bytes(t.titulos)})),
    capas: Object.fromEntries(Object.entries(j.capas).map(([k, v]) => [k, bytes(v)]))};
}
