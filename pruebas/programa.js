// Usa Brisa completa en el emulador, tecla por tecla, y compara lo que escribe y dibuja con lo que deberia.
//   node pruebas/programa.js [datos.json] [carpeta para capturas .ppm]
import fs from "node:fs";
import {Calc, ON, TECLAS} from "../web/nucleo/emulador.js";
import {abrirArte} from "../web/nucleo/arte.js";
import {fondoDeFoto} from "../web/nucleo/fondos.js";
import {empacarFondo, empacarEfecto} from "../web/nucleo/escritorio.js";
import {armar, empacarNota, leerNota, empacarSistema, DE_FABRICA} from "../web/nucleo/armar.js";
import {leerDocumento, revisar, DISENO} from "../web/nucleo/datos.js";
const aqui = new URL(".", import.meta.url), nucleo = new URL("../web/nucleo/", aqui), capturas = process.argv[3];
const datos = JSON.parse(fs.readFileSync(process.argv[2] ?? new URL("datos.json", aqui))), arte = abrirArte(JSON.parse(fs.readFileSync(new URL("arte.json", nucleo))));
const {limpio, errores} = revisar(leerDocumento(datos), arte), D = armar(limpio, {programa: fs.readFileSync(new URL("brisa.asm", nucleo), "utf8"), arte}); let pages = D.paginas;
if (errores.length) throw Error(JSON.stringify(errores));
const principal = datos.tareas.length > 2 && datos.horario.length > 2;  // los efectos no dependen de los datos: con una vez basta
let bad = 0; const check = (n, ok, x = "") => { if (!ok) bad++; console.log((ok ? "  ok  " : "FALLA ") + n, ok ? "" : x); };
const E0 = Date.UTC(1997, 0, 1) / 1000, secs = iso => Date.parse(iso + "Z") / 1000 - E0;
const D3 = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"], DL = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
const ML = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const plain = s => s.normalize("NFD").replace(/[^a-z]/gi, "").toLowerCase(), min = h => +h.slice(0, 2) * 60 + +h.slice(3);

