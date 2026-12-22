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

    # --- Niveles 9 a 12: el servidor ---
    mkdir -p servidor/versiones/v2.2 servidor/versiones/v2.3 servidor/datos
    echo 'version 2.2' > servidor/versiones/v2.2/VERSION
    echo 'version 2.3' > servidor/versiones/v2.3/VERSION
    ln -s versiones/v2.3 servidor/actual
    dd if=/dev/zero of=servidor/datos/enero.dat bs=1024 count=40 2>/dev/null
    dd if=/dev/zero of=servidor/datos/febrero.dat bs=1024 count=220 2>/dev/null
    dd if=/dev/zero of=servidor/datos/marzo.dat bs=1024 count=90 2>/dev/null
    dd if=/dev/zero of=servidor/datos/abril.dat bs=1024 count=15 2>/dev/null
    printf '%s\n' '# Configuracion del servidor' 'puerto=8080' '' '# Registro' 'nivel_log=info' \
        'ruta_log=/var/log/app.log' '' '# Seguridad' 'tls=no' 'max_intentos=5' > servidor/app.conf
    cat > servidor/ventas.csv <<'EOF'
fecha,producto,unidades,precio
2026-12-01,teclado,3,25
2026-12-01,raton,5,12
2026-12-02,monitor,1,140
2026-12-03,teclado,2,25
2026-12-03,cable,10,4
2026-12-04,raton,1,12
2026-12-05,monitor,2,140
2026-12-06,teclado,4,25
2026-12-07,cable,6,4
2026-12-08,webcam,2,39
EOF
    printf '%s\n' faro ceres atlas eco borneo delta > lista_a.txt
    printf '%s\n' delta golfo atlas hotel faro india > lista_b.txt
    awk 'BEGIN {
        split("198.51.100.8 192.0.2.61 198.51.100.8 203.0.113.15 192.0.2.140 198.51.100.8 192.0.2.61", ip, " ");
        split("/ /index.html /productos /contacto /blog /img/logo.png /css/main.css", ok, " ");
        split("/wp-login.php /admin /backup.zip /.env /phpmyadmin", bad, " ");
        for (i = 1; i <= 120; i++) {
            a = ip[i % 7 + 1]; ua = "Mozilla/5.0"; p = ok[(i * 3) % 7 + 1]; st = 200; b = 500 + (i * 137) % 4000;
            if (i % 6 == 0) { a = "203.0.113.50"; ua = "sqlmap/1.7"; p = bad[(i / 6) % 5 + 1]; st = 404; b = 162; }
            else if (i % 10 == 3) { p = "/viejo-" (i % 4) ".html"; st = 404; b = 162; }
            else if (i % 17 == 0) { st = 500; b = 0; }
            printf "%s - - [22/Dec/2026:%02d:%02d:%02d +0100] \"GET %s HTTP/1.1\" %d %d \"-\" \"%s\"\n",
                a, 9 + int(i / 40), (i * 7) % 60, (i * 11) % 60, p, st, b, ua;
        }
    }' > servidor/web.log

    chown -R entity "$H" 2>/dev/null
    chown root system.cfg informe.txt 2>/dev/null
    cd "$H/ctf"
}
