; Brisa a pantalla completa, en Z80. Es una app: corre desde 4000h y ve sus demas paginas por 8000h (puertos 7 y 0Fh),
; con las interrupciones apagadas. armar.js agrega datos, letras, paletas y estas ordenes:
;   @t ESTILO x y "texto"   escribe        @p ESTILO x y   deja listo estilo y lugar
;   @c x y ancho alto color  rectangulo    @s "texto"      ld hl,texto

lcdCmd  equ 10h
lcdDat  equ 11h

; Encabezado de app. El firmador escribe el tamano
        db 80h,0Fh,0,0,0,0
        db 80h,12h,1,0Fh        ; llave de las apps gratuitas de este modelo
        db 80h,21h,1            ; generacion
        db 80h,31h,1            ; version
        db 80h,48h,66,114,105,115,97,32,32,32   ; "Brisa"
        db 80h,81h,PAGINAS
        db 80h,90h              ; sin pantalla de bienvenida
        db 3,22h,9,0            ; fecha
        db 2,0
        db 80h,70h              ; aqui empieza el programa
        align 128

; Lo del sistema en la TI-84 Plus C SE
OP1     equ 84AEh
FPS     equ 9E05h               ; entre FPS y OPS la RAM esta libre
OPS     equ 9E09h
BUSCAR  equ 42E8h               ; _ChkFindSym
CREAR   equ 4E4Fh               ; _CreateAppVar
SINRAM  equ 44B0h               ; _ErrMemory
ESTADO  equ 54F4h               ; _DrawStatusBar
INICIO  equ 4027h               ; _JForceCmdNoChar
REPOSO  equ 5                   ; minutos sin teclas para salir; despues el sistema se apaga solo

inicio:
        ld a,(FPS+1)            ; sin sitio en la RAM no se toca nada
        cp RAMI/256
        jr nc,lleno
        ld a,(OPS+1)
        cp RAMF/256+1
        jr nc,haysitio
lleno:  rst 28h
        dw SINRAM
haysitio:
        call cargar
        call buscaDatos
        di
        in a,(0Eh)              ; pagina de Flash donde quedo la primera de Brisa
        and 1
        rrca
        ld b,a
        in a,(6)
        and 127
        or b
        ld (base),a
        in a,(20h)
        ld (vel),a
        ld a,1
        out (20h),a             ; 15 MHz
        call datos              ; clases, tareas y formulas a la RAM
        jr nc,hayDatos
        call repon              ; no caben
        ei
        jr lleno
hayDatos:
        xor a
        ld (quieto),a
        ld a,3
        ld hl,1038h             ; avanza en x y luego en y
        call lcdReg
        xor a
        ld (sel),a
        call recuerda
        call hora
        ld (miant),a
        ld a,1
        ld (ritmo),a
        call leer               ; el ENTER con que se abrio no cuenta hasta que se suelte
        ld (tec),a
        xor a
        ld (cuadro),a
        ld (borra),a
        ld hl,CARRILES+1        ; alturas iniciales de las burbujas
        ld de,by0
        ld b,4
in1:    ld a,(hl)
        ld (de),a
        inc hl
        inc hl
        inc hl
        inc de
        inc de
        djnz in1
        jr escritorio

; Usa lo guardado de la vez anterior si todavia corresponde a estos datos
recuerda:
        ld hl,(gmag)
        ld de,MARCAG
        or a
        sbc hl,de
        jr z,re1
        ld (gmag),de
        ld hl,0
        ld (gtar),hl
        ld (gtem),hl
        ld a,1
        ld (burb),a
        ld (anim),a
re1:    ld hl,(idfon)
        ld de,IDLISTA           ; cambia si esta Brisa trae otros fondos
        add hl,de
        ex de,hl
        ld hl,(gtem)
        or a
        sbc hl,de
        jr z,re2
        ld (gtem),de
        ld de,IDFONDOS          ; el fondo elegido en el editor; si no esta, el primero
        ld bc,NTEMAS*256
re5:    ld a,(de)
        inc de
        ld l,a
        ld a,(de)
        inc de
        ld h,a
        push de
        ld de,(idfon)
        or a
        sbc hl,de
        pop de
        jr z,re6
        inc c
        djnz re5
        ld c,0
re6:    ld a,c
        ld (tema),a
re2:    ld hl,(gtar)
        ld de,(idtar)
        or a
        sbc hl,de
        ret z
        ld (gtar),de
        ld hl,(ptar)
        ld b,(hl)
        inc b
        ld de,hechas
        jr re4
re3:    push de
        ld de,5
        add hl,de
        pop de
        ld a,(hl)
        ld (de),a
        inc de
re4:    djnz re3
        ret

escritorio:
        call usaTema
        call completo
        call fondo
        call marcar
        call barra
listo:  call widgets
        ld a,1
        ld (viva),a
bucle:  call espera
        or a
        jr nz,b1
        call limpia             ; cambio el minuto
        call widgets
        jr bucle
b1:     cp 5
        jp z,salir
        cp 7
        jp z,menu
        cp 6
        jp z,abrir
        ld c,a
        ld a,(sel)
        ld b,a
        ld a,c
        cp 1
        jr z,abajo
        cp 2
        jr z,izq
        cp 3
        jr z,der
        ld a,b                  ; arriba
        cp 3
        jr c,bucle
        sub 3
        jr mover
abajo:  ld a,b
        cp 3
        jp nc,menu              ; debajo de los iconos esta la barra
        add a,3
        jr mover
izq:    ld a,b
        or a
        jr z,bucle
        dec a
        jr mover
der:    ld a,b
        cp 5
        jr z,bucle
        inc a
mover:  push af
        call rectSel            ; quita el marco: repone ese trozo del fondo
        call fondo
        pop af
        ld (sel),a
        ld a,(anim)
        or a
        call nz,mezcla
        call marcar
        jp bucle

; ---------------------------------------------------------------- Menu
menu:   ld a,3                  ; sigue el segundero, pero no las burbujas
        ld (viva),a
        xor a
        ld (mn),a
        ld a,48                 ; paso 12: abrir
        call animb
        xor a
me1:    push af
        call opfila
        pop af
        inc a
        cp 7
        jr nz,me1
me2:    call espera
        or a
        jr nz,me3
        call limpia             ; cambio el minuto
        call widgets
        jr me2
me3:    cp 5
        jr z,me8
        cp 7
        jr z,me8
        cp 6
        jr z,me7
        ld b,a
        ld a,(mn)
        ld c,a
        dec b
        jr z,me4
        ld a,b
        cp 3
        jr nz,me2
        ld a,c                  ; arriba; de la primera pasa a la ultima
        or a
        jr nz,me5
        ld a,7
me5:    dec a
        jr me6
me4:    ld a,c
        inc a
        cp 7
        jr c,me6
        xor a
me6:    ld (mn),a
        push bc
        ld a,c
        call opfila
        pop bc
        ld a,(mn)
        call opfila
        jr me2
me7:    ld a,(mn)
        cp 6
        jp z,salir
        call quita
        call rectSel            ; el seleccionador pasa a la app elegida
        call fondo
        ld a,(mn)
        ld (sel),a
        call marcar
        jp abrir
me8:    call quita
        call marcar
        ld a,1
        ld (viva),a
        jp bucle
quita:  ld a,52                 ; paso 13: cerrar
        jp animb
opfila: ld (it),a               ; fila A del menu
        ld e,a
        ld d,0
        ld hl,MFILAS
        add hl,de
        ld a,(hl)
        ld (fy),a
        ld (ry),a
        ld hl,MIX
        ld (rx),hl
        ld hl,MIW
        ld (rw),hl
        ld a,MROW
        ld (rh),a
        ld a,(it)
        ld hl,mn
        cp (hl)
        ld de,C_BODY
        ld hl,E_NEG
        jr nz,op1
        ld de,C_LITB            ; elegida: borde y relleno claro
        call caja
        ld hl,MIX+1
        ld (rx),hl
        ld hl,MIW-2
        ld (rw),hl
        ld hl,ry
        inc (hl)
        ld a,MROW-2
        ld (rh),a
        ld de,C_LIT
        ld hl,E_MES
op1:    push hl
        call caja
        pop hl
        call estilo
        ld a,(it)               ; icono: 800 bytes cada uno
        ld b,a
        ld a,(mn)
        cp b
        ld a,b
        jr nz,op2
        add a,7
