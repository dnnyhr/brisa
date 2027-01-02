// Prepara una foto: la recorta a la forma de la pantalla y la guarda pequeña. Al redibujarla se pierden los datos de la cámara (lugar, fecha).
import {letrasPara, fotoDeUsuario} from "../nucleo/fondos.js";
const listos = new Map();
async function abrir(url) { const i = new Image(); i.src = url; try { await i.decode(); } catch { throw Error("No pude leer esa imagen. Prueba con una foto JPG o PNG."); } return i; }
function encajar(origen, w, h, W, H) {
  let paso = origen, k = Math.max(W / w, H / h), ancho = W / k, alto = H / k, x = (w - ancho) / 2, y = (h - alto) / 2;
  const lienzo = (a, b) => Object.assign(document.createElement("canvas"), {width: a, height: b});
  for (;;) {  // de mitad en mitad, para que no salgan bordes dentados
    const ultimo = ancho <= W * 2, a = ultimo ? W : Math.round(ancho / 2), b = ultimo ? H : Math.round(alto / 2), c = lienzo(a, b), cx = c.getContext("2d", {willReadFrequently: true});
    cx.imageSmoothingQuality = "high"; cx.fillStyle = "#fff"; cx.fillRect(0, 0, a, b); cx.drawImage(paso, x, y, ancho, alto, 0, 0, a, b);
    if (ultimo) return c; paso = c; x = y = 0; ancho = a; alto = b;
  }
}
export async function prepararFoto(archivo) {
  if (archivo.size > 80 * 1024 * 1024) throw Error("Esa foto es demasiado grande.");
  const url = URL.createObjectURL(archivo);
  try { const i = await abrir(url); return encajar(i, i.naturalWidth, i.naturalHeight, 640, 480).toDataURL("image/jpeg", .9); } finally { URL.revokeObjectURL(url); }
}
// La foto de usuario: el cuadrado del centro. Brisa la usa a 60 por 60
export async function prepararPerfil(archivo) {
  if (archivo.size > 80 * 1024 * 1024) throw Error("Esa foto es demasiado grande.");
  const url = URL.createObjectURL(archivo);
  try { const i = await abrir(url); return encajar(i, i.naturalWidth, i.naturalHeight, 240, 240).toDataURL("image/jpeg", .9); } finally { URL.revokeObjectURL(url); }
}
// Lo que se elige, listo para la calculadora: sus colores (512) y sus puntos. null si no se ha elegido nada
export async function hojaDePerfil(perfil, arte) {
  if (!perfil) return null; if (!perfil.startsWith("data:")) return arte.usuarios.find(([n]) => n === perfil)[1];
  const clave = "perfil" + perfil; if (!listos.has(clave)) {
    const i = await abrir(perfil), d = encajar(i, i.naturalWidth, i.naturalHeight, 60, 60).getContext("2d").getImageData(0, 0, 60, 60).data, rgb = new Uint8Array(10800);
    for (let k = 0; k < 3600; k++) { rgb[k * 3] = d[k * 4]; rgb[k * 3 + 1] = d[k * 4 + 1]; rgb[k * 3 + 2] = d[k * 4 + 2]; }
    listos.set(clave, fotoDeUsuario(rgb));
  }
  return listos.get(clave);
}
// Cómo se verá en la calculadora
export function pintarPerfil(lienzo, hoja) {
  const cx = lienzo.getContext("2d"), img = cx.createImageData(60, 60);
  for (let i = 0; i < 3600; i++) { const k = hoja[512 + i], v = hoja[k] << 8 | hoja[256 + k]; img.data.set([(v >> 11) * 255 / 31, (v >> 5 & 63) * 255 / 63, (v & 31) * 255 / 31, 255], i * 4); }
  cx.putImageData(img, 0, 0);
}
// Imagen para el fondo del editor: se achica si hace falta, sin recortarla
export async function prepararPaisaje(archivo) {
  const url = URL.createObjectURL(archivo);
  try { const i = await abrir(url), k = Math.min(1, 2000 / Math.max(i.naturalWidth, i.naturalHeight)), W = Math.round(i.naturalWidth * k), H = Math.round(i.naturalHeight * k); return encajar(i, i.naturalWidth, i.naturalHeight, W, H).toDataURL("image/jpeg", .85); } finally { URL.revokeObjectURL(url); }
}
// Los puntos de una foto guardada, o de un fondo de Brisa, a 320 por 240
export async function rgbDe(fondo) {
  if (fondo.rgb) return fondo.rgb;
  if (!listos.has(fondo.imagen)) { listos.set(fondo.imagen, await puntos(fondo.imagen, 320, 240)); if (listos.size > 8) listos.delete(listos.keys().next().value); }
  return listos.get(fondo.imagen);
}
async function puntos(url, W, H) {
  const i = await abrir(url), d = encajar(i, i.naturalWidth, i.naturalHeight, W, H).getContext("2d").getImageData(0, 0, W, H).data, rgb = new Uint8Array(W * H * 3);
  for (let k = 0; k < W * H; k++) { rgb[k * 3] = d[k * 4]; rgb[k * 3 + 1] = d[k * 4 + 1]; rgb[k * 3 + 2] = d[k * 4 + 2]; } return rgb;
}
// La foto del portarretratos: 108 por 88 puntos en la calculadora
export async function prepararRetrato(archivo) {
  if (archivo.size > 80 * 1024 * 1024) throw Error("Esa foto es demasiado grande.");
  const url = URL.createObjectURL(archivo);
  try { const i = await abrir(url); return encajar(i, i.naturalWidth, i.naturalHeight, 432, 352).toDataURL("image/jpeg", .9); } finally { URL.revokeObjectURL(url); }
}
export const puntosDeRetrato = url => puntos(url, 108, 88);
export const letrasDe = (fondo, rgb, diseno, letras) => letras || fondo.letras || letrasPara(rgb, diseno);
