// Una calculadora de mentira con Brisa, para las pruebas: se le manda un fondo, como hace la app, y se usa con teclas.
import fs from "node:fs";
import {Calc, TECLAS} from "../web/nucleo/emulador.js";
import {abrirArte} from "../web/nucleo/arte.js";
import {armar, empacarNota, empacarSistema, DE_FABRICA} from "../web/nucleo/armar.js";
import {leerDocumento, revisar, DISENO} from "../web/nucleo/datos.js";
import {fondoDeFoto} from "../web/nucleo/fondos.js";
import {empacarFondo, empacarEfecto} from "../web/nucleo/escritorio.js";
const leer = f => fs.readFileSync(new URL(f, import.meta.url), "utf8");
export const arte = abrirArte(JSON.parse(leer("../web/nucleo/arte.json"))), programa = leer("../web/nucleo/brisa.asm"), segundos = iso => Date.parse(iso + "Z") / 1000 - Date.UTC(1997, 0, 1) / 1000;
export const limpio = revisar(leerDocumento(JSON.parse(leer("datos.json"))), arte).limpio, BRISA = armar(limpio, {programa, arte});
// cual: el efecto. con: el arte, si lleva otros colores o adornos
export function fondoDe(nombre = "Paisaje", diseno = DISENO, cual = 0, con = arte) { const f = arte.fondos.find(f => f.nombre === nombre), q = {nombre, ...fondoDeFoto(f.rgb, con, diseno, f.letras ?? "claro", cual)}; return {...empacarFondo(q, con), q, efecto: empacarEfecto(q)}; }
// con: lo que llega de la app antes de abrir. m.press(tecla) usa una tecla; m.log dice lo que se escribió desde la última
export function maquina({D = BRISA, fondo, iso = "2026-12-28T10:41:00", sistema = {}, antes = () => {}, basta = null}) {
  const m = {t: segundos(iso), log: [], D}, c = m.c = new Calc(D.paginas, D.prog, () => m.t); c.pc = D.inicio;
  if (fondo) c.ponFoto(fondo); if (fondo?.efecto) c.ponFoto(fondo.efecto, 0x3A); limpio.notas.forEach((n, i) => { const k = "BrisaN" + String.fromCharCode(65 + i); c.ponVariable(k, empacarNota(n.texto, arte)); c.archiva(k); });
  c.ponVariable("BrisaSis", empacarSistema({...DE_FABRICA, inicio: false, animaciones: false, ...sistema})); antes(c);
  m.v = n => c.ram[0][D.ram[n] - 0xC000]; m.set = (n, v) => { c.ram[0][D.ram[n] - 0xC000] = v; };
  const vivo = () => c.done === null && !c.apagada && !m.log.includes(basta);
  m.idle = (n = 1) => { for (; n && vivo(); n--) { let k = 0; m.set("quieto", 0); do { if (c.pc === D.texto) { let s = "", a = c.h << 8 | c.l; for (; c.rd(a) !== 255; a++) s += D.signos[c.rd(a)]; m.log.push(s); } c.step(); if (++k > 9e7) throw Error("no termina, en " + c.pc.toString(16)); } while (vivo() && c.pc !== D.espera && c.pc !== D.teclaN && c.pc !== D.salir); } return m; };
  m.press = (...teclas) => { for (const k of teclas) { m.log = []; c.keys.add(TECLAS[k] ?? k); m.idle(2); c.keys.clear(); m.idle(3); } return m; };
  m.foto = () => c.lcd.slice(); return m.idle(3);
}
// Cuántos puntos cambiaron, y el rectángulo donde están
export function cambio(a, b) { let n = 0, x0 = 320, y0 = 240, x1 = -1, y1 = -1; a.forEach((v, i) => { if (v === b[i]) return; n++; const x = i % 320, y = i / 320 | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }); return {n, x0, y0, x1, y1}; }