op2:    ld hl,8000h
        ld de,TILE*TILE*2
        or a
        jr z,op4
        ld b,a
op3:    add hl,de
        djnz op3
op4:    push hl
        ld hl,MIX+4
        ld (rx),hl
        ld hl,TILE
        ld (rw),hl
        ld a,(fy)
        inc a
        ld (ry),a
        ld a,TILE
        ld (rh),a
        call ventana
        ld a,MENUP
        call pagina
        pop hl
        ld c,TILE
op5:    ld b,TILE*2
op6:    ld a,(hl)
        inc hl
        out (lcdDat),a
        djnz op6
        dec c
        jr nz,op5
        ld de,MTX
        ld a,(fy)
        add a,3
        call en
        ld a,(it)
        ld hl,OPCIONES
        call tabla
        jp texto

; Vidrio: el fondo del rectangulo mezclado a la mitad con blanco
vidrio: call ventana
        ld a,(ry)
        ld (cy),a
        ld a,(rh)
        ld (cn),a
vi1:    ld a,(cy)
        call dirfila
        ld a,(rw)
        ld b,a
vi2:    ld a,(de)
        inc de
        push de
        ld l,a
        ld a,(pal)
        ld h,a
        ld d,(hl)
        inc h
        ld e,(hl)
        srl d
        rr e
        ld a,d
        and 7Bh
        ld d,a
        ld a,e
        and 0EFh
        ld e,a
        ld hl,7BEFh
        add hl,de
        ld a,h
        out (lcdDat),a
        ld a,l
        out (lcdDat),a
        pop de
        djnz vi2
        ld hl,cy
        inc (hl)
        ld hl,cn
        dec (hl)
        jr nz,vi1
        ret
pausa:  ld a,(anim)             ; un respiro para que se vea crecer
        or a
        ret z
        ld de,3000
ps1:    dec de
        ld a,d
        or e
        jr nz,ps1
        ret

abrir:  xor a
        ld (viva),a
        ld a,(sel)
        cp 1
        jp z,hoy
        cp 2
        jp z,horario
        cp 3
        jp z,formulas
        cp 4
        jp z,tareas
        cp 5
        jp z,ajustes
        call marco
        @t NEG 20 60 "Todavía no está lista"
        @t TXT 20 80 "Llega en la siguiente etapa."
ab1:    call espera
        cp 5
        jp z,cerrar
        cp 6
        jp z,cerrar
        jr ab1

; ---------------------------------------------------------------- Hoy
hoy:    call marco
        jr ho0
ho1:    call cuerpo
ho0:
        call nuevo
        ld a,(hr)
        @s "Buenas noches"
        cp 5
        jr c,ho2
        @s "Buenos días"
        cp 12
        jr c,ho2
        @s "Buenas tardes"
        cp 19
        jr c,ho2
        @s "Buenas noches"
ho2:    call pon
        ld hl,(pnom)
        call pon
        @p NEG 18 36
        call vuelca
        call fecha
        call nuevo
        ld a,(ds)
        ld hl,DIALARGO
        call tabla
        call pon
        @s " "
        call pon
        ld a,(dm)
        call num
        @s " de "
        call pon
        ld a,(ms)
        ld hl,MESLARGO
        call tabla
        call pon
        @p GRI 18 53
        call vuelca
        @c 18 73 284 1 #cfe0ea
        @c 18 81 4 32 #f08a24
        @c 18 119 4 32 #58b31f
        @c 18 157 4 32 #d9455f
        call proxima            ; clase
        ld a,(pj)
        cp 0FFh
        jr nz,ho3
        @t AZU 30 79 "Clases"
        @t TXT 30 96 "No tienes clases guardadas"
        jr ho4
ho3:    call nuevo
        call cuando
        @s ", "
        call pon
        ld a,8
        call campo
        call pon
        @p AZU 30 79
        call vuelca
        @p NEG 30 96
        ld a,4
        call campo
        call texto
        call aparte
        ld a,6
        call campo
        call texto
ho4:    call pendientes         ; tareas
        ld a,(tn)
        or a
        jr nz,ho5
        @t AZU 30 117 "Tareas"
        @t TXT 30 134 "Todo listo"
        jr ho7
ho5:    call nuevo
        ld a,(tn)
        call num
        @s " tareas por hacer"
        ld a,(tn)
        cp 1
        jr nz,ho6
        @s " tarea por hacer"
ho6:    call pon
        @p AZU 30 117
        call vuelca
        @p NEG 30 134
        ld hl,(tp)
        call apunta
        call texto
        call aparte
        ld hl,(tp)
        inc hl
        inc hl
        call apunta
        call texto
ho7:    call examen
        ld a,(eh)
        or a
        jr nz,ho8
        @t AZU 30 155 "Exámenes"
        @t TXT 30 172 "Ninguno por ahora"
        jr ho9
ho8:    call nuevo
        @s "Examen "
        call pon
        call faltan
        @p AZU 30 155
        call vuelca
        @p NEG 30 172
        ld hl,(ep)
        inc hl
        inc hl
        call apunta
        call texto
        call aparte
        ld hl,(ep)
        ld de,4
        add hl,de
        call apunta
        call texto
ho9:    call espera
        or a
        jp z,ho1                ; otro minuto: se pone al dia
        cp 5
        jp z,cerrar
        cp 6
        jp z,cerrar
        jr ho9

; ---------------------------------------------------------------- Horario
horario:
        ld a,(ds)
        ld (hd),a
        call marco
        jr hr0
hr1:    call cuerpo
hr0:
        @t GRI 12 36 "<"
        @t GRI 300 36 ">"
        xor a
hr2:    ld (it),a               ; siete pestanas
        ld b,a
        ld hl,22
        ld de,40
        or a
        jr z,hr4
hr3:    add hl,de
        djnz hr3
hr4:    ld (rx),hl
        ld a,35
        ld (ry),a
        ld hl,38
        ld (rw),hl
        ld a,18
        ld (rh),a
        ld a,(it)
        ld b,a
        ld a,(hd)
        cp b
        ld de,C_TABN
        ld hl,E_TABN
        jr nz,hr5
        ld de,C_TABS
        ld hl,E_TABS
hr5:    push hl
        call caja
        ld a,(it)               ; raya bajo el dia de hoy
        ld b,a
        ld a,(ds)
        cp b
        jr nz,hr6
        ld a,54
        ld (ry),a
        ld a,2
        ld (rh),a
        ld de,C_HOY
        call caja
hr6:    pop hl
        call estilo
        ld hl,(rx)
        ld de,19
        add hl,de
        push hl
        ld a,(it)
        ld hl,DIACORTO
        call tabla
        pop de
        ld a,36
        call centro
        ld a,(it)
        inc a
        cp 7
        jr nz,hr2

        ld a,(hd)               ; clases del dia
        ld hl,(pdia)
        call tabla
        ld a,(hl)
        inc hl
        ld (pp),hl
        ld (it),a
        or a
        jr nz,hr7
        @t TXT 18 70 "Sin clases este día"
        jp hr12
hr7:    ld a,60
        ld (fy),a
hr8:    ld hl,E_TXT             ; estilos de la fila
        ld (e1),hl
        ld hl,E_NEG
        ld (e2),hl
        ld hl,E_GRI
        ld (e3),hl
        ld a,(hd)
        ld b,a
        ld a,(ds)
        cp b
        jr nz,hr9
        ld hl,(pp)
        call encurso
        jr nc,hr9
        ld hl,E_TXTA            ; la clase que va ahora se resalta
        ld (e1),hl
        ld hl,E_NEGA
        ld (e2),hl
        ld hl,E_GRIA
        ld (e3),hl
        ld hl,12
        ld (rx),hl
        ld hl,296
        ld (rw),hl
        ld a,(fy)
        ld (ry),a
        ld a,18
        ld (rh),a
        ld de,C_AHORA
        call caja
hr9:    ld hl,(e1)
        call estilo
        ld de,18
        call enfila
        ld a,8
        call campo
        call texto
        ld hl,(e2)
        call estilo
        ld de,112
        call enfila
        ld hl,232
        ld (lim),hl
        ld a,4
        call campo
        call texto
        ld hl,(e3)
        call estilo
        ld de,238
        call enfila
        ld a,6
        call campo
        call texto
        ld hl,(pp)
        ld de,12
        add hl,de
        ld (pp),hl
        ld a,(fy)
        add a,19
        ld (fy),a
        ld hl,it
        dec (hl)
        jp nz,hr8
