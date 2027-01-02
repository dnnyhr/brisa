// La calculadora de la vista previa: corre el programa de verdad en el emulador.
import {Calc, TECLAS, ON} from "../nucleo/emulador.js";
import {SISTEMA, PERFIL, OPCIONES, DE_FABRICA, empacarSistema, MARCA_RECUERDO, PRIMERA_MARCA, CASILLAS, NOTA_ENVIADA, comoEscribir, empacarNota, leerNota} from "../nucleo/armar.js";
const MHZ = 15e6, COLOR = new Uint32Array(65536);
for (let v = 0; v < 65536; v++) COLOR[v] = 0xFF000000 | Math.round((v & 31) * 255 / 31) << 16 | Math.round((v >> 5 & 63) * 255 / 63) << 8 | Math.round((v >> 11) * 255 / 31);
// La calculadora guarda la hora local, en segundos desde 1997
export const local = ms => Math.floor(ms / 1000) - new Date(ms).getTimezoneOffset() * 60 - 852076800;
const CAMINO = {horario: ["F3"], tareas: ["F4"], notas: ["F5"], pendientes: ["F1", ...Array(6).fill("ArrowDown"), "Enter"], modulos: ["F1", "Enter"]}, LUGAR = ["curs", "inic", "burb", "anim", "auto", "siem", "soni"], ALPHA = 0x57, SEGUNDA = 0x65, codigo = k => TECLAS[k] ?? k;

const NUMEROS = {0: 0x40, 1: 0x41, 2: 0x31, 3: 0x21, 4: 0x42, 5: 0x32, 6: 0x22, 7: 0x43, 8: 0x33, 9: 0x23, ".": 0x30, "+": 0x11, "-": 0x12, "*": 0x13, "/": 0x14, "^": 0x15, "(": 0x34, ")": 0x24, x: 0x47, X: 0x47};

