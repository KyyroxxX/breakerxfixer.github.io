#!/bin/bash
# Portal de operadores (emulado). Uso: bash portal.sh BADGE
cd "$(dirname "$0")" || exit 1
# Descifra un secreto con la clave dada; falla si la clave no es la buena.
abre() {
  local k o="" i
  k=$(printf '%s' "$1" | sha256sum)
  for ((i = 0; i < ${#2} / 2; i++)); do
    o+=$(printf "\\x$(printf %02x $((0x${k:i*2:2} ^ 0x${2:i*2:2})))")
  done 2>/dev/null
  [[ $o == bxf\{*\} ]] && printf '%s\n' "$o"
}

badge=$1
[ -n "$badge" ] || { echo "Uso: bash portal.sh BADGE"; exit 1; }
huella=$(printf '%s' "$badge" | sha256sum | cut -d' ' -f1)
grep -qx "$huella" sesiones.db   || { echo "401 El badge no existe"; exit 1; }
! grep -qx "$huella" revocadas.txt || { echo "401 Badge revocado"; exit 1; }
# TODO: comprobar tambien la fecha de caducidad
abre "$badge" f48d2bd39dd18a38ce375c34eae3ba11429f2f56a56efa95b40eb20cfc39 && exit 0
echo "403 Este badge no es de operador"
exit 1