hr12:   call espera
        or a
        jp z,hr1
        cp 5
        jp z,cerrar
        cp 6
        jp z,cerrar
        cp 2
        jr z,hr13
        cp 3
        jr nz,hr12
        ld a,(hd)
        inc a
        cp 7
        jr c,hr14
        xor a
        jr hr14
hr13:   ld a,(hd)
        or a
        jr nz,hr15
        ld a,7
hr15:   dec a
hr14:   ld (hd),a
        jp hr1
enfila: ld a,(fy)
        inc a
        jp en

; ---------------------------------------------------------------- Tareas
tareas: call marco
        ld hl,(ptar)
        ld a,(hl)
        ld (ln),a
        or a
        jr nz,ta1
        @t NEG 18 40 "No tienes tareas"
        @t TXT 18 60 "Agrégalas en el editor de la PC."
        jp ab1
ta1:    @t GRI 18 178 "ENTER: marcar o desmarcar"
        xor a
        ld (hd),a
        ld (tope),a
        ld hl,filaTar
        ld (lfn),hl
        ld hl,encTar
        ld (lch),hl
        call lista
ta2:    cp 5
        jp z,cerrar
        ld a,(hd)               ; ENTER: cambia la marca
        ld (it),a
        call hecha
        xor 1
        ld (hl),a
        ld a,(it)
        call fila1
        call encab
        call li2
        jr ta2
hecha:  ld a,(it)               ; a = marca de la tarea it, hl = donde esta
        ld e,a
        ld d,0
        ld hl,hechas
        add hl,de
        ld a,(hl)
        ret
encTar: call pendientes
        ld hl,E_NEG
        call estilo
        call nuevo
        ld a,(tn)
        or a
        @s "Todo listo"
        jr z,et1
        call num
        @s " tarea por hacer"
        ld a,(tn)
        cp 1
        jr z,et1
        @s " tareas por hacer"
et1:    call pon
        ld de,18
        ld a,36
        call en
        jp vuelca
filaTar:
        call hecha
        or a
        jr z,ft1
        ld a,(it)
        ld hl,hd
        cp (hl)
        ld hl,E_GRI
        call nz,estilo
ft1:    ld de,18
        call enfila
        call nuevo
        call hecha
        add a,CUADRO
        call car
        call vuelca
        ld de,36
        call enfila
        ld hl,258
        ld (lim),hl
        call fichaT
        call apunta
        call texto
        call hecha
        or a
        jr z,ft3
        ld hl,(tx)              ; raya sobre lo que ya esta hecho
        ld de,37
        or a
        sbc hl,de
        ld (rw),hl
        ld hl,36
        ld (rx),hl
        ld a,(fy)
        add a,9
        ld (ry),a
        ld a,1
        ld (rh),a
        ld a,(it)
        ld hl,hd
        cp (hl)
        ld de,C_GRIS
        jr nz,ft2
        ld de,0FFFFh
ft2:    call caja
ft3:    ld de,262
        call enfila
        call fichaT
        inc hl
        inc hl
        call apunta
        jp texto
fichaT: ld a,(it)
        ld e,a
        add a,a
        add a,a
        add a,e
        ld e,a
        ld d,0
        ld hl,(ptar)
        inc hl
        add hl,de
        ret

; ---------------------------------------------------------------- Formulas
formulas:
        call marco
        ld hl,(pfor)
        ld a,(hl)
        ld (ln),a
        or a
        jr nz,fm0
        @t NEG 18 40 "No tienes fórmulas"
        @t TXT 18 60 "Agrégalas en el editor de la PC."
        jp ab1
fm0:    xor a
        ld (hd),a
        ld (tope),a
fm1:    @t GRI 18 178 "ENTER: ver sus fórmulas"
        ld hl,filaMat
        ld (lfn),hl
        ld hl,encMat
        ld (lch),hl
        call lista
        cp 5
        jp z,cerrar
        ld a,(hd)               ; entra a la materia
        ld (gh),a
        ld (it),a
        ld a,(tope)
        ld (gt),a
        call listaF
        ld (fl),hl
        ld a,(hl)
        ld (ln),a
        xor a
        ld (hd),a
        ld (tope),a
        call cuerpo
        ld hl,filaFor
        ld (lfn),hl
        ld hl,encFor
        ld (lch),hl
        call lista
fm2:    cp 5
        jr z,fm3
        call li2
        jr fm2
fm3:    ld hl,(pfor)            ; vuelve a la lista de materias
        ld a,(hl)
        ld (ln),a
        ld a,(gh)
        ld (hd),a
        ld a,(gt)
        ld (tope),a
        call cuerpo
        jr fm1
nombreF:                        ; hl = nombre de la materia it
        ld de,1
        jr li10
listaF: ld de,3                 ; hl = lista de la materia it
li10:   ld a,(it)
        add a,a
        add a,a
        ld l,a
        ld h,0
        add hl,de
        ld de,(pfor)
        add hl,de
        jp apunta
trae:   ld de,buf               ; copia el texto a buf
tr1:    ld a,(hl)
        ld (de),a
        inc hl
        inc de
        cp 0FFh
        jr nz,tr1
        ret
encMat: @p NEG 18 36
        @s "Elige una materia"
        jp texto
encFor: @p NEG 18 36
        ld a,(gh)
        ld (it),a
        call nombreF
        call trae
        call vuelca
        ld hl,E_GRI
        call estilo
        call nuevo
        ld a,(ln)
        or a
        @s "Sin fórmulas"
        jr z,ef1
        ld a,(hd)
        inc a
        call num
        @s " de "
        call pon
        ld a,(ln)
        call num
        jr ef2
ef1:    call pon
ef2:    ld hl,buf
        ld de,278
        ld a,36
        jp derecha
filaMat:
        call nombreF
        call trae
        ld de,18
        call enfila
        call vuelca
        call listaF
        ld a,(hl)
        call nuevo2
        ld de,282
        call enfila
        jp vuelca
nuevo2: push af
        call nuevo
        pop af
        jp num
filaFor:
        ld a,(it)
        add a,a
        ld e,a
        ld d,0
        ld hl,(fl)
        inc hl
        add hl,de
        call apunta
        call trae
        ld de,18
        call enfila
        jp vuelca

; ---------------------------------------------------------------- Lista con seleccion y desplazamiento
; ln = cuantos, hd = elegido, tope = primero a la vista, lfn = dibuja la fila it, lch = encabezado.
; Vuelve con A = 5 (CLEAR) o 6 (ENTER).
lista:  call encab
        call filas
li2:    call espera
        cp 5
        ret z
        cp 6
        ret z
        cp 1
        jr z,li3
        cp 4
        jr nz,li2
        ld a,(hd)
        or a
        jr z,li2
        dec a
        jr li4
li3:    ld a,(hd)
        inc a
        ld hl,ln
        cp (hl)
        jr nc,li2
li4:    ld b,a
        ld a,(hd)
        ld c,a
        ld a,b
        ld (hd),a
        ld hl,tope
        cp (hl)
        jr c,li5
        sub 6
        jr c,li6
        cp (hl)
        jr z,li6
        jr c,li6
li5:    ld (hl),a
        jr lista
li6:    push bc                 ; misma pagina: solo cambian dos filas
        ld a,c
        call fila1
        pop bc
        ld a,b
        call fila1
        call encab
        jr li2
filas:  ld a,(tope)
        ld b,7
fl1:    ld hl,ln
        cp (hl)
        ret nc
        push bc
        push af
        call fila1
        pop af
        pop bc
        inc a
        djnz fl1
        ret
fila1:  ld (it),a
        ld hl,tope
        sub (hl)
        ld b,a
        add a,a
        add a,a
        add a,a
        add a,a
        add a,b
        add a,56
        ld (fy),a
        ld (ry),a
        ld hl,14
        ld (rx),hl
        ld hl,292
        ld (rw),hl
        ld a,17
        ld (rh),a
        ld a,(it)
        ld hl,hd
        cp (hl)
        ld de,C_BODY
        ld hl,E_TXT
        jr nz,fi1
        ld de,C_TABS
        ld hl,E_TABS
