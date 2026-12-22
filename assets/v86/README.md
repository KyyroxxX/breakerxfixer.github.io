# v86 (emulador x86 en WebAssembly)

Archivos de terceros usados por `/linux.html`. No se editan.

| Archivo | Origen | Licencia |
|---|---|---|
| `libv86.js`, `v86.wasm` | paquete npm `v86` 0.5.494 (https://github.com/copy/v86) | BSD-2-Clause, ver `LICENSE-v86.txt` |
| `seabios.bin`, `vgabios.bin` | repositorio de v86, carpeta `bios/` (SeaBIOS) | LGPLv3 |
| `buildroot-bzimage68.bin` | imagen de demostración de v86 (https://copy.sh/v86): Linux 6.8 + BusyBox generado con Buildroot | GPL (núcleo y BusyBox); fuentes en https://github.com/copy/v86 y https://buildroot.org |
| `bash-static.bin` | paquete Debian `bash-static` 5.2.37-2+b11 para i386 (https://packages.debian.org/bash-static), archivo `usr/bin/bash-static` | GPLv3+; fuentes en https://www.gnu.org/software/bash/ |

## profile.sh

Perfil que `js/linux-vm.js` carga en la shell al arrancar. Completa con
funciones de Bash las órdenes que la imagen de BusyBox no trae o trae
recortadas: `groups`, `ss`, `rev`, `tac`, `file`, `tar` con `-z` y `timeout`.

## learn-seed.sh

Escenario de las lecciones de Learn. `js/learn-terminal.js` lo copia a la
máquina y llama a `bxf_seed` al abrir cada lección para dejar `~/ctf` siempre
igual: registro de accesos, lista de usuarios, laberinto de carpetas, etc.
