// Dónde se guarda todo: en la app de Mac, un archivo; en el navegador, su memoria local. Nada sale del equipo.
const puente = globalThis.webkit?.messageHandlers?.brisa, CLAVE = "brisa", ANTES = "brisa-anterior";
export const nativo = !!puente;
export const pedir = (accion, datos = {}) => puente.postMessage({accion, ...datos}).catch(e => { throw Error(String(e?.message ?? e)); });

// Devuelve los textos guardados, del más reciente al más viejo
export async function leer() {
  if (nativo) { const r = await pedir("leer"); return [r.actual, r.anterior].filter(Boolean); }
  return [localStorage.getItem(CLAVE), localStorage.getItem(ANTES)].filter(Boolean);
}
// Una copia de cómo estaba todo al abrir, por si algo sale mal
export async function respaldar(texto) { if (nativo) await pedir("respaldar", {texto}); else localStorage.setItem(ANTES, texto); }
export async function guardar(texto) {
  if (nativo) return pedir("guardar", {texto});
  try { localStorage.setItem(CLAVE, texto); } catch { throw Error("El navegador no tiene espacio para guardar. Quita una foto o exporta un respaldo."); }
}
export async function exportar(nombre, texto) {
  if (nativo) return pedir("exportar", {nombre, texto});
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([texto], {type: "application/json"})); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return true;
}
