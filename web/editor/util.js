export const $ = id => document.getElementById(id);
export function h(tag, props = {}, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (v !== undefined && v !== false && v !== null) {
    if (k.startsWith("on") || k in e && k !== "list" && k !== "style") e[k] = v; else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...hijos.flat(3).filter(x => x !== null && x !== undefined && x !== false)); return e;
}
export const icono = (cual, tam = 28) => h("img", {src: `marca/icono-${cual}.svg`, alt: "", width: tam, height: tam});
export const hoy = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
export function cuanto(fecha) {
  const n = Math.round((Date.parse(fecha) - Date.parse(hoy())) / 864e5); if (isNaN(n)) return "";
  return n === 0 ? "hoy" : n === 1 ? "mañana" : n === -1 ? "ayer" : n > 0 ? `en ${n} días` : `hace ${-n} días`;
}
export const minutos = s => +s.slice(0, 2) * 60 + +s.slice(3), horaDe = m => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
