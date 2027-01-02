// El escritorio, para acomodarlo con el ratón o con las flechas: se arrastran los accesos y los widgets, se agregan, se quitan y se cambian. Lo que queda es lo que se envía con el fondo.
import {h} from "./util.js";
import {muestra} from "../nucleo/fondos.js";
import {ACCESOS, WIDGETS, DISENO, TOPE_ACCESOS, ANCHO_ESCRITORIO as W, ALTO_ESCRITORIO as ALTO, cabeEn, lugarLibre, seUsan} from "../nucleo/datos.js";
import {sinWidget} from "../nucleo/modulos.js";
const TODOS = [...ACCESOS, ...WIDGETS], de = id => TODOS.find(t => t.id === id), esAcceso = id => ACCESOS.some(a => a.id === id);
let elegido = "", enfocar = false;

const lienzo = (ancho, alto, rgba) => { const c = h("canvas", {width: ancho, height: alto}); c.getContext("2d").putImageData(new ImageData(rgba, ancho, alto), 0, 0); return c; };
// Las piezas vienen con el color ya multiplicado por su opacidad
const suelta = d => { const o = new Uint8ClampedArray(d.length); for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]; if (a) { o[i] = d[i] * 255 / a; o[i + 1] = d[i + 1] * 255 / a; o[i + 2] = d[i + 2] * 255 / a; o[i + 3] = a; } } return o; };
function dibujo(id, arte, letras) {
  const {w, h: alto} = de(id); if (esAcceso(id)) return lienzo(w, alto, suelta(arte.piezas.accesos.find(a => a.id === id)[letras][0]));
  const c = lienzo(w, alto, suelta(arte.piezas[id] ?? arte.piezas.cristal)), cx = c.getContext("2d"), escribe = (t, y, color, x = 7) => { cx.fillStyle = color; cx.fillText(t, x, y); }, medio = (t, y) => { cx.textAlign = "center"; escribe(t, y, "#fff", 54); };
  if (de(id).adorno) return c;
  cx.font = "700 11px 'Helvetica Neue', Arial";
  if (id === "reloj") { cx.strokeStyle = "#0b3a5c"; cx.lineCap = "round"; for (const [x, y, g] of [[67, 25, 3], [47, 21, 2]]) { cx.lineWidth = g; cx.beginPath(); cx.moveTo(54, 35); cx.lineTo(x, y); cx.stroke(); } medio("La fecha", 81); }
  else if (id === "luna") medio("La de hoy", 81);
  else if (id === "mes") { medio("Este mes", 17); cx.font = "8px 'Helvetica Neue', Arial"; for (let i = 0; i < 31; i++) escribe(i + 1, 30 + Math.floor((i + 3) / 7) * 10, "#fff", 13 + (i + 3) % 7 * 14); }
  else if (id === "pecera") for (const [k, x, y] of [[0, 54, 16], [1, 14, 42]]) {  // los mismos peces que nadan allá
    const {ancho, alto: filas, cuadros, datos} = arte.peces, uno = ancho * filas * 4; cx.drawImage(lienzo(ancho, filas, suelta(datos.subarray(k * cuadros * uno, (k * cuadros + 1) * uno))), x, y);
  }
  else if (id === "pomodoro") { escribe("Pomodoro", 17, "#d6f58c", 38); escribe("25:00", 35, "#fff", 38); }
  else if (id === "porhacer") { escribe("3 por hacer", 17, "#d6f58c"); escribe("Tu tarea", 35, "#fff"); }
  else { escribe(id === "clase" ? "En 20 min" : "Prueba: 3 d", 17, "#d6f58c"); escribe(id === "clase" ? "Tu próxima clase" : "Tu pendiente", 35, "#fff"); }
  return c;
}
const ordenar = l => l.sort((a, b) => Math.floor(a.y / 45) - Math.floor(b.y / 45) || a.x - b.x);  // en el orden en que se leen: Brisa empieza en el primero
const todosDe = d => [...d.accesos, ...d.widgets], iman = (v, otros) => { let mejor = v, menos = 4; for (const o of otros) if (Math.abs(o - v) < menos) { menos = Math.abs(o - v); mejor = o; } return mejor; };