fi1:    push hl
        call caja
        pop hl
        call estilo
        ld hl,(lfn)
        jp (hl)
encab:  @c 14 35 292 18 #f7fcff
        call en1
        ld hl,E_GRI             ; flechas si hay mas arriba o abajo
        call estilo
        ld a,(tope)
        or a
        ld c,CUADRO+2
        ld de,284
        call nz,signo
        ld a,(tope)
        add a,7
        ld hl,ln
        cp (hl)
        ret nc
        ld c,CUADRO+3
        ld de,296
signo:  push bc
        ld a,36
        call en
        call nuevo
        pop bc
        ld a,c
        call car
        jp vuelca
en1:    ld hl,(lch)
        jp (hl)

; ---------------------------------------------------------------- Ajustes: fondo de pantalla
ajustes:
        ld a,(tema)
        ld (hd),a
        call marco
        jr aj0
aj1:    call cuerpo
aj0:
        @t NEG 18 36 "Fondo de pantalla"
        @t GRI 18 178 "Flechas: elegir    ENTER: usar"
        xor a
aj2:    ld (it),a
        ld b,a
        ld a,56
        jr aj4
aj3:    add a,17
aj4:    inc b
        dec b
        jr z,aj5
        djnz aj3
        add a,17
aj5:    ld (fy),a
        ld hl,E_TXT
        ld (e1),hl
        ld a,(it)
        ld b,a
        ld a,(hd)
        cp b
        jr nz,aj6
        ld hl,E_TABS
        ld (e1),hl
        ld hl,14
        ld (rx),hl
        ld hl,292
        ld (rw),hl
        ld a,(fy)
        ld (ry),a
        ld a,17
        ld (rh),a
        ld de,C_TABS
        call caja
aj6:    ld hl,(e1)
        call estilo
        ld de,24
        call enfila
        ld a,(it)
        cp NTEMAS
        jr c,aj11
        @s "Burbujas"
        jr z,aj14
        @s "Animaciones"
aj14:   call texto
        ld de,250
        call enfila
        ld a,(it)
        call opcion
        ld a,(hl)
        or a
        @s "sí"
        jr nz,aj12
        @s "no"
aj12:   call texto
        jr aj7
aj11:   call elTema
        inc hl
        inc hl
        call apunta
        call texto
        ld a,(it)
        ld b,a
        ld a,(tema)
        cp b
        jr nz,aj7
        ld de,250
        call enfila
        @s "en uso"
        call texto
aj7:    ld a,(it)
        inc a
        cp NTEMAS+2
        jp nz,aj2
aj8:    call espera
        cp 5
        jp z,cerrar
        cp 6
        jr z,aj10
        cp 4
        jr z,aj9
        cp 1
        jr nz,aj8
        ld a,(hd)
        inc a
        cp NTEMAS+2
        jr z,aj8
        ld (hd),a
        jp aj1
aj9:    ld a,(hd)
        or a
        jr z,aj8
        dec a
        ld (hd),a
        jp aj1
aj10:   ld a,(hd)
        cp NTEMAS
        jr nc,aj13
        ld (tema),a
        jp escritorio
aj13:   call opcion
        ld a,(hl)
        xor 1
        ld (hl),a
        jp aj1
opcion: cp NTEMAS               ; hl = ajuste de la fila A
        ld hl,burb
        ret z
        ld hl,anim
        ret

elTema: add a,a                 ; hl = ficha del fondo A
        add a,a
        ld e,a
        ld d,0
        ld hl,TEMAS
        add hl,de
        ret
usaTema:
        ld a,(tema)
        call elTema
        ld a,(hl)
        ld (fpag),a
        inc hl
        ld a,(hl)
        ld (pal),a
        ret

; ---------------------------------------------------------------- Widgets del escritorio
limpia: ld hl,204
        ld (rx),hl
        ld a,8
        ld (ry),a
        ld hl,112
        ld (rw),hl
        ld a,172
        ld (rh),a
        jp fondo

barra:                          ; hora y fecha de la barra
        ld hl,240
        ld (rx),hl
        ld a,206
        ld (ry),a
        ld hl,72
        ld (rw),hl
        ld a,30
        ld (rh),a
        call fondo
        call fecha
        ld hl,E_WID
        call estilo
        call nuevo
        ld a,(hr)
        call num
        @s ":"
        call pon
        ld a,(mi)
        call num2
        ld hl,buf
        ld de,306
        ld a,206
        call derecha
        ld hl,E_WIL
        call estilo
        call nuevo
        call diames
        ld hl,buf
        ld de,306
        ld a,219
        jp derecha

widgets:
        call fecha
        @p WID 0 0
        call nuevo
        ld a,(ds)
        ld hl,DIAMIN
        call tabla
        call pon
        @s " "
        call pon
        call diames
        ld hl,buf
        ld de,258
        ld a,77
        call centro
        call manos
        ld a,0FFh               ; el segundero se dibuja en el siguiente paso
        ld (sgv),a
        jp datosw
manos:  ld hl,C_MANO
        ld (mcol),hl
        ld a,(mi)               ; manecillas
        ld c,a
        ld b,21
        ld a,2
        call mano
        ld a,(hr)
        cp 12
        jr c,wi1
        sub 12
wi1:    ld c,a
        add a,a
        add a,a
        add a,c
        ld c,a
        ld a,(mi)
wi2:    sub 12
        jr c,wi3
        inc c
        jr wi2
wi3:    ld b,14
        ld a,3
        call mano
        ret
datosw: call proxima
        ld a,(pj)
        cp 0FFh
        jr nz,wi4
        @t WID 211 116 "Sin clases"
        jr wi5
wi4:    call nuevo
        call cuando
        @s " "
        call pon
        ld a,10
        call campo
        call pon
        @p WIL 211 106
        call vuelca
        @p WID 211 124
        ld hl,308
        ld (lim),hl
        ld a,4
        call campo
        call texto
        ld hl,(tx)
        ld de,5
        add hl,de
        ld (tx),hl
        ld a,6
        call campo
        call texto
wi5:    call examen
        ld a,(eh)
        or a
        jr nz,wi6
        @t WID 211 158 "Sin exámenes"
        ret
wi6:    call nuevo
        ld hl,(ed)
        ld a,h
        or a
        jr nz,wi7
        ld a,l
        or a
        jr nz,wi7
        @s "Examen "
        call pon
        call faltan
        jr wi8
wi7:    @s "Examen: "
        call pon
        ld hl,(ed)
        call num3
        @s " d"
        call pon
wi8:    @p WID 211 158
        jp vuelca

; Manecilla: C = minuto (0 a 59), B = largo, A = grosor
mano:   ld (gro),a
        ld l,c
        ld h,0
        add hl,hl
        add hl,hl
        ld de,UNIDAD
        add hl,de
        ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        ld (dx),de
        ld e,(hl)
        inc hl
        ld d,(hl)
        ld (dy),de
        ld hl,128
        ld (ax),hl
        ld (ay),hl
ma1:    push bc
        ld hl,(ax)
        ld de,(dx)
        add hl,de
        ld (ax),hl
        call parte
        ld de,257
        add hl,de
        ld (rx),hl
        ld hl,(ay)
        ld de,(dy)
        add hl,de
        ld (ay),hl
        call parte
        ld a,l
        add a,42
        ld (ry),a
        ld a,(gro)
        ld (rh),a
        ld l,a
        ld h,0
        ld (rw),hl
        ld a,(borra)
        or a
        jr nz,ma2
        ld de,(mcol)
        call caja
        jr ma3
ma2:    call fondo
ma3:    pop bc
        djnz ma1
        ret
parte:  ld a,h                  ; hl = parte entera con signo
        ld l,a
        rla
        sbc a,a
        ld h,a
        ret

; ---------------------------------------------------------------- Datos
; Proxima clase o la de ahora: pj = dias que faltan (FFh ninguna), pp = clase, pn = 1 si va ahora
proxima:
        ld c,0
pr1:    ld a,(ds)
        add a,c
        cp 7
        jr c,pr2
        sub 7
pr2:    ld hl,(pdia)
        push bc
        call tabla
        pop bc
        ld b,(hl)
        inc hl
        inc b
        jr pr4
pr3:    ld a,c
        or a
        jr nz,pr6
        push hl                 ; hoy: solo si no ha terminado
        inc hl
        inc hl
        call apunta
        ex de,hl
        ld hl,(ahora)
        or a
        sbc hl,de
        pop hl
        jr c,pr6
        ld de,12
        add hl,de
