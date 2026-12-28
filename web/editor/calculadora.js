// Reconoce la calculadora por USB y abre la conexión cuando hay que enviarle algo. Mientras solo mira, no lee ni cambia nada.
import {nativo, pedir} from "./almacen.js";
import {Enlace} from "./usb.js";
// Texas Instruments también hace chips de hubs USB: sus calculadoras usan los números de producto 0xE000 en adelante
const TI = 0x0451, esCalculadora = d => d.vendorId === TI && d.productId >> 12 === 0xE;
export const compatible = nombre => /TI-84 Plus C\b/i.test(nombre ?? "");

export async function vigilar(avisar) {
  if (nativo) {
    let antes; const ver = c => { const k = c?.nombre ?? ""; if (k !== antes) { antes = k; avisar({modo: "app", conectada: c ?? null}); } }, mirar = async () => ver(await pedir("calculadora"));
    addEventListener("brisa-usb", e => ver(e.detail)); await mirar();
    setInterval(() => { mirar().catch(() => {}); }, 3000);  // por si algún aviso del sistema se pierde
    return null;
  }
  if (!navigator.usb) { avisar({modo: "sin", conectada: null}); return null; }
  const mirar = async () => { const d = (await navigator.usb.getDevices()).find(esCalculadora); avisar({modo: "web", conectada: d ? {nombre: d.productName || "Calculadora TI"} : null}); };
  navigator.usb.addEventListener("connect", mirar); navigator.usb.addEventListener("disconnect", mirar); await mirar();
  return async () => { try { await navigator.usb.requestDevice({filters: [0xE003, 0xE008].map(productId => ({vendorId: TI, productId}))}); } catch (e) { if (e.name !== "NotFoundError") throw e; } await mirar(); };
}

// Los bytes viajan por la app de Mac o por el USB del navegador
const a64 = b => btoa(String.fromCharCode(...b)), de64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), CORTE = "La calculadora se desconectó.";
async function porApp(reiniciar) {
  await pedir("usb-abrir", {reiniciar});
  return {escribir: b => pedir("usb-escribir", {datos: a64(b)}), leer: async ms => de64(await pedir("usb-leer", {espera: ms / 1000})), cerrar: () => pedir("usb-cerrar")};
}
async function porNavegador(reiniciar) {
  const d = (await navigator.usb.getDevices()).find(esCalculadora); if (!d) throw Error("No encuentro la calculadora.");
  try { await d.open(); if (reiniciar) await d.reset(); if (!d.configuration) await d.selectConfiguration(1); await d.claimInterface(0); }
  catch { await d.close().catch(() => {}); throw Error("El navegador no pudo abrir la calculadora. Cierra otros programas que la estén usando."); }
  const conTope = (p, ms) => { let r; return Promise.race([p.catch(() => { throw Error(CORTE); }), new Promise((_, no) => { r = setTimeout(() => no(Error("tiempo")), ms); })]).finally(() => clearTimeout(r)); };
  return {escribir: async b => { if ((await conTope(d.transferOut(2, b), 5000)).status !== "ok") throw Error(CORTE); },
    leer: async ms => { const r = await conTope(d.transferIn(1, 512), ms); if (r.status !== "ok") throw Error(CORTE); return new Uint8Array(r.data.buffer, r.data.byteOffset, r.data.byteLength); }, cerrar: () => d.close()};
}
// Si no contesta, reinicia la conexión una vez: puede haber quedado una sesión a medias
export async function abrirEnlace(abrir = nativo ? porApp : porNavegador, descanso) {
  for (const reiniciar of [false, true]) {
    let t; try { t = await abrir(reiniciar); return await Enlace.abrir(t, descanso); }
    catch (e) { await t?.cerrar().catch(() => {}); if (reiniciar || !t) throw e; }
  }
}