// diseno: el de ahora. cambiar(fn, deshacer): cambia el documento; fn recibe el diseño
export function verEscritorio({arte, diseno, apagados, letras, rgb, cambiar, avisar}) {
  const puestos = todosDe(diseno), mesa = h("div", {className: "mesa", role: "group", ariaLabel: "Tu escritorio"}), fondo = lienzo(W, 240, muestra(rgb, arte, {accesos: [], widgets: []}, letras)); mesa.append(fondo); if (!puestos.some(p => p.id === elegido)) elegido = "";
  enfocar ||= !!elegido && document.activeElement?.dataset.pieza === elegido;
  const guardar = (id, x, y) => { elegido = id; enfocar = true; cambiar(d => { const p = todosDe(d).find(p => p.id === id); p.x = x; p.y = y; ordenar(d.accesos); ordenar(d.widgets); }); };
  const quitar = id => { if (!seUsan({accesos: diseno.accesos.filter(p => p.id !== id), widgets: diseno.widgets.filter(p => p.id !== id)})) return avisar("Deja al menos un acceso o un widget que no sea de adorno."); elegido = ""; cambiar(d => { for (const k of ["accesos", "widgets"]) d[k] = d[k].filter(p => p.id !== id); }, `Quité ${de(id).nombre} del escritorio.`); };
  for (const p of puestos) {
    const {w, h: alto, nombre} = de(p.id), otros = puestos.filter(o => o !== p), b = h("button", {type: "button", className: "pieza" + (p.id === elegido ? " elegida" : "") + (sinWidget(p.id, apagados) ? " apagada" : ""), ariaPressed: String(p.id === elegido), ariaLabel: `${nombre}${sinWidget(p.id, apagados) ? ", apagado en Módulos" : ""}. Columna ${p.x}, fila ${p.y}`, title: nombre, "data-pieza": p.id}, dibujo(p.id, arte, letras));
    const lugar = (x, y) => { b.style.left = `${x / W * 100}%`; b.style.top = `${y / 240 * 100}%`; }; b.style.width = `${w / W * 100}%`; b.style.height = `${alto / 240 * 100}%`; lugar(p.x, p.y);
    const limite = (x, y) => [Math.max(0, Math.min(W - w, Math.round(x))), Math.max(0, Math.min(ALTO - alto, Math.round(y)))]; let desde = null, ahora = null;
    b.onpointerdown = e => { if (e.button) return; b.setPointerCapture(e.pointerId); desde = [e.clientX, e.clientY]; ahora = null; for (const o of mesa.querySelectorAll(".pieza")) o.classList.toggle("elegida", o === b); };
    b.onpointermove = e => {
      if (!desde) return; const k = W / mesa.clientWidth, dx = (e.clientX - desde[0]) * k, dy = (e.clientY - desde[1]) * k; if (!ahora && Math.hypot(dx, dy) < 3) return;
      // se pega a las orillas de los demás, para que queden derechos
      ahora = limite(iman(p.x + dx, otros.flatMap(o => [o.x, o.x + de(o.id).w - w])), iman(p.y + dy, otros.flatMap(o => [o.y, o.y + de(o.id).h - alto]))); lugar(...ahora); b.classList.add("volando"); b.classList.toggle("tapa", !cabeEn({id: p.id, x: ahora[0], y: ahora[1]}, otros));
    };
    b.onpointerup = () => {
      if (!desde) return; desde = null; b.classList.remove("volando", "tapa"); if (!ahora) { if (elegido !== p.id) { elegido = p.id; enfocar = true; cambiar(null); } return; }
      // encima de otra del mismo tamaño: se cambian de lugar
      const cx = ahora[0] + w / 2, cy = ahora[1] + alto / 2, q = !cabeEn({id: p.id, x: ahora[0], y: ahora[1]}, otros) && otros.find(o => { const t = de(o.id); return t.w === w && t.h === alto && cx >= o.x && cx < o.x + w && cy >= o.y && cy < o.y + alto; });
      if (q) { elegido = p.id; enfocar = true; return cambiar(d => { const [a, b] = [p.id, q.id].map(id => todosDe(d).find(v => v.id === id)); [a.x, a.y, b.x, b.y] = [b.x, b.y, a.x, a.y]; ordenar(d.accesos); ordenar(d.widgets); }); }
      const libre = lugarLibre({id: p.id, x: ahora[0], y: ahora[1]}, otros); if (!libre) { lugar(p.x, p.y); return avisar("Ahí no cabe."); } guardar(p.id, libre.x, libre.y);
    };
    b.onpointercancel = () => { desde = null; b.classList.remove("volando", "tapa"); lugar(p.x, p.y); };
    b.onclick = e => { if (!e.detail && elegido !== p.id) { elegido = p.id; enfocar = true; cambiar(null); } };  // con el teclado
    b.onkeydown = e => {
      const q = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.key]; if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); return quitar(p.id); }
      if (!q) return; e.preventDefault(); const n = e.shiftKey ? 10 : 1, [x, y] = limite(p.x + q[0] * n, p.y + q[1] * n); if ((x !== p.x || y !== p.y) && cabeEn({id: p.id, x, y}, otros)) guardar(p.id, x, y);
    };
    mesa.append(b); if (enfocar && p.id === elegido) setTimeout(() => b.isConnected && b.focus({preventScroll: true}), 0);
  }
  enfocar = false;
  const falta = TODOS.filter(t => !puestos.some(p => p.id === t.id)), lleno = diseno.accesos.length >= TOPE_ACCESOS;
  const agregar = id => { const s = [...DISENO.accesos, ...DISENO.widgets].find(p => p.id === id) ?? {x: 8, y: 13}, libre = lugarLibre({...s, id}, puestos); if (!libre) return avisar("No queda un lugar libre de ese tamaño. Junta lo que hay, o quita algo.");
    elegido = id; enfocar = true; cambiar(d => { const l = esAcceso(id) ? d.accesos : d.widgets; l.push(libre); ordenar(l); }); };
  const boton = t => h("button", {type: "button", className: "suelto", disabled: esAcceso(t.id) && lleno || sinWidget(t.id, apagados), title: sinWidget(t.id, apagados) ? "Está apagado en Módulos" : undefined, "data-agregar": t.id, onclick: () => agregar(t.id)}, dibujo(t.id, arte, "oscuro"), h("span", {}, t.nombre));
  const grupo = (titulo, lista, nota) => h("div", {className: "cajon"}, h("h3", {}, titulo), lista.length ? h("div", {className: "sueltos"}, lista.map(boton)) : null, nota ? h("p", {className: "nada"}, nota) : null);
  const p = puestos.find(p => p.id === elegido), sobran = falta.filter(t => esAcceso(t.id));
  const barra = p ? h("div", {className: "elegido"}, h("strong", {}, de(p.id).nombre), esAcceso(p.id) && sobran.length ? h("label", {}, "Cambiar por ", h("select", {id: "cambiar-acceso", onchange: e => { const n = e.target.value; if (!n) return; elegido = n; cambiar(d => { d.accesos.find(a => a.id === p.id).id = n; }); }}, h("option", {value: ""}, "otro acceso…"), sobran.map(t => h("option", {value: t.id}, t.nombre)))) : null,
    h("button", {type: "button", className: "peligro", id: "quitar-pieza", onclick: () => quitar(p.id)}, "Quitar")) : h("p", {className: "elegido nada"}, "Arrastra lo que quieras mover. Con un clic lo eliges, y las flechas lo mueven de a poco.");
  return [mesa, barra, h("div", {className: "cajones"}, grupo("Accesos", falta.filter(t => esAcceso(t.id)), lleno ? `Ya hay ${TOPE_ACCESOS}, los que caben. Quita uno o cámbialo por otro.` : ""), grupo("Adornos", falta.filter(t => t.adorno), falta.some(t => t.adorno) ? "Solo decoran: las flechas no se detienen en ellos." : ""), grupo("Widgets", falta.filter(t => !esAcceso(t.id) && !t.adorno), falta.some(t => !esAcceso(t.id) && !t.adorno) ? "Pon los que quepan. Para hacer lugar, quita accesos o junta lo que hay." : "Ya están todos puestos."))];
}