pr4:    djnz pr3
        inc c
        ld a,c
        cp 8
        jr c,pr1
        ld a,0FFh
        ld (pj),a
        ret
pr6:    ld (pp),hl
        ld a,c
        ld (pj),a
        ld b,0
        or a
        jr nz,pr7
        call encurso
        jr nc,pr7
        ld b,1
pr7:    ld a,b
        ld (pn),a
        ret

; Acarreo si la clase HL va en este momento
encurso:
        push bc
        push hl
        call apunta
        ex de,hl
        ld hl,(ahora)
        or a
        sbc hl,de
        pop hl
        jr c,ec1                ; no ha empezado
        inc hl
        inc hl
        call apunta
        ex de,hl
        ld hl,(ahora)
        or a
        sbc hl,de               ; acarreo: no ha terminado
        pop bc
        ret
ec1:    or a
        pop bc
        ret

; Agrega Ahora, Hoy, Manana o el dia
cuando: ld a,(pn)
        or a
        @s "Ahora"
        jp nz,pon
        ld a,(pj)
        or a
        @s "Hoy"
        jp z,pon
        cp 1
        @s "Mañana"
        jp z,pon
        ld b,a
        ld a,(ds)
        add a,b
        cp 7
        jr c,cu1
        sub 7
cu1:    ld hl,DIACORTO
        call tabla
        jp pon

; tn = tareas sin hacer, tp = la primera
pendientes:
        xor a
        ld (tn),a
        ld hl,(ptar)
        ld b,(hl)
        inc hl
        ld de,hechas
        inc b
        jr pe3
pe1:    ld a,(de)
        inc de
        or a
        jr nz,pe2
        ld a,(tn)
        or a
        jr nz,pe4
        ld (tp),hl
pe4:    inc a
        ld (tn),a
pe2:    push de
        ld de,5
        add hl,de
        pop de
pe3:    djnz pe1
        ret

; Siguiente examen: eh = 1 si hay, ep = ficha, ed = dias que faltan
examen: xor a
        ld (eh),a
        ld hl,(pexa)
        ld b,(hl)
        inc hl
        inc b
        jr ex2
ex1:    push hl
        call apunta
        ld de,(dia)
        or a
        sbc hl,de
        ld (ed),hl
        pop hl
        jr nc,ex3
        ld de,6
        add hl,de
ex2:    djnz ex1
        ret
ex3:    ld (ep),hl
        ld hl,(ed)              ; a mas de 999 dias (o con el reloj apagado) no se anuncia
        ld de,1000
        or a
        sbc hl,de
        ret nc
        ld a,1
        ld (eh),a
        ret
faltan: ld hl,(ed)
        ld a,h
        or l
        jr nz,fa1
        @s "hoy"
        jp pon
fa1:    ld de,1
        or a
        sbc hl,de
        ld a,h
        or l
        jr nz,fa2
        @s "mañana"
        jp pon
fa2:    @s "en "
        call pon
        ld hl,(ed)
        call num3
        @s " días"
        jp pon

campo:  ld hl,(pp)              ; hl = palabra en pp + A
        ld e,a
        ld d,0
        add hl,de
        jr apunta
tabla:  add a,a                 ; hl = palabra A de la tabla HL
        ld e,a
        ld d,0
        add hl,de
apunta: ld e,(hl)
        inc hl
        ld d,(hl)
        ex de,hl
        ret

; ---------------------------------------------------------------- Reloj y fecha
; Lee el reloj (segundos desde 1997): dia, ds (0 = lunes), hr, mi, ahora. Devuelve mi en A.
hora:   in a,(45h)
        ld c,a
        in a,(46h)
        ld b,a
        in a,(47h)
        ld e,a
        in a,(48h)
        ld d,a
        in a,(45h)
        cp c
        jr nz,hora
        ld a,60
        call divide
        ld (sg),a
        ld a,60
        call divide
        ld (mi),a
        ld a,24
        call divide
        ld (hr),a
        ld (dia),bc
        inc bc                  ; el 1 de enero de 1997 fue miercoles
        inc bc
        ld a,7
        call divide
        ld (ds),a
        ld a,(hr)               ; ahora = hr*60 + mi
        ld l,a
        ld h,0
        add hl,hl
        add hl,hl
        ld d,h
        ld e,l
        add hl,hl
        add hl,hl
        add hl,hl
        add hl,hl
        or a
        sbc hl,de
        ld a,(mi)
        ld e,a
        ld d,0
        add hl,de
        ld (ahora),hl
        ld a,(mi)
        ret
; DE:BC entre A; el resto queda en A
divide: ld l,a
        xor a
        ld h,32
dv1:    sla c
        rl b
        rl e
        rl d
        rla
        cp l
        jr c,dv2
        sub l
        inc c
dv2:    dec h
        jr nz,dv1
        ret
; dm = dia del mes, ms = mes (0 = enero)
fecha:  ld hl,(dia)
        ld b,1                  ; 1997 = 1 en ciclos de cuatro
fe1:    ld de,365
        ld a,b
        and 3
        jr nz,fe2
        inc de
fe2:    or a
        sbc hl,de
        jr c,fe3
        inc b
        jr fe1
fe3:    add hl,de
        ld a,b
        and 3
        ld c,28
        jr nz,fe4
        inc c
fe4:    ld b,0
fe5:    ld a,b
        cp 1
        ld a,c
        jr z,fe6
        push hl
        ld hl,DIASMES
        ld e,b
        ld d,0
        add hl,de
        ld a,(hl)
        pop hl
fe6:    ld e,a
        ld d,0
        or a
        sbc hl,de
        jr c,fe7
        inc b
        jr fe5
fe7:    add hl,de
        ld a,l
        inc a
        ld (dm),a
        ld a,b
        ld (ms),a
        ret
diames: ld a,(dm)
        call num
        @s " "
        call pon
        ld a,(ms)
        ld hl,MESCORTO
        call tabla
        jp pon

; ---------------------------------------------------------------- Texto armado en buf
nuevo:  ld hl,buf
        ld (bp),hl
        ld (hl),0FFh
        ret
pon:    push af
        ld de,(bp)
po1:    ld a,(hl)
        ld (de),a
        cp 0FFh
        jr z,po2
        inc hl
        inc de
        jr po1
po2:    ld (bp),de
        pop af
        ret
num3:   ld b,0                  ; hl de 0 a 999
        ld de,100
nt1:    or a
        sbc hl,de
        jr c,nt2
        inc b
        jr nt1
nt2:    add hl,de
        ld a,b
        or a
        ld a,l
        jr z,num
        push af
        ld a,b
        add a,CERO
        call car
        pop af
        jr num2
num:    cp 10                   ; sin cero a la izquierda
        ld c,a
        jr c,nu3
num2:   ld c,a
        ld b,CERO
nu1:    ld a,c
        sub 10
        jr c,nu2
        ld c,a
        inc b
        jr nu1
nu2:    ld a,b
        call car
nu3:    ld a,c
        add a,CERO
car:    ld hl,(bp)
        ld (hl),a
        inc hl
        ld (hl),0FFh
        ld (bp),hl
        ret

; ---------------------------------------------------------------- Dibujo de texto
estilo: ld de,est
        ld bc,8
        ldir
        ld a,(est)              ; pagina de las letras: normal o negrita
        add a,LETRAS
        ld (fletra),a
        ret
en:     ld (tx),de
        ld (ty),a
        ld hl,308
        ld (lim),hl
        ret
aparte: ld hl,E_GRI             ; sigue en gris, un poco separado
        call estilo
        ld hl,(tx)
        ld de,8
        add hl,de
        ld (tx),hl
        ret
vuelca: ld hl,buf
texto:  nop
te1:    ld a,(hl)
        cp 0FFh
        ret z
        inc hl
        push hl
        call letra
        pop hl
        jr te1

centro: call mide               ; hl texto, de centro, a fila
        srl b
        rr c
        jr de1
derecha:
        call mide
de1:    ex de,hl
        or a
        sbc hl,bc
        ld (tx),hl
        ex de,hl
        push hl
        ld hl,316
        ld (lim),hl
        pop hl
        jr texto
mide:   ld (ty),a               ; bc = ancho del texto hl
        ld bc,0
        push hl
        push de