const largos = datos.pendientes.map(p => p.detalle), cuts = {s: new Set(), add(t) { if (!largos.includes(t)) this.s.add(t); }, get size() { return this.s.size; }, [Symbol.iterator]() { return this.s[Symbol.iterator](); }};  // la descripcion de un pendiente si se corta en el widget: completa esta en Pendientes
// Sin inicio de sesión, para empezar en el escritorio
const sinInicio = c => { if (!c.variables.BrisaSis) c.ponVariable("BrisaSis", empacarSistema({...DE_FABRICA, inicio: false})); return c; };
// El fondo que manda la app, con los accesos y los widgets ya puestos
const fondoDe = (nombre = "Paisaje", diseno = DISENO) => { const f = arte.fondos.find(f => f.nombre === nombre), q = {nombre, ...fondoDeFoto(f.rgb, arte, diseno, f.letras ?? "claro")}; return {...empacarFondo(q, arte), q}; }, FONDO = fondoDe();
// Donde queda la pila cuando el escritorio atiende: siempre debe volver aquí
const PILA = 0xFFEC;
// De Brisa se sale por el menú: su última fila
const porMenu = (c, max = 5e6) => { for (const k of ["m", "ArrowUp"]) { c.keys.add(TECLAS[k]); c.run(6e6); c.keys.clear(); c.run(2e6); } c.keys.add(TECLAS.Enter); c.run(1e6); c.keys.clear(); c.run(max); };
const conNotas = c => limpio.notas.forEach((n, i) => { const k = "BrisaN" + String.fromCharCode(65 + i); c.ponVariable(k, empacarNota(n.texto, arte)); c.archiva(k); });
function machine(iso, anim = 0, antes = conNotas) {
  const m = {t: secs(iso)}, c = m.c = new Calc(pages, D.prog, () => m.t); c.pc = D.inicio; m.log = []; c.ponFoto(FONDO); antes(c); sinInicio(c);
  m.idle = () => { let n = 0; if (!m.duerme) c.ram[0][D.ram.quieto - 0xC000] = 0; do { if (c.pc === D.texto) { let s = "", a = c.h << 8 | c.l; for (; c.rd(a) !== 255; a++) s += D.signos[c.rd(a)]; m.log.push(s); cut(); m.last = s; } c.step(); if (++n > 9e7) throw Error("no termina"); if (c.apagada || c.done !== null) return; } while (c.pc !== D.espera && c.pc !== D.teclaN); cut(); };
  const cut = () => { if (m.app && m.last && !c.ram[0][D.ram.lim - 0xC000] && !c.ram[0][D.ram.lim - 0xBFFF]) cuts.add(m.last); m.last = null; };
  // Una espera completa atiende la tecla; la segunda nota que se solto
  m.press = k => { if (k === "Enter" || k === "Escape") m.app = k === "Enter"; m.log = []; const t = c.t; c.keys.add(TECLAS[k] ?? k); m.idle(); const dt = (c.t - t) / 15e6; if (c.pc === D.teclaN) m.idle(); c.keys.clear(); const l = m.log; for (let i = c.pc === D.teclaN ? 30 : 1; i; i--) m.idle(); m.log = l; return dt; };
  m.v = n => c.ram[0][D.ram[n] - 0xC000];
  m.vv = n => m.v(n) | c.ram[0][D.ram[n] - 0xBFFF] << 8;
  m.set = (n, v) => { c.ram[0][D.ram[n] - 0xC000] = v; };
  m.idle(); m.set("anim", anim); return m;
}
const ancho = t => [...t].reduce((n, l) => n + arte.fuentes[1].anchos[arte.letras.indexOf(l)], 0);
// Lo que deberia decir, calculado aparte
function expected(iso) {
  const d = new Date(iso + "Z"), w = (d.getUTCDay() + 6) % 7, now = d.getUTCHours() * 60 + d.getUTCMinutes(), day = Math.floor(secs(iso) / 86400);
  const list = i => datos.horario.filter(c => plain(c.dia) === plain(DL[i])).sort((a, b) => min(a.inicio) - min(b.inicio) || min(a.fin) - min(b.fin));
  let next = null;
  for (let k = 0; k < 8 && !next; k++) { const c = list((w + k) % 7).find(c => k || min(c.fin) > now); if (c) next = {c, k}; }
  const when = next && (next.k ? next.k === 1 ? "Mañana" : D3[(w + next.k) % 7] : min(next.c.inicio) <= now ? "Ahora" : "Hoy");
  const ex = datos.pendientes.map(e => ({e, n: secs(e.fecha + "T00:00:00") / 86400 - day})).sort((a, b) => a.n - b.n).find(x => x.n >= 0 && x.n < 1000);
  const left = datos.tareas.filter(t => !t.hecha), h = d.getUTCHours(), dm = d.getUTCDate(), mo = ML[d.getUTCMonth()];
  const far = ex && (ex.n > 1 ? `en ${ex.n} días` : ex.n ? "mañana" : "hoy"), short = f => `${+f.slice(8)} ${ML[+f.slice(5, 7) - 1].slice(0, 3)}`;
  return {w, list, now, next, day, desk: [`${h}:${String(d.getUTCMinutes()).padStart(2, "0")}`, `${dm} ${mo.slice(0, 3)}`, `${DL[w].slice(0, 3)} ${dm} ${mo.slice(0, 3)}`,
      ...(next ? [when !== "Ahora" ? `${when} ${next.c.inicio}` : min(next.c.fin) - now < 100 ? `Termina en ${min(next.c.fin) - now}` : `Termina ${next.c.fin}`, next.c.materia, next.c.salon] : ["Sin clases"]), ...(ex ? [!ex.n ? `${ex.e.tipo} hoy` : ancho(`${ex.e.tipo}: ${ex.n} d`) < 98 ? `${ex.e.tipo}: ${ex.n} d` : far, ex.e.detalle] : ["Libre", "Sin pendientes"])],
    hoy: [`Buen${h < 5 || h >= 19 ? "as noches" : h < 12 ? "os días" : "as tardes"}${datos.nombre ? ", " + datos.nombre : ""}`, `${DL[w]} ${dm} de ${mo}`,
      ...(next ? [`${when}, ${next.c.inicio}–${next.c.fin}`, next.c.materia, next.c.salon] : ["Clases", "No tienes clases guardadas"]),
      ...(left.length ? [`${left.length} tarea${left.length > 1 ? "s" : ""} por hacer`, left[0].texto, short(left[0].fecha)] : ["Tareas", "Todo listo"]),
      ...(ex ? [`${ex.e.tipo} ${far}`, ex.e.detalle, short(ex.e.fecha)] : ["Pendientes", "Ninguno por ahora"])]};
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const rows = (x, i) => { const l = x.list(i); return ["<", ">", ...D3, ...(l.length ? l.flatMap(c => [`${c.inicio}–${c.fin}`, c.materia, c.salon]) : ["Sin clases este día"])]; };

// Fechas dificiles mas otras al azar (siempre las mismas)
const dates = ["1997-01-01T00:00:00", "2000-02-29T23:59:59", "2026-12-28T10:41:00", "2026-12-28T08:00:00", "2026-12-28T09:29:59", "2026-12-28T09:30:00", "2026-12-28T15:00:00", "2026-12-28T15:20:59", "2026-12-28T15:21:00", "2026-12-28T17:00:00",
  "2026-12-31T23:59:00", "2027-01-01T00:00:00", "2027-01-07T12:00:00", "2027-01-08T07:00:00", "2027-01-15T19:00:00", "2027-01-16T04:59:00", "2028-02-29T05:00:00", "2028-03-01T18:59:00", "2028-12-31T12:00:00"];
for (let i = 0, s = 7; i < 60; i++) { s = s * 48271 % 2147483647; dates.push(new Date((secs("2025-01-01T00:00:00") + E0 + s % 126144000) * 1000).toISOString().slice(0, 19)); }
const err = {desk: [], hoy: [], hor: []};
for (const iso of dates) {
  const x = expected(iso), m = machine(iso);
  if (!same(m.log, x.desk)) err.desk.push([iso, m.log, x.desk]);
  m.press("ArrowRight"); m.press("Enter");
  if (!same(m.log, x.hoy)) err.hoy.push([iso, m.log, x.hoy]);
  m.press("Escape"); m.press("ArrowRight"); m.press("Enter");
  if (!same(m.log, rows(x, x.w))) err.hor.push([iso, m.log, rows(x, x.w)]);
}
check(`widgets correctos en ${dates.length} fechas`, !err.desk.length, JSON.stringify(err.desk[0]));
check(`Hoy correcto en ${dates.length} fechas`, !err.hoy.length, JSON.stringify(err.hoy[0]));
check(`Horario abre en el dia de hoy en ${dates.length} fechas`, !err.hor.length, JSON.stringify(err.hor[0]));

const save = (c, n) => { const px = Buffer.alloc(230400); c.lcd.forEach((v, i) => px.set([(v >> 11) * 255 / 31, (v >> 5 & 63) * 255 / 63, (v & 31) * 255 / 31], i * 3)); if (capturas) fs.writeFileSync(`${capturas}/${n}.ppm`, Buffer.concat([Buffer.from("P6 320 240 255\n"), px])); };
let m = machine("2026-12-28T10:41:00"), c = m.c; const pristine = machine("2026-12-28T10:41:00").c.lcd; const x = expected("2026-12-28T10:41:00"), open = c.t, base = c.lcd.slice(), eq = () => c.lcd.every((v, i) => v === base[i]);
console.log(`       abrir Brisa: ${(open / 15e6).toFixed(2)} s`); save(c, "escritorio");
for (const [k, want] of [["ArrowRight", 1], ["ArrowRight", 2], ["ArrowRight", 6], ["ArrowRight", 6], ["ArrowUp", 6], ["ArrowDown", 7], ["ArrowDown", 8], ["ArrowRight", 8], ["ArrowUp", 7], ["ArrowLeft", 5], ["ArrowRight", 7], ["ArrowUp", 6], ["ArrowLeft", 2], ["ArrowDown", 5], ["ArrowLeft", 4], ["ArrowLeft", 3], ["ArrowUp", 0], ["ArrowUp", 0], ["ArrowLeft", 0]]) { m.press(k); if (m.v("sel") !== want) check(k, false, m.v("sel")); }
check("flechas del escritorio, y queda identico", m.v("sel") === 0 && eq());
m.press("Enter"); check("Apps: sin instalar ninguna está el Pomodoro, y vuelve con CLEAR", m.log.includes("Pomodoro") && (m.press("Escape"), eq()));
m.press("ArrowRight"); console.log(`       abrir Hoy: ${m.press("Enter").toFixed(2)} s`); save(c, "hoy");
m.t += 60; m.log = []; m.idle(); m.idle(); check("Hoy se pone al dia al cambiar el minuto", m.log.length > 5); m.t -= 60; for (let k = 0; k < 3; k++) m.idle();
m.press("Escape"); m.press("ArrowRight"); console.log(`       abrir Horario: ${m.press("Enter").toFixed(2)} s`); save(c, "horario");
let ok = true, i = x.w;
for (const [k, d] of [...Array(8).fill(["ArrowRight", 1]), ...Array(9).fill(["ArrowLeft", 6])]) { m.press(k); i = (i + d) % 7; ok &&= same(m.log, rows(x, i)); }
check("Horario: da la vuelta a la semana en los dos sentidos", ok);
m.press("Escape"); m.press("ArrowLeft"); m.press("ArrowLeft"); check("al volver, el escritorio queda identico", eq());
m.press("ArrowDown"); m.press("ArrowRight"); m.press("ArrowRight"); m.press("Enter"); check("Ajustes es un panel de control", ["Pantalla", "Cursor", "Cuenta", "Energía", "Equipo"].every(t => m.log.includes(t))); save(c, "panel");
m.press("Enter"); check("Pantalla dice qué fondo y qué efecto hay, y dónde se cambian", ["Fondo", "Paisaje", "Efecto", "Ninguno", "Se cambian desde la app.", "Animaciones"].every(t => m.log.includes(t)), JSON.stringify(m.log)); save(c, "pantalla");
m.press("ArrowDown"); m.press("Enter"); const movia = m.v("anim"); m.press("Enter"); check("Pantalla: Animaciones se enciende y se apaga", movia === 1 && m.v("anim") === 0); m.press("Escape"); m.press("Escape");
m.press("ArrowUp"); m.press("ArrowLeft"); m.press("ArrowLeft"); check("al volver de Ajustes queda todo identico", eq());
{ const n = machine("2026-12-28T10:41:00", 0, c => { conNotas(c); c.ponFoto(fondoDe("Noche")); }); check("con otro fondo de la app, el escritorio cambia y dice lo mismo", n.log.join() === machine("2026-12-28T10:41:00").log.join() && !n.c.lcd.every((v, i) => v === base[i])); save(n.c, "noche"); }
check("ningun texto se corta", !cuts.size, [...cuts].join(" | "));
m.set("anim", 0);
check("la pila queda equilibrada", c.sp === PILA, c.sp.toString(16));
for (let k = 0; k < 3; k++) m.press("Escape"); check("CLEAR no sale de Brisa", c.done === null && eq());
porMenu(c); check("Salir, en el menú, sale y repone la memoria", c.done === 0x4027 && c.p7 === 0x81 && c.pf === 0 && c.p20 === 0 && c.sp === 0xFFF0);

// Menu
{
  const ISO = "2026-12-28T10:41:00", O = D.opciones, m = machine(ISO), c = m.c, eq = b => c.lcd.every((v, i) => v === b[i]), base = c.lcd.slice(), [X, Y, W, H] = D.lugarMenu;
  const inside = i => { const x = i % 320, y = i / 320 | 0; return x >= X && x < X + W && y >= Y && y < Y + H || x >= 8 && x < 84 && y >= 209 && y < 233; };
  m.app = true; const dt = m.press("m"); check("Menu: APPS lo abre con sus diez opciones", same(m.log, O) && O.length === 10, JSON.stringify(m.log)); save(c, "menu");
  const shown = c.lcd.slice(); let out = 0; shown.forEach((v, i) => { if (v !== base[i] && !inside(i)) out++; }); check("Menu: no pinta fuera de su lugar", !out, out);
  let ok = true, at = 0; for (const [k, d] of [...Array(11).fill(["ArrowDown", 1]), ...Array(12).fill(["ArrowUp", 9])]) { const old = at; at = (at + d) % 10; m.press(k); ok &&= m.v("mn") === at && same(m.log, [O[old], O[at]]); }
  check("Menu: arriba y abajo dan la vuelta", ok && at === 9); save(c, "menu2"); m.press("ArrowDown"); check("Menu: moverse no deja rastro", eq(shown));
  m.press("ArrowLeft"); m.press("ArrowRight"); check("Menu: izquierda y derecha no hacen nada", eq(shown));
  m.press("Escape"); check("Menu: CLEAR lo cierra sin rastro", eq(base)); m.press("m"); m.press("m"); check("Menu: APPS tambien lo cierra", eq(base));
  m.press("m"); m.t += 60; m.idle(); m.idle(); const late = machine("2026-12-28T10:42:00"); late.press("m"); check("Menu: al cambiar el minuto sigue abierto y al dia", c.lcd.every((v, i) => v === late.c.lcd[i])); m.press("Escape"); m.t -= 60; m.idle(); m.idle(); check("Menu: y luego queda todo igual", eq(base));
  const go = n => { for (const k of [...(n > 2 ? ["ArrowDown"] : []), ...Array(n % 3).fill("ArrowRight")]) m.press(k); }, back = () => { for (const k of ["ArrowUp", "ArrowLeft", "ArrowLeft"]) m.press(k); };
  for (const from of [3, 4, 5]) { go(from); const b = c.lcd.slice(); m.press("ArrowDown"); const l = m.log; m.press("Escape"); ok &&= same(l, O) && eq(b) && m.v("sel") === from; back(); } check("Menu: se abre bajando desde los tres iconos de abajo", ok && eq(base));
  let wrong = "";
  for (let from = 0; from < 6; from++) for (let to = 0; to < 6; to++) {
    go(to); const desk = c.lcd.slice(); m.press("Enter"); const app = c.lcd.slice(); m.press("Escape"); back();
    go(from); m.press("m"); for (let k = 0; k < to; k++) m.press("ArrowDown"); m.press("Enter"); if (!eq(app)) wrong += ` ${from}>${to}`; m.press("Escape"); if (!eq(desk) || m.v("sel") !== to) wrong += ` ${from}<${to}`; back();
  }
  for (const [to, abre] of [[6, ["ArrowRight", "ArrowRight", "ArrowRight", "ArrowDown", "ArrowDown", "Enter"]], [7, ["F2"]]]) {
    for (const k of abre) m.press(k); const app = c.lcd.slice(); m.press("Escape"); if (to === 6) for (const k of ["ArrowUp", "ArrowUp", ...Array(3).fill("ArrowLeft")]) m.press(k);
    m.press("m"); for (let k = 0; k < to; k++) m.press("ArrowDown"); m.press("Enter"); if (!eq(app)) wrong += " menu>" + to; m.press("Escape"); if (!eq(base) || m.v("sel") !== 0) wrong += " menu<" + to;
  }
  check("Menu: abre cada app igual que su icono, desde cualquier lugar", !wrong && eq(base), wrong);
  check("Menu: ningun texto se corta", !cuts.size, [...cuts].join(" | ")); check("la pila queda equilibrada", c.sp === PILA); console.log(`       abrir el menu: ${dt.toFixed(2)} s sin animacion`);
  m.press("m"); m.press("ArrowUp"); c.keys.add(TECLAS.Enter); c.run(1e6); c.keys.clear(); c.run(5e6); check("Menu: Salir sale y repone la memoria", c.done === 0x4027 && c.p7 === 0x81 && c.pf === 0 && c.p20 === 0 && c.sp === 0xFFF0);
}

// Apps: la lista del sistema, abrir una y volver a Brisa cuando termina
{
  const ISO = "2026-12-28T10:41:00", con = l => c => { conNotas(c); c.apps = ["Brisa", ...l]; }, bajas = c => c.lcd.slice();
  const m = machine(ISO, 0, con(["Solitair", "PacMan", "Espa\u00b5ol"])), c = m.c, base = bajas(c), igual = b => c.lcd.every((v, i) => v === b[i]); m.press("Enter"); save(c, "apps");
  check("Apps: muestra las instaladas menos Brisa, con su nombre", same(m.log, ["Flechas: elegir     ENTER: abrir", "Pomodoro", "Cálculos", "Español", "PacMan", "Solitario"]), JSON.stringify(m.log)); const uno = bajas(c);
  for (const k of ["ArrowLeft", "ArrowUp"]) m.press(k); check("Apps: no se sale de la lista", igual(uno) && m.v("hd") === 0);
  for (let k = 0; k < 5; k++) m.press("ArrowRight"); check("Apps: las flechas llegan a la última", m.v("hd") === 4); save(c, "apps2"); for (let k = 0; k < 4; k++) m.press("ArrowLeft"); check("Apps: moverse no deja rastro", igual(uno));
  m.press("Escape"); check("Apps: al cerrar el escritorio queda idéntico", igual(base) && c.sp === PILA);
  // Muchas apps: la vista baja y sube, y cada una sale una vez
  const muchas = Array.from({length: 45}, (_, i) => `App${String.fromCharCode(65 + i / 26, 65 + i % 26)}`), g = machine(ISO, 0, con(muchas)); g.press("Enter"); const arriba = bajas(g.c), vistas = new Set(g.log);
  for (let i = 0; i < 12; i++) { g.press("ArrowDown"); g.log.forEach(t => vistas.add(t)); } check("Apps: con muchas, baja hasta la última que cabe en la lista", g.v("hd") === 36 && muchas.slice(0, 38).every(t => vistas.has(t)) && !vistas.has(muchas[38]), g.v("hd"));
  for (let i = 0; i < 12; i++) g.press("ArrowUp"); for (let i = 0; i < 4; i++) g.press("ArrowLeft"); check("Apps: y sube sin dejar rastro", g.v("hd") === 0 && g.c.lcd.every((v, i) => v === arriba[i]) && g.c.sp === PILA);
  const h = machine(ISO, 0, con(["A", "B", "C", "D"])); h.press("Enter"); for (const k of ["ArrowRight", "ArrowRight", "ArrowRight", "ArrowDown"]) h.press(k); check("Apps: abajo lleva a la última si su fila está incompleta", h.v("hd") === 5);
  const w = machine(ISO, 0, con(["WWWWWWWW", "\u0001\u00ffz"])); w.press("Enter"); check("Apps: un nombre muy ancho se recorta, y una letra desconocida es ?", w.log.some(t => /^W{4,7}$/.test(t)) && w.log.includes("??z"), JSON.stringify(w.log));
  // Lo que haría el sistema: abre la elegida y, al terminar, llama al gancho, justo después de su marca (83h)
  for (const [pasos, nombre] of [[3, "PacMan  "], [4, "Solitair"]]) {
    const a = machine(ISO, 0, con(["PacMan", "Solitair", "Espa\u00b5ol"])), k = a.c, lee = (d, n) => String.fromCharCode(...Array.from({length: n}, (_, i) => k.rd(d + i))), mal = [];
    a.press("Enter"); for (let i = 0; i < pasos; i++) a.press("ArrowRight"); k.keys.add(TECLAS.Enter); k.run(2e6); if (k.done !== null) mal.push("no espera a que suelten ENTER"); k.keys.clear(); k.run(8e6);
    if (k.done !== 0x4C3C || lee(0x8511, 8) !== nombre) mal.push("abre " + lee(0x8511, 8)); if (k.p7 !== 0x81 || k.pf || k.p20 || !k.ei) mal.push("memoria"); if (!k.gancho || k.gancho[0] !== D.prog || k.rd(k.gancho[1]) !== 0x83) mal.push("gancho"); if (!k.variable(D.recuerdo)) mal.push("no guarda");
    const flag = k.iy + 0x36, llama = (v, apaga) => { k.done = null; k.wr(k.iy + 1, apaga ? 16 : 0); k.a = v; k.sp = 0xFFE0; k.push(0x4000); k.p6 = D.prog & 127; k.pe = D.prog >> 7; k.map(); k.pc = k.gancho[1] + 1; let n = 0; while (k.done === null && !(k.sp === 0xFFE0) && ++n < 1e4) k.step(); return [k.done, k.a]; };
    if (llama(0x58, false)[0] !== null || !(k.rd(flag) & 4)) mal.push("actúa antes de tiempo");
    const [que, contexto] = llama(0, false); if (que !== 0x4033 || contexto !== 0x58 || lee(0x8511, 8) !== "Brisa   " || k.rd(flag) & 4) mal.push("no vuelve"); k.done = null; k.step(); if (k.sp !== 0xFFE0) mal.push("no regresa al sistema");
    k.wr(flag, k.rd(flag) | 4); if (llama(0, true)[0] !== null || k.rd(flag) & 4) mal.push("vuelve aunque se esté apagando");
    check(`Apps: ENTER abre ${nombre.trim()}, y al terminar pide volver a Brisa`, !mal.length, mal.join(", "));
  }
  check("Apps: ningún texto se corta", !cuts.size, [...cuts].join(" | "));
}

// Pomodoro, salvapantallas y sonido
{
  const m = machine("2026-12-28T10:41:00"), c = m.c, base = c.lcd.slice(), igual = () => c.lcd.every((v, i) => v === base[i]);
  m.press("Enter"); m.press("Enter"); check("Pomodoro: abre con 25 y 5 minutos", m.v("enpom") === 1 && m.log.includes("25 min") && m.log.includes("5 min"), JSON.stringify(m.log)); save(c, "pomodoro");
  for (let k = 0; k < 9; k++) m.press("ArrowRight"); const alto = m.v("pmt"); for (let k = 0; k < 14; k++) m.press("ArrowLeft"); check("Pomodoro: el trabajo va de 5 a 60 minutos", alto === 60 && m.v("pmt") === 5);
  m.press("ArrowDown"); for (let k = 0; k < 7; k++) m.press("ArrowRight"); const d = m.v("pmd"); for (let k = 0; k < 7; k++) m.press("ArrowLeft"); check("Pomodoro: el descanso va de 5 a 30", d === 30 && m.v("pmd") === 5);
  m.press("Enter"); check("Pomodoro: ENTER empieza", m.v("fase") === 1 && m.vv("prest") === 300); m.t += 100; m.idle(); m.idle(); check("Pomodoro: cuenta los segundos", m.vv("prest") === 200, m.vv("prest"));
  m.press("Enter"); m.t += 500; m.idle(); m.idle(); check("Pomodoro: la pausa lo detiene", m.v("fase") === 129 && m.vv("prest") === 200); m.press("Enter"); check("Pomodoro: ENTER sigue donde iba", m.v("fase") === 1 && m.vv("prest") === 200);
  m.press("Escape"); m.t += 200; m.idle(); m.idle(); check("Pomodoro: cerrado sigue, y al terminar empieza el descanso", m.v("fase") === 2 && m.v("pnum") === 1 && c.pg & 0x20, m.v("fase"));
  m.t += 301; m.idle(); m.idle(); check("Pomodoro: al terminar el descanso se detiene", m.v("fase") === 0);
  // salvapantallas
  const S = D.simbolos.salva, pasa = (m, min) => { m.duerme = true; for (let i = 0; i < min && !m.c.apagada; i++) { m.t += 60; m.c.run(3e7); } }, fuera = m => { m.duerme = false; m.c.keys.add(TECLAS.Enter); m.c.run(6e6); m.c.keys.clear(); m.idle(); m.idle(); };
  const en = m => m.c.lcd[0] === m.c.lcd[319] && m.c.lcd[0] !== base[0];
  if (datos.horario.some(c => plain(c.dia) === "lunes")) {
  const a = machine("2026-12-28T10:41:00"); pasa(a, 10); check("salvapantallas: sale en horario de clase", !a.c.apagada && en(a)); save(a.c, "salva"); fuera(a); check("salvapantallas: una tecla vuelve al escritorio, sin abrir nada", a.v("enapp") === 0 && a.v("solo") === 0 && a.c.sp === PILA);
  const h = machine("2026-12-28T10:41:00"); h.press("F3"); const que = h.v("app"); pasa(h, 4); fuera(h); check("salvapantallas: y vuelve a la app que estaba abierta", h.v("enapp") === 1 && h.v("app") === que);
  const f = machine("2026-12-28T16:50:00"); pasa(f, 5); const antes = !f.c.apagada && en(f); pasa(f, 8); check("salvapantallas: al terminar las clases se duerme", antes && f.c.apagada);
  }
  const n = machine("2026-12-28T20:00:00"); pasa(n, 4); const sigue = !n.c.apagada && !en(n); pasa(n, 3); check("fuera de clases se duerme a los cinco minutos, sin salvapantallas", sigue && n.c.apagada);
  const s = machine("2026-12-28T20:00:00"); s.set("siem", 1); pasa(s, 30); check("siempre encendida: no se duerme", !s.c.apagada && en(s));
}

// Tareas
const VACIO = "Agrégalas en el editor de la computadora.";
{
  const vacia = armar({...limpio, tareas: [], pendientes: []}, {programa: fs.readFileSync(new URL("brisa.asm", nucleo), "utf8"), arte}), n = pages; pages = vacia.paginas;
  const m = machine("2026-12-28T10:41:00", 0, () => {}), base = m.c.lcd.slice(), at = (app, k, lineas) => { m.press(k); const l = m.log; m.press("Escape"); return m.c.lcd.every((v, i) => v === base[i]) && (same(l, lineas) || (console.log(JSON.stringify(l)), false)); };
  check("Tareas vacia: lo dice y vuelve", at(4, "F4", ["No tienes tareas", VACIO])); check("Archivos vacio: lo dice y vuelve", at(7, "F2", ["ENTER: abrir     DEL: borrar", "Lo que escribas en Notas se guarda aquí.", "Calculadora  >  Notas", ">  Papelera"]));
  check("sin pendientes el widget lo dice", machine("2026-12-28T10:41:00", 0, () => {}).log.slice(-2).join() === "Libre,Sin pendientes");
  for (const k of ["ArrowRight", "ArrowRight", "ArrowRight", "ArrowDown", "ArrowDown"]) m.press(k); const b = m.c.lcd.slice(); m.press("Enter"); const l = m.log; m.press("Enter");
  check("Pendientes vacio: lo dice y vuelve", same(l, ["No tienes pendientes", "Agrégalos en el editor de la computadora."]) && m.c.lcd.every((v, i) => v === b[i])); check("la pila sigue equilibrada", m.c.sp === PILA); pages = n;
}
if (datos.tareas.length) {
  const m = machine("2026-12-28T10:41:00"), T = datos.tareas, done = T.map(t => t.hecha), c = m.c;
  const short = f => `${+f.slice(8)} ${ML[+f.slice(5, 7) - 1].slice(0, 3)}`, B = i => done[i] ? "\ue001" : "\ue000", left = () => done.filter(x => !x).length;
  const head = () => left() ? `${left()} tarea${left() > 1 ? "s" : ""} por hacer` : "Todo listo", row = i => [B(i), T[i].texto, short(T[i].fecha)];
  const page = t => [head(), ...(t ? ["\ue002"] : []), ...(t + 7 < T.length ? ["\ue003"] : []), ...T.map((_, i) => i).slice(t, t + 7).flatMap(row)];
  m.press("ArrowDown"); m.press("ArrowRight"); const before = c.lcd.slice(); m.press("Enter");
  check("Tareas: lista", same(m.log, ["ENTER: marcar o desmarcar", ...page(0)]), JSON.stringify(m.log)); save(c, "tareas");
  let ok = true, top = 0, bad1 = "";
  for (const dir of ["ArrowUp", ...Array(T.length + 1).fill("ArrowDown"), ...Array(T.length + 1).fill("ArrowUp")]) {
    const old = m.v("hd"); m.press(dir); const h = m.v("hd"), want = Math.max(0, Math.min(T.length - 1, old + (dir === "ArrowDown" ? 1 : -1)));
    const t2 = Math.min(Math.max(top, h - 6), h); let exp = []; if (h !== old) exp = t2 !== top ? page(t2) : [...row(old), ...row(h), ...page(t2).slice(0, 1 + (t2 ? 1 : 0) + (t2 + 7 < T.length ? 1 : 0))]; top = t2;
    if (h !== want || !same(m.log, exp)) { ok = false; bad1 ||= JSON.stringify([dir, h, m.log, exp]); }
  }
  check("Tareas: recorre y se desplaza", ok, bad1);
  m.press("Enter"); done[0] = !done[0]; check("Tareas: ENTER marca", same(m.log, [...row(0), ...page(0).slice(0, T.length > 7 ? 2 : 1)]), JSON.stringify(m.log));
  const other = Math.min(3, T.length - 1); for (let k = 0; k < other; k++) m.press("ArrowDown"); m.press("Enter"); done[other] = !done[other]; save(c, "tareas2");
  m.press("Escape"); check("Tareas: al cerrar el escritorio queda identico", c.lcd.every((v, i) => v === before[i]));
  m.press("ArrowUp"); m.press("Enter"); const next = T.find((_, i) => !done[i]);
  check("Hoy cuenta lo marcado", m.log.includes(head()) && (!next || m.log.includes(next.texto)) && T.every((t, i) => !done[i] || !m.log.includes(t.texto) || T.some((u, j) => !done[j] && u.texto === t.texto)), JSON.stringify(m.log)); m.press("Escape");
  // Al volver a abrir Brisa se recuerda; si cambian los datos, manda lo nuevo
  const [at, len] = D.guardado, keep = c.ram[0].slice(at - 0xC000, at - 0xC000 + len);
  const again = edit => { const k = new Calc(pages, D.prog, () => m.t); k.pc = D.inicio; k.ram[0].fill(0x5A); k.ponFoto(FONDO); k.ponVariable(D.recuerdo, edit(keep.slice())); let n = 0; while (k.pc !== D.espera) { k.step(); if (++n > 9e7) throw Error("no abre"); } return n => k.ram[0][D.ram[n[0]] - 0xC000 + (n[1] || 0)]; };
  let v = again(b => b); check("recuerda lo marcado y los ajustes al volver a abrir", T.every((_, i) => !!v(["hechas", i]) === done[i]) && v(["anim"]) === 0 && v(["burb"]) === 1);
  v = again(b => { b[2] ^= 2; return b; }); check("si las tareas cambiaron, usa las nuevas", T.every((_, i) => !!v(["hechas", i]) === T[i].hecha) && v(["anim"]) === 0);
  v = again(b => b.fill(0xC3)); check("con memoria desconocida empieza de cero", v(["anim"]) === 1 && T.every((_, i) => !!v(["hechas", i]) === T[i].hecha));

  check("Tareas: ningun texto se corta", !cuts.size, [...cuts].join(" | ")); check("la pila queda equilibrada", c.sp === PILA);
}

// Pendientes
if (!datos.pendientes.length) {
  const m = machine("2026-12-28T10:41:00"), base = m.c.lcd.slice(); for (const k of ["ArrowRight", "ArrowRight", "ArrowRight", "ArrowDown", "ArrowDown", "Enter"]) m.press(k);
  check("Pendientes sin ninguno: lo dice", same(m.log, ["No tienes pendientes", "Agrégalos en el editor de la computadora."])); for (const k of ["ArrowDown", "ArrowUp"]) m.press(k); m.press("Escape"); for (const k of ["ArrowUp", "ArrowUp", "ArrowLeft", "ArrowLeft", "ArrowLeft"]) m.press(k); check("y al cerrar queda igual", m.c.lcd.every((v, i) => v === base[i]) && m.c.sp === PILA);
} else {
  const ISO = "2026-12-28T10:41:00", m = machine(ISO), c = m.c, P = datos.pendientes.toSorted((a, b) => a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0), hoy = expected(ISO).day;
  const n = p => secs(p.fecha + "T00:00:00") / 86400 - hoy, falta = k => k < 0 ? "ya pasó" : k === 0 ? "hoy" : k === 1 ? "mañana" : k < 1000 ? `${k} d` : "+999 d";
  const fila = p => [p.tipo, p.detalle, falta(n(p))], cabeza = p => { const d = new Date(p.fecha + "T00:00Z"); return `${DL[(d.getUTCDay() + 6) % 7]} ${d.getUTCDate()} de ${ML[d.getUTCMonth()]} de ${d.getUTCFullYear()}`; };
  for (const k of ["ArrowRight", "ArrowRight", "ArrowRight", "ArrowDown", "ArrowDown"]) m.press(k); const base = c.lcd.slice(); m.press("Enter"); save(c, "pendientes");
  const primero = P.findIndex(p => n(p) >= 0), arriba = Math.max(0, primero - 6), flechas = t => [...(t ? ["\ue002"] : []), ...(t + 7 < P.length ? ["\ue003"] : [])];
  check("Pendientes: abre en el siguiente, con fecha, descripcion y dias", m.v("hd") === primero && same(m.log, [cabeza(P[primero]), P[primero].detalle, ...flechas(arriba), ...P.slice(arriba, arriba + 7).flatMap(fila)]), JSON.stringify(m.log));
  let ok = true, i = primero; for (const [k, d] of [...Array(P.length).fill(["ArrowDown", 1]), ...Array(P.length + 1).fill(["ArrowUp", -1])]) { const antes = i; i = Math.max(0, Math.min(P.length - 1, i + d)); m.press(k); ok &&= i === antes ? !m.log.length : m.log.includes(cabeza(P[i])) && fila(P[i]).every(t => m.log.includes(t)); }
  check("Pendientes: recorre todos", ok); m.press("Enter"); check("Pendientes: ENTER no hace nada", m.c.pc === D.espera && m.v("enapp") === 1);
  m.press("Escape"); check("Pendientes: al cerrar el escritorio queda identico", c.lcd.every((v, i) => v === base[i])); check("Pendientes: ningun texto se corta", !cuts.size, [...cuts].join(" | ")); check("la pila queda equilibrada", c.sp === PILA);
}

// Calendario, widget de la clase, teclas F1 a F5, bateria y encendido
{
  const franja = D.simbolos.B_TABS - 0x4000 + 2, azulHoy = D.paginas[D.prog][franja] | D.paginas[D.prog][franja + 1] << 8;  // el segundo renglón de la franja azul
  let mal = "", ok = true;
  for (const iso of ["2026-12-28T10:41:00", "1997-01-01T12:00:00", "2028-02-29T09:00:00", "2099-12-31T23:00:00", "2027-08-01T10:00:00"]) {
    const m = machine(iso), c = m.c; for (let k = 0; k < 3; k++) m.press("ArrowRight"); const base = c.lcd.slice(); m.press("Enter"); if (iso.startsWith("2026")) save(c, "calendario");
    let a = +iso.slice(0, 4), me = +iso.slice(5, 7) - 1; const quiere = () => ["<", ">", `${ML[me]} ${a}`, ..."LMMJVSD", ...Array.from({length: new Date(Date.UTC(a, me + 1, 0)).getUTCDate()}, (_, d) => String(d + 1))];
    if (!same(m.log, quiere())) mal ||= iso + JSON.stringify(m.log);
    for (const [k, d] of [...Array(14).fill(["ArrowLeft", -1]), ...Array(30).fill(["ArrowRight", 1])]) {
      const n = a * 12 + me + d, sale = n < 1997 * 12 || n > 2099 * 12 + 11; m.press(k); if (!sale) { a = Math.floor(n / 12); me = n % 12; }
      if (!same(m.log, sale ? [] : quiere())) mal ||= `${iso} ${k} ${a}-${me + 1} ${JSON.stringify(m.log)}`;
      // la columna de cada numero y la raya de los dias con algo pendiente
      const seen = (x, y) => c.lcd[y * 320 + x], w = new Date(Date.UTC(a, me, 1)).getUTCDay() + 6; for (let q = 0; !sale && q < quiere().length - 10; q++) { const col = (w + q) % 7, fila = Math.floor((w % 7 + q) / 7), f = `${a}-${String(me + 1).padStart(2, "0")}-${String(q + 1).padStart(2, "0")}`, raya = seen(76 + 26 * col, 77 + 18 * fila) === arte.simbolos.C_HOY; if (raya !== datos.pendientes.some(p => p.fecha === f)) mal ||= "raya " + f; if (seen(71 + 26 * col, 62 + 18 * fila) === azulHoy !== (f === iso.slice(0, 10))) mal ||= "hoy " + f; }
    }
    m.press(iso.startsWith("1997") ? "Enter" : "Escape"); ok &&= c.lcd.every((v, i) => v === base[i]) && m.v("sel") === 6 && c.sp === PILA;
  }
  check("Calendario: cada mes en su lugar, hoy marcado y rayas donde hay pendientes", !mal, mal); check("Calendario: al cerrarlo queda todo identico", ok);

  mal = ""; let libres = 0;
  for (const iso of dates) {
    const x = expected(iso), m = machine(iso); for (const k of ["ArrowRight", "ArrowRight", "ArrowRight", "ArrowDown"]) m.press(k); const base = m.c.lcd.slice(); m.press("Enter"); const l = m.log;
    const dia = x.next && x.list((x.w + x.next.k) % 7), sig = dia?.[dia.findIndex(c => same(c, x.next.c)) + 1], quiere = !x.next ? ["Sin clases"] : sig ? [`Después ${sig.inicio}`, sig.materia, sig.salon] : ["Libertad", x.next.k ? "Es la última" : "Nada más hoy"]; if (quiere[0] === "Libertad") libres++;
    if (!same(l.slice(0, quiere.length), quiere)) mal ||= iso + JSON.stringify([l, quiere]); m.press("Enter"); if (!m.c.lcd.every((v, i) => v === base[i])) mal ||= iso + " no vuelve"; m.press("Enter"); m.press("ArrowUp"); m.press("ArrowDown"); if (!m.c.lcd.every((v, i) => v === base[i])) mal ||= iso + " al salir del widget no vuelve";
  }
  check(`Widget de la clase: ENTER dice la que sigue o Libertad (${libres} de ${dates.length} fechas)`, !mal && (libres > 5 || datos.horario.length < 2), mal);

  const m = machine("2026-12-28T10:41:00"), c = m.c, base = c.lcd.slice(), eq = b => c.lcd.every((v, i) => v === b[i]), cierra = {}; ok = true;
  const APPS = {F2: 7, F3: 2, F4: 4, F5: 3}; for (const [k, app] of Object.entries(APPS)) { m.press(k); ok &&= m.v("app") === app && m.v("enapp") === 1; cierra[k] = c.lcd.slice(); m.press("Escape"); ok &&= eq(base) && m.v("sel") === 0; }
  check("F2 a F5 abren Archivos, Horario, Tareas y Notas, y al cerrar no queda rastro", ok); ok = true;
  for (const a in APPS) for (const b in APPS) { m.press(a); m.press(b); ok &&= a === b ? eq(base) : eq(cierra[b]); if (a !== b) m.press("Escape"); ok &&= eq(base) && c.sp === PILA; }
  check("dentro de una app, otra tecla cambia a esa app y la misma la cierra", ok); m.press("F1"); const menu = c.lcd.slice(), enMenu = same(m.log, D.opciones); m.press("F1"); check("F1 abre y cierra el menu", enMenu && eq(base));
  m.press("F4"); m.press("F1"); check("F1 dentro de una app la cierra y abre el menu", eq(menu)); m.press("F3"); check("con el menu abierto, F3 abre Horario", eq(cierra.F3)); m.press("Escape"); check("y al cerrar queda el escritorio", eq(base));
  for (const k of ["ArrowRight", "ArrowRight", "ArrowRight"]) m.press(k); const reloj = c.lcd.slice(); m.press("Enter"); m.press("F5"); ok = eq(cierra.F5); m.press("Escape"); ok &&= eq(reloj); m.press("Enter"); m.press("F1"); m.press("F1"); check("con el calendario abierto tambien sirven las teclas de la barra", ok && eq(reloj));

  const niveles = [0, 1, 2, 3, 4, 200].map(b => { const m = machine("2026-12-28T10:41:00", 0, c => { c.bateria = b; }); let n = 0, col; for (let y = 215; y < 231; y++) { const v = m.c.lcd[y * 320 + 306]; if (v !== arte.simbolos.C_HUECO) { n++; col = v; } } return [n, col]; });
  const {C_ROJO, C_AMAR, C_VERDE} = arte.simbolos; check("la pila de la barra crece con la carga y cambia de color", same(niveles, [[0, undefined], [4, C_ROJO], [8, C_AMAR], [12, C_VERDE], [16, C_VERDE], [16, C_VERDE]]), JSON.stringify(niveles));
  // En la punta derecha de la barra, y la hora y la fecha más anchas nunca la tocan ni llegan al último icono
  { const limpia = machine("2026-12-28T10:41:00", 0, c => { c.bateria = 4; }).c.lcd; let toca = 0; for (let mes = 1; mes <= 12; mes++) for (const hora of ["00:00", "20:48"]) { const l = machine(`2026-${String(mes).padStart(2, "0")}-28T${hora}:00`, 0, c => { c.bateria = 4; }).c.lcd; for (let y = 206; y < 236; y++) for (const x of [240, 241, 242, 243, 294, 295, 296, 297, 298, 299, 300, 301, 306, 311]) toca += l[y * 320 + x] !== limpia[y * 320 + x]; }
    check("la pila va en la punta derecha y ninguna hora o fecha la toca", !toca && limpia[222 * 320 + 301] === 0xFFFF && limpia[222 * 320 + 311] === 0xFFFF, toca + " puntos"); }
  { const m = machine("2026-12-28T10:41:00"); m.c.bateria = 1; m.t += 60; m.idle(); m.idle(); check("y se pone al dia cada minuto", m.c.lcd[222 * 320 + 306] === arte.simbolos.C_HUECO); }

  const e = machine("2026-12-28T10:41:00"), eb = e.c.lcd.slice(), prende = (m, t = 0) => { m.c.keys.clear(); m.t += t; m.c.enciende(); m.log = []; m.idle(); m.idle(); };
  const apaga = () => { e.c.keys.add(ON); for (let k = 0; k < 40; k++) e.c.run(20000); const no = !e.c.apagada; e.c.keys.clear(); e.c.run(3e7); return no && e.c.apagada && !e.c.visible; };
  check("ON apaga desde el escritorio, al soltarla", apaga() && e.c.variable(D.recuerdo)?.length === D.guardado[1]); prende(e); check("y al encender aparece Brisa, identica", e.c.visible && e.c.p3 === 0x0B && e.c.lcd.every((v, i) => v === eb[i]) && e.c.sp === PILA && !e.c.ei && e.c.p20 === 1);
  e.press("F4"); check("ON apaga desde una app", apaga()); prende(e); check("y al encender esta el escritorio", e.c.lcd.every((v, i) => v === eb[i]) && e.c.sp === PILA);
  apaga(); prende(e, 86400); const otro = expected("2026-12-29T10:41:00"); check("si paso un dia apagada, al encender esta al dia", same(e.log, otro.desk), JSON.stringify(e.log)); e.t -= 86400; e.idle(); e.idle();
  for (const k of ["ArrowDown", "ArrowRight", "ArrowRight", "Enter", "ArrowRight", "ArrowRight", "ArrowRight", "Enter"]) e.press(k); save(e.c, "energia"); check("Energía: el inicio automatico viene encendido", e.v("auto") === 1 && e.log.includes("Encender directo en Brisa")); e.press("Enter"); check("y se puede apagar", e.v("auto") === 0);
  e.press("Escape"); e.press("Escape"); e.c.keys.add(ON); for (let k = 0; k < 40; k++) e.c.run(20000); e.c.keys.clear(); e.c.run(5e6); check("sin inicio automatico, ON sale a la calculadora", e.c.done === 0x4027 && !e.c.apagada && e.c.variable(D.recuerdo)[9] === 0);
}

// Notas y Archivos
if (limpio.notas.length < 3) {
  const m = machine("2026-12-28T10:41:00"), c = m.c, base = c.lcd.slice(), n = limpio.notas.length, cuantas = !n ? "Todavía no hay notas" : n === 1 ? "1 nota" : `${n} notas`, filas = limpio.notas.flatMap(x => ["\ue004", x.texto.split("\n")[0]]);
  m.press("F5"); check("Notas con pocas o ninguna", m.log.includes(cuantas) && filas.every(t => m.log.includes(t)), JSON.stringify(m.log)); m.press("Enter"); m.press(0x56); m.press("Escape"); check("escribe una", leerNota(c.variable("BrisaN" + "ABC"[n]), arte) === "a"); m.press("Escape");
  m.press("F2"); for (let k = 0; k <= n; k++) { if (!m.v("hd")) m.press("ArrowDown"); m.press("Delete"); m.press("Enter"); } check("Archivos: borra todas", !Object.keys(c.variables).some(k => k.startsWith("BrisaN")), JSON.stringify(m.log)); const vacio = m.log; for (const k of ["ArrowDown", "ArrowUp", "Delete"]) m.press(k); check("y vacio no se rompe", m.v("enapp") === 1 && vacio.length > 0, JSON.stringify(vacio)); m.press("Escape"); check("al cerrar queda igual", c.lcd.every((v, i) => v === base[i]) && c.sp === PILA);
} else {
  // tecla de cada letra, como estan impresas en la calculadora
  const T = Object.fromEntries("a56 b46 c36 d55 e45 f35 g25 h15 i54 j44 k34 l24 m14 n53 o43 p33 q23 r13 s52 t42 u32 v22 w12 x51 y41 z31 θ21 ?20 .30 ,47 :37 -26".split(" ").map(s => [s[0], parseInt(s.slice(1), 16)])); T[" "] = 0x40; T['"'] = 0x11;
  const NUM = Object.fromEntries("140 241 331 421".split(" ").map(() => [])); Object.entries({0: 0x40, 1: 0x41, 2: 0x31, 3: 0x21, 4: 0x42, 5: 0x32, 6: 0x22, 7: 0x43, 8: 0x33, 9: 0x23, "+": 0x11, "×": 0x13, "÷": 0x14, "^": 0x15, "(": 0x34, ")": 0x24, ".": 0x30, ",": 0x44, "²": 0x54, "√": 0x55, x: 0x47, "→": 0x51, "=": 0x56, "<": 0x46, ">": 0x36, "∫": 0x45, "°": 0x35, "π": 0x25, "%": 0x26, ":": 0x37}).forEach(([k, v]) => { NUM[k] = v; });
  const ALPHA = 0x57, SEC = 0x65, N = D.simbolos.NOTA ?? 0xE8C0, S = D.signos, ISO = "2026-12-28T10:41:00";
  const lee = c => { let s = "", a = N; for (; c.rd(a) !== 255; a++) s += c.rd(a) === 254 ? "\n" : S[c.rd(a)]; return s; }, titulo = t => t.split("\n")[0].slice(0, 46) || "Sin título", G = limpio.notas.map(n => n.texto), en = (c, k) => { const v = c.variable("BrisaN" + "ABCDEFGHIJKLMNOPQRST"[k]); return v && leerNota(v, arte); };
  let m = machine(ISO), c = m.c; const base = c.lcd.slice(), eq = b => c.lcd.every((v, i) => v === b[i]); m.press("F5"); save(c, "notas");
  const PIE = "ENTER: abrir     DEL: borrar"; check("Notas: lista", same(m.log, [PIE, `${G.length} notas`, "+  Escribir una nota", ...G.flatMap(g => ["\ue004", titulo(g)])]), JSON.stringify(m.log));
  m.press("Delete"); check("Notas: DEL en la primera fila no hace nada", m.v("hd") === 0 && !m.log.includes("¿Mover esta nota a la Papelera?"));
  m.press("Enter"); check("Notas: escribir una nueva", c.pc === D.teclaN && lee(c) === ""); const dentro = "abcdefghijklmnopqrstuvwxyzθ?.,:- \""; for (const l of dentro) m.press(T[l]); check("cada letra sale con la tecla que la lleva impresa", lee(c) === dentro, lee(c));
  m.press(ALPHA); for (const l of "abcz") m.press(T[l]); m.press(ALPHA); const cifras = Object.keys(NUM).filter(k => k.length === 1).join(""); for (const l of cifras) m.press(NUM[l]); m.press(ALPHA); m.press(T.a); check("ALPHA: mayusculas, numeros y signos, y vuelve", lee(c) === dentro + "ABCZ" + cifras + "a", lee(c));
  const vueltas = [["a", "áα@a"], ["n", "ñn"], ["u", "úüu"], ["?", "¿!¡?"], [".", ";·."]]; let ok = true; for (const [l, v] of vueltas) { m.press(T[l]); for (const q of v) { m.press(SEC); ok &&= lee(c).endsWith(q); } } check("2ND cambia la ultima letra por sus variantes, y da la vuelta", ok);
  m.press("Enter"); m.press(T.y); const escrita = lee(c); check("ENTER baja de renglon", escrita.endsWith("\ny")); save(c, "nota"); m.press("Escape");
  check("CLEAR guarda la nota, archivada, y vuelve a la lista", en(c, G.length) === escrita && !!c.variables["BrisaN" + "ABCDEFGH"[G.length]].dir && m.log.includes(`${G.length + 1} notas`)); G.push(escrita);
  for (let k = 0; k < G.length; k++) { m.press("ArrowDown"); m.press("Enter"); ok &&= lee(c) === G[k]; const quien = c.variables["BrisaN" + "ABCDEFGH"[k]]; m.press("Escape"); ok &&= c.variables["BrisaN" + "ABCDEFGH"[k]] === quien && m.v("hd") === k + 1; } check("Notas: abre cada una, y si no cambia no la vuelve a grabar", ok);
  m.press("Delete"); const pregunta = m.log.includes("¿Mover esta nota a la Papelera?"); m.press("Escape"); ok = !!en(c, G.length - 1); m.press("Delete"); m.press("Enter"); check("Notas: DEL pregunta, conserva o borra", pregunta && ok && !en(c, G.length - 1) && m.log.includes(`${G.length - 1} notas`) && m.v("hd") === G.length - 1); G.pop();
  m.press("Escape"); check("Notas: al cerrar el escritorio queda identico", eq(base) && c.sp === PILA);
  m.press("F2"); save(c, "archivos"); check("Archivos: cada nota con lo que ocupa", same(m.log, [PIE, "Calculadora  >  Notas", ">  Papelera", ...G.flatMap(g => ["\ue004", titulo(g), `${[...g].length} B`])]), JSON.stringify(m.log));
  m.press("ArrowDown"); m.press("ArrowDown"); m.press("Enter"); ok = lee(c) === G[1]; m.press(T.z); m.press("Escape"); G[1] += "z"; check("Archivos: abre y guarda", ok && en(c, 1) === G[1]); m.press("Delete"); m.press("Enter"); G.splice(1, 1); check("Archivos: borra", !en(c, 1) && m.log.includes(titulo(G[1])) && m.v("ln") === G.length + 1);
  m.press("F5"); m.press("Enter"); m.press(T.h); m.press("Escape"); check("una nota nueva ocupa la casilla libre", en(c, 1) === "h"); m.press("Enter"); m.press("Escape"); check("una nota nueva vacia no se guarda", m.v("ln") === G.length + 2 && !en(c, G.length + 1));
  m.press("ArrowDown"); m.press("ArrowDown"); m.press("Enter"); m.press("Delete"); m.press("Escape"); check("si se deja vacia una que existia, se borra", !en(c, 1));

  // Papelera: lo borrado queda ahí, se recupera o se vacía
  { const p = machine(ISO), k = p.c, hay = d => Object.keys(k.variables).filter(n => n.startsWith("Brisa" + d) && n.length === 7).length, n = hay("N"), t0 = limpio.notas[0].texto; for (const q of ["F2", "ArrowDown", "Delete", "Enter"]) p.press(q);
    check("Papelera: lo borrado llega ahi", hay("N") === n - 1 && hay("P") === 1 && leerNota(k.variable("BrisaPA"), arte) === t0); while (p.v("hd")) p.press("ArrowUp"); p.press("Enter"); save(k, "papelera"); check("Papelera: la enseña", p.log.includes(titulo(t0)) && p.log.some(t => t.includes("Vaciar la Papelera")), JSON.stringify(p.log));
    for (const q of ["ArrowDown", "Enter", "Escape"]) p.press(q); const queda = hay("P") === 1; while (p.v("hd") < 1) p.press("ArrowDown"); p.press("Enter"); p.press("Enter"); check("Papelera: pregunta, y recupera la nota entera", queda && !hay("P") && hay("N") === n && [...Array(20).keys()].some(i => en(k, i) === t0)); p.press("Escape");
    for (let i = 0; i < 2; i++) { while (p.v("hd") < 1) p.press("ArrowDown"); p.press("Delete"); p.press("Enter"); } while (p.v("hd")) p.press("ArrowUp"); p.press("Enter"); p.press("Enter"); const pide = p.log.includes("¿Vaciar la Papelera?"); p.press("Enter"); check("Papelera: se vacia", pide && !hay("P") && hay("N") === n - 2, JSON.stringify(Object.keys(k.variables))); for (let i = 0; i < 3 && p.v("enapp"); i++) p.press("Escape"); check("Papelera: la pila queda equilibrada", k.sp === PILA && p.v("enapp") === 0); }

  // Teclas de la barra, ON y el reposo mientras se escribe: siempre guarda antes
  m.press("ArrowUp"); m.press("ArrowUp"); m.press("Enter"); for (const l of "una") m.press(T[l]); m.press("F4"); check("F4 mientras se escribe guarda y abre Tareas", en(c, 1) === "una" && m.v("app") === 4); m.press("Escape"); check("y al cerrar queda el escritorio", eq(base) && c.sp === PILA);
  m.press("F5"); m.press("Enter"); m.press(T.b); c.keys.add(ON); for (let k = 0; k < 60; k++) c.run(20000); c.keys.clear(); c.run(3e7); check("ON mientras se escribe guarda y apaga", c.apagada && Object.values(c.variables).length > 2 && G.length + 2 === Object.keys(c.variables).filter(k => k.startsWith("BrisaN")).length); c.enciende(); m.idle(); m.idle(); check("y al encender esta el escritorio", eq(base) && c.sp === PILA);
  { const k = machine(ISO), cuantas = () => Object.keys(k.c.variables).filter(n => n.startsWith("BrisaN")).length, eran = cuantas(); k.press("F5"); k.press("Enter"); k.press(T.c); k.duerme = true; for (let i = 0; i < 3; i++) { k.t += 60; k.c.run(3e7); }
    check("en clase, una nota a medias se guarda antes del salvapantallas", cuantas() === eran + 1 && !k.c.apagada && k.c.lcd[0] === k.c.lcd[319]); k.duerme = false; k.c.keys.add(TECLAS.Enter); k.c.run(6e6); k.c.keys.clear(); k.idle(); k.idle(); check("y al volver estan las notas", k.v("enapp") === 1 && k.v("app") === 3 && k.log.includes(`${eran + 1} notas`), JSON.stringify([k.v("app"), k.v("enapp"), k.log])); }
  { const t0 = m.t; m.t = secs("2026-12-28T20:00:00"); m.idle(); m.idle(); m.press("F5"); m.press("Enter"); m.press(T.c); m.duerme = true; let n = 0; while (!c.apagada && ++n < 8) { m.t += 60; c.run(3e7); } m.duerme = false; check("tras cinco minutos quieta guarda y se apaga", c.apagada && G.length + 3 === Object.keys(c.variables).filter(k => k.startsWith("BrisaN")).length, n); m.t = t0; c.enciende(); m.idle(); m.idle(); }

  // Teclas como las de verdad: al presionar y al soltar rebotan, y se tocan en cualquier momento, no cuando el programa las espera
  { const m = machine(ISO, 0, () => {}), c = m.c; let r = 9; const al = n => (r = r * 48271 % 2147483647) % n, ms = n => c.run(n * 15000), rebota = (k, t) => { for (const fin = c.t + t * 15000; c.t < fin;) { c.keys.has(k) ? c.keys.delete(k) : c.keys.add(k); ms(0.2 + al(18) / 10); } };
    const toca = (k, dura = 60 + al(120)) => { ms(al(40)); rebota(k, 6); c.keys.add(k); ms(dura); rebota(k, 14); c.keys.delete(k); ms(70 + al(60)); };
    const apps = []; for (let i = 0; i < 5; i++) for (const k of ["F2", "F3", "F4", "F5"]) { toca(TECLAS[k], 700); apps.push(m.v("app")); } const uno = apps.slice(0, 4); check("F2 a F5 con teclas que rebotan abren siempre la suya", new Set(uno).size === 4 && uno.every(a => a > 0) && apps.every((a, i) => a === uno[i % 4]), apps.join());
    toca(TECLAS.Escape, 700); toca(TECLAS.F5, 700); toca(TECLAS.Enter, 700); const frase = "la gota oo se cae del ala y no hace ruido"; for (const l of frase) toca(T[l]); check("un toque escribe una sola letra aunque la tecla rebote", lee(c) === frase, lee(c));
    toca(T.o, 1500); check("dejarla apretada tampoco la repite", lee(c) === frase + "o", lee(c));
    const larga = (k, t) => { c.keys.add(k); const a = c.ram[0][D.ram.ncur - 0xC000]; ms(t); const n = (a - c.ram[0][D.ram.ncur - 0xC000]) & 255; c.keys.delete(k); ms(100); return n; }, corto = larga(TECLAS.ArrowLeft, 300), seguido = larga(TECLAS.ArrowLeft, 1500); check("las flechas se repiten solo si se dejan apretadas", corto === 1 && seguido >= 8 && seguido <= 25, `${corto} ${seguido}`); }

  // Al azar contra un modelo: el texto, el cursor, y que lo dibujado por partes sea igual a dibujarlo todo de nuevo
  const an = {}; let s = 5; const az = n => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s >> 8) % n; }; m = machine(ISO, 0, () => {}); c = m.c; m.press("F5"); m.press("Enter"); let txt = [], cur = 0, mal = ""; const reg = ["pc", "sp", "a", "f", "b", "c", "d", "e", "h", "l", "p7", "pf", "t", "row", "col", "idx", "ei"];
  for (let i = 0; i < 900 && !mal; i++) {
    const r = az(100), pon = l => { if (txt.length < 999) txt.splice(cur++, 0, l); };
    if (r < 62) { const l = "abcdefghijklmnopqrstuvwxyz ,.    eaos"[az(37)]; m.press(T[l]); pon(l); } else if (r < 67) { m.press("Enter"); pon("\n"); } else if (r < 76) { m.press("Delete"); if (cur) txt.splice(--cur, 1); }
    else if (r < 82) { m.press("ArrowLeft"); if (cur) cur--; } else if (r < 88) { m.press("ArrowRight"); if (cur < txt.length) cur++; }
    else if (r < 98) { const antes = cur; m.press(r < 93 ? "ArrowUp" : "ArrowDown"); cur = m.vv("ncur") - N; if (r < 93 ? cur > antes : cur < antes) mal = "sentido " + i; } else { m.press(SEC); if (cur) txt[cur - 1] = [...lee(c)][cur - 1]; }
    if (lee(c) !== txt.join("")) mal = "texto " + i; if (m.vv("ncur") - N !== cur) mal = "cursor " + i;
    const est = Object.fromEntries(reg.map(k => [k, c[k]])), ram = c.ram.map(q => q.slice()), R = {...c.reg}, antes = c.lcd.slice();
    for (let y = 36; y < 172; y++) c.lcd.fill(arte.simbolos.C_BODY, y * 320 + 16, y * 320 + 306); for (const a of [D.simbolos.pintaT, D.simbolos.cursor]) { c.push(0x7FF0); c.pc = a; while (c.pc !== 0x7FF0) c.step(); }
    if (!eq(antes)) mal ||= "dibujo " + i; c.lcd.set(antes); Object.assign(c, est); c.ram.forEach((q, k) => q.set(ram[k])); c.reg = R; c.map();
  }
  check("Notas: 900 teclas al azar, texto, cursor y dibujo correctos", !mal && txt.length > 300, mal); m.press("Escape"); check("y se guarda tal cual", en(c, 0) === txt.join(""));

  // Lo que puede salir mal
  const larga = "x".repeat(999); m = machine(ISO, 0, c => { c.ponVariable("BrisaNA", empacarNota(larga, arte)); c.archiva("BrisaNA"); }); c = m.c; m.press("F5"); m.press("ArrowDown"); m.press("Enter"); m.press(T.a); check("una nota llena lo dice y no se daña", lee(c) === larga && m.log.includes("La nota está llena")); m.press("Delete"); m.press(T.b); m.press("Escape"); check("al borrar una letra vuelve a caber", en(c, 0) === larga.slice(1) + "b");
  m = machine(ISO, 0, c => { for (const k of "ABCDEFGHIJKLMNOPQRST") { c.ponVariable("BrisaN" + k, empacarNota("Nota " + k, arte)); c.archiva("BrisaN" + k); } }); c = m.c; m.press("F5"); ok = m.log.includes("20 notas"); m.press("Enter"); check("con 20 notas dice que no caben mas", ok && m.log.includes("Ya tienes 20 notas") && c.pc === D.espera); m.press("Enter"); for (let k = 0; k < 20; k++) m.press("ArrowDown"); m.press("Delete"); m.press("Enter"); check("y al borrar la ultima la lista queda bien", m.v("ln") === 20 && m.v("hd") === 19 && m.log.includes("Nota S") && !en(c, 19));
  for (const sin of [true, "error"]) { m = machine(ISO, 0, () => {}); c = m.c; c.sinFlash = sin; m.press("F5"); m.press("Enter"); m.press(T.a); m.press("Escape"); check(`si no se puede archivar (${sin === true ? "sin avisar" : "con error"}), la nota queda en la RAM`, en(c, 0) === "a" && typeof c.variables.BrisaNA === "number" && m.log.includes("1 nota") && c.sp > 0xFF00); m.press("ArrowDown"); m.press("Enter"); ok = lee(c) === "a"; c.sinFlash = false; m.press(T.b); m.press("Escape"); check("y se puede abrir, cambiar y archivar despues", ok && en(c, 0) === "ab" && !!c.variables.BrisaNA.dir); m.press("Escape"); check("la pila queda equilibrada", c.sp === PILA); }
  // Casi sin RAM: no cabe ni la nota; se ofrece borrar otra ahi mismo
  m = machine(ISO, 0, c => { c.ponVariable("BrisaNA", empacarNota("y".repeat(900), arte)); c.ponVariable("BrisaNB", empacarNota("otra", arte)); }); c = m.c; const fps = () => { const q = c.ram[1]; return q[0x1E05] | q[0x1E06] << 8; }, justo = m.vv("ddes") - 200, lleno = () => { const q = c.ram[1], v = justo - (c.ocupa ?? 0); q[0x1E05] = v & 255; q[0x1E06] = v >> 8; };
  lleno(); m.press("F5"); m.press("Enter"); for (let k = 0; k < 150; k++) { c.ram[0][N - 0xC000 + k] = 65 + k % 20; } c.ram[0][N - 0xC000 + 150] = 255; { const f = N + 150, a = D.ram.nfin - 0xC000; c.ram[0][a] = f & 255; c.ram[0][a + 1] = f >> 8; } m.press("ArrowRight"); m.press(T.a); const mia = lee(c); m.press("Escape");
  check("sin espacio avisa y no pierde lo escrito", m.log.includes("No hay espacio para guardar la nota") && lee(c) === mia); save(c, "sinespacio"); m.press("Escape"); check("CLEAR sigue escribiendo", c.pc === D.teclaN && lee(c) === mia); m.press(T.b); const mia2 = lee(c); m.press("Escape"); m.press("Enter"); check("ENTER enseña las notas para borrar una", m.log.includes("ENTER: borrar     CLEAR: volver") && m.log.includes("900 B"));
  c.ocupa = 900; const quita = c.quitaVariable; c.quitaVariable = function (n) { quita.call(this, n); if (n === "BrisaNA") lleno(); }; m.press("Enter"); check("y al borrarla se guarda", !en(c, 0) || en(c, 2) === mia2 || en(c, 0) === mia2, JSON.stringify(Object.keys(c.variables))); check("la nota guardada esta completa", [0, 2].some(k => en(c, k) === mia2)); m.press("Escape"); check("la pila queda equilibrada", c.sp === PILA, c.sp.toString(16));
  // Archivar puede mover la foto de lugar
  m = machine(ISO, 0, () => {}); c = m.c; m.press("F4"); m.press("Escape"); const fondo = c.lcd.slice(); ok = m.v("hayf") === 1; c.mueve = true; for (const l of "ab") { m.press("F5"); m.press("Enter"); m.press(T[l]); m.press("Escape"); m.press("Escape"); } check("con foto de fondo, guardar notas no la daña aunque la Flash se reacomode", ok && m.v("hayf") === 1 && eq(fondo) && en(c, 0) === "a" && en(c, 1) === "b"); check("Notas: ningun texto se corta", ![...cuts].some(t => t.length < 46 && /[A-Z¿].* /.test(t) && !limpio.notas.some(n => n.texto.startsWith(t))), [...cuts].join(" | "));
}

