// Usa el editor como lo haría una persona: clics, texto, fotos y respaldos. Corre dentro de la página
// (la app de prueba lo ejecuta con pruebas/app.sh). Borra lo que haya guardado en esa copia. Devuelve un informe.
const informe = [], $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const espera = ms => new Promise(r => setTimeout(r, ms));
const hasta = async (f, que, ms = 8000) => { const fin = Date.now() + ms; while (!f()) { if (Date.now() > fin) throw Error("no pasó: " + que); await espera(25); } };
const ver = (ok, que) => { if (!ok) throw Error("mal: " + que); };
const caso = async (nombre, f) => { try { await f(); informe.push("bien  " + nombre); } catch (e) { informe.push("FALLA " + nombre + ": " + e.message); } };
const boton = (t, en = document) => [...en.querySelectorAll("button")].find(b => b.textContent.trim() === t), pulsa = t => { const b = boton(t); if (!b) throw Error("no hay botón " + t); b.click(); };
const escribe = (e, v) => { e.focus(); e.value = v; e.dispatchEvent(new Event("input", {bubbles: true})); };
const seccion = async t => { $$("nav button").find(b => b.textContent === t).click(); await espera(60); };
const guardado = async () => { await brisa.guardarYa(); const r = globalThis.webkit?.messageHandlers?.brisa ? (await webkit.messageHandlers.brisa.postMessage({accion: "leer"})).actual : localStorage.getItem("brisa"); return JSON.parse(r); };
const suelta = (campo, archivo) => { const d = new DataTransfer(); d.items.add(archivo); campo.files = d.files; campo.dispatchEvent(new Event("change", {bubbles: true})); };
const manana = new Date(Date.now() + 864e5 * 3 - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

await hasta(() => $("nav button") && $(".calculadora strong"), "que abra el editor");
await caso("ocho secciones y vista previa encendida", async () => { ver($$("nav button").length === 8, "secciones"); await espera(300); const p = $("#pantalla").getContext("2d").getImageData(0, 0, 320, 240).data; ver(new Set(p).size > 60, "pantalla dibujada"); });
await caso("quitar los ejemplos y deshacer", async () => {
  await seccion("Horario"); if (!boton("Empezar con lo mío")) return; const n = $$(".clase").length; pulsa("Empezar con lo mío"); ver(!$$(".clase").length, "vacío"); pulsa("Deshacer"); ver($$(".clase").length === n, "deshacer"); pulsa("Empezar con lo mío");
});
await caso("agregar una clase en dos días, con aviso si falta algo", async () => {
  await seccion("Horario"); pulsa("Agregar clase"); const d = $("dialog"); boton("Agregar", d).click(); ver(d.open && d.querySelector(".error").textContent, "avisa que falta la materia");
  escribe(d.querySelector("[name=materia]"), "Física"); escribe(d.querySelector("[name=salon]"), "A-101"); escribe(d.querySelector("[name=inicio]"), "10:00"); escribe(d.querySelector("[name=fin]"), "09:00");
  boton("Agregar", d).click(); ver(d.open && /después/.test(d.querySelector(".error").textContent), "avisa la hora al revés"); escribe(d.querySelector("[name=fin]"), "11:30");
  const dias = [...d.querySelectorAll(".chips button")]; dias.forEach((b, k) => { if ((k === 1 || k === 3) !== (b.ariaPressed === "true")) b.click(); }); dias.forEach((b, k) => { if (k !== 1 && k !== 3 && b.ariaPressed === "true") b.click(); });
  boton("Agregar", d).click(); ver(!d.open && $$(".clase").length === 2, "dos bloques"); ver((await guardado()).horario.length === 2, "guardado");
});
await caso("cambiar y quitar una clase", async () => {
  $(".clase").click(); const d = $("dialog"); escribe(d.querySelector("[name=materia]"), "Química"); boton("Guardar", d).click(); ver($(".clase b").textContent === "Química", "cambió");
  $(".clase").click(); boton("Quitar", d).click(); ver($$(".clase").length === 1, "quitó"); pulsa("Deshacer"); ver($$(".clase").length === 2, "deshizo");
});
await caso("tareas: agregar, marcar, editar y quitar", async () => {
  await seccion("Tareas"); const mete = t => { escribe($(".nuevo"), t); escribe($(".agregar [type=date]"), manana); boton("Agregar").click(); };
  pulsa("Agregar"); ver($(".agregar .error").textContent, "avisa que falta"); mete("Guía 1"); mete("Leer capítulo"); ver($$(".lista li").length === 2, "dos");
  $(".lista [type=checkbox]").click(); ver($$(".lista .hecha").length === 1, "marcada"); escribe($("[data-campo='tareas|1|texto']"), "Leer capítulo 5"); const g = await guardado(); ver(g.tareas[0].hecha && g.tareas[1].texto === "Leer capítulo 5", "guardado");
  pulsa("Quitar las hechas"); ver($$(".lista li").length === 1, "quitó hechas");
});
await caso("lo que Brisa no puede mostrar se avisa y no rompe nada", async () => {
  const c = $("[data-campo='tareas|0|texto']"); escribe(c, "Examen 😀"); await hasta(() => c.ariaInvalid === "true", "marca el error"); ver($(".lista .error").textContent, "explica"); escribe(c, "Leer capítulo 5"); await hasta(() => c.ariaInvalid !== "true", "se quita el error"); await espera(600);
});
await caso("marcar una tarea desde la calculadora de la vista previa", async () => {
  ver((await guardado()).tareas[0].hecha === false, "empieza pendiente"); if (document.hidden) { informe.push("      (ventana oculta: sin animación, se omite)"); return; }
  $('[data-tecla="ENTER"]').click(); await hasta(() => $(".lista .hecha"), "que se marque en el editor"); ver((await guardado()).tareas[0].hecha, "guardada");
});
await caso("pendientes: tipo de la lista o propio, y cuenta los días", async () => {
  await seccion("Pendientes"); boton("Expo", $(".tipos")).click(); ver($(".agregar .tipo").value === "Expo", "pone el tipo"); escribe($(".nuevo"), "Cálculo"); escribe($(".agregar [type=date]"), manana); boton("Agregar").click(); ver($(".lista .plazo").textContent === "en 3 días", "cuenta los días");
  escribe($(".agregar .tipo"), "Taller"); escribe($(".agregar [type=date]"), manana); boton("Agregar").click(); const p = (await guardado()).pendientes; ver(p.length === 2 && p[0].tipo === "Expo" && p[0].detalle === "Cálculo" && p[1].tipo === "Taller" && p[1].detalle === "", "guardados"); ver(boton("Taller", $(".tipos")), "recuerda el tipo nuevo");
  escribe($("[data-campo='pendientes|1|tipo']"), ""); await hasta(() => $("[data-campo='pendientes|1|tipo']").ariaInvalid === "true" || document.activeElement === $("[data-campo='pendientes|1|tipo']"), "avisa sin tipo"); escribe($("[data-campo='pendientes|1|tipo']"), "Taller");
});
await caso("notas: escribir, signos, quitar y deshacer", async () => {
  await seccion("Notas"); pulsa("Escribir una nota"); let l = $("[data-campo='notas|0|texto']"); ver(l === document.activeElement, "lista para escribir"); escribe(l, "Física\nv"); l.setSelectionRange(8, 8); $("[aria-label='Signo ²']").click(); ver(l.value === "Física\nv²", "pone el signo");
  escribe(l, "x".repeat(1000)); await hasta(() => l.ariaInvalid === "true", "avisa si no cabe"); escribe(l, "Física\nT = 2π√(L/g)"); ver((await guardado()).notas[0].texto === "Física\nT = 2π√(L/g)", "guardada");
  $(".nota .x").click(); ver(!$(".nota"), "la quita"); pulsa("Deshacer"); ver($(".nota textarea").value.startsWith("Física"), "deshace"); await espera(700);
});
await caso("escribir una nota en la vista previa, con el teclado", async () => {
  if (document.hidden) { informe.push("      (ventana oculta: sin animación, se omite)"); return; }
  const p = $("#pantalla"), tecla = async (k, ms = 130) => { p.dispatchEvent(new KeyboardEvent("keydown", {key: k, bubbles: true, cancelable: true})); await espera(60); p.dispatchEvent(new KeyboardEvent("keyup", {key: k, bubbles: true})); await espera(ms); };
  await seccion("Fondos"); await espera(500); $('[data-tecla="GRAPH"]').click(); await espera(1500); await tecla("Enter", 900); const t = "Hola ñandú, 3+2=5 m"; for (const l of t) await tecla(l); await espera(2500);  // sin CLEAR: al cambiar de sección se guarda sola
  await seccion("Notas"); await hasta(() => document.querySelectorAll(".papel").length === 2, "que aparezca en el editor").catch(async () => { throw Error("notas: " + JSON.stringify((await guardado()).notas)); }); ver($$(".papel")[1].value === t, "igual: " + $$(".papel")[1].value);
  $$(".nota .x")[1].click(); await espera(600);
});
await caso("apagar y encender la vista previa", async () => {
  if (document.hidden) return; const hay = () => new Set($("#pantalla").getContext("2d").getImageData(0, 0, 320, 240).data).size; await seccion("Fondos"); await espera(600); $('[data-tecla="ON"]').click(); await hasta(() => /Presiona ON/.test($("#estado").textContent), "se apaga"); ver(hay() < 8, "pantalla negra"); $('[data-tecla="ON"]').click(); await espera(1200); ver(!$("#estado").textContent && hay() > 60, "enciende");
});
await caso("fondos: foto propia, nombre y quitar", async () => {
  await seccion("Fondos"); const c = Object.assign(document.createElement("canvas"), {width: 1600, height: 900}), x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 1600, 900); g.addColorStop(0, "#f80"); g.addColorStop(1, "#08f"); x.fillStyle = g; x.fillRect(0, 0, 1600, 900);
  const foto = new File([await new Promise(r => c.toBlob(r, "image/png"))], "Atardecer.png", {type: "image/png"}); suelta($(".subir input"), foto); await hasta(() => $$(".fondo").length === 3, "que aparezca"); ver($(".fondo.usado input").value === "Atardecer", "en uso");
  suelta($(".subir input"), new File(["hola"], "nota.png", {type: "image/png"})); await hasta(() => $(".aviso.malo") && !$(".aviso").hidden, "avisa si no es una imagen"); ver($$(".fondo").length === 3, "no agrega basura");
  const n = $(".fondo.usado input"); n.value = "Playa"; n.dispatchEvent(new Event("change")); ver($(".fondo.usado input").value === "Playa", "renombra"); let d = await guardado(); ver(d.fondo === "Playa" && d.fotos[0].imagen.startsWith("data:image/jpeg"), "guardado");
  await espera(600); $(".fondo.usado .x").click(); ver($$(".fondo").length === 2 && $(".fondo.usado strong").textContent === "Paisaje", "vuelve a Paisaje"); pulsa("Deshacer"); ver($$(".fondo").length === 3 && $(".fondo.usado input").value === "Playa", "deshace"); await espera(700); $(".fondo.usado .x").click(); $$(".mini")[1].click(); await espera(600); d = await guardado(); ver(d.fondo === "Noche", "usa Noche");
  suelta($("#paisaje"), foto); await hasta(() => document.body.style.backgroundImage, "imagen propia en el editor"); ver((await guardado()).paisaje.startsWith("data:image/jpeg"), "imagen guardada"); pulsa("Colinas dibujadas"); ver(document.body.style.backgroundImage.includes("paisaje.svg"), "el dibujo"); pulsa("Foto de la colina"); ver(!document.body.style.backgroundImage, "la foto de siempre");
});
await caso("escritorio: mover, cambiar de lugar, quitar, agregar y volver al de fábrica", async () => {
  await seccion("Escritorio"); await hasta(() => $(".mesa"), "que aparezca la mesa"); const pieza = id => $(`[data-pieza="${id}"]`), d = async () => (await guardado()).diseno, en = async id => { const q = await d(), p = [...q.accesos, ...q.widgets].find(p => p.id === id); return p && [p.x, p.y].join(); };
  const arrastra = (id, dx, dy) => { const b = pieza(id), k = $(".mesa").clientWidth / 320, q = b.getBoundingClientRect(), x = q.x + q.width / 2, y = q.y + q.height / 2, manda = (t, a, c) => b.dispatchEvent(new PointerEvent(t, {bubbles: true, pointerId: 1, clientX: a, clientY: c, button: 0})); b.setPointerCapture = () => {}; manda("pointerdown", x, y); manda("pointermove", x + dx * k, y + dy * k); manda("pointerup", x + dx * k, y + dy * k); };
  ver($$(".pieza").length === 9, "las nueve piezas"); arrastra("apps", 62, 0); await espera(60); ver(await en("apps") === "70,13" && await en("hoy") === "8,13", "se cambian de lugar: " + await en("apps"));
  arrastra("apps", -1, 9); await espera(60); const antes = await en("apps"); ver(antes === "70,13" || antes, "se queda donde cabe"); pieza("notas").click(); await espera(60); pieza("notas").dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowUp", bubbles: true, cancelable: true})); await espera(60); ver(await en("notas") === "8,94", "una flecha lo mueve un punto: " + await en("notas")); await hasta(() => document.activeElement === pieza("notas"), "sigue enfocado").catch(e => { if (document.hasFocus()) throw e; });
  $("#quitar-pieza").click(); await espera(60); ver(!pieza("notas") && !await en("notas"), "quita"); pulsa("Deshacer"); await espera(60); ver(pieza("notas"), "deshace"); pieza("pendiente").click(); await espera(60); $("#quitar-pieza").click(); await espera(60); $('[data-agregar="pomodoro"]').click(); await espera(60); ver(await en("pomodoro"), "agrega el Pomodoro donde cabe");
  pieza("notas").click(); await espera(60); const l = $("#cambiar-acceso"); l.value = "archivos"; l.dispatchEvent(new Event("change", {bubbles: true})); await espera(60); ver(!pieza("notas") && pieza("archivos"), "cambia un acceso por otro");
  await seccion("Módulos"); $("#modulo-pomodoro").click(); await espera(60); ver((await guardado()).sistema.apagados === 1, "apaga el módulo"); await seccion("Escritorio"); ver(pieza("pomodoro").classList.contains("apagada"), "su widget se ve apagado"); await seccion("Módulos"); $("#modulo-pomodoro").click(); await seccion("Escritorio"); ver(!pieza("pomodoro").classList.contains("apagada"), "vuelve igual");
  await espera(900); ver(!$("#estado").textContent, "la vista previa sigue viva"); $("#de-fabrica").click(); await espera(60); ver($$(".pieza").length === 9 && await en("apps") === "8,13" && $("#de-fabrica").disabled, "como venía"); await espera(500);
});
await caso("respaldo: importa uno bueno y rechaza uno malo", async () => {
  await seccion("Ajustes"); const campo = () => $("input[accept^='.json']"), antes = await guardado(); suelta(campo(), new File(["{}"], "x.json")); await hasta(() => $(".aviso.malo") && !$(".aviso").hidden, "rechaza"); ver(JSON.stringify((await guardado()).horario) === JSON.stringify(antes.horario), "no toca nada");
  suelta(campo(), new File([JSON.stringify({nombre: "Eva", horario: [{dia: "Miércoles", inicio: "08:00", fin: "09:00", materia: "Arte", salon: ""}], tareas: [], examenes: [], formulas: {Arte: ["a = b"]}})], "viejo.json")); await hasta(() => $("[data-campo='general|0|nombre']").value === "Eva", "importa"); const d = await guardado(); ver(d.horario[0].dia === "miercoles" && d.notas[0].texto === "Arte\na = b", "formato anterior");
});
await caso("enviar a la calculadora (una de mentira) y traer lo marcado", async () => {
  const b = $("#enviar"), dice = () => $(".aviso span").textContent, manda = () => { $(".aviso span").textContent = ""; b.click(); }, listo = () => hasta(() => !b.disabled, "que termine: " + $("#envio").textContent + " / " + dice(), 40000);
  ver(b.textContent === "Guardar cambios", "el botón"); await seccion("Tareas"); escribe($(".nuevo"), "Ensayo"); escribe($(".agregar [type=date]"), manana); boton("Agregar").click(); await espera(700);
  const c = calculadoraFalsa({variables: [{nombre: "Brisa   ", tipo: 0x24, bytes: 540672, archivada: true}]}); brisa.transporte = c.abrir;
  manda(); ver(b.disabled && $("#envio").textContent, "muestra el avance"); await listo(); ver(/^Tus datos y tu escritorio ya están guardados/.test(dice()) && /qué versión/.test(dice()), "avisa que terminó: " + dice()); ver($("#envio").textContent === "Todo guardado", "estado"); ver(c.variables.some(v => v.nombre === "BrisaDat") && c.reloj, "llegó");
  const e = (await guardado()).enviado, r = new Uint8Array(30); r.set([0x33, 0x42, e.id & 255, e.id >> 8]); r[10] = 1; c.variables.push({nombre: "BrisaAju", tipo: 0x15, datos: r});
  escribe($("[data-campo='tareas|0|fecha']"), manana); await seccion("Ajustes"); escribe($("[data-campo='general|0|nombre']"), "Ana"); await hasta(() => $("#envio").textContent === "Cambios sin guardar", "nota los cambios");
  manda(); await listo(); ver(/Traje 1 tarea/.test(dice()), "trae la marca: " + dice()); ver((await guardado()).tareas[0].hecha, "queda hecha aquí"); await hasta(() => $("#envio").textContent === "Todo guardado", "al día");
  // Notas: llegan las de aquí, vienen las de allá, y lo que se borra en un lado se borra en el otro
  const N = () => c.variables.filter(v => /^BrisaN[A-T]$/.test(v.nombre)), codigo = t => [0x42, 0x4E, 1, ...[...t].map(l => N0.indexOf(l)), 255], N0 = (await (await fetch("nucleo/arte.json")).json()).letras; ver(N().length === 1 && N()[0].archivada, "la nota llegó");
  c.variables.push({nombre: "BrisaNC", tipo: 0x15, datos: Uint8Array.from(codigo("de clase")), archivada: true}); await seccion("Notas"); manda(); await listo(); ver(/Traje 1 nota que escribiste allá/.test(dice()) && $$(".papel").at(-1).value === "de clase", "trae la nota: " + dice());
  $$(".nota .x").at(-1).click(); await hasta(() => $("#envio").textContent === "Cambios sin guardar", "nota el borrado"); manda(); await listo(); ver(N().length === 1 && $("#envio").textContent === "Todo guardado", "la borró allá: " + dice());
  await seccion("Fondos"); const l = Object.assign(document.createElement("canvas"), {width: 400, height: 300}); l.getContext("2d").fillRect(0, 0, 200, 300); suelta($(".subir input"), new File([await new Promise(r => l.toBlob(r, "image/png"))], "Gato.png", {type: "image/png"})); await hasta(() => $(".fondo.usado input")?.value === "Gato", "la foto en uso"); await espera(700);
  manda(); await listo(); ver(/^Tus datos y tu escritorio ya están guardados/.test(dice()) && $("#envio").textContent === "Todo guardado" && c.variables.filter(v => /^BrisaF[A-Z]$/.test(v.nombre) && v.archivada).length === 26, "la foto llega: " + dice());
  await seccion("Tareas"); escribe($("[data-campo='tareas|0|texto']"), "Ensayo 😀"); await espera(700); manda(); await listo(); ver(/en rojo no se guardó/.test(dice()) && $("#envio").textContent === "Guardado, menos lo marcado en rojo", "dice lo que faltó: " + dice() + " / " + $("#envio").textContent); escribe($("[data-campo='tareas|0|texto']"), "Ensayo"); await espera(700);
  await seccion("Fondos"); $$(".mini")[1].click(); await espera(700); ver($("#envio").textContent === "Cambios sin guardar", "nota el fondo"); $$(".mini")[2].click(); await espera(700);
  c.variables.find(v => v.nombre === "BrisaAju").nombre = "BrisaCfg"; manda(); await listo(); ver(!/ya están/.test(dice()) && /anterior/.test(dice()) && /anterior/.test($("#envio").textContent), "dice que Brisa es anterior: " + dice());
  brisa.transporte = calculadoraFalsa().abrir; manda(); await listo(); ver($(".aviso.malo") && /no tiene Brisa/.test(dice()), "explica si falta Brisa"); delete brisa.transporte;
});
await caso("ajustes: clave, foto de perfil, manejo, efecto y sonidos llegan y vuelven", async () => {
  const b = $("#enviar"), dice = () => $(".aviso span").textContent, manda = () => { $(".aviso span").textContent = ""; b.click(); }, listo = () => hasta(() => !b.disabled, "que termine: " + dice(), 40000), s = async () => (await guardado()).sistema;
  await seccion("Módulos"); ver(!$("#ajuste-sonidos").checked, "sonidos apagados de fábrica"); await seccion("Ajustes"); pulsa("Con un cursor"); ver((await s()).cursor === true, "cursor"); await seccion("Escritorio"); ver($$(".familia").filter(f => !f.closest(".colores")).map(f => f.ariaLabel + f.querySelectorAll("button").length).join() === "Aero3,Metro3,Sigilo3", "secciones de efectos"); pulsa("Espinas"); ver((await s()).efecto === 8 && boton("Espinas").ariaPressed === "true", "efecto"); await seccion("Ajustes");
  pulsa("Poner una clave"); escribe($("#clave-1"), "12a"); escribe($("#clave-2"), "12a"); pulsa("Poner la clave"); ver(/números/.test($(".clave .error").textContent), "solo números"); escribe($("#clave-1"), "1234"); escribe($("#clave-2"), "1235"); pulsa("Poner la clave"); ver(/iguales/.test($(".clave .error").textContent), "iguales");
  escribe($("#clave-2"), "1234"); pulsa("Poner la clave"); const clave = (await s()).clave; ver(clave > 0 && !JSON.stringify(await guardado()).includes("1234\""), "guarda solo la huella");
  const l = Object.assign(document.createElement("canvas"), {width: 300, height: 500}); l.getContext("2d").fillRect(0, 0, 150, 500); suelta($("#perfil"), new File([await new Promise(r => l.toBlob(r, "image/png"))], "yo.png", {type: "image/png"})); await hasta(() => $("#perfil").closest("label").textContent.startsWith("Cambiar"), "la foto de perfil"); await espera(700);
  const c = calculadoraFalsa({variables: [{nombre: "Brisa   ", tipo: 0x24, bytes: 540672, archivada: true}]}); brisa.transporte = c.abrir; manda(); await listo(); ver($("#envio").textContent === "Todo guardado", "todo guardado: " + dice()); ver(c.variables.some(v => v.nombre === "BrisaEA" && v.archivada), "el efecto llegó");
  await seccion("Escritorio"); pulsa("Mata"); await hasta(() => $("#envio").textContent === "Cambios sin guardar", "avisa que falta guardar"); pulsa("Espinas"); await hasta(() => $("#envio").textContent === "Todo guardado", "si vuelve a como estaba, no falta nada"); await seccion("Ajustes");
  const v = c.variables.find(x => x.nombre === "BrisaSis"), d = v?.datos; ver(d && d[3] === 1 && d[4] === 1 && d[5] === 8 && (d[10] | d[11] << 8) === clave, "ajustes en la calculadora: " + d); ver(c.variables.some(x => x.nombre === "BrisaUsu"), "foto de perfil en la calculadora");
  v.datos = Uint8Array.from(d); v.datos[5] = 0; v.datos[3] = 0; manda(); await listo(); ver((await s()).efecto === 0 && (await guardado()).dibujo === 8 && (await s()).cursor === false && /Traje los ajustes/.test(dice()), "vuelven los de allá: " + dice());
  await seccion("Ajustes"); pulsa("Quitar la clave"); ver((await s()).clave === 0, "quita la clave"); manda(); await listo(); const q = c.variables.find(x => x.nombre === "BrisaSis").datos; ver(!q[10] && !q[11] && q[5] === 0, "la quita allá"); delete brisa.transporte;
});
await caso("colores y adornos: se eligen, se guardan y se ven", async () => {
  await seccion("Escritorio"); await hasta(() => $(".colores .familia"), "la tarjeta de colores"); const c = async () => Object.values((await guardado()).colores).join(), fila = t => $(`.colores .familia[aria-label="${t}"]`), pinta = () => [...$("#pantalla").getContext("2d").getImageData(0, 222, 320, 1).data].join();
  ver(await c() === ",,,", "de fábrica, los de siempre"); await espera(900); const antes = pinta(); fila("Barra de tareas").querySelector("input").value = "#c8402c"; fila("Barra de tareas").querySelector("input").dispatchEvent(new Event("change", {bubbles: true})); ver(await c() === ",#c8402c,,", "un color propio: " + await c()); ver(fila("Botón Menú"), "el botón tiene su fila"); await hasta(() => pinta() !== antes, "la barra cambia en la vista previa");
  pulsa("Todo según el fondo"); ver(await c() === "fondo,fondo,fondo,fondo", "según el fondo"); pulsa("Todo como siempre"); ver(await c() === ",,,", "vuelve");
  const quita = async id => { $(`[data-pieza="${id}"]`).click(); await espera(60); $("#quitar-pieza").click(); await espera(60); }, pon = async id => { $(`[data-agregar="${id}"]`).click(); await espera(60); }, suyos = ["foto", "frase", "planta", "lava", "disco", "vinil"], hay = async () => (await guardado()).diseno, todo = [...(await hay()).accesos, ...(await hay()).widgets].map(p => p.id);
  for (const id of todo.slice(1)) await quita(id); for (const id of suyos) await pon(id); ver(suyos.every(id => $(`[data-pieza="${id}"]`)), "los seis adornos caben con un acceso");
  await quita(todo[0]); ver($(`[data-pieza="${todo[0]}"]`) && /no sea de adorno/.test($(".aviso span").textContent), "no deja un escritorio de puros adornos");
  const texto = async (t, error) => { escribe($("#frase"), t); await espera(400); const e = $("#frase").closest("section").querySelector(".error").textContent; ver(error ? error.test(e) : !e, `${t}: ${e}`); }; await texto("漢字", /no puede mostrar/); await texto("supercalifragilisticoespialidoso", /No cabe/); await texto("Todo pasa"); ver((await guardado()).frase === "Todo pasa", "guarda la frase");
  const l = Object.assign(document.createElement("canvas"), {width: 400, height: 300}), cx = l.getContext("2d"); cx.fillStyle = "#e01030"; cx.fillRect(0, 0, 400, 300); suelta($("#marco"), new File([await new Promise(r => l.toBlob(r, "image/png"))], "foto.png", {type: "image/png"})); await hasta(() => $("#marco").closest("label").textContent.startsWith("Cambiar"), "la foto del portarretratos");
  const p = (await hay()).widgets.find(w => w.id === "foto"); await hasta(() => { const [r, g] = $("#pantalla").getContext("2d").getImageData(p.x + 54, p.y + 50, 1, 1).data; return r > 180 && g < 70; }, "la foto se ve en la vista previa"); pulsa("Quitarla"); ver(!(await guardado()).retrato, "se quita"); pulsa("Como venía");
});
await caso("empezar de cero", async () => { await seccion("Ajustes"); pulsa("Empezar de cero"); const d = await guardado(); ver(!d.horario.length && !d.notas.length, "vacío"); for (const t of ["Horario", "Tareas", "Pendientes", "Notas", "Escritorio", "Fondos", "Módulos", "Ajustes"]) await seccion(t); await espera(500); ver(!$("#estado").textContent, "la vista previa sigue viva"); });
informe.push("calculadora: " + $(".calculadora").innerText.replace(/\s+/g, " "));
return informe.join("\n");
