#!/bin/bash
# verificador2.sh - pide una clave y dice si es correcta.
T=(55 46 57 209 59 22 208 40 34 218 7 219 211 13 8 206 218 243 60 205 56 248 237 35 46 232 151 209 132)
read -r -p "Clave: " k
if [ ${#k} -ne ${#T[@]} ]; then echo "No"; exit 1; fi
for ((i=0; i<${#k}; i++)); do
  c=$(printf '%d' "'${k:i:1}")
  if (( (((c + i*3) ^ 0x55) & 255) != T[i] )); then echo "No"; exit 1; fi
done
echo "Correcto"