// Como app: guarda al salir, respeta lo ajeno, y corre en cualquier pagina
{
  const fuera = porMenu, casi = c => { const m = c.ram[1]; m[0x1E05] = 0x10; m[0x1E06] = 0xE8; };
  const [at, len] = D.guardado, nuevo = (prog = D.prog, antes = () => {}) => { const k = new Calc(prog === D.prog ? pages : Object.fromEntries(D.app.map((p, i) => [prog - i, p])), prog, () => secs("2026-12-28T10:41:00")); k.pc = D.inicio; k.ponFoto(FONDO); antes(k); if (antes !== casi) sinInicio(k); let n = 0; while (k.pc !== D.espera && k.done === null) { k.step(); if (++n > 9e7) throw Error("no abre"); } return k; };
  let k = nuevo(); k.ram[0][D.ram.anim - 0xC000] = 0; k.ram[0][D.ram.hechas - 0xC000 + 2] = 1; const quiere = [...k.ram[0].slice(at - 0xC000, at - 0xC000 + len)]; fuera(k);
  check("al salir crea su variable con lo que recuerda", k.done === 0x4027 && same([...k.variable(D.recuerdo)], quiere));
  const guardada = k.variable(D.recuerdo); const suya = k.variable("BrisaSis"); k = nuevo(D.prog, c => { c.ponVariable(D.recuerdo, guardada); c.ponVariable("BrisaSis", suya); }); check("y al volver a entrar lo usa", k.ram[0][D.ram.anim - 0xC000] === 0);
  k.ram[0][D.ram.burb - 0xC000] = 0; fuera(k); check("la segunda vez actualiza la misma variable", k.done === 0x4027 && k.variable(D.recuerdo)[7] === 0);
  const ajena = new Uint8Array(12).fill(9); k = nuevo(D.prog, c => c.ponVariable(D.recuerdo, ajena)); fuera(k); check("si la variable no es suya, no la toca", k.done === 0x4027 && same([...k.variable(D.recuerdo)], [...ajena]));
  k = nuevo(D.prog, casi); check("sin RAM libre avisa y no empieza", k.done === 0x44B0 && !k.ram[0].some(v => v));
  const uno = nuevo().lcd; check("se ve igual en otras paginas de la Flash, tambien al cruzar la 80h", [0x8A, 0x60].every(p => nuevo(p).lcd.every((v, i) => v === uno[i])));
  const e = new Calc(pages, D.prog, () => secs("2026-12-28T10:41:00")); e.pc = D.inicio; e.ram[0].fill(0x5A); e.ponFoto(FONDO); sinInicio(e); e.keys.add(TECLAS.Enter); e.run(15e6 * 1.5);
  const quieta = e.ram[0][D.ram.viva - 0xC000] === 1; e.keys.clear(); e.run(3e6); e.keys.add(TECLAS.Enter); e.run(15e6); check("abrirla con ENTER apretado no abre nada; al soltarlo y presionarlo si", quieta && e.ram[0][D.ram.viva - 0xC000] !== 1);
  const f = nuevo(); for (const t of ["m", "ArrowUp"]) { f.keys.add(TECLAS[t]); f.run(6e6); f.keys.clear(); f.run(2e6); } f.keys.add(TECLAS.Enter); f.run(15e6); const espera = f.done === null; f.keys.clear(); f.run(5e6); check("no sale hasta que sueltan la tecla", espera && f.done === 0x4027);
  for (const auto of [1, 0]) {
    const r = new Calc(pages, D.prog, () => secs("2026-12-28T20:00:00") + Math.floor(r.t / 15e6 * 60)); r.pc = D.inicio; r.ponFoto(FONDO); sinInicio(r); while (r.pc !== D.espera) r.step(); r.ram[0][D.ram.auto - 0xC000] = auto; r.run(4 * 15e6); const sigue = r.done === null && !r.apagada; r.run(3 * 15e6);
    check(auto ? "tras cinco minutos sin teclas se apaga, y guardo lo que recuerda" : "sin inicio automatico, tras cinco minutos sale al sistema", sigue && r.p7 === 0x81 && (auto ? r.apagada && r.done === null && r.variable(D.recuerdo)?.length === D.guardado[1] : r.done === 0x4027 && !r.apagada));
  }
}