mi1:    ld a,(hl)
        cp 0FFh
        jr z,mi2
        inc hl
        push hl
        call glifo
        ld l,(hl)
        ld h,0
        add hl,bc
        ld b,h
        ld c,l
        pop hl
        jr mi1
mi2:    pop de
        pop hl
        ret
glifo:  ld l,a                  ; hl = dibujo de la letra A, con su pagina puesta
        ld h,80h
        add hl,hl
        ld a,(fletra)
        call pagina
        ld a,h
        or 80h
        ld h,a
        jp apunta

letra:  call glifo              ; se copia a la RAM: la pagina hace falta para el fondo
        ld de,gbuf
        ld bc,GTAM
        ldir
        ld hl,gbuf
        ld a,(hl)
        inc hl
        ld (gp),hl
        ld e,a
        ld d,0
        ld (rw),de
        ld hl,(tx)
        ld (rx),hl
        add hl,de
        ex de,hl
        ld hl,(lim)
        or a
        sbc hl,de
        jr nc,cabe
        ld hl,0                 ; no cabe: se corta ahi, sin saltarse letras
        ld (lim),hl
        ret
cabe:
        ld (tx),de
        ld a,(ty)
        ld (ry),a
        ld a,FH
        ld (rh),a
        ld (cn),a
        call ventana
        ld a,(est+1)
        or a
        jr nz,sobre

        ld hl,(gp)              ; sobre un color liso
le1:    ld a,(rw)
        ld b,a
le2:    ld c,(hl)
        inc hl
        ld d,4
le3:    ld a,c
        rlca
        rlca
        ld c,a
        and 3
        jr z,le4
        dec a
        jr z,le5
        ld a,(est+7)
        out (lcdDat),a
        ld a,(est+6)
        out (lcdDat),a
        jr le6
le4:    ld a,(est+3)
        out (lcdDat),a
        ld a,(est+2)
        out (lcdDat),a
        jr le6
le5:    ld a,(est+5)
        out (lcdDat),a
        ld a,(est+4)
        out (lcdDat),a
le6:    dec b
        jr z,le7
        dec d
        jr nz,le3
        jr le2
le7:    ld a,(cn)
        dec a
        ld (cn),a
        jr nz,le1
        ret

sobre:  ld a,(ry)               ; sobre la imagen de fondo
        ld (cy),a
so1:    ld a,(cy)
        call dirfila
        ld (bg),de
        ld hl,(gp)
        ld a,(rw)
        ld b,a
so2:    ld c,(hl)
        inc hl
        ld d,4
so3:    push hl
        ld hl,(bg)
        ld a,(hl)
        inc hl
        ld (bg),hl
        ld l,a
        ld a,(pal)
        ld h,a
        ld a,(hl)
        inc h
        ld l,(hl)
        ld h,a                  ; hl = color del fondo
        ld a,c
        rlca
        rlca
        ld c,a
        and 3
        jr z,so5
        push de
        ld de,(est+6)
        dec a
        jr nz,so4
        push bc                 ; mitad fondo, mitad letra
        ld a,h
        xor d
        and 0F7h
        ld b,a
        ld a,l
        xor e
        and 0DEh
        ld c,a
        srl b
        rr c
        ld a,h
        and d
        ld h,a
        ld a,l
        and e
        ld l,a
        add hl,bc
        pop bc
        ex de,hl
so4:    ex de,hl
        pop de
so5:    ld a,h
        out (lcdDat),a
        ld a,l
        out (lcdDat),a
        pop hl
        dec b
        jr z,so6
        dec d
        jr nz,so3
        jr so2
so6:    ld (gp),hl
        ld hl,cy
        inc (hl)
        ld hl,cn
        dec (hl)
        jr nz,so1
        ret

; ---------------------------------------------------------------- Ventana de una aplicacion
marco:  ld a,(anim)
        or a
        push af
        call z,cuerpo
        pop af
        ld b,0
        call nz,anima
        ld a,(fpag)             ; vidrio ya mezclado: cuatro tiras y el titulo de la aplicacion sel
        add a,NPAGS+2
        call pagina
        ld de,8000h
        ld hl,TIRAS
        ld b,4
mc1:    push bc
        push de
        ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        ld (rx),de
        ld a,(hl)
        inc hl
        ld (ry),a
        ld a,(hl)
        inc hl
        ld (rh),a
        ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        ld (rw),de
        pop de
        push hl
        call pega
        pop hl
        pop bc
        djnz mc1
        ld hl,TX
        ld (rx),hl
        ld hl,TW
        ld (rw),hl
        ld a,TY
        ld (ry),a
        ld a,TH
        ld (rh),a
        ld a,(fpag)
        add a,NPAGS+3
        call pagina
        ld a,(sel)
        ld hl,8000h
        ld de,TW*TH
        inc a
mc2:    dec a
        jr z,mc3
        add hl,de
        jr mc2
mc3:    ex de,hl
; Pega en rx, ry, rw, rh los pixeles que siguen en DE
pega:   push de
        call ventana
        pop de
        ld a,(rh)
        ld (cn),a
pg1:    call linea
        ld hl,cn
        dec (hl)
        jr nz,pg1
        ret
; Encoge la ventana hacia su icono y vuelve al escritorio
cerrar: ld a,(anim)
        or a
        jp z,escritorio
        ld b,1
        call anima
        call marcar
        jp listo
; Recorre los pasos de la ventana del icono sel: B = 0 abrir, 1 cerrar
anima:  ld a,(sel)
        add a,a
        add a,b
        add a,a
        add a,a
animb:  ld l,a                  ; A = paso por 4
        ld h,80h
        ld a,ANIMP
        call pagina
        ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        ld b,(hl)
        ex de,hl
an1:    push bc
        ld a,ANIMP
        call pagina
        ld de,lbuf
        ld bc,8
        ldir
        push hl
        ld hl,(lbuf)
        ld (rx),hl
        ld a,(lbuf+2)
        ld (ry),a
        ld a,(lbuf+3)
        ld (rh),a
        ld hl,(lbuf+4)
        ld (rw),hl
        ld de,(lbuf+6)
        ld a,d
        or a
        jr nz,an4
        ld a,e                  ; 0 fondo, 1 vidrio, 2 pausa
        or a
        jr z,an2
        dec a
        jr z,an5
        dec a
        jr z,an6
an4:    call caja
        jr an3
an5:    call vidrio
        jr an3
an6:    call pausa
        jr an3
an2:    call fondo
an3:    pop hl
        pop bc
        djnz an1
        ret
cuerpo: ld hl,CUERPO
cajas:  ld b,(hl)               ; b rectangulos: x, y, alto, ancho, color
        inc hl
ca1:    push bc
        ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        ld (rx),de
        ld a,(hl)
        inc hl
        ld (ry),a
        ld a,(hl)
        inc hl
        ld (rh),a
        ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        ld (rw),de
        ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        push hl
        call caja
        pop hl
        pop bc
        djnz ca1
        ret
; Rectangulo rx, ry, rw, rh de color DE
caja:   push de
        call ventana
        pop de
        ld a,(rh)
        ld (cn),a
cj1:    ld bc,(rw)
        ld a,c
        ld c,b
        ld b,a
        or a
        jr z,cj2
        inc c
cj2:    ld a,d
        out (lcdDat),a
        ld a,e
        out (lcdDat),a
        djnz cj2
        dec c
        jr nz,cj2
        ld hl,cn
        dec (hl)
        jr nz,cj1
        ret

; ---------------------------------------------------------------- Teclado
; Espera una tecla (1 abajo, 2 izquierda, 3 derecha, 4 arriba, 5 CLEAR, 6 ENTER, 7 APPS) o 0 si cambia el minuto
espera: call leer
        ld hl,tec
        or a
        jr z,es1
        inc (hl)                ; solo cuenta al presionar, no mientras sigue apretada
        dec (hl)
        jr nz,es2
        ld (hl),1
        ld hl,quieto
        ld (hl),0
        ret
es1:    ld (hl),a
es2:    call hora
        ld hl,miant
        cp (hl)
        jr z,es3
        ld (hl),a
        ld hl,quieto
        inc (hl)
        ld a,(hl)
        cp REPOSO
        jp nc,salir
        call barra
        xor a
        ret
es3:    ld a,(viva)
        ld hl,anim
        and (hl)
        call nz,paso
        jr espera

