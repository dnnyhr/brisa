// Reconoce la calculadora por USB. Solo mira qué hay conectado: no abre la conexión, no lee ni cambia nada.
import {nativo, pedir} from "./almacen.js";
// Texas Instruments también hace chips de hubs USB: sus calculadoras usan los números de producto 0xE000 en adelante
const TI = 0x0451, esCalculadora = d => d.vendorId === TI && d.productId >> 12 === 0xE;
export const compatible = nombre => /TI-84 Plus C\b/i.test(nombre ?? "");

export async function vigilar(avisar) {
  if (nativo) {
    addEventListener("brisa-usb", e => avisar({modo: "app", conectada: e.detail}));
    avisar({modo: "app", conectada: await pedir("calculadora")}); return null;
  }
  if (!navigator.usb) { avisar({modo: "sin", conectada: null}); return null; }
  const mirar = async () => { const d = (await navigator.usb.getDevices()).find(esCalculadora); avisar({modo: "web", conectada: d ? {nombre: d.productName || "Calculadora TI"} : null}); };
  navigator.usb.addEventListener("connect", mirar); navigator.usb.addEventListener("disconnect", mirar); await mirar();
  return async () => { try { await navigator.usb.requestDevice({filters: [0xE003, 0xE008].map(productId => ({vendorId: TI, productId}))}); } catch (e) { if (e.name !== "NotFoundError") throw e; } await mirar(); };
}
