#!/bin/bash
# Verificador de tokens JWT (emulado). Uso: bash verifica.sh TOKEN
# Solo la persona que administra el sistema, con rol admin, abre la sala.
# Descifra un secreto con la clave dada; falla si la clave no es la buena.
abre() {
  local k o="" i
  k=$(printf '%s' "$1" | sha256sum)
  for ((i = 0; i < ${#2} / 2; i++)); do
    o+=$(printf "\\x$(printf %02x $((0x${k:i*2:2} ^ 0x${2:i*2:2})))")
  done 2>/dev/null
  [[ $o == bxf\{*\} ]] && printf '%s\n' "$o"
}

b64() { local s=${1//-/+}; s=${s//_//}; while ((${#s} % 4)); do s+="="; done; printf '%s' "$s" | base64 -d 2>/dev/null; }
campo() { b64 "$1" | sed -n 's/.*"'"$2"'"[ ]*:[ ]*"\([^"]*\)".*/\1/p'; }

IFS=. read -r cab datos firma <<< "$1"
[ -n "$datos" ] || { echo "Uso: bash verifica.sh TOKEN"; exit 1; }
alg=$(campo "$cab" alg)
case "$alg" in
  HS256)
    [ "$(printf '%s' "$1" | sha256sum | cut -d' ' -f1)" = 5223d4ce5a9f0974e3242e7006c42e9511f640f5e3019886e405d6f542734ac2 ] || { echo "401 Firma no valida"; exit 1; } ;;
  none)  # modo de compatibilidad con clientes antiguos
    [ -z "$firma" ] || { echo "401 Un token sin algoritmo no lleva firma"; exit 1; } ;;
  *) echo "401 Algoritmo desconocido: $alg"; exit 1 ;;
esac
sub=$(campo "$datos" sub); rol=$(campo "$datos" rol)
echo "Token aceptado: $sub ($rol)"
abre "$sub:$rol" 998570d916aaa34efaa7dd06a401e79e15c363b095a82bdb756b || echo "403 No tienes permiso para abrir la sala"