; ---------------------------------------------------------------- Escritorio en movimiento
paso:   ld hl,ritmo
        dec (hl)
        ret nz
        ld (hl),24
        ld a,(sg)               ; segundero
        ld hl,sgv
        cp (hl)
        jr z,pa3
        ld a,(hl)
        cp 0FFh
        jr z,pa2
        ld c,a
        ld a,1
        ld (borra),a
        call segundo
        xor a
        ld (borra),a
        call manos
pa2:    ld a,(sg)
        ld (sgv),a
        ld c,a
        ld hl,C_SEG
        ld (mcol),hl
        call segundo
pa3:    ld a,(viva)             ; con el menu abierto no hay burbujas
        dec a
        ret nz
        ld a,(burb)
        or a
        ret z
        ld hl,cuadro            ; burbujas
        inc (hl)
        xor a
pa4:    ld (it),a
        ld e,a
        add a,a
        add a,e
        ld e,a
        ld d,0
        ld hl,CARRILES
        add hl,de
        ld b,(hl)               ; carril
        inc hl
        inc hl
        ld a,(cuadro)
        and (hl)                ; las chicas van a media velocidad
        jr nz,pa7
        ld a,(it)
        ld c,a
        add a,a
        ld e,a
        ld hl,by0
        add hl,de
        ld a,(hl)
        ld (by),a
        push hl
        call vaiven
        ld a,c                  ; dibujo: 256 bytes por burbuja
        ld hl,BURBUJAS
        add a,h
        ld h,a
        ld (bs),hl
        pop hl
        ld a,(hl)
        cp 3
        jr c,pa5
        dec a
        ld (hl),a
        ld (by),a
        call vaiven
        jr pa6
pa5:    ld (hl),188             ; llego arriba: se borra y vuelve a salir de abajo
        ld hl,VACIA
        ld (bs),hl
pa6:    call burbuja
pa7:    ld a,(it)
        inc a
        cp 4
        jr nz,pa4
        ret
vaiven: push bc                 ; bx = carril B mas el vaiven segun la altura
        ld a,(by)
        rrca
        rrca
        and 15
        ld e,a
        ld d,0
        ld hl,VAIVEN
        add hl,de
        ld a,(hl)
        add a,b
        ld l,a
        ld h,0
        ld (bx),hl
        pop bc
        ret
segundo:
        ld b,24
        ld a,1
        jp mano

; Burbuja bs en bx, by. Pasa por detras del icono seleccionado.
burbuja:
        call rectSel
        ld hl,(rx)              ; bo, bn = trozo visible en las filas del icono
        ld de,(bx)
        ld a,16
        ld (bn),a
        xor a
        ld (bo),a
        sbc hl,de               ; hl = icono - burbuja
        jr c,bu1
        ld a,h
        or a
        jr nz,bu3
        ld a,l
        cp 16
        jr nc,bu3
        ld (bn),a               ; asoma por la izquierda
        jr bu3
bu1:    ld de,PW
        add hl,de               ; hl = fin del icono - burbuja
        jr nc,bu3
        ld a,l
        cp 16
        jr c,bu2
        ld a,16
bu2:    ld (bo),a
        ld b,a
        ld a,16
        sub b
        ld (bn),a
bu3:    ld a,(ry)
        ld (cy),a
        xor a
bu4:    ld (fila),a
        ld hl,by
        add a,(hl)
        ld (ry),a
        ld hl,cy
        sub (hl)                ; fila dentro del icono: 0 a PH-1
        ld de,16                ; d = salto, e = cuantos
        jr c,bu5
        cp PH
        jr nc,bu5
        ld a,(bo)
        ld d,a
        ld a,(bn)
        ld e,a
        or a
        jp z,bu9
bu5:    ld hl,(bx)
        ld a,l
        add a,d
        ld l,a
        ld (rx),hl
        ld l,e
        ld h,0
        ld (rw),hl
        ld a,1
        ld (rh),a
        push de
        call ventana
        ld a,(ry)
        call dirfila
        pop bc                  ; b = salto, c = cuantos
        ld a,(fila)
        rlca
        rlca
        rlca
        rlca
        add a,b
        ld hl,(bs)
        ld l,a                  ; los dibujos empiezan en multiplo de 256
        ld b,c
bu6:    push bc
        ld a,(de)
        inc de
        push de
        ld c,(hl)
        inc hl
        push hl
        ld l,a
        ld a,(pal)
        ld h,a
        ld d,(hl)
        inc h
        ld e,(hl)               ; de = color del fondo
        ld a,c
        or a
        jr z,bu8
        dec a
        jr z,bu7
        ld h,0FFh
        ld l,h
        dec a
        jr nz,bu10
        srl d                   ; mitad de blanco
        rr e
        ld a,d
        and 7Bh
        ld d,a
        ld a,e
        and 0EFh
        ld e,a
        ld hl,7BEFh
        add hl,de
bu10:   ex de,hl
        jr bu8
bu7:    ld h,d                  ; un cuarto de blanco: c + (blanco - c)/4
        ld l,e
        srl h
        rr l
        srl h
        rr l
        ld a,h
        and 39h
        ld b,a
        ld a,l
        and 0E7h
        ld c,a
        ld hl,39E7h
        or a
        sbc hl,bc
        add hl,de
        ex de,hl
bu8:    ld a,d
        out (lcdDat),a
        ld a,e
        out (lcdDat),a
        pop hl
        pop de
        pop bc
        djnz bu6
bu9:    ld a,(fila)
        inc a
        cp 16
        jp nz,bu4
        ret
leer:   ld a,0FEh
        call grupo
        ld b,1
        bit 0,a
        jr z,hay
        inc b
        bit 1,a
        jr z,hay
        inc b
        bit 2,a
        jr z,hay
        inc b
        bit 3,a
        jr z,hay
        ld a,0FDh
        call grupo
        inc b
        bit 6,a
        jr z,hay
        inc b
        bit 0,a
        jr z,hay
        ld a,0EFh
        call grupo
        inc b
        bit 6,a
        jr z,hay
        xor a
        ret
hay:    ld a,b
        ret
grupo:  ld c,a
        ld a,0FFh
        out (1),a
        ld a,c
        out (1),a
        nop
        nop
        nop
        nop
        nop
        nop
        in a,(1)
        ret

; ---------------------------------------------------------------- Pantalla
lcdReg: ld c,a                  ; registro A = HL
        xor a
        out (lcdCmd),a
        ld a,c
        out (lcdCmd),a
        ld a,h
        out (lcdDat),a
        ld a,l
        out (lcdDat),a
        ret
ventana:                        ; dibuja a partir de rx, ry, rw, rh
        ld a,(ry)
        ld l,a
        ld h,0
        ld a,50h
        call lcdReg
        ld a,20h
        call lcdReg
        ld a,(rh)
        dec a
        ld e,a
        ld d,0
        add hl,de
        ld a,51h
        call lcdReg
        ld hl,(rx)
        ld a,52h
        call lcdReg
        ld a,21h
        call lcdReg
        ld de,(rw)
        add hl,de
        dec hl
        ld a,53h
        call lcdReg
        xor a
        out (lcdCmd),a
        ld a,22h
        out (lcdCmd),a
        ret
completo:
        ld hl,0
        ld (rx),hl
        xor a
        ld (ry),a
        ld hl,320
        ld (rw),hl
        ld a,240
        ld (rh),a
        ret
fondo:  call ventana            ; copia el rectangulo desde la imagen de fondo
        ld a,(ry)
        ld (cy),a
        ld a,(rh)
        ld (cn),a
fo1:    ld a,(cy)
        call dirfila
        call linea
        ld hl,cy
        inc (hl)
        ld hl,cn
        dec (hl)
        jr nz,fo1
        ret
dirfila:                        ; de = pixel rx de la fila A, con su pagina puesta
        ld hl,fpag
        ld b,(hl)
pag:    cp NFILAS
        jr c,enpag
        sub NFILAS
        inc b
        jr pag
enpag:  ld h,a                  ; a*320 = a*256 + a*64
        ld l,0
        ld d,h
        ld e,l
        srl d
        rr e
        srl d
        rr e
        add hl,de
        ld de,(rx)
        add hl,de
        ld de,8000h
        add hl,de
        ex de,hl
        ld a,b
        call pagina
        ret
