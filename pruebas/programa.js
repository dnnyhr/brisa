// Usa Brisa completa en el emulador, tecla por tecla, y compara lo que escribe y dibuja con lo que deberia.
//   node pruebas/programa.js [datos.json] [carpeta para capturas .ppm]
import fs from "node:fs";
import {Calc, TECLAS} from "../web/nucleo/emulador.js";
import {abrirArte} from "../web/nucleo/arte.js";
import {armar} from "../web/nucleo/armar.js";
import {leerDocumento, revisar} from "../web/nucleo/datos.js";
const aqui = new URL(".", import.meta.url), nucleo = new URL("../web/nucleo/", aqui), capturas = process.argv[3];
const datos = JSON.parse(fs.readFileSync(process.argv[2] ?? new URL("datos.json", aqui))), arte = abrirArte(JSON.parse(fs.readFileSync(new URL("arte.json", nucleo))));
const {limpio, errores} = revisar(leerDocumento(datos), arte), D = armar(limpio, {programa: fs.readFileSync(new URL("brisa.asm", nucleo), "utf8"), arte}), pages = D.paginas;
if (errores.length) throw Error(JSON.stringify(errores));
let bad = 0; const check = (n, ok, x = "") => { if (!ok) bad++; console.log((ok ? "  ok  " : "FALLA ") + n, ok ? "" : x); };
const E0 = Date.UTC(1997, 0, 1) / 1000, secs = iso => Date.parse(iso + "Z") / 1000 - E0;
const D3 = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"], DL = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
const ML = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const plain = s => s.normalize("NFD").replace(/[^a-z]/gi, "").toLowerCase(), min = h => +h.slice(0, 2) * 60 + +h.slice(3);

