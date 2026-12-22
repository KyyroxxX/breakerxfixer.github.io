#!/bin/bash
# Visor de documentos del vault (emulado). Uso: bash vault.sh DOCUMENTO
# Empieza por: bash vault.sh mapa.txt
# Descifra un secreto con la clave dada; falla si la clave no es la buena.
abre() {
  local k o="" i
  k=$(printf '%s' "$1" | sha256sum)
  for ((i = 0; i < ${#2} / 2; i++)); do
    o+=$(printf "\\x$(printf %02x $((0x${k:i*2:2} ^ 0x${2:i*2:2})))")
  done 2>/dev/null
  [[ $o == bxf\{*\} ]] && printf '%s\n' "$o"
}

[ -n "$1" ] || { echo "Uso: bash vault.sh DOCUMENTO"; exit 1; }
raiz=/vault/publico

# Filtro de seguridad: quita los ../ para que nadie salga de la carpeta publica
limpio=${1//..\//}

# Resuelve la ruta como haria el sistema de archivos
ruta=""
IFS=/ read -ra trozos <<< "$raiz/$limpio"
for t in "${trozos[@]}"; do
  case "$t" in
    ""|.) ;;
    ..)   ruta=${ruta%/*} ;;
    *)    ruta=$ruta/$t ;;
  esac
done
echo "[abriendo $ruta]"
case "$ruta" in
  /vault/publico/mapa.txt)
    printf '%s\n' '/vault' '|-- publico' '|   |-- bienvenida.txt' '|   `-- mapa.txt' '`-- interno' '    |-- personal' '    `-- red' '        `-- config.ini   <- solo administradores' ;;
  /vault/publico/bienvenida.txt) echo "Bienvenido al vault. Aqui solo se sirven documentos publicos." ;;
  *) abre "$ruta" 6a578bcabab5ab4fb59140b0803e4e748bd526e5613d3e2d6a57277e068195 || { echo "404 No existe"; exit 1; } ;;
esac
