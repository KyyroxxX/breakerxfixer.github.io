# Perfil de la shell de Breaker x Fixer.
# La imagen es mínima (BusyBox): aquí se completan las órdenes que faltan con
# sus equivalentes reales. Se exportan para que también existan dentro de los
# scripts que se lancen con `bash script.sh`.

groups() { id -Gn "$@"; }

ss() { netstat "$@"; }

rev() { awk '{ s = ""; for (i = length($0); i > 0; i--) s = s substr($0, i, 1); print s }' "$@"; }

tac() { awk '{ l[NR] = $0 } END { for (i = NR; i > 0; i--) print l[i] }' "$@"; }

# file: tipo de un archivo a partir de sus primeros bytes.
file() {
    local f magic
    for f in "$@"; do
        if [ -d "$f" ]; then echo "$f: directory"
        elif [ ! -e "$f" ]; then echo "$f: cannot open (No such file or directory)"
        elif [ ! -s "$f" ]; then echo "$f: empty"
        else
            magic=$(head -c 4 "$f" | od -An -tx1 | tr -d ' \n')
            case "$magic" in
                7f454c46) echo "$f: ELF executable" ;;
                1f8b*) echo "$f: gzip compressed data" ;;
                89504e47) echo "$f: PNG image data" ;;
                2321*) echo "$f: script, ASCII text executable" ;;
                *) if grep -Iq . "$f" 2>/dev/null; then echo "$f: ASCII text"; else echo "$f: data"; fi ;;
            esac
        fi
    done
}

# tar: el de BusyBox de esta imagen no comprime; -z se resuelve con gzip.
tar() {
    local flags="$1"
    case "$flags" in
        --*|*[!-a-zA-Z]*) command tar "$@"; return ;;
        *z*f) ;;
        *) command tar "$@"; return ;;
    esac
    flags="${flags//z/}"
    [ "${flags#-}" = "$flags" ] && flags="-$flags"
    local archive="$2"
    shift 2
    case "$flags" in
        *c*) command tar "$flags" - "$@" | gzip > "$archive" ;;
        *) gunzip -c "$archive" | command tar "$flags" - "$@" ;;
    esac
}

# timeout SEGUNDOS ORDEN...: corta la orden si tarda más de la cuenta.
timeout() {
    (
        t=$1; shift
        "$@" &
        p=$!
        ( sleep "$t"; kill "$p" 2>/dev/null ) >/dev/null 2>&1 &
        w=$!
        wait "$p"; r=$?
        kill "$w" 2>/dev/null
        exit "$r"
    )
}

export -f groups ss rev tac file tar timeout
alias ll='ls -la'
