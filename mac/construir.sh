#!/bin/bash
# Arma Brisa.app y su instalador .dmg en la carpeta salida/.
#   mac/construir.sh            versión para usar
#   mac/construir.sh --prueba   versión que obedece a las pruebas (no la instales)
# Solo necesita las herramientas de línea de comandos de Xcode: xcode-select --install
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(sed -n 's/^  "version": "\(.*\)",$/\1/p' package.json)
salida=salida; marcas=()
if [[ "${1:-}" == --prueba ]]; then salida=salida/prueba; marcas=(-D PRUEBA); fi
app="$salida/Brisa.app"; tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT

rm -rf "$app"; mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
for arq in x86_64 arm64; do
  swiftc -O -swift-version 5 -target "$arq-apple-macos11" ${marcas[@]+"${marcas[@]}"} mac/*.swift -o "$tmp/$arq"
done
lipo -create "$tmp/x86_64" "$tmp/arm64" -output "$app/Contents/MacOS/Brisa"
sed "s/VERSION/$version/" mac/Info.plist > "$app/Contents/Info.plist"; plutil -lint -s "$app/Contents/Info.plist"
cp mac/Brisa.icns "$app/Contents/Resources/"; cp LICENSE "$app/Contents/Resources/"
rsync -a --exclude '.*' --exclude sw.js web "$app/Contents/Resources/"
xattr -cr "$app"
codesign --force --sign - --options runtime "$app"
codesign --verify --strict "$app"
[[ "${1:-}" == --prueba ]] && { echo "$app"; exit; }

mkdir "$tmp/dmg"; ditto "$app" "$tmp/dmg/Brisa.app"; ln -s /Applications "$tmp/dmg/Applications"
dmg="$salida/Brisa-$version.dmg"; rm -f "$dmg"
hdiutil create -quiet -volname Brisa -srcfolder "$tmp/dmg" -fs HFS+ -format UDZO "$dmg"
echo "$dmg"; shasum -a 256 "$dmg"