linea:  ld a,(pal)              ; envia rw pixeles desde DE con la paleta
        ld h,a
        ld bc,(rw)
        ld a,c
        ld c,b
        ld b,a
        or a
        jr z,li1
        inc c
li1:    ld a,(de)
        inc de
        ld l,a
        ld a,(hl)
        out (lcdDat),a
        inc h
        ld a,(hl)
        out (lcdDat),a
        dec h
        djnz li1
        dec c
        jr nz,li1
        ret
rectSel:                        ; rx, ry, rw, rh del icono seleccionado
        ld a,(sel)
        add a,a
        add a,a
        ld e,a
        ld d,0
        ld hl,SITIOS
        add hl,de
        ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        ld a,(hl)
        ld (rx),de
        ld (ry),a
        ld hl,PW
        ld (rw),hl
        ld a,PH
        ld (rh),a
        ret
ficha:  call rectSel            ; b = pagina, de = dibujo del icono seleccionado con su cristal
        ld a,(fpag)
        add a,NPAGS
        ld b,a
        ld a,(sel)
        ld de,8000h
        cp 3
        jr c,m1
        sub 3
        inc b
m1:     or a
        ret z
        ld hl,PW*PH
        add hl,de
        ex de,hl
        dec a
        jr m1
marcar: call ficha
        ld a,b
        call pagina
        jp pega
mezcla: call ficha              ; lo mismo, mitad y mitad con el fondo
        ld a,b
        ld (mpag),a
        ld (mptr),de
        call ventana
        ld a,(ry)
        ld (cy),a
        ld a,PH
        ld (cn),a
mz1:    ld a,(mpag)
        call pagina
        ld hl,(mptr)
        ld de,lbuf
        ld bc,PW
        ldir
        ld (mptr),hl
        ld a,(cy)
        call dirfila
        ld hl,lbuf
mz2:    ld a,(de)
        inc de
        push de
        ld c,(hl)
        inc hl
        push hl
        ld l,a
        ld a,(pal)
        ld h,a
        ld d,(hl)
        inc h
        ld e,(hl)
        ld l,c
        ld c,(hl)
        dec h
        ld b,(hl)
        ld a,b
        xor d
        and 0F7h
        ld h,a
        ld a,c
        xor e
        and 0DEh
        ld l,a
        srl h
        rr l
        ld a,b
        and d
        ld b,a
        ld a,c
        and e
        ld c,a
        add hl,bc
        ld a,h
        out (lcdDat),a
        ld a,l
        out (lcdDat),a
        pop hl
        pop de
        ld a,l
        cp (lbuf+PW)&255
        jr nz,mz2
        ld hl,cy
        inc (hl)
        ld hl,cn
        dec (hl)
        jr nz,mz1
        ret
; Pone en 8000h la pagina A de Brisa (0 es esta). Las paginas de una app van hacia abajo en la Flash
pagina: push bc
        ld b,a
        ld a,(base)
        sub b
        ld b,a
        rlca
        and 1
        out (0Fh),a
        ld a,b
        and 127
        out (7),a
        pop bc
        ret

salir:  call leer               ; que el sistema no reciba la tecla con que se salio
        or a
        jr nz,salir
        call normal             ; memoria, velocidad y pantalla como las espera el sistema
        call guardar
        call completo
        ld de,0FFFFh
        call caja
        call ventana
        ld a,(vel)
        out (20h),a
        ei
        rst 28h
        dw ESTADO
        rst 28h
        dw INICIO

repon:  ld a,(vel)              ; deshace lo del arranque
        out (20h),a
normal: xor a
        out (0Fh),a
        ld a,81h
        out (7),a
        ret

; Lo que se escribe en el editor llega en la AppVar BrisaDat; si no esta, sirve lo que trae la app.
; Se copia a la RAM, a la direccion para la que se armo: marca BD, formato, direccion, largo, y luego lo que va a idtar.
buscaDatos:
        ld hl,(FPS)             ; aqui, porque despues la Flash tapa las variables del sistema
        ld (dfps),hl
        ld hl,ENVIADO
        call nombra2
        rst 28h
        dw BUSCAR
        ld a,1
        jr nc,bd1
        xor a
bd1:    ld (dhay),a
        ld a,b
        ld (dpag),a
        ld (ddir),de
        ret
; acarreo: no hay sitio en la RAM
datos:  ld a,(dhay)
        or a
        jr z,da1
        ld hl,(ddir)
        ld a,(dpag)
        or a
        jr z,da0
        call fisica             ; archivada: esta en la Flash
        ld a,h
        and 3Fh
        or 80h
        ld h,a
da0:    call abreDatos
        jr nc,copia
        or a
        scf
        ret nz
da1:    ld a,(base)             ; los que trae la app
        sub DATOSP
        call fisica
        ld hl,8000h
        call abreDatos
        ret c
copia:  ld bc,8                 ; de = destino, hl = origen
        ex de,hl
        add hl,bc
        ex de,hl
        push de
        push hl
        ld hl,(dlar)
        or a
        sbc hl,bc
        ld b,h
        ld c,l
        pop hl
co1:    call lee
        ld (de),a
        inc de
        dec bc
        ld a,b
        or c
        jr nz,co1
        pop hl
        ld de,idtar
        ld bc,14
        ldir
        or a
        ret
; Busca la marca desde hl (antes puede venir el nombre) y revisa. Acarreo: con A = 0 no sirve, con A = 1 no cabe
abreDatos:
        ld bc,3000h
ab5:    call lee
        cp 44h
        jr nz,ab6
        ld a,c
        cp 42h
        jr z,ab7
        ld a,44h
ab6:    ld c,a
        djnz ab5
ab8:    xor a
        scf
        ret
ab7:    call lee2
        ld a,d
        or a
        jr nz,ab8
        ld a,e
        cp 1                    ; formato
        jr nz,ab8
        call lee2
        ld (ddes),de
        ld a,d
        cp 0C0h
        jr c,ab8
        call lee2
        ld (dlar),de
        push hl
        ld hl,(ddes)
        add hl,de
        jr c,ab9
        ld de,RAMI+1
        or a
        sbc hl,de
        ccf
        jr c,ab9
        ld hl,(dfps)            ; lo que ya ocupa el sistema
        ld de,(ddes)
        or a
        sbc hl,de
        ccf
        pop hl
        ld a,1
        ret
ab9:    pop hl
        jr ab8
lee2:   call lee
        ld e,a
        call lee
        ld d,a
        ret
lee:    ld a,(dpag)             ; a = (hl), y avanza; en la Flash pasa a la pagina que sigue
        or a
        jr z,lee1
        ld a,h
        cp 0C0h
        jr nz,lee1
        ld h,80h
        ld a,(dpag)
        inc a
        call fisica
lee1:    ld a,(hl)
        inc hl
        ret
fisica: ld (dpag),a             ; pone en 8000h la pagina A de la Flash
        rlca
        and 1
        out (0Fh),a
        ld a,(dpag)
        and 127
        out (7),a
        ret

; Lo que Brisa recuerda vive en la AppVar BrisaCfg
cargar: ld hl,0                 ; si no hay nada guardado, empieza de cero
        ld (gmag),hl
        call buscar
        ret nz
        ex de,hl
        ld de,gmag
        ld bc,GTOTAL
        ldir
        ret
guardar:
        call buscar
        jr z,gua1
        ret nc                  ; existe, pero archivada o de otro tamano: no se toca
        call nombra
        ld hl,GTOTAL
        rst 28h
        dw CREAR
        inc de
        inc de
gua1:    ld hl,gmag
        ld bc,GTOTAL
        ldir
        ret
; z: de = sus datos. nz con acarreo: no existe. nz sin acarreo: no sirve
buscar: call nombra
        rst 28h
        dw BUSCAR
        jr nc,bus1
        or 1
        scf
        ret
bus1:    ld a,b
        or a
        ret nz
        ld a,(de)
        cp GTOTAL
        jr nz,bus2
        inc de
        ld a,(de)
        inc de
        or a
        ret
bus2:    or 1
        ret
nombra: ld hl,CONFIG
nombra2:
        ld de,OP1
        ld bc,9
        ldir
        ret
CONFIG: db 15h,66,114,105,115,97,67,102,103     ; "BrisaCfg"
ENVIADO: db 15h,66,114,105,115,97,68,97,116    ; "BrisaDat"
