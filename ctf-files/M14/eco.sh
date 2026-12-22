#!/bin/bash
# Servicio de eco con una pila emulada. Uso: bash eco.sh
#
#   posicion   0-15     16-23    24-31
#   pila     [ buffer ][canary ][retorno]
#
# El canary es distinto en cada ejecucion. Si alguien lo pisa, el programa para.
# Descifra un secreto con la clave dada; falla si la clave no es la buena.
abre() {
  local k o="" i
  k=$(printf '%s' "$1" | sha256sum)
  for ((i = 0; i < ${#2} / 2; i++)); do
    o+=$(printf "\\x$(printf %02x $((0x${k:i*2:2} ^ 0x${2:i*2:2})))")
  done 2>/dev/null
  [[ $o == bxf\{*\} ]] && printf '%s\n' "$o"
}

canary=$(od -An -N4 -tx1 /dev/urandom | tr -d ' \n')
retorno=1b920408            # main, 0x0804921b en little-endian

read -r -p "Nombre: " nombre
printf "Hola, $nombre\n" "$canary" 2>/dev/null

read -r -p "Mensaje: " mensaje
# strcpy(buffer, mensaje): no comprueba el tamano
[ ${#mensaje} -gt 16 ] && en_canary=${mensaje:16:8} || en_canary=$canary
[ ${#mensaje} -gt 24 ] && retorno=${mensaje:24:8}

if [ "$en_canary" != "$canary" ]; then echo "*** stack smashing detected ***"; exit 134; fi
echo "Mensaje recibido. Volviendo a 0x$retorno"
[ "$retorno" = 1b920408 ] && { echo "Adios."; exit 0; }
abre "$retorno" 1149928a80d4e28b5cfbebe7ff0bcf94d090043ad30fd99d32c6f74a62 || { echo "Violacion de segmento"; exit 139; }
