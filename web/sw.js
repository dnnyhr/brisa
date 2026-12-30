// Deja el editor disponible sin conexión. Primero pide lo nuevo a la red; si no hay, usa lo guardado.
const CACHE = "brisa-9";
const ARCHIVOS = ["editor/almacen.js", "editor/calculadora.js", "editor/editor.js", "editor/enviar.js", "editor/estilo.css", "editor/fotos.js", "editor/horario.js", "editor/pantalla.js", "editor/usb.js", "editor/util.js", "ejemplo.json", "index.html", "manifest.webmanifest", "marca/colina.jpg", "marca/gota.svg", "marca/icono-192.png", "marca/icono-512.png", "marca/icono-ajustes.svg", "marca/icono-apps.svg", "marca/icono-archivos.svg", "marca/icono-fondos.svg", "marca/icono-horario.svg", "marca/icono-hoy.svg", "marca/icono-notas.svg", "marca/icono-pendientes.svg", "marca/icono-tareas.svg", "marca/icono.svg", "marca/logo-claro.svg", "marca/logo.svg", "marca/nombre.svg", "marca/paisaje.svg", "nucleo/armar.js", "nucleo/arte.js", "nucleo/arte.json", "nucleo/brisa.asm", "nucleo/datos.js", "nucleo/emulador.js", "nucleo/ensamblador.js", "nucleo/fondos.js", "nucleo/sonido.js"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(["./", ...ARCHIVOS]))); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("brisa-") && k !== CACHE).map(k => caches.delete(k)))).then(() => clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copia))); } return r; }).catch(async () => (await caches.match(e.request, {ignoreSearch: true})) ?? Response.error()));
});
