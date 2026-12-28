// La calculadora de la vista previa: corre el programa de verdad en el emulador.
import {Calc, TECLAS} from "../nucleo/emulador.js";
import {MARCA_RECUERDO} from "../nucleo/armar.js";
const MHZ = 15e6, COLOR = new Uint32Array(65536);
for (let v = 0; v < 65536; v++) COLOR[v] = 0xFF000000 | Math.round((v & 31) * 255 / 31) << 16 | Math.round((v >> 5 & 63) * 255 / 63) << 8 | Math.round((v >> 11) * 255 / 31);
// La calculadora guarda la hora local, en segundos desde 1997
export const local = ms => Math.floor(ms / 1000) - new Date(ms).getTimezoneOffset() * 60 - 852076800;
const CAMINO = {horario: ["ArrowRight", "ArrowRight", "Enter"], examenes: ["ArrowRight", "Enter"], formulas: ["ArrowDown", "Enter"], tareas: ["ArrowDown", "ArrowRight", "Enter"]};

export class Pantalla {
  constructor(lienzo, {recuerdo, tareas, estado}) {
    this.cx = lienzo.getContext("2d", {alpha: false}); this.img = this.cx.createImageData(320, 240); this.px = new Uint32Array(this.img.data.buffer);
    this.avisos = {recuerdo, tareas, estado}; this.desfase = 0; this.memoria = null; this.calc = null; this.visto = -1; this.viva = false;
    const paso = ahora => { requestAnimationFrame(paso); if (this.viva) this.cuadro(ahora); };
    requestAnimationFrame(paso);
  }
  hora(ms) { this.desfase = ms === null ? 0 : ms - Date.now(); }
  cargar(armado, memoria, seccion) { this.armado = armado; this.memoria = memoria; this.encender(CAMINO[seccion]); }
  encender(camino) {
    const {paginas, prog, inicio, ram, recuerdo, guardado: [, n]} = this.armado, c = this.calc = new Calc(paginas, prog, () => local(Date.now() + this.desfase));
    c.pc = inicio; if (this.memoria?.length === n) c.ponVariable(recuerdo, this.memoria);
    this.viva = true; this.marcas = null; this.avisos.estado("");
    try {
      if (camino) {  // abre la app de la sección sin hacer esperar: corre rápido y sin animaciones
        this.hasta(); const m = c.ram[0], anim = ram.anim - 0xC000, antes = m[anim]; m[anim] = 0;
        for (const k of camino) { c.keys.add(TECLAS[k]); this.hasta(); c.keys.clear(); this.hasta(); }
        m[anim] = antes;
      }
    } catch (e) { this.falla(e); }
    this.antes = performance.now(); this.visto = -1; this.pintar(); this.recordar();
  }
  hasta() { const c = this.calc, fin = c.t + 3 * MHZ; do c.step(); while (c.pc !== this.armado.espera && c.t < fin); }
  falla(e) { this.viva = false; console.error(e); this.avisos.estado("La vista previa se detuvo. Cambia de sección para reiniciarla."); }
  cuadro(ahora) {
    const c = this.calc; c.ram[0][this.armado.ram.quieto - 0xC000] = 0;  // la vista previa no se cierra sola
    try { c.run(Math.min(50, Math.max(0, ahora - this.antes)) * MHZ / 1000); } catch (e) { return this.falla(e); }
    this.antes = ahora; this.pintar(); this.recordar();
    if (c.done !== null) { this.viva = false; this.avisos.estado("Saliste a la calculadora. Presiona ENTER para volver."); }
  }
  pintar() {
    const c = this.calc; if (c.pixels === this.visto) return; this.visto = c.pixels;
    for (let i = 0; i < 76800; i++) this.px[i] = COLOR[c.lcd[i]];
    this.cx.putImageData(this.img, 0, 0);
  }
  recordar() {  // lo que Brisa guarda al salir: tareas marcadas, fondo y ajustes
    const {guardado: [a, n], idTareas, tareas} = this.armado, m = this.calc.ram[0].subarray(a - 0xC000, a - 0xC000 + n);
    if ((m[0] | m[1] << 8) !== MARCA_RECUERDO || (m[2] | m[3] << 8) !== idTareas) return;
    if (!this.memoria || this.memoria.length !== n || m.some((v, i) => v !== this.memoria[i])) { this.memoria = [...m]; this.avisos.recuerdo(this.memoria); }
    const marcas = this.memoria.slice(9, 9 + tareas).join("");
    if (this.marcas !== null && marcas !== this.marcas || this.marcas === null && marcas !== this.armado.marcas) this.avisos.tareas([...marcas].map(v => v === "1"));
    this.marcas = marcas;
  }
  bajar(k) { if (!this.calc) return; if (this.calc.done !== null) { if (k === "Enter") this.encender(); return; } this.calc.keys.add(TECLAS[k]); }
  subir(k) { const c = this.calc; setTimeout(() => c?.keys.delete(TECLAS[k]), 60); }
}
export {TECLAS};