export class Pantalla {
  constructor(lienzo, {arte, recuerdo, tareas, notas, nota, estado, sistema}) {
    this.cx = lienzo.getContext("2d", {alpha: false}); this.img = this.cx.createImageData(320, 240); this.px = new Uint32Array(this.img.data.buffer);
    this.arte = arte; this.avisos = {recuerdo, tareas, notas, nota, estado, sistema}; this.cola = []; this.desfase = 0; this.memoria = null; this.calc = null; this.visto = -1; this.viva = false;
    const paso = ahora => { requestAnimationFrame(paso); if (this.viva) this.cuadro(ahora); this.avisos.teclas?.(this.calc?.keys); };
    requestAnimationFrame(paso);
  }
  hora(ms) { this.desfase = ms === null ? 0 : ms - Date.now(); }
  // sistema: los ajustes. perfil: la foto de usuario. En Ajustes se ve el inicio de sesión; en las demás secciones se entra sin pasar por él
  cargar(armado, memoria, seccion, {fondo, efecto = null, sistema = null, perfil = null, escritorio = false} = {}) { this.guardarNota(); Object.assign(this, {armado, fondo, efecto, memoria, perfil, sistema: {...DE_FABRICA, ...sistema}}); this.encender(escritorio ? [] : seccion === "general" ? null : CAMINO[seccion] ?? []); }
  encender(camino) {
    const {paginas, prog, inicio, ram, recuerdo, guardado: [, n]} = this.armado, c = this.calc = new Calc({...paginas}, prog, () => local(Date.now() + this.desfase));
    c.ponFoto(this.fondo, 0x20); if (this.efecto) c.ponFoto(this.efecto, 0x3A); if (this.perfil) { c.ponVariable(PERFIL, this.perfil.datos); c.archiva(PERFIL); }
    c.ponVariable(SISTEMA, empacarSistema(camino ? {...this.sistema, cursor: false, inicio: false} : this.sistema));
    c.pc = inicio; if (this.memoria?.length === n) c.ponVariable(recuerdo, this.memoria);
    this.puestas = new Map(); this.avisos.notas().slice(0, CASILLAS.length).forEach(({nota, texto}, i) => { const n = NOTA_ENVIADA + CASILLAS[i]; c.ponVariable(n, empacarNota(texto, this.arte)); c.archiva(n); this.puestas.set(CASILLAS[i], {nota, texto, donde: c.variables[n]}); });
    this.cola = []; this.viva = true; this.entro = false; this.meta = null; this.marcas = null; this.avisos.estado("");
    try {
      if (camino) {  // abre la app de la sección sin hacer esperar: corre rápido y sin animaciones
        this.hasta(); const m = c.ram[0], anim = ram.anim - 0xC000, antes = m[anim]; m[anim] = 0;
        for (const k of camino) { c.keys.add(TECLAS[k]); this.hasta(); c.keys.clear(); this.hasta(); }
        m[anim] = antes; m[ram.curs - 0xC000] = +this.sistema.cursor; m[ram.inic - 0xC000] = +this.sistema.inicio;
      }
    } catch (e) { this.falla(e); }
    this.antes = performance.now(); this.visto = -1; this.pintar(); this.recordar();
  }
  guardarNota() {  // si se estaba escribiendo una nota, la guarda como al presionar CLEAR
    if (!this.viva || !this.escribiendo()) return; const c = this.calc; c.keys.clear(); c.keys.add(TECLAS.Escape); this.hasta(); c.keys.clear(); this.mirarNotas();
  }
  hasta() { const c = this.calc, fin = c.t + 3 * MHZ; do c.step(); while (c.pc !== this.armado.espera && c.t < fin); }
  falla(e) { this.viva = false; console.error(e); this.avisos.estado("La vista previa se detuvo. Cambia de sección para reiniciarla."); }
  cuadro(ahora) {
    const c = this.calc; c.ram[0][this.armado.ram.quieto - 0xC000] = 0;  // la vista previa no se cierra sola
    try { this.seguirRaton(); c.run(Math.min(50, Math.max(0, ahora - this.antes)) * MHZ / 1000);
      // Mientras el cursor se mueve hay un instante en que no está: se muestra el cuadro ya con él
      if (this.ve("curs") && this.ve("pace")) for (let n = 0; n < 60000 && c.pc !== this.armado.simbolos.ptR && c.done === null && !c.apagada; n++) c.step();
    } catch (e) { return this.falla(e); }
    this.antes = ahora; this.pintar(); this.recordar(); this.mirarNotas();
    if (c.apagada) { this.viva = false; this.cx.fillStyle = "#05080c"; this.cx.fillRect(0, 0, 320, 240); return this.avisos.estado("La apagaste. Presiona ON para encenderla."); }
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
    const marcas = this.memoria.slice(PRIMERA_MARCA, PRIMERA_MARCA + tareas).join("");
    if (this.marcas !== null && marcas !== this.marcas || this.marcas === null && marcas !== this.armado.marcas) this.avisos.tareas([...marcas].map(v => v === "1"));
    this.marcas = marcas;
    // Los ajustes que se cambiaron en el panel de control de la vista previa
    const r = this.armado.ram, v = k => this.calc.ram[0][r[k] - 0xC000]; if (!(this.entro ||= !!(v("enini") || v("viva")))) return;  // todavía no los lee
    const ahora = {...Object.fromEntries(OPCIONES.map((k, i) => [k, k === "efecto" ? v(LUGAR[i]) : !!v(LUGAR[i])])), clave: v("clave") | this.calc.ram[0][r.clave + 1 - 0xC000] << 8, apagados: v("mapag")};
    if (Object.keys(ahora).some(k => ahora[k] !== this.sistema[k])) { this.sistema = ahora; this.avisos.sistema({...ahora}); }
  }
  ve(n) { return this.calc.ram[0][this.armado.ram[n] - 0xC000]; }
  // Con el cursor encendido, el ratón de la computadora lo lleva y hace clic. Dice si lo usó
  raton(x, y, clic = false) { if (!this.viva || !this.ve("curs")) return false; this.meta = {x: Math.max(0, Math.min(308, Math.round(x))), y: Math.max(0, Math.min(222, Math.round(y))), clic: clic || !!this.meta?.clic}; return true; }
  seguirRaton() {
    const c = this.calc, t = this.meta; if (!t || c.keys.size || this.atento() !== "espera") return; this.meta = null; const m = c.ram[0], r = this.armado.ram, pon = (n, v) => { m[r[n] - 0xC000] = v; };
    if ((this.ve("px") | m[r.px - 0xBFFF] << 8) !== t.x || this.ve("py") !== t.y) {
      const vuelta = c.pc, pila = c.sp, hasta = f => { for (let n = 0; n < 400000 && !f(); n++) c.step(); };
      if (this.ve("pvis")) { c.push(vuelta); c.pc = this.armado.simbolos.sinFle; hasta(() => c.pc === vuelta && c.sp === pila); }
      const antes = t.x ? t.x - 1 : 1; pon("px", antes & 255); m[r.px - 0xBFFF] = antes >> 8; pon("py", t.y); pon("pace", 0);  // queda a un punto, y el último lo da el programa: así nota sobre qué está
      const k = t.x ? 2 : 1; c.keys.add(k); hasta(() => c.pc === this.armado.simbolos.ptR); c.keys.delete(k); pon("pace", 0);
    }
    if (t.clic) { this.bajar("Enter"); this.subir("Enter"); }
  }
  // Espera un momento a que el programa quede atendiendo el teclado; dice dónde quedó
  atento() { const c = this.calc; for (let n = 0; this.viva && c.done === null && !c.apagada && n < 150000; n++) { if (c.pc === this.armado.teclaN) return "escribe"; if (c.pc === this.armado.espera) return "espera"; c.step(); } return ""; }
  // Con la Calculadora abierta, o al escribir la clave, los números del teclado de la computadora hacen de los de ella
  numero(l) { return this.viva && this.calc.done === null && !this.calc.apagada && this.calc.ram[0][this.armado.ram.todas - 0xC000] ? NUMEROS[l] : undefined; }
  escribiendo() { return this.calc ? this.atento() === "escribe" : false; }
  mirarNotas() {  // las que se escribieron, cambiaron o borraron aquí
    const c = this.calc, cambio = l => c.variables[NOTA_ENVIADA + l] !== this.puestas.get(l)?.donde; if (!CASILLAS.some(cambio) || !this.atento()) return;
    for (const l of CASILLAS.filter(cambio)) {
      const n = NOTA_ENVIADA + l, v = c.variable(n), texto = v && leerNota(v, this.arte), p = this.puestas.get(l), nota = this.avisos.nota(p?.nota ?? null, p?.texto, texto);
      if (v) this.puestas.set(l, {nota, texto, donde: c.variables[n]}); else this.puestas.delete(l);
    }
  }
  // Escribe una letra del teclado de la computadora con las teclas de la calculadora: ALPHA para la capa, la tecla, y 2ND para sus variantes
  letra(l) { const q = comoEscribir(l); if (!q) return; this.cola.push(q); if (this.cola.length === 1) this.teclear(); }
  async teclear() {
    const c = this.calc, v = n => c.ram[0][this.armado.ram[n] - 0xC000], capa = () => v("nmay");
    const ve = async n => { for (let i = 0; v("tecn") !== n && i < 100; i++) await new Promise(r => setTimeout(r, 10)); }, toca = async k => { c.keys.add(k); await ve(k >> 4 << 3 | k & 7); c.keys.delete(k); await ve(255); };  // la suelta cuando el programa ya la vio
    while (this.cola.length && c === this.calc && this.escribiendo()) {
      const q = this.cola[0]; for (let n = 0; capa() !== q.capa && n < 3; n++) await toca(ALPHA);
      await toca(q.tecla); for (let n = 0; n < q.vueltas; n++) await toca(SEGUNDA); this.cola.shift();
    }
    if (c === this.calc) this.cola = [];
  }
  bajar(k) {
    const c = this.calc; if (!c) return; if (c.done !== null) { if (k === "Enter" || k === ON) this.encender(); return; }
    if (c.apagada) { if (k === ON) { c.enciende(); c.keys.clear(); this.viva = true; this.antes = performance.now(); this.visto = -1; this.avisos.estado(""); } return; }
    c.leidas.delete(codigo(k)); c.keys.add(codigo(k));
  }
  // La suelta cuando el programa ya la vio: si estaba dibujando, un toque corto se perdería. Una que no se usa ahí se suelta una décima después, con el programa ya desocupado: así no se junta con la siguiente
  subir(k) {
    const c = this.calc, q = codigo(k), fin = performance.now() + 2000; let libre = 0; if (!c?.keys.has(q)) return;
    const v = n => c.ram[0][this.armado.ram[n] - 0xC000], flecha = q < 4 && v("curs") && v("pvis"), mira = () => { if (c !== this.calc || q === ON || this.atento() && ++libre > 5 || flecha && v("pace") || c.t - (c.leidas.get(q) ?? Infinity) > .1 * MHZ || v("tec") || v("tecn") === (q >> 4 << 3 | q & 7) || performance.now() > fin) c.keys.delete(q); else setTimeout(mira, flecha ? 5 : 20); }; if (flecha) mira(); else setTimeout(mira, 60);
  }
}
export {TECLAS, ON};
