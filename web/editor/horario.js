// La semana como cuadrícula. Cada clase es un bloque; un clic en un hueco crea una ahí.
import {h, $, minutos, horaDe} from "./util.js";
import {DIAS, DIAS_LARGOS, TOPES, horaValida, revisar} from "../nucleo/datos.js";
const ALTO = 48, COLORES = 6;  // puntos por hora
const mayus = s => s[0].toUpperCase() + s.slice(1);
let ultima = 90;

export function verHorario({doc, arte, cambiar, errores}) {
  const buenas = doc.horario.map((c, i) => ({...c, i})).filter(c => horaValida(c.inicio) && horaValida(c.fin) && c.fin > c.inicio), malas = doc.horario.map((c, i) => ({...c, i})).filter(c => !buenas.some(b => b.i === c.i));
  const de = Math.floor(Math.min(7 * 60, ...buenas.map(c => minutos(c.inicio))) / 60), a = Math.ceil(Math.max(20 * 60, ...buenas.map(c => minutos(c.fin))) / 60);
  const nombres = [...new Set(doc.horario.map(c => c.materia))], color = m => nombres.indexOf(m) % COLORES, hoy = (new Date().getDay() + 6) % 7;
  const abrir = (clase, i) => dialogo({doc, arte, cambiar, clase, i});
  const columna = (dia, k) => {
    const filas = buenas.filter(c => c.dia === dia).sort((x, y) => x.inicio < y.inicio ? -1 : 1), carriles = [];
    for (const c of filas) { let n = carriles.findIndex(f => f <= c.inicio); if (n < 0) n = carriles.length; carriles[n] = c.fin; c.carril = n; }
    return h("div", {className: "columna" + (k === hoy ? " hoy" : ""), onclick: e => {
      if (e.target !== e.currentTarget) return;
      const m = Math.min(23 * 60, Math.floor((e.offsetY / ALTO * 60 + de * 60) / 30) * 30); abrir({dia, inicio: horaDe(m), fin: horaDe(Math.min(23 * 60 + 59, m + ultima)), materia: "", salon: ""});
    }}, filas.map(c => {
      const x = minutos(c.inicio) - de * 60, largo = minutos(c.fin) - minutos(c.inicio), malo = errores.find(e => e.seccion === "horario" && e.i === c.i);
      return h("button", {type: "button", className: `clase c${color(c.materia)}${malo ? " malo" : ""}${largo < 50 ? " baja" : ""}`, title: malo?.texto, style: `top:${x * ALTO / 60}px;height:${largo * ALTO / 60 - 2}px;left:${c.carril * 100 / carriles.length}%;width:${100 / carriles.length}%`,
        onclick: () => abrir(doc.horario[c.i], c.i)}, h("b", {}, c.materia), h("span", {className: "rango"}, `${c.inicio}–${c.fin}`), c.salon && h("span", {}, c.salon));
    }));
  };
  return [
    h("header", {className: "cabeza"}, h("div", {}, h("h1", {}, "Horario"), h("p", {}, doc.horario.length ? "Haz clic en una clase para cambiarla, o en un hueco para agregar otra." : "Haz clic en la hora de tu primera clase.")),
      h("button", {type: "button", className: "principal", onclick: () => abrir({dia: DIAS[hoy], inicio: "08:00", fin: horaDe(480 + ultima), materia: "", salon: ""})}, "Agregar clase")),
    malas.length ? h("div", {className: "tarjeta pendiente"}, h("p", {}, "Estas clases están incompletas:"), malas.map(c => h("button", {type: "button", onclick: () => abrir(doc.horario[c.i], c.i)}, c.materia || "Sin nombre"))) : null,
    h("div", {className: "semana", style: `--horas:${a - de};--alto:${ALTO}px`},
      h("div", {className: "dias"}, h("span"), DIAS_LARGOS.map((d, k) => h("span", {className: k === hoy ? "hoy" : ""}, mayus(d)))),
      h("div", {className: "rejilla"}, h("div", {className: "horas", "aria-hidden": "true"}, Array.from({length: a - de}, (_, k) => h("span", {}, `${de + k}:00`))), DIAS.map(columna)))];
}

function dialogo({doc, arte, cambiar, clase, i}) {
  const nueva = i === undefined, d = $("dialogo"), c = {...clase}, dias = new Set([c.dia]), mal = h("p", {className: "error", role: "alert"});
  const campo = (texto, k, props) => h("label", {}, texto, h("input", {value: c[k], name: k, autocomplete: "off", oninput: e => { c[k] = e.target.value; }, ...props}));
  const botones = DIAS.map((dia, k) => h("button", {type: "button", ariaPressed: String(dias.has(dia)), ariaLabel: DIAS_LARGOS[k], onclick: e => {
    if (nueva) { if (dias.has(dia) && dias.size > 1) dias.delete(dia); else dias.add(dia); } else { dias.clear(); dias.add(dia); }
    botones.forEach((b, j) => { b.ariaPressed = String(dias.has(DIAS[j])); });
  }}, mayus(DIAS_LARGOS[k].slice(0, 3))));
  const listo = e => {
    e.preventDefault();
    const nuevas = [...dias].map(dia => ({...c, dia})), {errores} = revisar({nombre: "", horario: [nuevas[0]], tareas: [], examenes: [], formulas: []}, arte);
    d.querySelectorAll("[aria-invalid]").forEach(x => x.removeAttribute("aria-invalid"));
    if (errores.length) { mal.textContent = errores[0].texto; const x = d.querySelector(`[name=${errores[0].campo}]`); if (x) { x.ariaInvalid = "true"; x.focus(); } return; }
    const lleno = nuevas.find(n => doc.horario.filter((o, k) => k !== i && o.dia === n.dia).length >= TOPES.clasesPorDia);
    if (lleno) { mal.textContent = `Ya tienes ${TOPES.clasesPorDia} clases el ${DIAS_LARGOS[DIAS.indexOf(lleno.dia)]}, que es lo que cabe.`; return; }
    ultima = minutos(c.fin) - minutos(c.inicio); d.close();
    cambiar(() => { if (nueva) doc.horario.push(...nuevas); else doc.horario[i] = nuevas[0]; });
  };
  d.replaceChildren(h("form", {onsubmit: listo, noValidate: true}, h("h2", {id: "titulo-dialogo"}, nueva ? "Nueva clase" : "Cambiar clase"),
    campo("Materia", "materia", {list: "materias", maxLength: 40}), campo("Salón (opcional)", "salon", {maxLength: 20}),
    h("fieldset", {}, h("legend", {}, nueva ? "Días" : "Día"), h("div", {className: "chips"}, botones)),
    h("div", {className: "dos"}, campo("Empieza", "inicio", {type: "time"}), campo("Termina", "fin", {type: "time"})), mal,
    h("div", {className: "pie"}, nueva ? null : h("button", {type: "button", className: "peligro", onclick: () => { d.close(); cambiar(() => doc.horario.splice(i, 1), `Quité ${c.materia || "la clase"}.`); }}, "Quitar"),
      h("span"), h("button", {type: "button", onclick: () => d.close()}, "Cancelar"), h("button", {className: "principal"}, nueva ? "Agregar" : "Guardar"))));
  d.showModal(); d.querySelector("input").focus();
}
