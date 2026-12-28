#!/bin/bash
# Crea el zip para descargar en versiones/definitiva/ y pasa la definitiva anterior a versiones/anteriores/.
# Uso: bash herramientas/empaquetar.sh   (la versión sale de manifest.json)
set -eu
cd "$(dirname "$0")/.."
N=exportador-claude-local
V=$(sed -n 's/.*"version": "\(.*\)".*/\1/p' manifest.json)
D=versiones/definitiva
mkdir -p "$D" versiones/anteriores
A=$(cat "$D/VERSION.txt" 2>/dev/null || true)
if [ -n "$A" ] && [ "$A" != "$V" ]; then mv "$D/$N.zip" "versiones/anteriores/$N-$A.zip"; fi
T=$(mktemp -d)
mkdir -p "$T/$N/docs/img"
cp manifest.json LICENSE README.md README.es.md *.js *.html *.css "$T/$N/"
cp -R iconos lib "$T/$N/"
cp docs/img/icono.svg docs/img/proyecto-*.png "$T/$N/docs/img/"
(cd "$T" && zip -qrX "$N.zip" "$N" -x '*.DS_Store')
mv -f "$T/$N.zip" "$D/$N.zip"
echo "$V" > "$D/VERSION.txt"
ls -lh "$D/$N.zip"
