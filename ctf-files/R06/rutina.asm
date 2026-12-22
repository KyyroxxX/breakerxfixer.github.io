; rutina.asm - comprueba una clave de 27 caracteres (x86, sintaxis Intel)
; Entrada: rsi -> clave. Salida: eax = 1 si es correcta, 0 si no.
section .data
tabla:  db 0x8b, 0x93, 0x89, 0x9b, 0x79, 0x6b, 0x4c, 0xca, 0x81, 0x34, 0x1b, 0x24, 0xe2, 0xda, 0x51, 0x04, 0x13, 0x19, 0xd2, 0xe3, 0x62, 0xf8, 0xe2, 0xa2, 0x72, 0x9a, 0x42
LEN     equ 27

section .text
comprobar:
        xor     ecx, ecx            ; i = 0
.bucle:
        cmp     ecx, LEN
        jge     .bien
        mov     al, [rsi + rcx]     ; al = clave[i]
        xor     al, 0x2A
        add     al, cl              ; al += i   (8 bits)
        rol     al, 3               ; rotacion a la izquierda de 3 bits
        mov     edx, LEN - 1
        sub     edx, ecx            ; edx = LEN - 1 - i
        cmp     al, [tabla + rdx]
        jne     .mal
        inc     ecx
        jmp     .bucle
.bien:  mov     eax, 1
        ret
.mal:   xor     eax, eax
        ret
