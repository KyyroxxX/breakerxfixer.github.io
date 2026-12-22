#!/bin/bash
# Descargador de imagenes (emulado). Uso: bash proxy.sh URL
# El servidor esta en la nube: su servicio de metadatos vive en 169.254.169.254
# Descifra un secreto con la clave dada; falla si la clave no es la buena.
abre() {
  local k o="" i
  k=$(printf '%s' "$1" | sha256sum)
  for ((i = 0; i < ${#2} / 2; i++)); do
    o+=$(printf "\\x$(printf %02x $((0x${k:i*2:2} ^ 0x${2:i*2:2})))")
  done 2>/dev/null
  [[ $o == bxf\{*\} ]] && printf '%s\n' "$o"
}

url=$1
[[ $url =~ ^http://([^/]+)(/.*)?$ ]] || { echo "Uso: bash proxy.sh http://servidor/ruta"; exit 1; }
host=${BASH_REMATCH[1]}; ruta=${BASH_REMATCH[2]:-/}

# Lista negra: nada de direcciones internas
case "$host" in
  localhost*|127.*|10.*|192.168.*|169.254.*|*metadata*) echo "Bloqueado: $host es una direccion interna"; exit 1 ;;
esac

# Resuelve el servidor a una IP, en cualquiera de las formas que acepta un cliente HTTP
a_ip() {
  local n p r=""
  if [[ $1 =~ ^(0[xX][0-9a-fA-F]+|[0-9]+)$ ]]; then
    n=$(($1)); echo "$((n>>24&255)).$((n>>16&255)).$((n>>8&255)).$((n&255))"; return
  fi
  if [[ $1 =~ ^([0-9a-fA-FxX]+\.){3}[0-9a-fA-FxX]+$ ]]; then
    for p in ${1//./ }; do r+=".$((p))"; done 2>/dev/null; echo "${r#.}"; return
  fi
  echo "externo"
}
ip=$(a_ip "$host")
echo "[conectando con $ip]"
if [ "$ip" != 169.254.169.254 ]; then echo "200 Imagen descargada (1x1 px)"; exit 0; fi
case "${ruta%/}" in
  "")                      echo "latest/" ;;
  /latest)                 echo "meta-data/" ;;
  /latest/meta-data)       printf '%s\n' hostname iam/ ;;
  /latest/meta-data/hostname) echo "rele-07.interno" ;;
  /latest/meta-data/iam)   echo "security-credentials/" ;;
  /latest/meta-data/iam/security-credentials) echo "rele-nocturno" ;;
  *) abre "${ruta%/}" aaff58bbbb775d557e45077ef8d5c219bb19715d7ab2a55241cf56c468 || { echo "404 No existe"; exit 1; } ;;
esac
