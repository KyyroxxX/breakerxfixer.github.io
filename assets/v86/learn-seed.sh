# Escenario de las lecciones de Learn.
#
# js/learn-terminal.js carga este archivo en la máquina y llama a bxf_seed al
# abrir cada lección: deja ~/ctf siempre igual, con los archivos sobre los que
# preguntan las lecciones (un registro de accesos, una lista de usuarios, un
# laberinto de carpetas…). Todo es determinista: no hay nada al azar.

bxf_seed() {
    local H=/home/entity
    killall sleep 2>/dev/null
    cd / && rm -rf "$H" /tmp/bxf_pkg
    mkdir -p "$H/ctf" && cd "$H/ctf" || return 1

    # --- Archivos que usan las lecciones de Bash ---
    printf '%s\n' \
        'Jan 10 12:00:00 archlinux kernel: boot' \
        'Jan 10 12:01:22 archlinux sshd: contact admin@bxf.local for access' \
        'Jan 10 12:02:01 archlinux app: notify user@example.com done' > syslog.log
    printf '%s\n' '# Main BXF config' 'PORT=8080' '# TLS disabled in lab' 'MODE=ctf' > app.conf
    echo '{"key":"secret_value","ok":true}' > data.json
    echo 'alpha beta alpha gamma beta' > input
    printf '%s\n' 'OWNER=root' 'ROLE=system' > system.cfg
    dd if=/dev/zero of=.bigsecret bs=1024 count=1100 2>/dev/null

    # --- Nivel 1: moverse y mirar ---
    mkdir -p notas basura/vieja .oculto
    printf 'comprar cafe\nrevisar las copias\n' > notas/todo.txt
    echo 'un bot que riegue las plantas' > notas/ideas.txt
    echo 'reunion el lunes a las diez' > notas/reunion.txt
    echo 'esto no es un txt' > notas/leeme.md
    echo 'marmota' > .oculto/llave.txt
    touch basura/a.tmp basura/b.tmp basura/c.tmp
    echo 'viejo' > basura/vieja/d.tmp
    echo 'esto se queda' > basura-no.txt

    # --- Niveles 2, 3 y 7: datos para leer, filtrar y contar ---
    cat > usuarios.csv <<'EOF'
id,nombre,rol,ciudad,edad
1,ana,admin,Sevilla,34
2,luis,alumno,Cadiz,19
3,marta,alumno,Sevilla,22
4,pedro,profesor,Malaga,51
5,sara,alumno,Cadiz,20
6,ivan,alumno,Huelva,23
7,noa,profesor,Sevilla,45
8,rosa,alumno,Malaga,21
9,teo,admin,Huelva,38
10,eva,alumno,Cadiz,18
EOF
    awk 'BEGIN {
        split("203.0.113.7 198.51.100.23 192.0.2.44 203.0.113.99", ip, " ");
        split("root admin ana pedro test", u, " ");
        for (i = 1; i <= 60; i++) {
            a = ip[(i * 7) % 4 + 1];
            if (i % 3 == 0) a = ip[1];
            st = (i % 4 == 0) ? "Accepted" : "Failed";
            printf "Dec 22 %02d:%02d:%02d bxf sshd[%d]: %s password for %s from %s port %d\n",
                8 + int(i / 12), (i * 7) % 60, (i * 13) % 60, 900 + i, st, u[(i * 3) % 5 + 1], a, 40000 + i * 3;
        }
    }' > acceso.log
    printf '%s\n' 'http://ejemplo.test/inicio' 'http://ejemplo.test/docs' 'http://ejemplo.test/contacto' > enlaces.txt
    printf '%s\n' 'NOMBRE=servidor-aula' 'PUERTO=8080' 'MODO=pruebas' 'REGISTRO=si' > config_a
    printf '%s\n' 'NOMBRE=servidor-aula' 'PUERTO=9090' 'MODO=pruebas' 'REGISTRO=si' > config_b

    # --- Nivel 4: el laberinto ---
    mkdir -p laberinto/norte/cueva laberinto/norte/torre laberinto/sur/pantano \
             laberinto/sur/pozo/fondo laberinto/este/faro laberinto/oeste
    echo 'aqui no hay nada' > laberinto/norte/cueva/nota.txt
    echo 'sigue buscando' > laberinto/sur/pantano/pista.txt
    echo 'lo encontraste' > laberinto/sur/pozo/fondo/tesoro.txt
    dd if=/dev/zero of=laberinto/este/faro/pesado.bin bs=1024 count=150 2>/dev/null
    echo 'registro BXF-OK del faro' > laberinto/este/faro/bitacora.log
    echo 'linea a' > laberinto/norte/torre/a.log
    printf 'linea b\nlinea c\n' > laberinto/oeste/b.log

    # --- Nivel 5: permisos y dueños ---
    echo 'solo para mis ojos' > privado.txt
    printf '#!/bin/bash\necho "hola desde el script"\n' > hola.sh
    echo 'informe trimestral' > informe.txt
    chmod 644 privado.txt hola.sh

    # --- Nivel 8: empaquetar y verificar ---
    mkdir -p /tmp/bxf_pkg/dentro
    echo 'albahaca' > /tmp/bxf_pkg/dentro/clave.txt
    tar -czf paquete.tar.gz -C /tmp/bxf_pkg dentro
    echo 'alpha' > cand1.txt
    echo 'beta' > cand2.txt
    echo 'gamma' > cand3.txt
    md5sum cand3.txt | cut -d' ' -f1 > hash.txt
    echo 'la respuesta es mandarina' | base64 > mensaje.b64

    chown -R entity "$H" 2>/dev/null
    chown root system.cfg informe.txt 2>/dev/null
    cd "$H/ctf"
}
