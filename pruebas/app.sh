#!/bin/bash
# Prueba la app de Mac: la arma en modo de prueba, la usa sola (pruebas/interfaz.js) y revisa que guarde,
# que recupere un archivo dañado y que reconozca dispositivos USB. Usa una carpeta temporal, no tus datos.
set -euo pipefail
cd "$(dirname "$0")/.."
mac/construir.sh --prueba >/dev/null
app=salida/prueba/Brisa.app/Contents/MacOS/Brisa; tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT; mal=0
corre() { BRISA_CARPETA="$tmp/datos" BRISA_GUION="$1" BRISA_FOTO="${2:-}" perl -e 'alarm 120; exec @ARGV' "$app" 2>/dev/null || true; }
revisa() { if [[ "$2" == *"$3"* ]]; then echo "bien  $1"; else echo "FALLA $1: $2"; mal=1; fi; }

sed "s/^export //" pruebas/calculadora-falsa.js | cat - pruebas/interfaz.js > "$tmp/interfaz.js"
r=$(corre "$tmp/interfaz.js"); echo "$r"; { [[ -n "$r" ]] && ! grep -q FALLA <<<"$r"; } || mal=1

cat > "$tmp/leer.js" <<'J'
for (let i = 0; i < 200 && !document.querySelector(".calculadora strong"); i++) await new Promise(r => setTimeout(r, 50));
return document.querySelector("#materias").innerHTML + " | " + (document.querySelector(".aviso").hidden ? "sin aviso" : document.querySelector(".aviso span").textContent) + " | " + document.querySelector(".calculadora").innerText.replace(/\s+/g, " ");
J
echo '{"formato":2,"nombre":"","horario":[{"dia":"lunes","inicio":"08:00","fin":"09:00","materia":"Botánica","salon":""}],"tareas":[],"pendientes":[],"notas":[]}' > "$tmp/datos/datos.json"
revisa "abre lo guardado" "$(corre "$tmp/leer.js")" "Botánica\"></option> | sin aviso"
printf '{"formato":2,"horar' > "$tmp/datos/datos.json"
revisa "si el archivo se daña usa la copia anterior" "$(corre "$tmp/leer.js")" "Botánica\"></option> | El último guardado estaba dañado"
cat > "$tmp/cerrar.js" <<'J'
for (let i = 0; i < 200 && !document.querySelector(".calculadora strong"); i++) await new Promise(r => setTimeout(r, 50));
[...document.querySelectorAll("nav button")].at(-1).click(); const c = document.querySelector("[data-campo='general|0|nombre']"); c.value = "Último cambio"; c.dispatchEvent(new Event("input", {bubbles: true})); return "ok";
J
corre "$tmp/cerrar.js" >/dev/null; revisa "guarda lo último al cerrar" "$(cat "$tmp/datos/datos.json")" "Último cambio"
# Al salir con algo sin guardar en la calculadora, pregunta; «Cancelar» la deja abierta
cat > "$tmp/salir.js" <<'J'
for (let i = 0; i < 200 && !document.querySelector(".calculadora strong"); i++) await new Promise(r => setTimeout(r, 50));
return globalThis.brisa.pendiente() ? "falta" : "al día";
J
r=$(BRISA_SALIR=salir corre "$tmp/salir.js"); revisa "sabe que hay cambios sin guardar" "$r" "falta"; revisa "pregunta antes de salir" "$r" "PREGUNTA al salir"
echo "USB:  $(corre "$tmp/leer.js" "${1:-}" | sed 's/.*| //')"
exit $mal