const cuts = new Set();
function machine(iso, anim = 0) {
  const m = {t: secs(iso)}, c = m.c = new Calc(pages, D.prog, () => m.t); c.pc = D.inicio; m.log = [];
  m.idle = () => { let n = 0; do { if (c.pc === D.texto) { let s = "", a = c.h << 8 | c.l; for (; c.rd(a) !== 255; a++) s += D.signos[c.rd(a)]; m.log.push(s); cut(); m.last = s; } c.step(); if (++n > 9e7) throw Error("no termina"); } while (c.pc !== D.espera); cut(); };
  const cut = () => { if (m.app && m.last && !c.ram[0][D.ram.lim - 0xC000] && !c.ram[0][D.ram.lim - 0xBFFF]) cuts.add(m.last); m.last = null; };
  // Una espera completa atiende la tecla; la segunda nota que se solto
  m.press = k => { if (k === "Enter" || k === "Escape") m.app = k === "Enter"; m.log = []; const t = c.t; c.keys.add(TECLAS[k]); m.idle(); const dt = (c.t - t) / 15e6; c.keys.clear(); const l = m.log; m.idle(); m.log = l; return dt; };
  m.v = n => c.ram[0][D.ram[n] - 0xC000];
  m.set = (n, v) => { c.ram[0][D.ram[n] - 0xC000] = v; };
  m.idle(); m.set("anim", anim); return m;
}
// Lo que deberia decir, calculado aparte
function expected(iso) {
  const d = new Date(iso + "Z"), w = (d.getUTCDay() + 6) % 7, now = d.getUTCHours() * 60 + d.getUTCMinutes(), day = Math.floor(secs(iso) / 86400);
  const list = i => datos.horario.filter(c => plain(c.dia) === plain(DL[i])).sort((a, b) => min(a.inicio) - min(b.inicio) || min(a.fin) - min(b.fin));
  let next = null;
  for (let k = 0; k < 8 && !next; k++) { const c = list((w + k) % 7).find(c => k || min(c.fin) > now); if (c) next = {c, k}; }
  const when = next && (next.k ? next.k === 1 ? "Mañana" : D3[(w + next.k) % 7] : min(next.c.inicio) <= now ? "Ahora" : "Hoy");
  const ex = datos.examenes.map(e => ({e, n: secs(e.fecha + "T00:00:00") / 86400 - day})).sort((a, b) => a.n - b.n).find(x => x.n >= 0 && x.n < 1000);
  const left = datos.tareas.filter(t => !t.hecha), h = d.getUTCHours(), dm = d.getUTCDate(), mo = ML[d.getUTCMonth()];
  const far = ex && (ex.n > 1 ? `en ${ex.n} días` : ex.n ? "mañana" : "hoy"), short = f => `${+f.slice(8)} ${ML[+f.slice(5, 7) - 1].slice(0, 3)}`;
  return {w, list, now, desk: [`${h}:${String(d.getUTCMinutes()).padStart(2, "0")}`, `${dm} ${mo.slice(0, 3)}`, `${DL[w].slice(0, 3)} ${dm} ${mo.slice(0, 3)}`,
      ...(next ? [`${when} ${next.c.inicio}`, next.c.materia, next.c.salon] : ["Sin clases"]), ex ? ex.n ? `Examen: ${ex.n} d` : `Examen ${far}` : "Sin exámenes"],
    hoy: [`Buen${h < 5 || h >= 19 ? "as noches" : h < 12 ? "os días" : "as tardes"}${datos.nombre ? ", " + datos.nombre : ""}`, `${DL[w]} ${dm} de ${mo}`,
      ...(next ? [`${when}, ${next.c.inicio}–${next.c.fin}`, next.c.materia, next.c.salon] : ["Clases", "No tienes clases guardadas"]),
      ...(left.length ? [`${left.length} tarea${left.length > 1 ? "s" : ""} por hacer`, left[0].texto, short(left[0].fecha)] : ["Tareas", "Todo listo"]),
      ...(ex ? [`Examen ${far}`, ex.e.materia, short(ex.e.fecha)] : ["Exámenes", "Ninguno por ahora"])]};
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const rows = (x, i) => { const l = x.list(i); return ["<", ">", ...D3, ...(l.length ? l.flatMap(c => [`${c.inicio}–${c.fin}`, c.materia, c.salon]) : ["Sin clases este día"])]; };

// Fechas dificiles mas otras al azar (siempre las mismas)
const dates = ["1997-01-01T00:00:00", "2000-02-29T23:59:59", "2026-12-28T10:41:00", "2026-12-28T08:00:00", "2026-12-28T09:29:59", "2026-12-28T09:30:00", "2026-12-28T17:00:00",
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
for (const [k, want] of [["ArrowRight", 1], ["ArrowRight", 2], ["ArrowDown", 5], ["ArrowRight", 5], ["ArrowLeft", 4], ["ArrowLeft", 3], ["ArrowUp", 0], ["ArrowUp", 0], ["ArrowLeft", 0]]) { m.press(k); if (m.v("sel") !== want) check(k, false, m.v("sel")); }
check("flechas del escritorio, y queda identico", m.v("sel") === 0 && eq());
for (const k of ["Enter", "Escape"]) { m.press("Enter"); check(`Chat: aviso y vuelve con ${k}`, m.log.includes("Todavía no está lista") && (m.press(k), eq())); }
m.press("ArrowRight"); console.log(`       abrir Hoy: ${m.press("Enter").toFixed(2)} s`); save(c, "hoy");
m.t += 60; m.log = []; m.idle(); m.idle(); check("Hoy se pone al dia al cambiar el minuto", m.log.length > 5); m.t -= 60; for (let k = 0; k < 3; k++) m.idle();
m.press("Escape"); m.press("ArrowRight"); console.log(`       abrir Horario: ${m.press("Enter").toFixed(2)} s`); save(c, "horario");
let ok = true, i = x.w;
for (const [k, d] of [...Array(8).fill(["ArrowRight", 1]), ...Array(9).fill(["ArrowLeft", 6])]) { m.press(k); i = (i + d) % 7; ok &&= same(m.log, rows(x, i)); }
check("Horario: da la vuelta a la semana en los dos sentidos", ok);
m.press("Escape"); m.press("ArrowLeft"); m.press("ArrowLeft"); check("al volver, el escritorio queda identico", eq());
m.press("ArrowDown"); m.press("ArrowRight"); m.press("ArrowRight"); m.press("Enter"); check("Ajustes lista los fondos", D.temas.every(t => m.log.includes(t))); save(c, "ajustes");
m.press("ArrowUp"); for (let k = 0; k < D.temas.length + 1; k++) m.press("ArrowDown"); m.press("Escape"); check("Ajustes: CLEAR no cambia el fondo", m.v("tema") === 0);
for (let k = 1; k < D.temas.length; k++) { m.press("Enter"); m.press("ArrowDown"); m.press("Enter"); check(`fondo ${D.temas[k]}`, m.v("tema") === k && !eq()); save(c, "fondo" + k); }
for (let k = 1; k < D.temas.length; k++) { m.press("Enter"); m.press("ArrowUp"); m.press("Enter"); }
m.press("ArrowUp"); m.press("ArrowLeft"); m.press("ArrowLeft"); check("volver al primer fondo deja todo identico", eq());
check("ningun texto se corta", !cuts.size, [...cuts].join(" | "));
m.set("anim", 0);
check("la pila queda equilibrada", c.sp === 0xFFEE, c.sp.toString(16));
c.keys.add(TECLAS.Escape); c.run(1e6); c.keys.clear(); c.run(5e6);
check("CLEAR en el escritorio sale y repone la memoria", c.done === 0x4027 && c.p7 === 0x81 && c.pf === 0 && c.p20 === 0 && c.sp === 0xFFF0);

// Menu
{
  const ISO = "2026-12-28T10:41:00", O = D.opciones, m = machine(ISO), c = m.c, eq = b => c.lcd.every((v, i) => v === b[i]), base = c.lcd.slice(), [X, Y, W, H] = D.lugarMenu;
  const inside = i => { const x = i % 320, y = i / 320 | 0; return x >= X && x < X + W && y >= Y && y < Y + H || x >= 8 && x < 84 && y >= 209 && y < 233; };
  m.app = true; const dt = m.press("m"); check("Menu: APPS lo abre con sus siete opciones", same(m.log, O) && O.length === 7, JSON.stringify(m.log)); save(c, "menu");
  const shown = c.lcd.slice(); let out = 0; shown.forEach((v, i) => { if (v !== base[i] && !inside(i)) out++; }); check("Menu: no pinta fuera de su lugar", !out, out);
  let ok = true, at = 0; for (const [k, d] of [...Array(8).fill(["ArrowDown", 1]), ...Array(9).fill(["ArrowUp", 6])]) { const old = at; at = (at + d) % 7; m.press(k); ok &&= m.v("mn") === at && same(m.log, [O[old], O[at]]); }
  check("Menu: arriba y abajo dan la vuelta", ok && at === 6); save(c, "menu2"); m.press("ArrowDown"); check("Menu: moverse no deja rastro", eq(shown));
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
  check("Menu: abre cada app igual que su icono, desde cualquier lugar", !wrong && eq(base), wrong);
  check("Menu: ningun texto se corta", !cuts.size, [...cuts].join(" | ")); check("la pila queda equilibrada", c.sp === 0xFFEE); console.log(`       abrir el menu: ${dt.toFixed(2)} s sin animacion`);
  m.press("m"); m.press("ArrowUp"); c.keys.add(TECLAS.Enter); c.run(1e6); c.keys.clear(); c.run(5e6); check("Menu: Salir sale y repone la memoria", c.done === 0x4027 && c.p7 === 0x81 && c.pf === 0 && c.p20 === 0 && c.sp === 0xFFF0);
}

// Tareas y Formulas
const VACIO = "Agrégalas en el editor de la PC.", G0 = Object.keys(datos.formulas).length;
if (!datos.tareas.length || !G0) {
  const m = machine("2026-12-28T10:41:00"), base = m.c.lcd.slice(), at = (sel, what) => { m.set("sel", sel); m.press("Enter"); const l = m.log; m.press("Escape"); m.press("Enter"); m.press("Enter"); return same(l, [`No tienes ${what}`, VACIO]); };
  if (!datos.tareas.length) check("Tareas vacia: lo dice y vuelve", at(4, "tareas"));
  if (!G0) check("Formulas vacia: lo dice y vuelve", at(3, "fórmulas"));
  m.press("ArrowUp"); check("la pila sigue equilibrada", m.c.sp === 0xFFEE);
}
if (datos.tareas.length && G0) {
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
  const again = edit => { const k = new Calc(pages, D.prog, () => m.t); k.pc = D.inicio; k.ram[0].fill(0x5A); k.ponVariable(D.recuerdo, edit(keep.slice())); let n = 0; while (k.pc !== D.espera) { k.step(); if (++n > 9e7) throw Error("no abre"); } return n => k.ram[0][D.ram[n[0]] - 0xC000 + (n[1] || 0)]; };
  let v = again(b => b); check("recuerda lo marcado y los ajustes al volver a abrir", T.every((_, i) => !!v(["hechas", i]) === done[i]) && v(["anim"]) === 0 && v(["burb"]) === 1);
  v = again(b => { b[2] ^= 2; return b; }); check("si las tareas cambiaron, usa las nuevas", T.every((_, i) => !!v(["hechas", i]) === T[i].hecha) && v(["anim"]) === 0);
  v = again(b => { b[4] ^= 2; b[6] = 77; return b; }); check("si los fondos cambiaron, usa el inicial", v(["tema"]) === 0 && !!v(["hechas", 0]) === done[0]);
  v = again(b => b.fill(0xC3)); check("con memoria desconocida empieza de cero", v(["tema"]) === 0 && v(["anim"]) === 1 && T.every((_, i) => !!v(["hechas", i]) === T[i].hecha));

  const G = Object.entries(datos.formulas); m.press("ArrowLeft"); m.press("ArrowDown"); const b2 = c.lcd.slice(); m.press("Enter");
  check("Formulas: materias", same(m.log, ["ENTER: ver sus fórmulas", "Elige una materia", ...G.flatMap(([n, r]) => [n, String(r.length)])]), JSON.stringify(m.log)); save(c, "formulas");
  ok = true; bad1 = "";
  G.forEach(([n, r], i) => {
    if (i) m.press("ArrowDown"); m.press("Enter");
    const exp = [n, r.length ? `1 de ${r.length}` : "Sin fórmulas", ...(r.length > 7 ? ["\ue003"] : []), ...r.slice(0, 7)]; if (!same(m.log, exp)) { ok = false; bad1 ||= JSON.stringify([m.log, exp]); }
    if (!i) save(c, "formulas2");
    for (let k = 1; k < r.length; k++) { m.press("ArrowDown"); if (!m.log.includes(r[k]) || !m.log.includes(`${k + 1} de ${r.length}`)) { ok = false; bad1 ||= JSON.stringify([k, m.log]); } }
    m.press("Enter"); m.press("ArrowDown"); m.press("Escape"); if (m.v("hd") !== i || !m.log.includes("Elige una materia")) { ok = false; bad1 ||= "volver " + n; }
  });
  check("Formulas: abre cada materia, la recorre y vuelve a ella", ok, bad1);
  m.press("Escape"); check("Formulas: al cerrar el escritorio queda identico", c.lcd.every((v, i) => v === b2[i]));
  check("Tareas y Formulas: ningun texto se corta", !cuts.size, [...cuts].join(" | ")); check("la pila queda equilibrada", c.sp === 0xFFEE);
}

// Como app: guarda al salir, respeta lo ajeno, y corre en cualquier pagina
{
  const fuera = (c, max = 5e6) => { c.keys.add(TECLAS.Escape); c.run(1e6); c.keys.clear(); c.run(max); };
  const [at, len] = D.guardado, nuevo = (prog = D.prog, antes = () => {}) => { const k = new Calc(prog === D.prog ? pages : Object.fromEntries(D.app.map((p, i) => [prog - i, p])), prog, () => secs("2026-12-28T10:41:00")); k.pc = D.inicio; antes(k); let n = 0; while (k.pc !== D.espera && k.done === null) { k.step(); if (++n > 9e7) throw Error("no abre"); } return k; };
  let k = nuevo(); k.ram[0][D.ram.anim - 0xC000] = 0; k.ram[0][D.ram.hechas - 0xC000 + 2] = 1; const quiere = [...k.ram[0].slice(at - 0xC000, at - 0xC000 + len)]; fuera(k);
  check("al salir crea su variable con lo que recuerda", k.done === 0x4027 && same([...k.variable(D.recuerdo)], quiere));
  const guardada = k.variable(D.recuerdo); k = nuevo(D.prog, c => c.ponVariable(D.recuerdo, guardada)); check("y al volver a entrar lo usa", k.ram[0][D.ram.anim - 0xC000] === 0);
  k.ram[0][D.ram.burb - 0xC000] = 0; fuera(k); check("la segunda vez actualiza la misma variable", k.done === 0x4027 && k.variable(D.recuerdo)[7] === 0);
  const ajena = new Uint8Array(12).fill(9); k = nuevo(D.prog, c => c.ponVariable(D.recuerdo, ajena)); fuera(k); check("si la variable no es suya, no la toca", k.done === 0x4027 && same([...k.variable(D.recuerdo)], [...ajena]));
  const casi = c => { const m = c.ram[1]; m[0x1E05] = 0x10; m[0x1E06] = 0xF0; }; k = nuevo(D.prog, casi); check("sin RAM libre avisa y no empieza", k.done === 0x44B0 && !k.ram[0].some(v => v));
  const uno = nuevo().lcd; check("se ve igual en otras paginas de la Flash, tambien al cruzar la 80h", [0x8A, 0x60].every(p => nuevo(p).lcd.every((v, i) => v === uno[i])));
  const e = new Calc(pages, D.prog, () => secs("2026-12-28T10:41:00")); e.pc = D.inicio; e.ram[0].fill(0x5A); e.keys.add(TECLAS.Enter); e.run(15e6 * 1.5);
  const quieta = e.ram[0][D.ram.viva - 0xC000] === 1; e.keys.clear(); e.run(3e6); e.keys.add(TECLAS.Enter); e.run(15e6); check("abrirla con ENTER apretado no abre nada; al soltarlo y presionarlo si", quieta && e.ram[0][D.ram.viva - 0xC000] !== 1);
  const f = nuevo(); f.keys.add(TECLAS.Escape); f.run(15e6); const espera = f.done === null; f.keys.clear(); f.run(5e6); check("no sale hasta que sueltan la tecla", espera && f.done === 0x4027);
  const r = new Calc(pages, D.prog, () => secs("2026-12-28T10:41:00") + Math.floor(r.t / 15e6 * 60)); r.pc = D.inicio; r.run(4.5 * 15e6); const sigue = r.done === null; r.run(3 * 15e6); check("tras cinco minutos sin teclas sale sola", sigue && r.done === 0x4027 && r.p7 === 0x81);
}

// Animaciones: tras mucho movimiento, al detenerlas no debe quedar ningun rastro
{
  const m = machine("2026-12-28T10:41:00", 1), c = m.c, base = c.lcd.slice();
  const wait = s => { const end = c.t + s * 15e6, t0 = m.t, from = c.t; while (c.t < end) { c.run(15000); m.t = t0 + Math.floor((c.t - from) / 15e6); } while (c.pc !== D.espera) c.step(); };
  const spots = () => [0, 1, 2, 3].map(k => m.v("by" + k)), near = (i, ys) => { const x = i % 320, y = i / 320 | 0; if ((x - 257) ** 2 + (y - 42) ** 2 < 28 ** 2) return true; for (let k = 0; k < 4; k++) { const by = ys[k], bx = [60, 186, 123, 1][k]; if (x >= bx && x < bx + 18 && y >= by && y < by + 16) return true; } return false; };
  const dirty = (b, old = []) => { let n = 0; const now = spots(); c.lcd.forEach((v, i) => { if (v !== b[i] && !near(i, now) && !near(i, old)) n++; }); return n; };
  const n0 = c.pixels, y0 = [0, 1, 2, 3].map(k => m.v("by" + k)); wait(4);
  const y1 = [0, 1, 2, 3].map(k => m.v("by" + k)); console.log("       burbujas en 4 s:", y0.join(","), "->", y1.join(","));
  check("las burbujas se mueven y no dejan rastro", y0.every((y, k) => y !== y1[k]) && !dirty(base), dirty(base)); save(c, "animado");
  wait(14); check("dan la vuelta sin dejar rastro", !dirty(base), dirty(base));
  const times = {}; const track = (n, k) => { times[n] = Math.max(times[n] || 0, m.press(k)); wait(.7); };
  for (const k of ["ArrowRight", "ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft", "ArrowLeft"]) track("mover", k);
  check("mover el seleccionador con burbujas no deja rastro", !dirty(base), dirty(base));
  const route = ["ArrowRight", "ArrowRight", "ArrowDown", "ArrowLeft", "ArrowLeft", "ArrowUp"]; let left = 0;
  for (const k of route) { track("mover", k); const still = c.lcd.slice(), old = spots(); track("abrir", "Enter"); track("cerrar", "Escape"); left += dirty(still, old); }
  check("abrir y cerrar las seis ventanas no deja rastro", !left && !dirty(base), left + " " + dirty(base));
  console.log("       con animacion:", Object.entries(times).map(([n, t]) => `${n} ${t.toFixed(2)} s`).join(", "));
  track("abrir menu", "m"); const by0 = spots().join(), s0 = m.v("sgv"); wait(3); check("con el menu abierto el segundero sigue y las burbujas esperan", by0 === spots().join() && s0 !== m.v("sgv")); save(c, "menu3");
  track("cerrar menu", "m"); wait(1); check("el menu con burbujas no deja rastro", !dirty(base), dirty(base)); console.log(`       abrir menu ${times["abrir menu"].toFixed(2)} s, cerrar ${times["cerrar menu"].toFixed(2)} s`);
  const pix = c.pixels; m.press("Enter"); const p2 = c.pixels; wait(3); check("con una ventana abierta el escritorio no se mueve", c.pixels === p2 && pix < p2);
  m.press("Escape"); for (const k of ["ArrowDown", "ArrowRight", "ArrowRight", "Enter"]) m.press(k);
  for (let k = 0; k < D.temas.length; k++) m.press("ArrowDown"); m.press("Enter");
  check("Ajustes: apaga las burbujas", m.v("burb") === 0 && m.v("anim") === 1 && m.log.includes("Burbujas") && m.log.includes("no")); save(c, "ajustes");
  m.press("Escape"); for (const k of ["ArrowLeft", "ArrowLeft", "ArrowUp"]) m.press(k);
  const ys = spots().join(), sg = m.v("sgv"); wait(3); let far = 0; c.lcd.forEach((v, i) => { if (v !== base[i] && ((i % 320 - 257) ** 2 + ((i / 320 | 0) - 42) ** 2 >= 28 ** 2)) far++; });
  check("sin burbujas el escritorio queda limpio y el segundero sigue", !far && ys === spots().join() && sg !== m.v("sgv"), far);
  for (const k of ["ArrowDown", "ArrowRight", "ArrowRight", "Enter"]) m.press(k); for (let k = 0; k < D.temas.length; k++) m.press("ArrowDown"); m.press("Enter"); m.press("Escape"); const y2 = spots().join(); wait(1);
  check("y se vuelven a encender", m.v("burb") === 1 && y2 !== spots().join());
  check("la pila sigue equilibrada", c.sp === 0xFFEE, c.sp.toString(16));
}
console.log(bad ? `\n${bad} fallas` : "\nTodo correcto"); process.exit(bad ? 1 : 0);
