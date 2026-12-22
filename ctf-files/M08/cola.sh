#!/bin/bash
# Cola de pagos del turno de noche (emulada). Dos trabajadores, A y B.
#   bash cola.sh cobrar A     el trabajador A paga el vale pendiente
#   bash cola.sh auditar      revisa los pagos hechos
#   bash cola.sh reiniciar    vuelve a empezar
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

vale=T-0900; pagos=pagos.txt; touch "$pagos"
case "$1" in
  cobrar)
    [[ $2 == [AB] ]] || { echo "El trabajador es A o B"; exit 1; }
    # 1. comprobar que el vale no esta pagado
    if grep -q "^$vale " "$pagos"; then echo "[$2] El vale $vale ya esta pagado"; exit 1; fi
    echo "[$2] $vale pendiente, pidiendo autorizacion al banco..."
    sleep 2
    # 2. pagar y apuntarlo
    recibo=$(printf '%s:%s:turno-de-noche' "$vale" "$2" | sha256sum | cut -c1-16)
    echo "$vale $2 900 $recibo" >> "$pagos"
    echo "[$2] Pagados 900 creditos. Recibo $recibo" ;;
  auditar)
    cat "$pagos"
    a=$(awk '$2=="A"{print $4; exit}' "$pagos"); b=$(awk '$2=="B"{print $4; exit}' "$pagos")
    if [ -n "$a" ] && [ -n "$b" ]; then
      echo "ALERTA: el mismo vale se ha pagado dos veces"
      abre "$a+$b" 7abc2ea04ff3767ea4fe2352073abeb5989fa7a45a29dab629e08b
    else echo "Todo en orden: ningun vale duplicado"; fi ;;
  reiniciar) : > "$pagos"; echo "Cola reiniciada" ;;
  *) sed -n '2,5p' "$0" ;;
esac