// Aero, metro y sigilo: crecen hasta quedar como en el dibujo; nunca pasan por el icono elegido, ni por lo escrito en los cristales ni por sus marcos; nada de lo que se haga encima deja rastro, y el teclado siempre va primero
{
  const ISO = "2026-12-28T10:41:00", envios = arte.efectos.map((_, k) => empacarEfecto(k + 1, FONDO.q, arte)), con = (efecto, animaciones) => c => { conNotas(c); if (efecto) c.ponFoto(envios[efecto - 1], 0x30); c.ponVariable("BrisaSis", empacarSistema({...DE_FABRICA, inicio: false, efecto, animaciones})); }, lisa = machine(ISO, 0, con(0, false)), {NFILAS} = arte.simbolos;
  // El fondo con sus cristales vacíos, como lo manda la app
  const vacio = Uint16Array.from({length: 64000}, (_, q) => { const y = q / 320 | 0; return FONDO.q.paleta[FONDO.q.paginas[Math.floor(y / NFILAS)][y % NFILAS * 320 + q % 320]]; });
  // Cada punto del efecto: lugar, sitio y valor
  const abre = k => { const [uno, ...mas] = envios[k].trozos.map(t => t.datos.subarray(5)); return {colores: arte.efectos[k].colores, usados: [...uno.subarray(132, 148)], datos: [uno.subarray(148), ...mas]}; };
  const puntos = e => { const sale = []; for (let p = 0; p < 72; p++) { const w = e.datos[0][p * 2] | e.datos[0][p * 2 + 1] << 8, d = e.datos[w >> 14]; let i = w & 0x3FFF;
    while (d[i]) { const s = d[i] >> 5, der = d[i] & 16 ? 256 : 0, fin = i + 3 + (d[i + 1] | d[i + 2] << 8); let y = 0; i += 3;
      while (d[i]) { const t = d[i++], n = t & 15, baja = t >> 4 & 3, v = []; y = baja === 3 ? d[i++] : y + baja; const x = d[i++] + der;
        if (t >> 6 === 2) v.push(...new Array(n).fill(d[i++])); else if (t >> 6 === 1) { while (v.length < n) { v.push(e.usados[d[i] >> 4], e.usados[d[i] & 15]); i++; } } else while (v.length < n) { v.push(...new Array((d[i] >> 5) + 1).fill(d[i] & 31)); i++; }
        for (let k = 0; k < n; k++) sale.push([y * 320 + x + k, s, v[k]]); }
      if (++i !== fin) throw Error("un grupo no mide lo que dice"); } } return sale; };
  // Lo que se ve de un punto: el fondo por lo que se ve de él, más el color por lo que cubre, cada uno redondeado por su lado
  const partes = c => [c >> 11, c >> 5 & 63, c & 31], junta = ([r, g, b]) => r << 11 | g << 5 | b;
  const punto = (x, f, z) => { if (!z) return x; const X = partes(x), F = partes(f); return junta(F.map((q, i) => z === 1 ? q - (q >> 2) + Math.floor(X[i] / 4) : z === 2 ? (q >> 1) + Math.ceil(X[i] / 2) : (q >> 2) + Math.ceil(X[i] * 3 / 4))); };
  const minutoDe = m => { m.t += 60; m.idle(); }, reloj = q => (q % 320 - 257) ** 2 + ((q / 320 | 0) - 42) ** 2 < 31 ** 2;
  if (principal) arte.efectos.forEach((e, k) => {
    const nombre = `${e.familia}, ${e.nombre}`, m = machine(ISO, 1, con(k + 1, true)), c = m.c, P = puntos(abre(k)), todo = ["Pradera", "Cintas", "Esquinas"].includes(e.nombre);
    const despierta = () => { c.ram[0][D.ram.quieto - 0xC000] = 0; }, descansa = () => m.v("efest") === 1 && m.v("efcon") === 77 && m.v("efdes") > 9 && !m.v("efsuc") && !m.v("efrep") && !m.v("efhay");
    const quieto = () => { for (let n = 0; n < 9000 && !descansa(); n++) { despierta(); c.run(60000); } for (let n = 0; n < 400 && c.pc !== D.espera; n++) c.run(1); m.idle(); };
    const malos = (ps = P) => { const sel = m.v("sel"), d = lisa.c.lcd.slice(); for (const [q, s, v] of ps) if (s !== sel || s > 5) d[q] = punto(e.colores[v >> 2], vacio[q], v & 3); let n = 0; for (let q = 0; q < 320 * 200; q++) if (c.lcd[q] !== d[q] && !reloj(q)) n++; return n; };
    const encima = P.filter(([q, s]) => s > 5 && q < 64000 && lisa.c.lcd[q] !== vacio[q]), unaVez = new Set(P.map(([q]) => q)).size === P.length;
    check(`${nombre}: nada cae sobre lo escrito ni sobre los marcos, y cada punto va una sola vez`, !encima.length && unaVez, `${encima.length}: ${encima.slice(0, 6).map(([q, s]) => `${q % 320},${q / 320 | 0} (${s})`).join(" ")} … ${encima.slice(-6).map(([q, s]) => `${q % 320},${q / 320 | 0} (${s})`).join(" ")}`);
    const t0 = c.t; quieto(); save(c, e.nombre.toLowerCase().replace(/\W/g, "")); const inicio = malos(); check(`${nombre}: crece y queda como en el dibujo`, !inicio, inicio); console.log(`       ${nombre}: ${((c.t - t0) / 15e6).toFixed(1)} s hasta descansar`);
    if (!todo) return;
    const mal = [], ve = que => { quieto(); const n = malos(); if (n) mal.push(`${que}: ${n}`); };
    for (const q of ["ArrowRight", "ArrowRight", "ArrowRight", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowLeft", "ArrowLeft", "ArrowUp"]) { m.press(q); lisa.press(q); if (m.v("sel") !== lisa.v("sel")) mal.push("seleccion"); ve(`${q} a ${m.v("sel")}`); }
    for (const [que, ...ks] of [["menu", "m", "Escape"], ["app", "Enter", "Escape"], ["F2", "F2", "Escape"], ["de app a app", "F3", "F4", "Escape"], ["rapido", "ArrowRight", "ArrowRight", "ArrowDown", "ArrowLeft", "ArrowLeft", "ArrowUp"], ["clase", "ArrowRight", "ArrowRight", "ArrowDown", "ArrowRight", "Enter", "Enter", "ArrowLeft", "ArrowLeft", "ArrowLeft", "ArrowUp"]]) { for (const q of ks) { m.press(q); lisa.press(q); } ve(que); }
    for (const z of [m, lisa]) minutoDe(z); ve("minuto"); check(`${nombre}: moverse, el menú y las apps no dejan rastro`, !mal.length, mal.join(" | "));
    // Mientras crece, mientras brilla y mientras se recoge: las mismas teclas, en cualquier momento, y entre dos miradas al teclado nunca pasan más de 5 milésimas
    const otra = machine(ISO, 1, con(k + 1, true)), o = otra.c; otra.t += 60; otra.idle(); let larga = 0, antes = o.t, toca = false; const mira = ciclos => { const f = o.t + ciclos; while (o.t < f) { o.step(); if (o.pc === D.simbolos.leer) { if (toca) larga = Math.max(larga, o.t - antes); antes = o.t; toca = true; } } };
    mira(15e6 * 3); const quieta = larga / 15e3; check(`${nombre}: mientras crece, el teclado espera menos de 5 ms`, quieta < 5, quieta);
    const azar = ["ArrowRight", "ArrowRight", "ArrowDown", "ArrowLeft", "ArrowLeft", "ArrowUp", "m", "Escape"], roto = [];
    for (let v = 0; v < 24; v++) { o.ram[0][D.ram.quieto - 0xC000] = 0; otra.idle(); otra.press(azar[v % 8]); lisa.press(azar[v % 8]); o.run(4e5 * (v * 7 % 11)); const sel = otra.v("sel"), d = lisa.c.lcd; let n = 0; if (azar[v % 8] !== "m") for (let q = 0; q < 64000; q++) { const x = q % 320, y = q / 320 | 0; if (x >= 207 && x < 309 && (y >= 77 && y < 93 || y >= 105 && y < 143 || y >= 155 && y < 193) && o.lcd[q] !== d[q]) n++; }
      if (sel < 6) { const {x: X, y: Y} = DISENO.accesos[sel]; if (azar[v % 8] !== "m") for (let y = Y; y < Y + 80; y++) for (let x = X; x < X + 60; x++) if (o.lcd[y * 320 + x] !== d[y * 320 + x]) n++; } if (n) roto.push(`${v} ${azar[v % 8]}: ${n}`); }
    check(`${nombre}: mientras crece, lo escrito y el icono elegido quedan siempre limpios`, !roto.length, roto.join(" | "));
    check(`${nombre}: la pila queda equilibrada`, c.sp === PILA);
    if (e.familia === "Sigilo") { const n0 = m.v("efpas"); m.t += 100; for (let n = 0; n < 800; n++) { despierta(); c.run(600000); } check(`${nombre}: una vez formado se queda`, n0 === 72 && m.v("efest") === 1 && m.v("efpas") === 72); return; }
    for (let n = 0; n < 60000 && m.v("efest") !== 2; n++) { despierta(); c.run(60000); } for (let n = 0; n < 200000 && m.v("efest") === 2; n++) c.run(600); const queda = malos([]); check(`${nombre}: se recoge sin dejar nada`, !queda, queda); lisa.t = secs(ISO); lisa.idle(); while (lisa.v("sel")) lisa.press(lisa.v("sel") > 2 ? "ArrowUp" : "ArrowLeft");
  });
}

// Con animaciones cada pantalla termina igual que sin ellas, se abra desde donde se abra
{
  const A = machine("2026-12-28T10:41:00", 1), B = machine("2026-12-28T10:41:00", 0); let mal = ""; for (const m of [A, B]) m.set("burb", 0);
  const pasos = [["F2", "Escape", "F3", "F4", "F2", "F5", "F2", "F2", "F1", "F1"], ["ArrowRight", "F2", "Escape", "ArrowRight", "ArrowRight", "Enter", "Escape", "Enter", "F2", "Escape", "ArrowDown", "Enter", "F2", "Escape", "ArrowDown", "Enter", "Escape", "Enter", "F4", "F1", "F2", "Escape"], ...Array.from({length: 8}, (_, k) => ["F1", k, "Enter", "Escape"])];
  for (const ks of pasos) for (const [i, k] of ks.entries()) { for (const m of [A, B]) if (typeof k === "string") m.press(k); else while (m.v("mn") !== k) m.press(m.v("mn") < k ? "ArrowDown" : "ArrowUp"); const reloj = j => (j % 320 - 257) ** 2 + ((j / 320 | 0) - 42) ** 2 < 28 ** 2, dif = []; A.c.lcd.forEach((v, j) => { if (v !== B.c.lcd[j] && !reloj(j)) dif.push(j); });  // el segundero solo se mueve con animaciones
    if (dif.length && !(ks[1] === 5 && k === "Enter")) mal ||= `${ks.slice(0, i + 1).join(" ")}: ${dif.length} puntos distintos, el primero en ${dif[0] % 320},${dif[0] / 320 | 0}`; }
  check("con animaciones, cada pantalla termina igual que sin ellas", !mal, mal);
}

// Al cerrar, el escritorio queda entero: desde cada selección, con cada tecla de la barra y cada app del menú, y cerrando de cada forma
{
  const m = machine("2026-12-28T10:41:00", 1), c = m.c; m.set("burb", 0); const reloj = j => (j % 320 - 257) ** 2 + ((j / 320 | 0) - 42) ** 2 < 28 ** 2; let mal = "", veces = 0;
  const RUTA = ["ArrowRight", "ArrowRight", "ArrowDown", "ArrowLeft", "ArrowLeft", "ArrowUp"], F = ["F2", "F3", "F4", "F5"];
  const mira = (base, camino) => { veces++; let n = 0, uno = -1; c.lcd.forEach((v, j) => { if (v !== base[j] && !reloj(j)) { n++; if (uno < 0) uno = j; } }); if (n) { mal ||= `${camino}: ${n} puntos, el primero en ${uno % 320},${uno / 320 | 0}`; c.lcd.set(base); } };
  const entero = () => { m.set("anim", 0); m.press("F2"); m.press("Escape"); m.set("anim", 1); return c.lcd.slice(); };  // sin animaciones se dibuja todo de nuevo
  for (const [i, mueve] of [null, ...RUTA].entries()) {
    if (mueve) m.press(mueve); const en = `seleccion ${m.v("sel")}`;
    for (const f of F) for (const cierra of ["Escape", f, ["F1", "F1"], ...F.filter(x => x !== f).map(x => [x, "Escape"])]) { const antes = m.v("sel"), base = c.lcd.slice(); m.press(f); for (const k of [cierra].flat()) m.press(k); mira(m.v("sel") === antes ? base : entero(), `${en} ${f} ${[cierra].flat().join(" ")}`); if (m.v("sel") !== antes) mal ||= `${en} ${f}: cambio la seleccion`; }
  }
  for (let k = 0; k < 8; k++) { m.press("F1"); while (m.v("mn") !== k) m.press("ArrowDown"); m.press("Enter"); m.press("Escape"); const queda = c.lcd.slice(), base = entero(); c.lcd.set(queda); mira(base, `menu, fila ${k}`); }
  check("al cerrar una ventana no queda nada de ella, se abra y se cierre como sea", !mal, mal || veces);
}

// Animaciones: tras mucho movimiento, al detenerlas no debe quedar ningun rastro
{
  const m = machine("2026-12-28T10:41:00", 1), c = m.c, base = c.lcd.slice(); m.set("burb", 0);
  const wait = s => { const end = c.t + s * 15e6, t0 = m.t, from = c.t; while (c.t < end) { c.run(15000); m.t = t0 + Math.floor((c.t - from) / 15e6); } while (c.pc !== D.espera) c.step(); };
  const reloj = i => (i % 320 - 257) ** 2 + ((i / 320 | 0) - 42) ** 2 < 28 ** 2, dirty = b => { let n = 0; c.lcd.forEach((v, i) => { if (v !== b[i] && !reloj(i)) n++; }); return n; };
  wait(4); check("sin efectos solo se mueve el segundero", !dirty(base), dirty(base)); save(c, "animado");
  const times = {}; const track = (n, k) => { times[n] = Math.max(times[n] || 0, m.press(k)); wait(.7); };
  for (const k of ["ArrowRight", "ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft", "ArrowLeft"]) track("mover", k);
  check("mover el seleccionador no deja rastro", !dirty(base), dirty(base));
  const route = ["ArrowRight", "ArrowRight", "ArrowDown", "ArrowLeft", "ArrowLeft", "ArrowUp"]; let left = 0;
  for (const k of route) { track("mover", k); const still = c.lcd.slice(); track("abrir", "Enter"); track("cerrar", "Escape"); left += dirty(still); }
  check("abrir y cerrar las seis ventanas no deja rastro", !left && !dirty(base), left + " " + dirty(base));
  console.log("       con animacion:", Object.entries(times).map(([n, t]) => `${n} ${t.toFixed(2)} s`).join(", "));
  track("abrir menu", "m"); const s0 = m.v("sgv"); m.set("burb", 5); const e0 = m.v("efpas"); wait(3); check("con el menu abierto el segundero sigue y el efecto espera", e0 === m.v("efpas") && s0 !== m.v("sgv")); m.set("burb", 0); save(c, "menu3");
  track("cerrar menu", "m"); wait(1); check("el menu no deja rastro", !dirty(base), dirty(base)); console.log(`       abrir menu ${times["abrir menu"].toFixed(2)} s, cerrar ${times["cerrar menu"].toFixed(2)} s`);
  const pix = c.pixels; m.press("Enter"); const p2 = c.pixels; wait(3); check("con una ventana abierta el escritorio no se mueve", c.pixels === p2 && pix < p2);
  m.press("Escape");
}

// El efecto que mandó la app: se apaga y se enciende desde Pantalla; si no llegó entero, o se hizo para otro escritorio, no se usa
{
  const ISO = "2026-12-28T10:41:00", efecto = (k, q = FONDO.q) => empacarEfecto(k, q, arte), con = (e, pagina = 0x30, toca = () => {}) => c => { conNotas(c); if (e) c.ponFoto(e, pagina); toca(c); c.ponVariable("BrisaSis", empacarSistema({...DE_FABRICA, inicio: false})); };
  const crece = m => { for (let n = 0; n < 60; n++) { m.c.ram[0][D.ram.quieto - 0xC000] = 0; m.c.run(6e5); } m.idle(); return m.v("efpas"); }, m = machine(ISO, 1, con(efecto(2))), c = m.c; check("el efecto que llegó crece", m.v("efnum") === 2 && crece(m) > 3);
  const va = ks => { for (const k of ks) m.press(k); }; va(["ArrowDown", "ArrowRight", "ArrowRight", "Enter", "Enter"]); check("Pantalla dice cuál es", m.log.includes("Pradera") && m.log.includes("Paisaje"), JSON.stringify(m.log)); save(c, "efecto");
  va(["Enter"]); const apagado = m.v("burb"); va(["Escape", "Escape"]); const lisa = machine(ISO, 0, con(null)); for (const k of ["ArrowDown", "ArrowRight", "ArrowRight"]) lisa.press(k); const reloj = j => (j % 320 - 257) ** 2 + ((j / 320 | 0) - 42) ** 2 < 31 ** 2; crece(m);
  check("Pantalla: el efecto se apaga, y el escritorio queda limpio", apagado === 0 && c.lcd.every((v, j) => v === lisa.c.lcd[j] || reloj(j))); va(["Enter", "Enter", "Enter", "Escape", "Escape"]); check("y se vuelve a encender", m.v("burb") === 2 && crece(m) > 3, m.v("burb"));
  const otro = {...DISENO, accesos: DISENO.accesos.slice(1)}, no = [["ninguno", con(null)], ["de otro escritorio", con(efecto(1, fondoDe("Paisaje", otro).q))], ["le falta un trozo", con(efecto(1), 0x30, c => { c.quitaVariable("BrisaEA"); })], ["dañado", con({trozos: efecto(1).trozos.map((t, i) => i ? t : {...t, datos: t.datos.map((v, j) => j === 1 ? 0 : v)})})]];
  for (const [n, antes] of no) { const x = machine(ISO, 1, antes); check(`sin un efecto que sirva (${n}), el escritorio queda quieto`, x.v("efnum") === 0 && crece(x) === 0); }
  // Partido en cualquier lugar de la Flash: los puntos son los mismos
  const bien = machine(ISO, 1, con(efecto(1))); crece(bien); const mal = []; for (const [pagina, dir] of [[0x40, 0x7F00], [0x5E, 0x6B33], [0x7F, 0x7FF0], [0x90, 0x7C01]]) { const e = efecto(1), x = machine(ISO, 1, con(null, 0, c => { let n = (pagina << 14) + (dir & 16383); for (const {nombre, datos} of e.trozos) { c.archivaVariable(nombre, datos, n >> 14, 0x4000 | n & 16383); n += datos.length + 18; } })); crece(x); const d = bien.c.lcd.reduce((n, v, j) => n + (v !== x.c.lcd[j] && !reloj(j)), 0); if (d || !x.v("efpas")) mal.push(`${pagina.toString(16)}: ${d}`); }
  check("el efecto se ve igual esté donde esté en la Flash", !mal.length, mal.join());
  check("la pila sigue equilibrada", c.sp === PILA, c.sp.toString(16));
}
console.log(bad ? `\n${bad} fallas` : "\nTodo correcto"); process.exit(bad ? 1 : 0);
