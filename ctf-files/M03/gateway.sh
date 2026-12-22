#!/bin/bash
# Gateway (emulado). Uso: bash gateway.sh RUTA [-H "Cabecera: valor"]
# Descifra un secreto con la clave dada; falla si la clave no es la buena.
abre() {
  local k o="" i
  k=$(printf '%s' "$1" | sha256sum)
  for ((i = 0; i < ${#2} / 2; i++)); do
    o+=$(printf "\\x$(printf %02x $((0x${k:i*2:2} ^ 0x${2:i*2:2})))")
  done 2>/dev/null
  [[ $o == bxf\{*\} ]] && printf '%s\n' "$o"
}

ruta=$1; cabecera=""
[ "$2" = "-H" ] && cabecera=$3
case "$ruta" in
  /staging*) ;;
  /*) echo "200 Produccion. Aqui no hay nada que ver."; exit 0 ;;
  *)  echo 'Uso: bash gateway.sh RUTA [-H "Cabecera: valor"]'; exit 1 ;;
esac
nombre=$(printf '%s' "${cabecera%%:*}" | tr 'A-Z' 'a-z')
valor=$(printf '%s' "${cabecera#*:}" | tr -d ' ')
abre "$nombre:$valor" 7050208acd8ff0b7a60b1242dc0d8ce1642f52d1a64f6bf8ce257d4402b256 && exit 0
echo "403 Solo nodos internos de staging"
exit 1
