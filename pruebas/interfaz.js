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
const manana = new Date(Date.now() + 864e5 * 3).toISOString().slice(0, 10);

await hasta(() => $("nav button") && $(".calculadora strong"), "que abra el editor");
await caso("seis secciones y vista previa encendida", async () => { ver($$("nav button").length === 6, "secciones"); await espera(300); const p = $("#pantalla").getContext("2d").getImageData(0, 0, 320, 240).data; ver(new Set(p).size > 60, "pantalla dibujada"); });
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
  $(".teclas .en").click(); await hasta(() => $(".lista .hecha"), "que se marque en el editor"); ver((await guardado()).tareas[0].hecha, "guardada");
});
await caso("exámenes", async () => { await seccion("Exámenes"); escribe($(".nuevo"), "Cálculo"); escribe($(".agregar [type=date]"), manana); boton("Agregar").click(); ver($(".lista .plazo").textContent === "en 3 días", "cuenta los días"); });
await caso("fórmulas: materia, signos y Enter", async () => {
  await seccion("Fórmulas"); pulsa("Agregar materia"); escribe($(".grupo"), "Física"); let l = $("[data-campo='formulas|0|linea|0']"); escribe(l, "v"); l.setSelectionRange(1, 1); $("[aria-label='Signo ²']").click(); ver(l.value === "v²", "pone el signo");
  l.dispatchEvent(new KeyboardEvent("keydown", {key: "Enter", bubbles: true, cancelable: true})); l = $("[data-campo='formulas|0|linea|1']"); ver(l === document.activeElement, "nueva línea lista para escribir"); escribe(l, "T = 2π√(L/g)");
  escribe(l, "x".repeat(50)); await hasta(() => l.ariaInvalid === "true", "avisa si no cabe"); escribe(l, "T = 2π√(L/g)"); ver((await guardado()).formulas[0].lineas.join("|") === "v²|T = 2π√(L/g)", "guardado");
});
await caso("fondos: foto propia, nombre y quitar", async () => {
  await seccion("Fondos"); const c = Object.assign(document.createElement("canvas"), {width: 1600, height: 900}), x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 1600, 900); g.addColorStop(0, "#f80"); g.addColorStop(1, "#08f"); x.fillStyle = g; x.fillRect(0, 0, 1600, 900);
  const foto = new File([await new Promise(r => c.toBlob(r, "image/png"))], "Atardecer.png", {type: "image/png"}); suelta($(".subir input"), foto); await hasta(() => $$(".fondo").length === 3, "que aparezca"); ver($(".fondo.usado input").value === "Atardecer", "en uso");
  suelta($(".subir input"), new File(["hola"], "nota.png", {type: "image/png"})); await hasta(() => $(".aviso.malo") && !$(".aviso").hidden, "avisa si no es una imagen"); ver($$(".fondo").length === 3, "no agrega basura");
  const n = $(".fondo.usado input"); n.value = "Playa"; n.dispatchEvent(new Event("change")); ver($(".fondo.usado input").value === "Playa", "renombra"); let d = await guardado(); ver(d.fondo === "Playa" && d.fotos[0].imagen.startsWith("data:image/jpeg"), "guardado");
  await espera(600); $(".fondo.usado .x").click(); ver($$(".fondo").length === 2 && $(".fondo.usado strong").textContent === "Paisaje", "vuelve a Paisaje"); pulsa("Deshacer"); ver($$(".fondo").length === 3 && $(".fondo.usado input").value === "Playa", "deshace"); await espera(700); $(".fondo.usado .x").click(); $$(".mini")[1].click(); await espera(600); d = await guardado(); ver(d.fondo === "Noche", "usa Noche");
  suelta($("#paisaje"), foto); await hasta(() => document.body.style.backgroundImage, "imagen propia en el editor"); ver((await guardado()).paisaje.startsWith("data:image/jpeg"), "imagen guardada"); pulsa("Colinas dibujadas"); ver(document.body.style.backgroundImage.includes("paisaje.svg"), "el dibujo"); pulsa("Foto de la colina"); ver(!document.body.style.backgroundImage, "la foto de siempre");
});
await caso("respaldo: importa uno bueno y rechaza uno malo", async () => {
  await seccion("General"); const campo = () => $(".botones input"), antes = await guardado(); suelta(campo(), new File(["{}"], "x.json")); await hasta(() => $(".aviso.malo") && !$(".aviso").hidden, "rechaza"); ver(JSON.stringify((await guardado()).horario) === JSON.stringify(antes.horario), "no toca nada");
  suelta(campo(), new File([JSON.stringify({nombre: "Eva", horario: [{dia: "Miércoles", inicio: "08:00", fin: "09:00", materia: "Arte", salon: ""}], tareas: [], examenes: [], formulas: {Arte: ["a = b"]}})], "viejo.json")); await hasta(() => $("[data-campo='general|0|nombre']").value === "Eva", "importa"); const d = await guardado(); ver(d.horario[0].dia === "miercoles" && d.formulas[0].materia === "Arte", "formato anterior");
});
await caso("enviar a la calculadora (una de mentira) y traer lo marcado", async () => {
  const b = $("#enviar"), dice = () => $(".aviso").hidden ? "" : $(".aviso span").textContent, listo = () => hasta(() => !b.disabled, "que termine", 20000);
  ver(b.textContent === "Enviar a la calculadora", "el botón"); await seccion("Tareas"); escribe($(".nuevo"), "Ensayo"); escribe($(".agregar [type=date]"), manana); boton("Agregar").click(); await espera(700);
  const c = calculadoraFalsa({variables: [{nombre: "Brisa   ", tipo: 0x24, bytes: 540672, archivada: true}]}); brisa.transporte = c.abrir;
  b.click(); ver(b.disabled && $("#envio").textContent, "muestra el avance"); await listo(); ver(/^Listo/.test(dice()), "avisa que terminó: " + dice()); ver($("#envio").textContent === "Todo enviado", "estado"); ver(c.variables.some(v => v.nombre === "BrisaDat") && c.reloj, "llegó");
  const e = (await guardado()).enviado, r = new Uint8Array(29); r.set([0x32, 0x42, e.id & 255, e.id >> 8]); r[9] = 1; c.variables.push({nombre: "BrisaCfg", tipo: 0x15, datos: r});
  escribe($("[data-campo='tareas|0|fecha']"), manana); await seccion("General"); escribe($("[data-campo='general|0|nombre']"), "Ana"); await hasta(() => $("#envio").textContent === "Hay cambios sin enviar", "nota los cambios");
  b.click(); await listo(); ver(/Traje 1 tarea/.test(dice()), "trae la marca: " + dice()); ver((await guardado()).tareas[0].hecha, "queda hecha aquí"); await hasta(() => $("#envio").textContent === "Todo enviado", "al día");
  brisa.transporte = calculadoraFalsa().abrir; b.click(); await listo(); ver($(".aviso.malo") && /no tiene Brisa/.test(dice()), "explica si falta Brisa"); delete brisa.transporte;
});
await caso("empezar de cero", async () => { pulsa("Empezar de cero"); const d = await guardado(); ver(!d.horario.length && !d.formulas.length, "vacío"); for (const t of ["Horario", "Tareas", "Exámenes", "Fórmulas", "Fondos", "General"]) await seccion(t); await espera(500); ver(!$("#estado").textContent, "la vista previa sigue viva"); });
informe.push("calculadora: " + $(".calculadora").innerText.replace(/\s+/g, " "));
return informe.join("\n");
