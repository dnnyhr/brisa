; Brisa a pantalla completa, en Z80. Es una app: corre desde 4000h y ve sus demas paginas por 8000h (puertos 7 y 0Fh),
; con las interrupciones apagadas. armar.js agrega datos, letras, paletas y estas ordenes:
;   @t ESTILO x y "texto"   escribe        @p ESTILO x y   deja listo estilo y lugar
;   @c x y ancho alto color  rectangulo    @s "texto"      ld hl,texto

lcdCmd  equ 10h
lcdDat  equ 11h

; Encabezado de app. El firmador escribe el tamano
        seccion cabeza
        db 80h,0Fh,0,0,0,0
        db 80h,12h,1,0Fh        ; llave de las apps gratuitas de este modelo
        db 80h,21h,1            ; generacion
        db 80h,31h,1            ; version
        db 80h,48h,66,114,105,115,97,32,32,32   ; "Brisa"
        db 80h,81h
cuantas: db 0               ; paginas: las escribe el armador al acomodarlas
        db 80h,90h              ; sin pantalla de bienvenida
        db 3,22h,9,0            ; fecha
        db 2,0
        db 80h,70h              ; aqui empieza el programa
        align 128
        seccion comun

; Lo del sistema en la TI-84 Plus C SE
OP1     equ 84AEh
FPS     equ 9E05h               ; entre FPS y OPS la RAM esta libre
OPS     equ 9E09h
BUSCAR  equ 42E8h               ; _ChkFindSym
CREAR   equ 4E4Fh               ; _CreateAppVar
SINRAM  equ 44B0h               ; _ErrMemory
ESTADO  equ 54F4h               ; _DrawStatusBar
INICIO  equ 4027h               ; _JForceCmdNoChar
BORRAR  equ 4FABh               ; _DelVarArc
ARCHIVAR equ 4FBDh              ; _Arc_Unarc
BATERIA equ 5509h               ; _GetBatteryLevel
CONERR  equ 59h                 ; APP_PUSH_ERRORH: si el sistema da un error, sigue en HL
SINERR  equ 5Ch                 ; APP_POP_ERRORH
BANDON  equ 9                   ; bandera onInterrupt, desde iy
MONITOR equ 1                   ; con el bit 4, el sistema se esta apagando
GANCHOS equ 36h                 ; con el bit 2, hay un gancho de cambio de app
APPSIG  equ 4C33h               ; _FindAppUp: la app que sigue en orden alfabetico a la que esta en OP1
EJECUTA equ 4C3Ch               ; _ExecuteApp: abre la app cuyo nombre esta en ELEGIDA
GANCHO  equ 5011h               ; _SetAppChangeHook
CONTEXTO equ 4033h              ; _NewContext0
ELEGIDA equ 8511h               ; progToEdit
MENUACT equ 86A9h               ; menuCurrent
SALVA   equ 2                   ; minutos sin teclas para el salvapantallas, en horario de clases, con un Pomodoro o si esta siempre encendida
REPOSO  equ 5                   ; minutos sin teclas para salir; despues el sistema se apaga solo

inicio: jp ^empieza             ; el sistema entra aqui, en la primera pagina
        seccion 0
empieza:
        ld a,(FPS+1)            ; sin sitio en la RAM no se toca nada
        cp RAMI/256
        jr nc,lleno
        ld a,(OPS+1)
        cp RAMF/256+1
        jr nc,haysitio
lleno:  rst 28h
        dw SINRAM
haysitio:
        xor a
        ld (pagp),a
        ld (solo),a
        ld (desp),a
        ld (volver),a
        ld (enpom),a
        call cargar
        call cargaP
        call buscaDatos
        call buscaFoto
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
        call foto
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
        push af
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
        pop af
        ld (salta),a
        ld (sig),a
        ld (rapido),a
        ld (condel),a
        ld hl,(regreso)         ; al volver de un juego no suena el inicio
        ld de,4A55h
        or a
        sbc hl,de
        ld (regreso),hl
        ld a,S_INI
        jr nz,in2
        xor a
in2:    ld (son),a
        jp escritorio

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
        ld (auto),a
re1:    ld hl,(idfon)
        ld de,IDLISTA           ; cambia si esta Brisa trae otros fondos o si llega otra foto
        add hl,de
        ld de,(fid)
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
        ld a,(hayf)
        or a
        jr z,re6
        ld hl,(fnid)
        ld de,(idfon)
        or a
        sbc hl,de
        jr nz,re6
        ld c,NTEMAS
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
        call marcaW
        xor a
        ld (enapp),a
        ld a,1
        ld (viva),a
bucle:  call espera
        or a
        jr nz,b1
        call minuto
        jr bucle
b1:     cp 5
        jp z,fuera
        cp 6
        jp z,entra
        cp 7
        jp z,menu
        jr c,b2
        cp 8
        jp z,menu
        cp 13
        jp z,apaga
        jr nc,bucle
        call deF                ; F2 a F5
        ld (app),a
        jp abrir
b2:     ld e,a                  ; flechas
        ld a,(sel)
        add a,a
        add a,a
        add a,e
        ld e,a
        ld d,0
        ld hl,MOVER-1
        add hl,de
        ld a,(hl)
        cp 254
        jr z,bucle
        jp nc,menu              ; debajo de todo esta la barra
        push af
        ld a,(sel)
        cp 6
        jr c,b3
        ld a,1
        call anillo             ; quita el marco del widget
        ld a,(sig)
        or a
        jr z,b4
        xor a                   ; y vuelve a mostrar la clase de ahora
        ld (sig),a
        call limpiaC
        call datosw
        jr b4
b3:     call rectSel            ; quita el marco: repone ese trozo del fondo
        call fondo
b4:     pop af
        ld (sel),a
        cp 6
        jr nc,b5
        ld a,(anim)
        or a
        call nz,mezcla
b5:     call marcar
        jp bucle
; Por cada lugar: abajo, izquierda, derecha y arriba. 0 a 5 iconos, 6 reloj, 7 clase, 8 pendiente; 254 nada, 255 menu
MOVER:  db 3,254,1,254, 4,0,2,254, 5,1,6,254
        db 255,254,4,0, 255,3,5,1, 255,4,7,2
        db 7,2,254,254, 8,5,254,6, 255,5,254,7
minuto: call limpia             ; cambio el minuto
        call widgets
marcaW: ld a,(sel)              ; el marco, solo si esta en un widget
        cp 6
        ret c
        jp marcar
; ENTER en el escritorio
entra:  ld a,(sel)
        cp 6
        jp z,calendario
        jr c,ent1
        cp 7
        jr z,ent2
        ld a,6
ent1:   ld (app),a
        jp abrir
ent2:   ld hl,sig               ; la clase que va despues
        ld a,(hl)
        xor 1
        ld (hl),a
        call limpiaC
        call datosw
        call marcar
        jp bucle
; App de la tecla 9 a 12 (F2 a F5)
deF:    ld e,a
        ld d,0
        ld hl,RAPIDAS-9
        add hl,de
        ld a,(hl)
        ret
RAPIDAS: db 7,2,4,3
; Marco del widget elegido: A = 0 lo dibuja, 1 lo quita
anillo: ld b,a                  ; van en la pagina de los pasos, despues de los del menu
        ld a,(sel)
        add a,a
        add a,b
        add a,PANILLO-12
        add a,a
        add a,a
        jp animb

; ---------------------------------------------------------------- Menu
menu:   ld a,3                  ; sigue el segundero, pero no las burbujas
        ld (viva),a
        xor a
        ld (mn),a
        ld a,PANILLO*4-8        ; el paso que abre el menu
        call animb
        xor a
me1:    push af
        call opfila
        pop af
        inc a
        cp NFILAM
        jr nz,me1
me2:    call espera
        or a
        jr nz,me3
        call minuto
        jr me2
me3:    cp 5
        jr z,me8
        cp 6
        jr z,me7
        cp 7
        jr nc,me9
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
        ld a,NFILAM
me5:    dec a
        jr me6
me4:    ld a,c
        inc a
        cp NFILAM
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
        cp NFILAM-1
        jp z,fuera
        ld (app),a
        call quita
        ld a,(app)
        cp 6
        jr nc,me10
        push af                 ; el seleccionador pasa a la app elegida
        call desmarca
        pop af
        ld (sel),a
me10:   call marcar
        jp abrir
me8:    xor a
me9:    push af                 ; otra tecla de la barra: cierra el menu y la atiende
        call quita
        call marcar
        ld a,1
        ld (viva),a
        pop af
        cp 9
        jp nc,b1
        jp bucle
desmarca:
        ld a,(sel)
        cp 6
        ld a,1
        jp nc,anillo
        call rectSel
        jp fondo
quita:  ld a,PANILLO*4-4        ; y el que lo cierra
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
        ld a,(it)               ; icono: TILE por TILE
        ld b,a
        ld a,(mn)
        cp b
        ld a,b
        jr nz,op2
        add a,NFILAM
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
        add a,2
        call en
        ld a,(it)
        ld hl,OPCIONES
        call tabla
        jp texto

        seccion comun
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

abrir:  ld a,S_ABRE
        ld (son),a
        xor a
        ld (viva),a
        inc a
        ld (enapp),a
        ld a,(app)
        ld e,a
        add a,a
        add a,e
        ld e,a
        ld d,0
        ld hl,PUERTAS
        add hl,de
        ld a,(hl)               ; pagina y lugar
        inc hl
        call apunta
; Sigue en hl, en la pagina de programa A. La parte comun esta en el mismo lugar en todas, asi que no se nota el cambio
ve:     ld (pagp),a
        ld b,a
        ld a,(base)
        sub b
        ld c,a
        in a,(0Eh)
        rrca                    ; en que mitad de la Flash estamos
        xor c
        rla
        jr c,sm2
        ld a,c
        and 127
        out (6),a
        jp (hl)
sm2:    push hl                 ; queda en la otra mitad: son dos puertos, y a medio cambio no puede faltar el programa.
        xor a                   ; se hace desde la copia que se ve en 8000h
        call pagina
        jp sm3+4000h
sm3:    ld a,c
        rlca
        and 1
        out (0Eh),a
        ld a,c
        and 127
        out (6),a
        ret
PUERTAS: db 0
        dw ^apps
        db 1
        dw ^hoy
        db 2
        dw ^horario
        db 1
        dw ^notas
        db 1
        dw ^tareas
        db 0
        dw ^ajustes
        db 1
        dw ^pendi
        db 1
        dw ^archivos
; Cierra la aplicacion y vuelve al escritorio, que esta en la primera pagina
cerrar: ld hl,^cierra
        jr sm4
fuera:  ld hl,^salir
sm4:    xor a
        jr ve
; Llama a hl, en la tercera pagina de programa, y vuelve a la de quien llama
llama2: ld a,(pagp)
        push af
        ld de,ll1
        push de
        ld a,2
        jr ve
ll1:    pop af
        ld hl,ll2
        jr ve
ll2:    ret
; Cada segundo, si hay un Pomodoro andando
tic:    ld a,(sg)
        ld hl,sgp
        cp (hl)
        ret z
        ld (hl),a
        ld a,(fase)
        or a
        ret z
        ld hl,^pulso
        jr llama2
; Cambio el minuto A: avisa si cambio la clase. Acarreo si toca descansar la pantalla
elMinuto:
        ld (miant),a
        ld hl,quieto
        inc (hl)
        ld hl,^minutoN
        call llama2
        ld a,(desp)
        or a
        ld a,(quieto)
        jr z,em1
        cp SALVA
        ccf
        ret
em1:    cp REPOSO
        ccf
        ret
        seccion 0
; ---------------------------------------------------------------- Apps: los juegos y lo demas que este instalado
; ALIS = nombres de ocho letras, como los da el sistema; napp = cuantos; hd = el elegido; tope = el primero a la vista
apps:   call marco
        xor a
        ld (hd),a
        ld (tope),a
        call buscaA
        call mudo
        call coloresJ
        call detalle
        @t PIE 18 178 "Flechas: elegir     ENTER: abrir"
ap1:    ld a,(tope)
        ld b,8
ap2:    ld hl,napp
        cp (hl)
        jr nc,ap3
        push bc
        push af
        call celda
        pop af
        pop bc
        inc a
        djnz ap2
ap3:    call espera
        cp 5
        jp z,cerrar
        cp 6
        jr z,ap9
        jr nc,ap3
        or a
        jr z,ap3
        ld e,a
        ld d,0
        ld hl,PASOA-1
        add hl,de
        ld b,(hl)
        ld a,(hd)
        ld c,a
        add a,b
        cp 128                  ; antes de la primera
        jr nc,ap3
        ld hl,napp
        cp (hl)
        jr c,ap4
        ld a,b                  ; hacia abajo, si la ultima fila esta incompleta, va a la ultima app
        cp 4
        jr nz,ap3
        ld a,(hl)
        dec a
        and 0FCh
        ld e,a
        ld a,c
        and 0FCh
        cp e
        jr z,ap3
        ld a,(hl)
        dec a
ap4:    ld (hd),a
        ld hl,tope
        and 0FCh
        cp (hl)
        jr c,ap5
        sub 4
        jr c,ap6
        cp (hl)
        jr z,ap6
        jr c,ap6
ap5:    ld (hl),a
        @c 14 36 292 138 #f7fcff
        jr ap1
ap6:    ld a,c                  ; misma vista: solo cambian dos casillas
        call celda
        ld a,(hd)
        call celda
        jr ap3
ap9:    ld a,(hd)
        or a
        jr z,ap8
        call ficA
        jp lanza
ap8:    ld a,S_ABRE
        ld (son),a
        ld a,2
        ld hl,^pomo
        jp ve
PASOA:  db 4,255,1,252          ; abajo, izquierda, derecha, arriba

ficA:   ld l,a                  ; hl = nombre de la app A
        ld h,0
        add hl,hl
        add hl,hl
        add hl,hl
        ld de,ALIS
        add hl,de
        ret

; Pregunta al sistema que apps hay, menos esta
buscaA: call normal
        ld hl,POMO              ; la primera siempre es el Pomodoro, que viene con Brisa
        ld de,ALIS
        ld bc,8
        ldir
        ld a,1
        ld (napp),a
        xor a
        ld (aik),a
        ld hl,OP1
        ld (hl),14h
        ld b,10
bA0:    inc hl
        ld (hl),0
        djnz bA0
bA1:    ld hl,aik               ; por si nunca dijera que ya no hay mas
        inc (hl)
        ld a,(hl)
        cp 100
        ret nc
        rst 28h
        dw APPSIG
        di
        ret c
        ld hl,OP1+1
        ld de,YO
        call igual8
        jr z,bA1
        ld a,(napp)
        cp NAPPS
        ret nc
        call ficA
        ex de,hl
        ld hl,OP1+1
        ld bc,8
        ldir
        ld hl,napp
        inc (hl)
        jr bA1
igual8: ld b,8                  ; z si son iguales las ocho letras de hl y de
ig1:    ld a,(de)
        cp (hl)
        ret nz
        inc hl
        inc de
        djnz ig1
        ret

; Dibuja la app A en su casilla
celda:  ld (it),a
        ld hl,tope
        sub (hl)
        ld b,a
        and 3
        inc a
        ld hl,17-72
        ld de,72
cz1:    add hl,de
        dec a
        jr nz,cz1
        ld (axx),hl
        ld (rx),hl
        ld a,b
        cp 4
        ld a,38
        jr c,cz2
        ld a,106
cz2:    ld (ayy),a
        ld (ry),a
        ld hl,70
        ld (rw),hl
        ld a,66
        ld (rh),a
        ld a,(it)
        ld hl,hd
        cp (hl)
        ld a,0
        ld de,C_BODY
        ld hl,E_TXT
        jr nz,cz3
        ld de,C_LITB
        call caja
        call redondea
        ld hl,rx
        inc (hl)                ; las casillas empiezan en 17, 89, 161 y 233: no pasa de 255
        ld hl,ry
        inc (hl)
        ld hl,68
        ld (rw),hl
        ld a,64
        ld (rh),a
        ld a,NJUEGOS
        ld de,C_LIT
        ld hl,E_MES
cz3:    ld (aik),a
        push hl
        call caja
        pop hl
        call estilo
        ld a,(it)
        or a
        @s "Pomodoro"
        ld b,0
        jr z,cz4
        call ficA
        ld de,PACMAN
        call igual8
        @s "PacMan"
        ld b,0
        jr z,cz4
        ld a,(it)
        call ficA
        ld de,SOLITA
        call igual8
        @s "Solitario"
        ld b,1
        jr z,cz4
        ld a,(it)
        call ficA
        call traduce
        ld hl,buf
        ld b,2
cz4:    push bc
        push hl
        ld hl,(axx)
        ld de,35
        add hl,de
        ex de,hl
        pop hl
        ld a,(ayy)
        add a,49
        call centro
        pop bc
        ld a,(aik)
        add a,b
        inc a
        ld b,a
        ld hl,512-(AW*AH)
        ld de,AW*AH
cz5:    add hl,de
        djnz cz5
        push hl
        ld hl,(axx)
        ld de,10
        add hl,de
        ld (rx),hl
        ld hl,AW
        ld (rw),hl
        ld a,(ayy)
        add a,3
        ld (ry),a
        ld a,AH
        ld (rh),a
        pop hl
        ld a,(it)
        or a
        jp nz,pintaJ
        push hl                 ; el del Pomodoro lleva sus propios colores
        call coloresP
        pop hl
        ld a,(aik)
        or a
        ld hl,512
        jr z,cz6
        ld hl,512+(AW*AH)
cz6:    call pintaJ
        jp coloresJ
POMO:   db 80,111,109,111,100,111,114,111
PACMAN: db 80,97,99,77,97,110,32,32
SOLITA: db 83,111,108,105,116,97,105,114
; buf = el nombre hl, de las letras del sistema a las de Brisa, sin espacios al final y sin pasarse de la casilla
traduce:
        ld de,buf
        ld c,8
tr1:    ld a,(hl)
        inc hl
        push hl
        call deTI
        pop hl
        ld (de),a
        inc de
        dec c
        jr nz,tr1
        ld b,7
tr2:    ld a,255
        ld (de),a
        dec de
        ld a,(de)
        or a
        jr nz,tr3
        djnz tr2
        ret
tr3:    push de
        ld hl,buf
        xor a
        call mide
        pop de
        ld a,c
        cp 68
        ret c
        ld a,255
        ld (de),a
        dec de
        jr tr3
deTI:   cp 127
        jr nc,dt1
        sub 32
        ret nc
dt4:    ld a,CERO+15            ; un signo de interrogacion
        ret
dt1:    ld b,a
        ld hl,ACENTOS
dt2:    ld a,(hl)
        inc hl
        or a
        jr z,dt4
        cp b
        ld a,(hl)
        ret z
        inc hl
        jr dt2
; La letra en el sistema y en Brisa: a e i o u u n con su acento, minusculas y mayusculas
ACENTOS: db 8Eh,95, 96h,96, 9Eh,97, 0A6h,98, 0AEh,99, 0B1h,100, 0B5h,101
        db 8Ah,102, 92h,103, 9Ah,104, 0A2h,105, 0AAh,106, 0ADh,107, 0B4h,108, 0
        seccion comun
ab1:    call espera
        cp 5
        jp z,cerrar
        cp 6
        jp z,cerrar
        jr ab1

        seccion 1
; ---------------------------------------------------------------- Hoy
hoy:    call marco
        jr ho0
ho1:    call cuerpo
ho0:    ld hl,11
        ld (rx),hl
        ld hl,298
        ld (rw),hl
        ld a,34
        ld (ry),a
        ld a,40
        ld (rh),a
        ld hl,B_SAL
        call grad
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
        @p SAL 18 36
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
        @p FEC 18 53
        call vuelca
        @c 48 114 254 1 #e0ecf4
        @c 48 152 254 1 #e0ecf4
        call coloresJ           ; los iconos de sus tres partes
        ld hl,17
        ld (rx),hl
        ld hl,HI
        ld (rw),hl
        ld a,l
        ld (rh),a
        ld a,83
        ld hl,AW*AH*NJUEGOS*2+512
hoI:    ld (ry),a
        push af
        push hl
        call pintaJ
        pop hl
        ld de,HI*HI
        add hl,de
        pop af
        add a,38
        cp 83+114
        jr c,hoI
        call proxima            ; clase
        ld a,(pj)
        cp 0FFh
        jr nz,ho3
        @t AZU 48 79 "Clases"
        @t TXT 48 96 "No tienes clases guardadas"
        jr ho4
ho3:    call nuevo
        call cuando
        @s ", "
        call pon
        ld a,8
        call campo
        call pon
        @p AZU 48 79
        call vuelca
        @p NEG 48 96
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
        @t AZU 48 117 "Tareas"
        @t TXT 48 134 "Todo listo"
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
        @p AZU 48 117
        call vuelca
        @p NEG 48 134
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
        @t AZU 48 155 "Pendientes"
        @t TXT 48 172 "Ninguno por ahora"
        jr ho9
ho8:    call nuevo
        call tipoP
        @s " "
        call pon
        call faltan
        @p AZU 48 155
        call vuelca
        @p NEG 48 172
        ld a,4
        call campoP
        call texto
        call aparte
        ld a,6
        call campoP
        call texto
ho9:    call espera
        or a
        jp z,ho1                ; otro minuto: se pone al dia
        cp 5
        jp z,cerrar
        cp 6
        jp z,cerrar
        jr ho9

        seccion comun
enfila: ld a,(fy)
        inc a
        jp en

        seccion 1
; ---------------------------------------------------------------- Tareas
tareas: call marco
        ld hl,(ptar)
        ld a,(hl)
        ld (ln),a
        or a
        jr nz,ta1
        @t NEG 18 40 "No tienes tareas"
        @t TXT 18 60 "Agrégalas en el editor de la computadora."
        jp ab1
ta1:    call detalle
        @t PIE 18 178 "ENTER: marcar o desmarcar"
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
        ld hl,E_CAB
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
        ld de,C_GRIS
        call caja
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

        seccion 0
; ---------------------------------------------------------------- Calendario: se abre con el reloj del escritorio
calendario:
        xor a
        ld (viva),a
        inc a
        ld (enapp),a
        call fecha
        ld a,(dm)
        dec a
        ld e,a
        ld d,0
        ld hl,(dia)
        or a
        sbc hl,de
cd0:    ld (cald),hl            ; dia primero del mes que se ve
        call mes
cd1:    call espera
        cp 5
        jr z,cd4
        cp 6
        jr z,cd4
        cp 2
        jr z,cd3
        cp 3
        jr nz,cd1
        ld a,(an)               ; mes que sigue; llega hasta 2099
        ld b,a
        ld a,(cmes)
        cp 11
        jr nz,cd2
        ld a,b
        cp 104
        jr nc,cd1
cd2:    ld hl,(cdi)
        jr cd0
cd3:    ld hl,(cald)            ; mes anterior
        ld a,h
        or l
        jr z,cd1
        dec hl
        push hl
        call fechaDe
        pop hl
        ld a,(dm)
        dec a
        ld e,a
        ld d,0
        or a
        sbc hl,de
        jr cd0
cd4:    ld hl,PX                ; cierra: repone lo que habia debajo
        ld (rx),hl
        ld a,PY
        ld (ry),a
        ld hl,PWI
        ld (rw),hl
        ld a,PHI
        ld (rh),a
        call fondo
        call minuto
        xor a
        ld (enapp),a
        inc a
        ld (viva),a
        ld a,(salta)
        or a
        jp z,bucle
        ld b,a
        xor a
        ld (salta),a
        ld a,b
        jp b1
PX      equ 62
PY      equ 12
PWI     equ 196
PHI     equ 168
PANEL:  db 2
        dw PX
        db PY,PHI
        dw PWI,C_AZUL
        dw PX+2
        db PY+2,PHI-4
        dw PWI-4,C_BODY
; Dibuja el mes que empieza en cald. Deja en cdi el primer dia del siguiente
mes:    ld hl,PANEL
        call cajas
        ld hl,PX+2
        ld (rx),hl
        ld hl,PWI-4
        ld (rw),hl
        ld a,PY+2
        ld (ry),a
        ld a,22
        ld (rh),a
        ld hl,B_CAB
        call grad
        @t CABG 74 16 "<"
        @t CABG 238 16 ">"
        ld hl,(cald)
        ld (cdi),hl
        call fechaDe
        ld a,(ms)
        ld (cmes),a
        ld hl,E_CABA
        call estilo
        call nuevo
        ld a,(ms)
        ld hl,MESLARGO
        call tabla
        call pon
        @s " "
        call pon
        call ponA
        ld hl,buf
        ld de,160
        ld a,16
        call centro
        ld hl,E_GRI
        call estilo
        xor a
cm1:    ld (ccol),a
        ld hl,INICIAL
        call tabla
        ld a,(ccol)
        call columna
        ld a,42
        call centro
        ld a,(ccol)
        inc a
        cp 7
        jr nz,cm1
        ld hl,(cald)            ; en que dia de la semana cae el primero
        call semana
        ld (ccol),a
        ld a,62
        ld (fy),a
cm2:    ld hl,(cdi)
        call fechaDe
        ld a,(ms)
        ld hl,cmes
        cp (hl)
        ret nz
        ld hl,E_TXT
        ld a,(ccol)
        cp 5
        jr c,cm3
        ld hl,E_GRI
cm3:    push hl
        ld hl,(cdi)
        ld de,(dia)
        or a
        sbc hl,de
        pop hl
        jr nz,cm4
        ld a,(ccol)             ; hoy
        call columna
        ld hl,0FFF4h
        add hl,de
        ld (rx),hl
        ld hl,24
        ld (rw),hl
        ld a,(fy)
        dec a
        ld (ry),a
        ld a,18
        ld (rh),a
        ld hl,B_TABS
        call grad
        call redondea
        ld hl,E_TABS
cm4:    call estilo
        call nuevo
        ld a,(dm)
        call num
        ld a,(ccol)
        call columna
        ld hl,buf
        ld a,(fy)
        call centro
        call hayPen             ; raya naranja si hay algo pendiente ese dia
        jr nz,cm5
        ld a,(ccol)
        call columna
        ld hl,0FFF9h
        add hl,de
        ld (rx),hl
        ld hl,14
        ld (rw),hl
        ld a,(fy)
        add a,15
        ld (ry),a
        ld a,2
        ld (rh),a
        ld de,C_HOY
        call caja
cm5:    ld hl,(cdi)
        inc hl
        ld (cdi),hl
        ld a,(ccol)
        inc a
        cp 7
        jr c,cm6
        ld a,(fy)
        add a,18
        ld (fy),a
        xor a
cm6:    ld (ccol),a
        jp cm2
columna:                        ; de = centro de la columna A
        ld e,82
        ld d,0
        or a
        ret z
        ld b,a
        ld a,e
co2:    add a,26
        djnz co2
        ld e,a
        ret
        seccion comun
semana: inc hl                  ; A = dia de la semana (0 = lunes) del dia HL
        inc hl
        ld b,h
        ld c,l
        ld de,0
        ld a,7
        jp divide
        seccion 0
hayPen: ld hl,(pexa)            ; z si hay un pendiente el dia cdi
        ld b,(hl)
        inc hl
        inc b
        jr hp2
hp1:    push hl
        call apunta
        ld de,(cdi)
        or a
        sbc hl,de
        pop hl
        ret z
        ld de,8
        add hl,de
hp2:    djnz hp1
        or 1
        ret
        seccion comun
ponA:   ld a,(an)               ; agrega el ano
        cp 4
        jr c,pn1
        sub 4
        @s "20"
        jr pn2
pn1:    add a,96
        @s "19"
pn2:    call pon
        jp num2
        seccion 1
; ---------------------------------------------------------------- Pendientes: expos, pruebas, trabajos, eventos
pendi:  call marco
        ld hl,(pexa)
        ld a,(hl)
        ld (ln),a
        or a
        jr nz,pd1
        @t NEG 18 40 "No tienes pendientes"
        @t TXT 18 60 "Agrégalos en el editor de la computadora."
        jp ab1
pd1:    xor a
        ld (hd),a
        ld (tope),a
        call examen             ; empieza en el primero que no ha pasado
        ld a,(eh)
        or a
        jr z,pd3
        ld hl,(ep)
        ld de,(pexa)
        or a
        sbc hl,de
        srl h
        rr l
        srl h
        rr l
        srl h
        rr l
        ld a,l
        ld (hd),a
        sub 6
        jr c,pd3
        ld (tope),a
pd3:    ld hl,filaP
        ld (lfn),hl
        ld hl,encP
        ld (lch),hl
        call lista
pd4:    cp 5
        jp z,cerrar
        call li2
        jr pd4
fichaP: ld l,a                  ; ep, ed = los del pendiente A
        ld h,0
        add hl,hl
        add hl,hl
        add hl,hl
        inc hl
        ld de,(pexa)
        add hl,de
        ld (ep),hl
        call apunta
        push hl
        ld de,(dia)
        or a
        sbc hl,de
        ld (ed),hl
        pop hl
        ret
filaP:  ld a,(it)
        call fichaP
        ld de,18
        call enfila
        ld hl,92
        ld (lim),hl
        ld a,2
        call campoP
        call texto
        ld de,96
        call enfila
        ld hl,246
        ld (lim),hl
        ld a,4
        call campoP
        call texto
        call nuevo
        call plazo
        ld hl,buf
        ld de,302
        ld a,(fy)
        inc a
        jp derecha
plazo:  ld hl,(ed)
        bit 7,h
        @s "ya pasó"
        jp nz,pon
        ld hl,(ed)
        ld a,h
        or a
        jr nz,pz1
        ld a,l
        or a
        @s "hoy"
        jp z,pon
        cp 1
        @s "mañana"
        jp z,pon
pz1:    ld hl,(ed)
        ld de,1000
        or a
        sbc hl,de
        jr nc,pz2
        add hl,de
        call num3
        @s " d"
        jp pon
pz2:    @s "+999 d"
        jp pon
encP:   ld a,(hd)               ; arriba, la fecha del elegido; abajo, su descripcion completa
        call fichaP
        push hl
        call fechaDe
        pop hl
        call semana
        call nuevo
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
        @s " de "
        call pon
        call ponA
        @p CAB 18 36
        call vuelca
        call detalle
        @p PIE 18 178
        ld a,4
        call campoP
        jp texto
; ---------------------------------------------------------------- Notas y Archivos
; Cada nota es una AppVar, de BrisaNA a BrisaNT: marca BN, formato, letras (FEh = otro renglon) y FFh.
; NTAB = pagina y direccion de cada una, NLIS = las casillas ocupadas, nn = cuantas. nmod: 0 Notas, 1 Archivos
notas:  xor a
        jr ar0
archivos:
        ld a,1
ar0:    ld (nmod),a
        call marco
        xor a
        ld (hd),a
        ld (tope),a
        call buscaN
        call mudo
ar1:    xor a
        ld (condel),a
        ld a,(salta)
        or a
        jp nz,cerrar
        ld a,(nmod)             ; Notas tiene una fila mas: la de escribir una nueva
        xor 1
        ld hl,nn
        add a,(hl)
        ld (ln),a
        jr nz,ar2
        call encab0
        @t TXT 18 60 "Esta carpeta está vacía."
        @t TXT 18 78 "Lo que escribas en Notas se guarda aquí."
        jp ab1
ar2:    call ajustaL
        call detalle
        @t PIE 18 178 "ENTER: abrir     DEL: borrar"
        call listaN
ar6:    cp 5
        jp z,ar9
        ld b,a                  ; que se eligio
        ld a,(hd)
        ld (it),a
        push bc
        call deFila
        pop bc
        jr c,ar7
        ld (ncas),a
        ld a,b
        cp 14
        jp z,ar8
        xor a
        ld (condel),a
        call cargaN
        jr arE
ar7:    ld a,b
        cp 14
        jr nz,arN
        call li2
        jr ar6
arN:    xor a                   ; una nota nueva, en la primera casilla libre
        ld (condel),a
        ld a,(nn)
        cp NOTASM
        jr c,arL
        call cuerpo
        @t NEG 18 40 "Ya tienes 20 notas"
        @t TXT 18 60 "Borra alguna con DEL para escribir otra."
        call esperaE
        call cuerpo
        jp ar1
arL:    ld c,0
        ld hl,NTAB+2
arM:    ld a,(hl)
        or a
        jr z,arO
        inc hl
        inc hl
        inc hl
        inc c
        jr arM
arO:    ld a,c
        ld (ncas),a
        ld hl,NOTA
        ld (hl),255
        ld (nfin),hl
arE:    call escribe
        call guardaS
arF:    call usaTema
        ld a,(salta)
        or a
        jp nz,cerrar
        ld a,1
        ld (rapido),a
        ld (tec),a
        call marco
        call barra
        call buscaN
        call mudo
        jp ar1
ar8:    xor a                   ; borrar: primero pregunta
        ld (condel),a
        call cuerpo
        @t NEG 18 40 "¿Borrar esta nota?"
        @p TXT 18 60
        ld a,(ncas)
        call titulo
        call vuelca
        call detalle
        @t PIE 18 178 "ENTER: borrar     CLEAR: conservar"
        call esperaE
        cp 6
        jr nz,arG
        call normal
        call borraV
        call trasSis
        ld a,S_BORRA
        ld (son),a
        jp arF
arG:    call cuerpo
        jp ar1
ar9:    xor a
        ld (condel),a
        jp cerrar
esperaE:
        call espera             ; solo ENTER o CLEAR
        cp 5
        ret z
        cp 6
        jr nz,esperaE
        ret
listaN: ld hl,filaN
        ld (lfn),hl
        ld hl,encN
        ld (lch),hl
        ld a,1
        ld (condel),a
        jp lista
ajustaL:                        ; el elegido y el primero a la vista, por si hay menos que antes
        ld b,a
        ld a,(hd)
        cp b
        jr c,aL1
        ld a,b
        dec a
        ld (hd),a
aL1:    ld a,b
        sub 7
        jr nc,aL2
        xor a
aL2:    ld hl,tope
        cp (hl)
        ret nc
        ld (hl),a
        ret
encab0: call cinta
encN:   @p CAB 18 36
        ld a,(nmod)
        or a
        @s "Calculadora  >  Notas"
        jp nz,texto
        call nuevo
        ld a,(nn)
        or a
        @s "Todavía no hay notas"
        jp z,texto
        call num
        ld a,(nn)
        cp 1
        @s " nota"
        jr z,ecN1
        @s " notas"
ecN1:   call pon
        jp vuelca
; Casilla de la fila it. Acarreo: es la fila de escribir una nueva
deFila: ld a,(nmod)
        or a
        ld a,(it)
        jr nz,dF1
        sub 1
        ret c
dF1:    ld hl,NLIS
        add a,l
        ld l,a
        ld a,(hl)
        or a
        ret
filaN:  ld de,18
        call enfila
        call deFila
        jr nc,fN1
        @s "+  Escribir una nota"
        jp texto
fN1:    push af
        call nuevo
        ld a,CUADRO+4           ; hoja
        call car
        call vuelca
        ld de,34
        call enfila
        ld a,(nmod)
        or a
        jr z,fN4
        ld hl,240
        ld (lim),hl
fN4:    pop af
        push af
        call titulo
        call vuelca
        pop af
        ld b,a
        ld a,(nmod)             ; en Archivos, tambien cuanto ocupa
        or a
        ret z
        ld a,b
        call abreN
        ld bc,0
        jr nz,fN3
fN2:    call lee
        cp 255
        jr z,fN3
        inc bc
        jr fN2
fN3:    push bc
        call nuevo
        pop hl
        call num3
        @s " B"
        call pon
        ld hl,buf
        ld de,302
        ld a,(fy)
        inc a
        jp derecha
casi:   ld l,a                  ; hl = ficha de la casilla A
        ld h,0
        push de
        ld d,h
        ld e,l
        add hl,hl
        add hl,de
        ld de,NTAB
        add hl,de
        pop de
        ret
abreN:  call casi               ; z: hl = letras de la nota de la casilla A, para leer con lee
        ld a,(hl)
        inc hl
        push af
        call apunta
        pop af
        call situa
        ld a,4Eh
        call marca
        ret nz
        call lee
        xor a
        ret
titulo: call abreN              ; buf = primer renglon de la nota de la casilla A
        ld de,buf
        jr nz,tt2
        ld b,46
tt1:    call lee
        cp 254
        jr nc,tt2
        ld (de),a
        inc de
        djnz tt1
tt2:    ld a,255
        ld (de),a
        ld a,(buf)
        inc a
        ret nz
        @s "Sin título"
        ld de,buf
tt3:    ld a,(hl)
        ld (de),a
        inc hl
        inc de
        inc a
        jr nz,tt3
        ret
cargaN: ld a,(ncas)             ; la nota pasa a NOTA para escribir en ella
        call abreN
        ld de,NOTA
        jr nz,cN2
        ld bc,NMAX
cN1:    call lee
        cp 255
        jr z,cN2
        ld (de),a
        inc de
        dec bc
        ld a,b
        or c
        jr nz,cN1
cN2:    ld a,255
        ld (de),a
        ld (nfin),de
        ret
; Busca las notas: NTAB, NLIS, nn. No cambia ncas
buscaN: call normal
        ld a,(ncas)
        push af
        ld hl,NLIS
        ld (nlp),hl
        xor a
        ld (nn),a
bN1:    ld (ncas),a
        call nombraN
        rst 28h
        dw BUSCAR
        di
        jr nc,bN2
        ld bc,0
        ld de,0
bN2:    ld a,(ncas)
        call casi
        ld (hl),b
        inc hl
        ld (hl),e
        inc hl
        ld (hl),d
        ld a,d
        or a
        jr z,bN3
        ld hl,(nlp)
        ld a,(ncas)
        ld (hl),a
        inc hl
        ld (nlp),hl
        ld hl,nn
        inc (hl)
bN3:    ld a,(ncas)
        inc a
        cp NOTASM
        jr nz,bN1
        pop af
        ld (ncas),a
        ret
nombraN:
        ld hl,LANOTA
        call nombra2
        ld a,(ncas)
        add a,65
        ld (OP1+7),a
        xor a
        ld (OP1+8),a
        ret
LANOTA: db 15h,66,114,105,115,97,78,65,0        ; "BrisaNA"
; Guarda lo escrito, si cambio. Una nota vacia se borra. Si no cabe, deja borrar otra ahi mismo
guardaS:
        ld a,(ncam)
        or a
        ret z
gS1:    ld hl,(nfin)
        ld de,NOTA
        or a
        sbc hl,de
        jr nz,gS2
        call normal
        call borraV
        jp trasSis
gS2:    call guardaN
        ret nc
        xor a
        ld (salta),a
        inc a
        ld (tec),a
        call cuerpo
        @t NEG 18 40 "No hay espacio para guardar la nota"
        @t TXT 18 62 "ENTER: borrar otra nota"
        @t TXT 18 80 "CLEAR: seguir escribiendo"
        call esperaE
        cp 5
        jr nz,gS3
        call escribe
        jr gS1
gS3:    ld a,(nmod)
        push af
        ld a,(ncas)
        push af
        ld a,1
        ld (nmod),a
        call cuerpo
        call buscaN
        call mudo
        xor a
        ld (hd),a
        ld (tope),a
        ld a,(nn)
        ld (ln),a
        or a
        jr z,gS5
        call detalle
        @t PIE 18 178 "ENTER: borrar     CLEAR: volver"
        call listaN
        push af
        xor a
        ld (condel),a
        pop af
        cp 5
        jr z,gS5
        ld a,(hd)
        ld (it),a
        call deFila
        ld (ncas),a
        call normal
        call borraV
        call trasSis
gS5:    pop af
        ld (ncas),a
        pop af
        ld (nmod),a
        jp gS1
; Escribe la AppVar y la archiva, para que no se pierda si la RAM se borra. Acarreo: no hay sitio
guardaN:
        call normal
        ld hl,(nfin)
        ld de,NOTA-4
        or a
        sbc hl,de
        ld (nlen),hl
        ld de,(FPS)             ; lo que ya ocupa el sistema, la nota y un margen no deben llegar a los datos de Brisa
        add hl,de
        ld de,64
        add hl,de
        ex de,hl
        ld hl,(ddes)
        or a
        sbc hl,de
        ret c
        call borraV
        call nombraN
        ld hl,(nlen)
        rst 28h
        dw CREAR
        di
        inc de
        inc de
        ld a,42h
        ld (de),a
        inc de
        ld a,4Eh
        ld (de),a
        inc de
        ld a,1
        ld (de),a
        inc de
        ld hl,(nlen)
        dec hl
        dec hl
        dec hl
        ld b,h
        ld c,l
        ld hl,NOTA
        ldir
        call nombraN
        call archiva
        call trasSis
        or a
        ret
borraV: call nombraN
        rst 28h
        dw BUSCAR
        di
        ret c
        rst 28h
        dw BORRAR
        di
        ret
; Despues de usar la Flash: velocidad, pantalla, y donde quedo la foto, que pudo moverse
trasSis:
        call normal
        call buscaFoto
        di
        call mudo
        ld a,1
        out (20h),a
        ld a,3
        ld hl,1038h
        call lcdReg
        jp foto
; ---------------------------------------------------------------- Escribir una nota
; NOTA = letras, nfin = donde terminan, ncur = cursor, ntop = donde empieza lo que se ve.
; RENG = donde empieza cada uno de los ocho renglones a la vista y el que sigue; 0 si no hay
escribe:
        call cuerpo
        xor a
        ld (ncam),a
        ld (nmay),a
        ld hl,(nfin)
        ld (ncur),hl
        ld hl,NOTA
        ld (ntop),hl
        call leeT               ; la tecla con que se entro no escribe
        ld (tecn),a
        call pieN
        call acomoda
        call pintaT
nk0:    call cursor
nk1:    call teclaN
        cp 14                   ; CLEAR: guarda y sale
        jr z,nkX
        cp 56                   ; ON
        jr z,nkO
        cp 4
        jp c,nkF
        cp 8
        jr z,nkE
        cp 47
        jr z,nkM
        cp 53
        jp z,nkS
        cp 55
        jp z,nkB
        cp 48
        jr c,nkL
        cp 53
        jr nc,nk1
        ld b,a                  ; F1 a F5: guarda y sigue con esa
        ld a,60
        sub b
        jr nkP
nkO:    ld a,13
nkP:    ld (salta),a
nkX:    ld a,1
        ld (tec),a
        ret
nkM:    ld hl,nmay              ; ALPHA: abc, ABC, 123
        inc (hl)
        ld a,(hl)
        cp 3
        jr c,nkM1
        ld (hl),0
nkM1:   call pieN
        jr nk1
nkE:    ld a,254
        jr mete
nkL:    ld c,a                  ; letra de la tecla
        ld a,MENUP
        call pagina
        ld b,0
        ld hl,LETRERO
        ld a,(nmay)
        inc a
        ld de,48
        jr nkL2
nkL1:   add hl,de
nkL2:   dec a
        jr nz,nkL1
        add hl,bc
        ld a,(hl)
        cp 255
        jr z,nk1
mete:   ld b,a
        ld hl,(nfin)
        ld de,NOTA+NMAX
        or a
        sbc hl,de
        jr nz,mt1
        call detalle
        @t PIE 18 178 "La nota está llena"
        jp nk1
mt1:    push bc
        call quitaC
        call antesN
        ld hl,(nfin)            ; abre un hueco
        ld de,(ncur)
        or a
        sbc hl,de
        inc hl
        ld b,h
        ld c,l
        ld hl,(nfin)
        ld d,h
        ld e,l
        inc de
        ld (nfin),de
        lddr
        pop bc
        ld hl,(ncur)
        ld (np),hl
        ld (hl),b
        inc hl
        ld (ncur),hl
        ld hl,1
mt2:    ld (ndel),hl
        call trasN
        jp nk0
nkB:    call alInicio           ; DEL: borra la de atras
        jp z,nk1
        call quitaC
        call antesN
        ld hl,(nfin)
        ld de,(ncur)
        or a
        sbc hl,de
        inc hl
        ld b,h
        ld c,l
        ld hl,(ncur)
        ld d,h
        ld e,l
        dec de
        ld (ncur),de
        ld (np),de
        ldir
        ld hl,(nfin)
        dec hl
        ld (nfin),hl
        ld hl,0FFFFh
        jr mt2
nkS:    call alInicio           ; 2ND: cambia la de atras por su variante
        jp z,nk1
        ld hl,(ncur)
        dec hl
        ld a,(hl)
        cp 254
        jp nc,nk1
        ld e,a
        ld a,MENUP
        call pagina
        ld a,e
        ld hl,VARIANTE
        ld d,0
        add hl,de
        cp (hl)
        jp z,nk1
        ld a,(hl)
        push af
        call quitaC
        call antesN
        pop af
        ld hl,(ncur)
        dec hl
        ld (hl),a
        ld (np),hl
        ld hl,0
        jr mt2
alInicio:
        ld hl,(ncur)
        ld de,NOTA
        or a
        sbc hl,de
        ret
nkF:    push af                 ; flechas: 0 abajo, 1 izquierda, 2 derecha, 3 arriba
        call quitaC
        call antesN
        pop af
        dec a
        jr z,nkI
        dec a
        jr z,nkD
        dec a
        jr z,nkA
        ld a,(nren)
        inc a
        call inicioR
        ld a,h
        or l
        jr z,nkZ
        jr nkV
nkA:    ld a,(nren)
        or a
        jr z,nkA1
        dec a
        call inicioR
        jr nkV
nkA1:   ld hl,(ntop)
        ld de,NOTA
        or a
        sbc hl,de
        jr z,nkZ
        ld hl,(ntop)
        dec hl
nkV:    ld (ncur),hl
        call acomoda
        call porX
        jr nkY
nkI:    call alInicio
        jr z,nkZ
        ld hl,(ncur)
        dec hl
        jr nkW
nkD:    ld hl,(ncur)
        ld a,(hl)
        cp 255
        jr z,nkZ
        inc hl
nkW:    ld (ncur),hl
        call acomoda
nkY:    call mismoT
        call nz,pintaT
nkZ:    jp nk0
; Pie: como estan las letras
pieN:   call detalle
        @p PIEA 18 178
        ld a,(nmay)
        ld hl,MODOS
        call tabla
        call texto
        @t PIE 56 178 "ALPHA: cambiar     2ND: acentos"
        ret
antesN: ld hl,RENG              ; anota como estaban los renglones
        ld de,RENA
        ld bc,18
        ldir
        ld hl,(ntop)
        ld (notop),hl
        ret
mismoT: ld hl,(ntop)            ; z si no se desplazo
        ld de,(notop)
        or a
        sbc hl,de
        ret
; Despues de cambiar algo: vuelve a dibujar solo los renglones que quedaron distintos.
; np = primera letra que cambio, ndel = cuanto se corrieron las de despues
trasN:  ld a,1
        ld (ncam),a
        call acomoda
        call mismoT
        jp nz,pintaT
        ld hl,0FFFFh
        ld (nha),hl
        xor a
tN1:    ld (nrl),a
        add a,a
        ld c,a
        ld b,0
        ld hl,RENA
        add hl,bc
        ld de,ra
        push bc
        ld bc,4
        ldir
        pop bc
        ld hl,RENG
        add hl,bc
        ld de,rs
        ld bc,4
        ldir
        ld hl,(rs)
        ld de,(ra)
        or a
        sbc hl,de
        jr nz,tN5
        ld a,d
        or e
        jr z,tN8                ; ni habia ni hay renglon
        ld hl,(re)
        ld a,h
        or l
        jr z,tN3
        ld de,(rb)
        or a
        sbc hl,de
        jr nz,tN3
        ld hl,(np)
        or a
        sbc hl,de
        jr nc,tN8               ; termina antes del cambio
tN3:    ld hl,(np)
        ld de,(rs)
        or a
        sbc hl,de
        jr c,tN5
        ld hl,(np)              ; empieza igual: desde donde cambio, o desde donde terminaba si subio una palabra
        ld de,(rb)
        ld a,d
        or e
        jr z,tN9
        call comp
        jr c,tN9
        ex de,hl
tN9:    dec hl
        jr tN6
tN5:    ld hl,(ra)              ; solo se corrio?
        call corre
        ld de,(rs)
        or a
        sbc hl,de
        jr nz,tN7
        ld hl,(rb)
        call corre
        ld de,(re)
        or a
        sbc hl,de
        jr z,tN8
tN7:    ld hl,0
tN6:    ld (nde),hl
        ld a,(nrl)
        call pintaR
tN8:    ld a,(nrl)
        inc a
        cp 8
        jp nz,tN1
        ret
corre:  ld a,h
        or l
        ret z
        ld de,(ndel)
        add hl,de
        ret
pintaT: ld hl,0                 ; los ocho renglones
        ld (nde),hl
        dec hl
        ld (nha),hl
        xor a
pT1:    push af
        call pintaR
        pop af
        inc a
        cp 8
        jr nz,pT1
        ret
quitaC: ld hl,(ncur)            ; quita el cursor: repinta la letra de cada lado
        dec hl
        ld (nde),hl
        inc hl
        inc hl
        ld (nha),hl
        ld a,(nren)
; Renglon A: dibuja las letras desde nde hasta antes de nha; al llegar al final limpia lo que sobra
pintaR: push af
        call filaY
        ld (fy),a
        pop af
        call inicioR
        ld a,h
        or l
        jr nz,pR1
        ld de,16
        jr pR6
pR1:    push hl
        ld hl,E_TXT
        call estilo
        ld de,18
        ld a,(fy)
        call en
        ld hl,305
        ld (lim),hl
        pop hl
        push hl                 ; la orilla, si el cursor pudo estar ahi
        ld de,(nde)
        or a
        sbc hl,de
        jr c,pR2
        ld hl,16
        ld (rx),hl
        ld hl,2
        call relleno
pR2:    pop hl
pR3:    ld a,(hl)
        cp 254
        jr nc,pR5
        ld de,(nfi)
        call comp
        jr z,pR5
        ld de,(nha)
        call comp
        ret nc
        ld de,(nde)
        call comp
        push hl
        jr nc,pR4
        call ancho              ; esta igual: solo la salta
        ld e,a
        ld d,0
        ld hl,(tx)
        add hl,de
        ld (tx),hl
        pop hl
        inc hl
        jr pR3
pR4:    call letra
        pop hl
        inc hl
        jr pR3
pR5:    ld de,(tx)
pR6:    ld (rx),de
        ld hl,306
        or a
        sbc hl,de
relleno:                        ; hl de ancho, desde rx, en el renglon fy
        ld (rw),hl
        ld a,(fy)
        ld (ry),a
        ld a,16
        ld (rh),a
        ld de,C_BODY
        jp caja
comp:   push hl                 ; compara hl con de. No toca A
        or a
        sbc hl,de
        pop hl
        ret
filaY:  ld b,a                  ; A = altura del renglon A
        add a,a
        add a,a
        add a,a
        add a,a
        add a,b
        add a,36
        ret
inicioR:                        ; hl = donde empieza el renglon A, nfi = donde empieza el que sigue
        add a,a
        ld e,a
        ld d,0
        ld hl,RENG
        add hl,de
        ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        push de
        ld e,(hl)
        inc hl
        ld d,(hl)
        ld (nfi),de
        pop hl
        ret
ancho:  push hl                 ; A = ancho de la letra A
        ld hl,ANCHOS
        add a,l
        ld l,a
        jr nc,aN1
        inc h
aN1:    ld a,(hl)
        pop hl
        ret
; hl = donde empieza el renglon que sigue al que empieza en hl. Acarreo: la nota termina en este
sigR:   ld bc,284
        ld de,0
sR1:    ld a,(hl)
        cp 255
        scf
        ret z
        inc hl
        cp 254
        ret z
        or a
        jr nz,sR2
        ld d,h                  ; despues de un espacio se puede cortar
        ld e,l
sR2:    call ancho
        push de
        ld e,a
        ld a,c
        sub e
        ld c,a
        pop de
        jr nc,sR1
        ld a,b
        or a
        jr z,sR3
        dec b
        jr sR1
sR3:    ld a,d
        or e
        jr z,sR4
        ex de,hl
        or a
        ret
sR4:    dec hl                  ; una palabra de todo el ancho: se corta donde caiga
        or a
        ret
renglones:
        ld a,9
        ld (ncon),a
        ld hl,RENG
        ld (nlp),hl
        ld hl,(ntop)
rG1:    ex de,hl
        ld hl,(nlp)
        ld (hl),e
        inc hl
        ld (hl),d
        inc hl
        ld (nlp),hl
        ex de,hl
        ld a,h
        or l
        jr z,rG2
        call sigR
        jr nc,rG2
        ld hl,0
rG2:    ld a,(ncon)
        dec a
        ld (ncon),a
        jr nz,rG1
        ret
; Hace que el cursor quede a la vista: ntop, RENG y nren
acomoda:
        ld hl,(ncur)
        ld de,(ntop)
        or a
        sbc hl,de
        jr nc,aC2
        ld hl,NOTA              ; quedo mas arriba: su renglon pasa a ser el primero
aC1:    ld (ntop),hl
        call sigR
        jr c,aC2
        ex de,hl
        ld hl,(ncur)
        or a
        sbc hl,de
        ex de,hl
        jr nc,aC1
aC2:    call renglones
        ld de,(RENG+16)
        ld a,d
        or e
        jr z,aC3
        ld hl,(ncur)
        or a
        sbc hl,de
        jr c,aC3
        ld hl,(RENG+2)          ; quedo mas abajo: sube un renglon
        ld (ntop),hl
        jr aC2
aC3:    ld c,0
aC4:    ld a,c
        ld (nren),a
        call inicioR
        ld de,(nfi)
        ld a,d
        or e
        ret z
        ld hl,(ncur)
        or a
        sbc hl,de
        ret c
        inc c
        jr aC4
porX:   ld a,(nren)             ; el cursor, en el renglon nren, a la altura de nx
        call inicioR
        ld (ncur),hl
        ld bc,(nx)
pX1:    ld a,(hl)
        cp 254
        ret nc
        inc hl
        ld de,(nfi)
        call comp
        ret z
        call ancho
        ld e,a
        ld a,c
        sub e
        ld c,a
        jr nc,pX2
        ld a,b
        or a
        ret z
        dec b
pX2:    ld (ncur),hl
        jr pX1
cursor: ld a,(nren)
        call filaY
        ld (ry),a
        ld a,(nren)
        call inicioR
        ld bc,0
cR1:    ld de,(ncur)
        call comp
        jr z,cR2
        ld a,(hl)
        inc hl
        call ancho
        add a,c
        ld c,a
        jr nc,cR1
        inc b
        jr cR1
cR2:    ld (nx),bc
        ld hl,17
        add hl,bc
        ld (rx),hl
        ld hl,2
        ld (rw),hl
        ld a,16
        ld (rh),a
        ld de,C_AZUL
        jp caja
        seccion comun
; Espera una tecla de todo el teclado: A = grupo por 8 mas bit, 56 = ON. Las flechas y DEL se repiten.
; Una letra solo vuelve a contar despues de soltarla un momento: las teclas rebotan
teclaN: call leeT
        ld hl,tecn
        cp 255
        jr z,tE4
        ld (nsue),a             ; dos lecturas iguales, o no cuenta
        call leeT
        ld hl,nsue
        cp (hl)
        jr nz,tE6
        ld b,a
        ld hl,tecn
        cp (hl)
        jr z,tE2
        ld (hl),a
        ld hl,700               ; una pausa larga antes de repetir
tE1:    ld (nrep),hl
        ld hl,quieto
        ld (hl),0
        ld hl,solo
        ld (hl),0
        ret
tE2:    cp 4
        jr c,tE3
        cp 55
        jr nz,tE6
tE3:    ld hl,(nrep)
        dec hl
        ld (nrep),hl
        ld a,h
        or l
        jr nz,tE6
        ld a,b
        ld hl,60
        jr tE1
tE4:    cp (hl)
        jr z,tE6
        push hl
        call sueltas
        pop hl
        jr nz,tE6
        ld (hl),255
tE6:    ld a,(son)
        or a
        jr z,tE8
        ld hl,^suena
        call llama2
tE8:    call tic
        call hora
        ld hl,miant
        cp (hl)
        jp z,teclaN
        call elMinuto
        jr c,tE7
        call barra
        jp teclaN
tE7:    ld a,1
        ld (solo),a
        ld a,(app)              ; guarda, y despues del salvapantallas vuelve a Notas
        inc a
        ld (volver),a
        ld a,56                 ; mucho rato quieta: guarda y se apaga
        ret
leeT:   in a,(4)
        bit 3,a
        ld a,56
        ret z
        ld e,0FEh
        ld d,0
lT1:    ld a,e
        call grupo
        ld b,8
        ld c,d
lT2:    rra
        jr nc,lT3
        inc c
        djnz lT2
        ld d,c
        ld a,e
        rlca
        ld e,a
        cp 7Fh
        jr nz,lT1
        ld a,255
        ret
lT3:    ld a,c
        ret
        seccion 1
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
        cp 14                   ; DEL, si la lista lo usa
        jr z,li7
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
li7:    ld b,a
        ld a,(condel)
        or a
        jr z,li2
        ld a,b
        ret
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
        jr nz,fi1
        call resalta
        ld hl,E_SEL
        jr fi2
fi1:    ld de,C_BODY
        call caja
        ld hl,E_TXT
fi2:    call estilo
        ld hl,(lfn)
        jp (hl)
encab:  call cinta
        call en1
        ld hl,E_CABG            ; flechas si hay mas arriba o abajo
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

        seccion 0
; ---------------------------------------------------------------- Ajustes: fondo de pantalla
ajustes:
        ld a,(tema)
        ld (hd),a
        call marco
        jr aj0
aj1:    call cuerpo
aj0:
        call cinta
        @t CAB 18 36 "Fondo de pantalla"
        call detalle
        @t PIE 18 178 "Flechas: elegir    ENTER: usar"
        ld a,(hd)               ; caben siete filas
        sub 6
        jr nc,aj1a
        xor a
aj1a:   ld (tope),a
aj2:    ld (it),a
        ld b,a
        ld a,(tope)
        ld c,a
        ld a,b
        sub c
        ld b,a
        ld a,56-17
        inc b
aj3:    add a,17
        djnz aj3
        ld (fy),a
        ld hl,E_TXT
        ld (e1),hl
        ld a,(it)
        ld b,a
        ld a,(hd)
        cp b
        jr nz,aj6
        ld hl,E_SEL
        ld (e1),hl
        ld hl,14
        ld (rx),hl
        ld hl,292
        ld (rw),hl
        ld a,(fy)
        ld (ry),a
        ld a,17
        ld (rh),a
        call resalta
aj6:    ld hl,(e1)
        call estilo
        ld de,24
        call enfila
        ld a,(it)
        call cpt
        jr c,aj11
        ld hl,ntem
        sub (hl)
        ld hl,NAJUS
        call tabla
        call texto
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
aj11:   call nomTema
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
        ld b,a
        ld hl,tope
        sub (hl)
        cp 7
        jr z,aj8
        ld a,b
        call cpt2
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
        call cpt2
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
        call cpt
        jr nc,aj13
        ld (tema),a
        jp escritorio
aj13:   call opcion
        ld a,(hl)
        xor 1
        ld (hl),a
        ld a,S_ABRE             ; si es el del sonido, para oirlo
        ld (son),a
        jp aj1
opcion: ld hl,ntem              ; hl = ajuste de la fila A
        sub (hl)
        ld hl,LAJUS
        jp tabla
LAJUS:  dw burb,anim,auto,siem,soni

        seccion comun
elTema: add a,a                 ; hl = ficha del fondo A
        add a,a
        ld e,a
        ld d,0
        ld hl,TEMAS
        add hl,de
        ret
        seccion 0
nomTema:                        ; hl = nombre del fondo A
        cp NTEMAS
        ld hl,FNOM
        ret z
        call elTema
        inc hl
        inc hl
        jp apunta
        seccion comun
cpt:    push hl                 ; compara A con cuantos fondos hay
        ld hl,ntem
        cp (hl)
        pop hl
        ret
        seccion 0
cpt2:   push hl                 ; y con cuantas filas tiene Ajustes
        ld hl,nfil
        cp (hl)
        pop hl
        ret
        seccion comun
usaTema:
        ld a,(tema)
        call cpt
        jr c,ut1
        xor a                   ; la foto que se usaba ya no esta
        ld (tema),a
ut1:    ld hl,DIBUJOS-(DPF*4)   ; sus dibujos sueltos: DPF fichas por fondo, y las de la foto al final
        ld de,DPF*4
        ld b,a
        inc b
ut3:    add hl,de
        djnz ut3
        ld (dibus),hl
        cp NTEMAS
        jr nz,ut2
        ld a,FOTO
        ld (fpag),a
        ld a,PALF/256
        ld (pal),a
        ret
ut2:    call elTema
        ld a,(hl)
        ld (fpag),a
        inc hl
        ld a,(hl)
        ld (pal),a
        ret

        seccion 0
; ---------------------------------------------------------------- Widgets del escritorio
limpia: ld hl,204
        ld (rx),hl
        ld a,8
        ld (ry),a
        ld hl,112
        ld (rw),hl
        ld a,188
        ld (rh),a
        jp fondo
limpiaC:                        ; solo el de la clase
        ld hl,204
        ld (rx),hl
        ld a,102
        ld (ry),a
        ld hl,108
        ld (rw),hl
        ld a,44
        ld (rh),a
        jp fondo

        seccion comun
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
        call pila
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
        ld de,293
        ld a,206
        call derecha
        ld hl,E_WIL
        call estilo
        call nuevo
        call diames
        ld hl,buf
        ld de,293
        ld a,219
        jp derecha

; Bateria: 0 a 4 segun el sistema
pila:   call normal
        rst 28h
        dw BATERIA
        di
        ld b,a
        call mudo
        ld a,b
        cp 5
        jr c,pi1
        ld a,4
pi1:    ld (bat),a
        ld hl,PILA
        call cajas
        ld a,(bat)
        or a
        ret z
        ld e,a                  ; de pie: cuatro puntos de alto por nivel, desde abajo
        add a,a
        add a,a
        ld (rh),a
        ld b,a
        ld a,231
        sub b
        ld (ry),a
        ld hl,7
        ld (rw),hl
        ld hl,303
        ld (rx),hl
        ld a,e
        dec a
        ld de,C_ROJO
        jp z,caja
        dec a
        ld de,C_AMAR
        jp z,caja
        ld de,C_VERDE
        jp caja
PILA:   db 3
        dw 301
        db 213,20
        dw 11,0FFFFh
        dw 302
        db 214,18
        dw 9,C_HUECO
        dw 304
        db 211,2
        dw 5,0FFFFh

        seccion 0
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
        jp wi5
wi4:    ld a,(sig)
        or a
        jr z,wi12
        ld a,(ds)               ; la que sigue despues, el mismo dia
        ld hl,pj
        add a,(hl)
wi9:    cp 7
        jr c,wi10
        sub 7
wi10:   ld hl,(pdia)
        call tabla
        ld a,(hl)
        inc hl
        ld de,12
        inc a
        jr wi13
wi11:   add hl,de
wi13:   dec a
        jr nz,wi11
        ex de,hl                ; de = donde terminan las de ese dia
        ld hl,(pp)
        ld bc,12
        add hl,bc
        ld (pp),hl
        or a
        sbc hl,de
        jr nc,wi14
        call nuevo
        @s "Después "
        call pon
        jr wi15
wi14:   @t WIL 211 106 "Libertad"
        @p WIN 211 124
        ld a,(pj)
        or a
        @s "Nada más hoy"
        jr z,wi16
        @s "Es la última"
wi16:   call texto
        jp wi5
wi12:   call nuevo
        ld a,(pn)
        or a
        jr z,wi17
        ld a,2                  ; esta en clase: cuantos minutos le quedan
        call campo
        ld de,(ahora)
        or a
        sbc hl,de
        ld a,h
        or a
        ld a,l
        jr nz,wi18
        cp 100
        jr nc,wi18
        push af
        @s "Termina en "
        call pon
        pop af
        call num
        jr wi19
wi18:   @s "Termina "           ; tres cifras no caben: la hora en que termina
        call pon
        ld a,8
        call campo
        ld de,6
        add hl,de
        call pon
        jr wi19
wi17:   call cuando
        @s " "
        call pon
wi15:   ld a,10
        call campo
        call pon
wi19:   @p WIL 211 106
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
        @t WID 211 157 "Libre"
        @t WIN 211 174 "Sin pendientes"
        ret
wi6:    call nuevo
        call tipoP
        ld hl,(ed)
        ld a,h
        or a
        jr nz,wi7
        ld a,l
        or a
        jr nz,wi7
        @s " hoy"
        call pon
        jr wi8
wi7:    @s ": "
        call pon
        ld hl,(ed)
        call num3
        @s " d"
        call pon
        ld hl,buf               ; si faltan 100 dias o mas y no cabe, sin el tipo
        call mide
        ld a,c
        cp 98
        jr c,wi8
        call nuevo
        call faltan
wi8:    @p WID 211 157
        call vuelca
        @p WIN 211 174
        ld a,4
        call campoP
        jp texto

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

        seccion comun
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

        seccion 1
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

        seccion comun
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
        ld de,8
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

tipoP:  ld a,2                  ; agrega el tipo del pendiente: Expo, Prueba...
        call campoP
        jp pon
campoP: ld hl,(ep)
        jr cam1
campo:  ld hl,(pp)              ; hl = palabra en pp + A
cam1:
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
; dm = dia del mes, ms = mes (0 = enero), an = ano (1 = 1997)
fecha:  ld hl,(dia)
fechaDe:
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
        ld (an),a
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
        ret
en:     ld (tx),de
        ld (ty),a
        ld hl,308
        ld (lim),hl
        ret
        seccion 1
aparte: ld hl,E_GRI             ; sigue en gris, un poco separado
        call estilo
        ld hl,(tx)
        ld de,8
        add hl,de
        ld (tx),hl
        ret
        seccion comun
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
        ld a,LETRAS
        call pagina
        ld a,h
        or 80h
        ld h,a
        jp apunta

letra:  call glifo
        ld a,(est+1)            ; 0 sobre un color liso, 1 sobre la imagen de fondo, 2 sobre una franja
        dec a
        jr nz,lt1
        ld de,gbuf              ; sobre la imagen de fondo: se copia a la RAM, porque la pagina hace falta para el fondo
        ld bc,GTAM
        ldir
        ld hl,gbuf
lt1:    ld a,(hl)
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
        call ventana            ; c = lcdDat
        exx
        ld b,FH                 ; en el otro juego de registros: filas, y los colores de la letra y de su orilla
        ld c,lcdDat
        ld de,(est+6)
        ld hl,(est+4)
        exx
        ld a,(est+1)
        dec a
        jp z,sobre

        ld a,(rw)               ; sobre un color liso, en grupos de cuatro puntos: 0 fondo, 1 orilla, 2 y 3 letra
        ld b,a
        and 3
        ld (gres),a
        ld a,b
        rrca
        rrca
        and 63
        ld (gent),a
        ld de,(est+2)
        ld (gtab),de
        ld hl,(gp)
le1:    ld a,(est+1)
        or a
        call nz,tono
        ld a,(gent)
        or a
        jr z,le5
        ld b,a
le2:    ld a,(hl)
        inc hl
        or a
        jr nz,le3
        repite 4
        out (c),d
        out (c),e
        fin
        djnz le2
        jr le5
le3:    repite 4
        add a,a
        jr c,lf#
        add a,a
        jr c,lm#
        out (c),d
        out (c),e
lv#:
        fin
        djnz le2
le5:    ld a,(gres)             ; los que sobran al final de la fila
        or a
        jr z,le7
        ld b,a
        ld a,(hl)
        inc hl
le6:    add a,a
        jr c,lf4
        add a,a
        jr c,lm4
        out (c),d
        out (c),e
lv4:    djnz le6
le7:    exx
        dec b
        exx
        jr nz,le1
        ret
        repite 5
lf#:    add a,a
        exx
        out (c),d
        out (c),e
        exx
        jr lv#
lm#:    exx
        out (c),h
        out (c),l
        exx
        jr lv#
        fin

tono:   push hl                 ; los colores de esta fila de la franja: fondo y orilla de la letra
        ld hl,(gtab)
        ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        ld a,(hl)
        inc hl
        exx
        ld l,a
        exx
        ld a,(hl)
        inc hl
        exx
        ld h,a
        exx
        ld (gtab),hl
        pop hl
        ret

sobre:  ld a,(ry)               ; sobre la imagen de fondo
        ld (cy),a
        exx
        ld hl,(gp)
        exx
        ld a,(cy)
        call dirfila            ; de = puntos del fondo
so1:    ld a,(pal)
        ld h,a
        ld a,(rw)
        ld c,a
so2:    exx
        ld a,(hl)
        inc hl
        exx
        ld b,a
        repite 4
        ld a,(de)
        inc de
        ld l,a
        sla b
        jr c,sf#
        sla b
        jr c,sn#
        ld a,(hl)
        out (lcdDat),a
        inc h
        ld a,(hl)
        out (lcdDat),a
        dec h
sv#:    dec c
        jr z,so6
        fin
        jr so2
so6:    exx
        dec b
        exx
        ret z
        call otrafila
        jr so1
        repite 4
sf#:    sla b
        exx
        out (c),d
        out (c),e
        exx
        jr sv#
sn#:    call media
        jr sv#
        fin
media:  push bc                 ; un punto mitad fondo, mitad letra
        push de
        push hl
        ld a,(hl)
        inc h
        ld l,(hl)
        ld h,a
        ld de,(est+6)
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
        ld a,h
        out (lcdDat),a
        ld a,l
        out (lcdDat),a
        pop hl
        pop de
        pop bc
        ret

; ---------------------------------------------------------------- Ventana de una aplicacion
marco:  ld a,(rapido)           ; de una app a otra: sin animacion
        ld b,a
        xor a
        ld (rapido),a
        or b
        ld a,(anim)
        jr z,mc0
        xor a
mc0:    or a
        push af
        call z,cuerpo
        pop af
        ld b,0
        call nz,anima
        ld a,DPF-1              ; vidrio ya mezclado: cuatro tiras y el titulo de la aplicacion app
        call dibujo
        call paginaT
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
        ld a,TY
        ld (ry),a
        ld a,TH
        ld (rh),a
        ld a,(app)
        add a,6
        call dibujo             ; solo mide lo que ocupa: el resto ya es igual a la tira
        ld b,0
        ld (rw),bc
        call paginaT
        jr pega
; Dibujo A del fondo puesto: 0 a 5, iconos seleccionados; de 6 en adelante, titulos; el ultimo, tiras. a = pagina, de = lugar, c = ancho
dibujo: add a,a
        add a,a
        ld e,a
        ld d,0
        ld hl,(dibus)
        add hl,de
        ld a,MENUP
        call pagina
        ld a,(hl)
        inc hl
        ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        ld c,(hl)
        ret
; Pega en rx, ry, rw, rh los pixeles que siguen en DE
pega:   push de
        call ventana
        pop de
        ld a,(rh)
        ld (cn),a
pg1:    ld a,(tpag)
        bit 7,a
        jr nz,pg2
        call linea
        jr pg3
pg2:    ex de,hl                ; de la foto
        ld bc,(rw)
        call verT
        push hl
        call linea
        pop de
pg3:    ld hl,cn
        dec (hl)
        jr nz,pg1
        ret
        seccion 0
; Encoge la ventana hacia su icono y vuelve al escritorio
cierra: ld a,S_CIERRA
        ld (son),a
        xor a
        ld (enpom),a
        ld a,(salta)            ; se cerro con una tecla de la barra: sigue con esa
        or a
        jr z,ce1
        ld b,a
        xor a
        ld (salta),a
        ld a,b
        cp 13
        jp z,apaga
        cp 8
        jr nz,ce2
        call usaTema
        call completo
        call fondo
        call barra
        call marcar
        call widgets
        call marcaW
        xor a
        ld (enapp),a
        jp menu
ce2:    call deF
        ld hl,app
        cp (hl)
        jr z,ce1                ; la misma: solo cierra
        ld (hl),a
        ld a,1
        ld (rapido),a
        jp abrir
ce1:    ld a,(anim)
        or a
        jp z,escritorio
        ld b,1
        call anima
        ld a,(app)              ; se abrio sin seleccionar su icono: hay que reponerlo
        cp 6
        jr nc,ce3
        ld hl,sel
        cp (hl)
        jr z,ce3
        call rectA
        call fondo
ce3:    call marcar
        jp listo
        seccion comun
; Recorre los pasos de la ventana de app: B = 0 abrir, 1 cerrar
anima:  ld a,(app)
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
; Los dibujos de las apps y los de Hoy llevan sus propios colores, que se copian a la RAM
coloresP:
        ld hl,FPOMO
        jr coJ1
coloresJ:
        ld hl,JUEGOS
coJ1:   ld (fij),hl
        call deJ
        ex de,hl
        ld de,APAL
        ld bc,512
        ldir
        ret
pintaJ: push hl                 ; el que empieza en hl, en rx, ry, rw, rh
        call deJ
        pop hl
        add hl,de
        ex de,hl
        ld b,a
        ld a,(pal)
        push af
        ld a,b
        call paginaT
        ld a,APAL/256
        ld (pal),a
        call pega
        pop af
        ld (pal),a
        ret
deJ:    ld hl,(fij)            ; pone la pagina de los dibujos de las apps; de = lugar, a = pagina
        ld a,MENUP
        call pagina
        ld a,(hl)
        inc hl
        ld e,(hl)
        inc hl
        ld d,(hl)
        push af
        call pagina
        pop af
        ret

; Franja de vidrio de arriba y panel de detalles de abajo
cinta:  ld hl,B_CAB
        ld de,34*256+22
        jr cin1
detalle:
        ld hl,B_PIE
        ld de,175*256+21
cin1:   push hl
        ld hl,11
        ld (rx),hl
        ld hl,298
        ld (rw),hl
        ld a,d
        ld (ry),a
        ld a,e
        ld (rh),a
        pop hl
; Pinta rx, ry, rw, rh con un color por fila, de la tabla hl
grad:   push hl
        call ventana
        pop hl
        ld a,(rh)
        ld (cn),a
gd1:    ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        ld a,(rw+1)
        or a
        jr z,gd3
        ld b,0
gd2:    out (c),d
        out (c),e
        djnz gd2
gd3:    ld a,(rw)
        or a
        jr z,gd5
        ld b,a
gd4:    out (c),d
        out (c),e
        djnz gd4
gd5:    ld a,(cn)
        dec a
        ld (cn),a
        jr nz,gd1
        ret
; Fila elegida: vidrio celeste con las esquinas redondas, en rx, ry, rw, rh
resalta:
        ld hl,B_SEL
        ld de,C_SELB
resa1:  push de
        call grad
        pop de
        push de                 ; los lados
        call aparta
        ld hl,1
        ld (rw),hl
        call caja
        call derechaQ
        pop de
        call caja
        call devuelve
; Quita las cuatro esquinas de rx, ry, rw, rh
redondea:
        call aparta
        ld hl,1
        ld (rw),hl
        ld a,l
        ld (rh),a
        call esquina
        call abajoQ
        call esquina
        call derechaQ
        call esquina
        ld a,(qy)
        ld (ry),a
        call esquina
devuelve:
        ld hl,(qx)
        ld (rx),hl
        ld hl,(qw)
        ld (rw),hl
        ld a,(qy)
        ld (ry),a
        ld a,(qh)
        ld (rh),a
        ret
aparta: ld hl,(rx)
        ld (qx),hl
        ld hl,(rw)
        ld (qw),hl
        ld a,(ry)
        ld (qy),a
        ld a,(rh)
        ld (qh),a
        ret
derechaQ:
        push de
        ld hl,(qx)
        ld de,(qw)
        add hl,de
        dec hl
        ld (rx),hl
        pop de
        ret
abajoQ: ld a,(qy)
        ld hl,qh
        add a,(hl)
        dec a
        ld (ry),a
        ret
esquina:
        ld de,C_BODY
        jp caja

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
; Rectangulo rx, ry, rw, rh de color DE. Los puntos van seguidos, de 16 en 16. DE queda igual
caja:   push de
        call ventana
        pop de
        ld bc,(rw)
        ld a,(rh)
        ld hl,0
cj1:    add hl,bc               ; hl = cuantos puntos
        dec a
        jr nz,cj1
        ld c,lcdDat
        ld a,l
        and 15
        jr z,cj3
        ld b,a                  ; primero los que sobran
cj2:    out (c),d
        out (c),e
        djnz cj2
cj3:    repite 4
        srl h
        rr l
        fin
        ld a,h
        or l
        ret z
        ld a,l
        or a
        jr z,cj4
        inc h
cj4:    ld b,l
cj5:    repite 16
        out (c),d
        out (c),e
        fin
        djnz cj5
        dec h
        jr nz,cj5
        ret

; ---------------------------------------------------------------- Teclado
; Espera una tecla: 1 abajo, 2 izquierda, 3 derecha, 4 arriba, 5 CLEAR, 6 ENTER, 7 APPS, 8 a 12 las de la barra (F1 a F5),
; 13 ON, 14 DEL; o 0 si cambia el minuto. Dentro de una app, las de la barra y ON la cierran: quedan en salta y vuelve con 5
espera: ld a,(salta)
        or a
        jr z,es0
        ld a,5
        ret
es0:    ld a,(son)              ; lo que haya que sonar, ya con todo dibujado
        or a
        jr z,es8
        ld hl,^suena
        call llama2
es8:    call leer
        ld hl,tec
        or a
        jr z,es1
        inc (hl)                ; solo cuenta al presionar, no mientras sigue apretada
        dec (hl)
        jr nz,es2
        ld (nsue),a             ; dos lecturas iguales, o no cuenta
        call leer
        ld hl,nsue
        cp (hl)
        jr nz,es2
        ld hl,tec
        ld (hl),1
        ld hl,quieto
        ld (hl),0
        ld hl,solo
        ld (hl),0
es4:    cp 5
        jr nc,es6
        ld hl,son
        ld (hl),S_CLIC
        ret
es6:    cp 8
        ret c
        cp 14
        ret z
        ld b,a
        ld a,(enapp)
        or a
        ld a,b
        ret z
        ld (salta),a
        ld a,5
        ret
es1:    cp (hl)
        jr z,es2
        push hl
        call sueltas
        pop hl
        jr nz,es2
        ld (hl),0
es2:    call tic
        call hora
        ld hl,miant
        cp (hl)
        jr z,es3
        call elMinuto
        jr c,es5
        call barra
        xor a
        ret
es5:    xor a                   ; mucho rato sin teclas: se duerme, o pone el salvapantallas
        ld (quieto),a
        inc a
        ld (solo),a
        ld a,(desp)
        or a
        jr nz,es7
        ld a,(auto)
        or a
        jp z,fuera
es7:    ld a,(enapp)
        or a
        jr z,es9
        ld a,(app)
        inc a
        ld b,a
        ld a,(enpom)
        or a
        ld a,b
        jr z,es9
        ld a,9
es9:    ld (volver),a
        ld a,13
        jr es4
es3:    ld a,(viva)
        ld hl,anim
        and (hl)
        call nz,^paso           ; solo en el escritorio y el menu, que van en esa pagina
        jp espera

        seccion 0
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
        seccion comun
leer:   call mudo
        ld b,13
        in a,(4)                ; ON
        bit 3,a
        jr z,hay
        ld a,0FEh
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
        ld a,0BFh               ; las cinco de arriba, y DEL
        call grupo
        inc b
        bit 4,a
        jr z,hay
        inc b
        bit 3,a
        jr z,hay
        inc b
        bit 2,a
        jr z,hay
        inc b
        bit 1,a
        jr z,hay
        inc b
        bit 0,a
        jr z,hay
        inc b
        inc b
        bit 7,a
        jr z,hay
        xor a
        ret
hay:    ld a,b
        ret
grupo:  ld c,a
        ld a,0FFh               ; las lineas del grupo anterior tardan en soltarse
        call grupo2
        ld a,c
        call grupo2
        in a,(1)
        ret
grupo2: out (1),a
        ld a,10
gr1:    dec a
        jr nz,gr1
        ret
; cero si no hay ninguna tecla durante 30 ms: al soltarlas, rebotan
sueltas:
        ld a,0FFh
        call grupo2
        xor a                   ; todos los grupos a la vez
        call grupo2
        ld bc,6000
su1:    in a,(1)
        inc a
        ret nz
        in a,(4)
        xor 255
        and 8
        ret nz
        dec bc
        ld a,b
        or c
        jr nz,su1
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
ventana:                        ; dibuja a partir de rx, ry, rw, rh. No toca B
        ld c,lcdDat
        ld a,(ry)
        ld l,a
        ld h,0
        xor a                   ; cada registro de la pantalla: su numero (un cero antes) y su valor
        out (lcdCmd),a
        ld a,50h
        out (lcdCmd),a
        out (c),h
        out (c),l
        xor a
        out (lcdCmd),a
        ld a,20h
        out (lcdCmd),a
        out (c),h
        out (c),l
        xor a
        out (lcdCmd),a
        ld a,51h
        out (lcdCmd),a
        ld a,(rh)
        dec a
        add a,l
        out (c),h
        out (c),a
        ld hl,(rx)
        xor a
        out (lcdCmd),a
        ld a,52h
        out (lcdCmd),a
        out (c),h
        out (c),l
        xor a
        out (lcdCmd),a
        ld a,21h
        out (lcdCmd),a
        out (c),h
        out (c),l
        ld de,(rw)
        add hl,de
        dec hl
        xor a
        out (lcdCmd),a
        ld a,53h
        out (lcdCmd),a
        out (c),h
        out (c),l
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
        ld a,(cy)
        call dirfila
fo1:    call linea
        ld hl,cn
        dec (hl)
        ret z
        call otrafila
        jr fo1
; La fila que sigue: de = donde termino la anterior. Casi siempre basta con sumar
otrafila:
        ld hl,cy
        inc (hl)
        ld a,(hl)
        ld hl,fres
        dec (hl)
        jr z,dirfila
        ld hl,(falta)
        add hl,de
        ex de,hl
        ret
dirfila:                        ; de = pixel rx de la fila A, con su pagina puesta
        ld hl,fpag
        ld b,(hl)
pag:    cp NFILAS
        jr c,enpag
        sub NFILAS
        inc b
        jr pag
enpag:  ld c,a
        ld a,NFILAS             ; cuantas filas quedan en esta pagina
        sub c
        ld (fres),a
        ld hl,320               ; y cuanto falta del final de una al principio de la otra
        ld de,(rw)
        or a
        sbc hl,de
        ld (falta),hl
        ld h,c                  ; fila*320 = fila*256 + fila*64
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
        ld a,b
        bit 7,a
        jr nz,df1
        ld de,8000h
        add hl,de
        ex de,hl
        jp pagina
df1:    ld bc,(rw)              ; de la foto
        ld de,fres
        push af
        ld a,1
        ld (de),a
        pop af
        jp verT
; Envia rw pixeles desde DE con la paleta. DE queda despues del ultimo
linea:  ld a,(pal)
        ld h,a
        ld bc,(rw)
        ld a,b
        or a
        jr nz,ln2
        ld a,c
        cp 14
        jr nc,ln2
        ld b,c                  ; pocos: uno por uno
ln1:    ld a,(de)
        inc de
        ld l,a
        ld a,(hl)
        out (lcdDat),a
        inc h
        ld a,(hl)
        out (lcdDat),a
        dec h
        djnz ln1
        ret
ln2:    srl b                   ; muchos: de dos en dos, leyendolos con la pila (las interrupciones estan apagadas)
        rr c
        jr nc,ln3
        ld a,(de)               ; son impares
        inc de
        ld l,a
        ld a,(hl)
        out (lcdDat),a
        inc h
        ld a,(hl)
        out (lcdDat),a
        dec h
ln3:    ld (psp),sp
        ex de,hl
        ld sp,hl
        ld b,d                  ; d = parte alta de los colores, b = parte baja
        inc b
        ld a,c                  ; vueltas de ocho pares; la primera empieza a la mitad si no son exactas
        add a,7
        rrca
        rrca
        rrca
        and 31
        exx
        ld b,a
        exx
        xor a
        sub c
        and 7
        ld c,a
        add a,a
        add a,a
        add a,a
        add a,a
        add a,c
        ld hl,ln5
        add a,l
        ld l,a
        jr nc,ln4
        inc h
ln4:    jp (hl)
ln5:    repite 8                ; 17 bytes por par
        pop hl
        ld e,l
        ld c,l
        ld a,(de)
        out (lcdDat),a
        ld a,(bc)
        out (lcdDat),a
        ld e,h
        ld c,h
        ld a,(de)
        out (lcdDat),a
        ld a,(bc)
        out (lcdDat),a
        fin
        exx
        dec b
        exx
        jp nz,ln5
        ld hl,0
        add hl,sp
        ex de,hl
        ld sp,(psp)
        ret
        seccion 0
rectSel:                        ; rx, ry, rw, rh del icono seleccionado
        ld a,(sel)
rectA:  add a,a                 ; lo mismo, del icono A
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
        ld a,(sel)
        call dibujo
        ld b,a
        ret
marcar: ld a,(sel)
        cp 6
        ld a,0
        jp nc,anillo
        call ficha
        ld a,b
        call paginaT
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
        ld hl,(mptr)
        ld de,lbuf
        ld bc,PW
        call copiaT
        ld (mptr),hl
        ld a,(cy)
        call dirfila
        ld a,(pal)              ; en un juego de registros los dos dibujos, en el otro los colores
        ld c,a
        ld b,PW
        ld hl,lbuf
mz2:    ld a,(hl)
        inc hl
        exx
        ld l,a
        exx
        ld a,c
        exx
        ld h,a
        ld b,(hl)
        inc h
        ld c,(hl)
        exx
        ld a,(de)
        inc de
        exx
        ld l,a
        ld e,(hl)
        dec h
        ld d,(hl)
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
        exx
        djnz mz2
        ld hl,cy
        inc (hl)
        ld hl,cn
        dec (hl)
        jp nz,mz1
        ret
        seccion comun
; Paginas de un fondo: las de la foto (desde FOTO) no estan en Brisa, sino en sus variables
paginaT:
        ld (tpag),a
        bit 7,a
        ret nz
        jp pagina
; Copia BC bytes desde HL, en la pagina A de un fondo, a DE. hl queda despues
copiaT: bit 7,a
        jr nz,ct1
        call pagina
        ldir
        ret
ct1:    and 127
        push hl
        push bc
        call traeF
        pop bc
        pop hl
        add hl,bc
        ret
; de = donde ver BC bytes de la foto desde HL, en su pagina A. hl queda despues.
; Se leen de la Flash; solo los que quedan partidos entre dos trozos o dos paginas pasan por la RAM
verT:   and 127
        ld (fpf),a
        push hl
        push bc
        add a,a
        bit 5,h
        jr z,vt1
        inc a
vt1:    ld e,a                  ; en que trozo esta
        ld a,h
        and 1Fh
        ld h,a
        push hl
        add hl,bc
        dec hl
        ld a,h
        cp 20h
        pop hl
        jr nc,vt4               ; sigue en otro trozo
        ld (fof),hl
        ld a,e
        call trozo
        ld a,(hl)
        inc hl
        ld e,(hl)
        inc hl
        ld d,(hl)
        ld hl,(fof)
        add hl,de
        ld e,a
        ld a,h
        cp 0C0h
        jr c,vt2
        sub 40h
        ld h,a
        inc e
vt2:    push hl
        add hl,bc
        dec hl
        ld a,h
        cp 0C0h
        pop hl
        jr nc,vt4               ; sigue en otra pagina
        ld a,e
        call fisica
        ex de,hl
vt3:    pop bc
        pop hl
        add hl,bc
        ret
vt4:    pop bc
        pop hl
        push hl
        push bc
        ld de,FILAB
        ld a,(fpf)
        call traeF
        ld de,FILAB
        jr vt3
; Lo mismo desde la foto. Va en trozos de 2000h, dos por pagina, y cada trozo puede seguir en otra pagina de la Flash
traeF:  add a,a
        bit 5,h
        jr z,tf1
        inc a
tf1:    ld (fch),a
        ld a,h
        and 1Fh
        ld h,a
        ld (fof),hl
        ld (fcn),bc
        ld (fde),de
tf2:    ld a,(fch)
        call trozo
        ld b,(hl)               ; pagina y lugar donde empieza el trozo
        inc hl
        ld e,(hl)
        inc hl
        ld d,(hl)
        ld hl,(fof)
        add hl,de
        ld a,h
        cp 0C0h
        jr c,tf3
        sub 40h
        ld h,a
        inc b
tf3:    ld a,b
        call fisica
        ex de,hl
        ld bc,(fcn)
        ld hl,0C000h            ; hasta donde llega esta pagina
        or a
        sbc hl,de
        call menor
        push de
        ld hl,2000h             ; y hasta donde llega el trozo
        ld de,(fof)
        or a
        sbc hl,de
        call menor
        ld hl,(fcn)
        or a
        sbc hl,bc
        ld (fcn),hl
        ld hl,(fof)
        add hl,bc
        ld (fof),hl
        pop hl
        ld de,(fde)
        ldir
        ld (fde),de
        ld hl,(fof)
        bit 5,h
        jr z,tf4
        ld hl,0
        ld (fof),hl
        ld hl,fch
        inc (hl)
tf4:    ld hl,(fcn)
        ld a,h
        or l
        jr nz,tf2
        ret
menor:  push hl                 ; bc = el menor de bc y hl
        or a
        sbc hl,bc
        pop hl
        ret nc
        ld b,h
        ld c,l
        ret
trozo:  ld e,a                  ; hl = ficha del trozo A: pagina y direccion
        add a,a
        add a,e
        ld e,a
        ld d,0
        ld hl,FTAB
        add hl,de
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

        seccion 0
salir:  call despide
        rst 28h
        dw INICIO

; Abre la app cuyo nombre esta en hl. Antes deja un gancho para que el sistema vuelva a Brisa cuando esa app termine
lanza:  push hl
        ld hl,4A55h
        ld (regreso),hl
        call despide
        ld hl,gancho
        ld a,(base)
        rst 28h
        dw GANCHO
        pop hl
        call elige
        rst 28h
        dw EJECUTA
        rst 28h                 ; si no se pudo, a la pantalla de inicio
        dw INICIO
elige:  ld de,ELEGIDA
        ld bc,8
        ldir
        xor a
        ld (MENUACT),a
        ret
; El sistema llega aqui en cada cambio de app, con A = 0 cuando termina la que esta abierta.
; Se quita solo y pide abrir Brisa, salvo que la calculadora se este apagando
gancho: add a,e                 ; 83h: la marca que el sistema busca antes de entrar
        or a
        ret nz
        push iy
        pop hl
        ld de,GANCHOS
        add hl,de
        ld a,(hl)
        and 0FBh
        ld (hl),a
        push iy
        pop hl
        ld de,MONITOR
        add hl,de
        bit 4,(hl)
        ret nz
        ld hl,YO
        call elige
        ld a,58h
        rst 28h
        dw CONTEXTO
        ret
YO:     db 66,114,105,115,97,32,32,32           ; "Brisa", como en el encabezado

; Deja la memoria, la velocidad y la pantalla como las espera el sistema
despide:
        call sueltas            ; que no reciba la tecla con que se salio
        jr nz,despide
        call normal
        call guardar
        call completo
        ld de,0FFFFh
        call caja
        call ventana
        ld a,(vel)
        out (20h),a
        ei
        nop
        call sinON
        rst 28h
        dw ESTADO
        ret
; Que ON no quede como una interrupcion pendiente
sinON:  push iy
        pop hl
        ld de,BANDON
        add hl,de
        ld a,(hl)
        and 0EFh
        ld (hl),a
        ret

; Apaga la calculadora desde Brisa: duerme la pantalla y el procesador hasta que se presione ON, y vuelve al escritorio
apaga:  ld a,(solo)
        ld hl,desp
        and (hl)
        ld a,2
        ld hl,^salva
        jp nz,ve
apagaS: ld a,(auto)
        or a
        jp z,fuera
apa1:   call sueltas            ; que suelten ON
        jr nz,apa1
        ld a,(solo)             ; si se duerme sola, callada
        or a
        jr nz,apa9
        ld a,S_APAGA
        ld (son),a
        ld hl,^suena
        call llama2
apaA:   call sueltas
        jr nz,apaA
apa9:        call normal
        call guardar
        call completo
        ld de,0
        call caja
        call ventana
        di
        ld a,7                  ; la pantalla: imagen, voltajes y luz
        ld hl,0
        call lcdReg
        call duerme
        ld a,10h
        ld hl,7F0h
        call lcdReg
        call duerme
        ld a,10h
        ld hl,7F1h
        call lcdReg
        in a,(3Ah)
        and 0DFh
        out (3Ah),a
        xor a
        out (20h),a
        in a,(3)
        push af
apa2:   call sinON
        xor a                   ; solo ON puede despertarla
        out (3),a
        inc a
        out (3),a
        ei
        halt
        di
        in a,(4)
        bit 3,a
        jr z,apa3
        push iy
        pop hl
        ld de,BANDON
        add hl,de
        bit 4,(hl)
        jr z,apa2
apa3:   call sinON
        call mudo
        pop af
        out (3),a
        ld a,1
        out (20h),a
        ld hl,PANT              ; y la despierta
apa4:   ld a,MENUP
        call pagina
        ld a,(hl)
        inc hl
        cp 254
        jr z,apa6
        jr c,apa5
        push hl
        call duerme
        pop hl
        jr apa4
apa5:   ld b,a
        ld d,(hl)
        inc hl
        ld e,(hl)
        inc hl
        push hl
        cp 7                    ; antes de mostrar nada, que este en negro
        jr nz,apa7
        ld a,e
        cp 1
        jr nz,apa7
        push bc
        push de
        call completo
        ld de,0
        call caja
        call ventana
        pop de
        pop bc
apa7:   ex de,hl
        ld a,b
        call lcdReg
        pop hl
        jr apa4
apa6:   in a,(3Ah)
        or 20h
        out (3Ah),a
apa8:   call sueltas
        jr nz,apa8
        xor a
        ld (quieto),a
        ld (tec),a
        ld (salta),a
        ld (solo),a
        ld a,S_INI
        ld (son),a
        call hora
        ld (miant),a
        jp escritorio
; Del salvapantallas: al dormirse o de vuelta a lo que estaba abierto
trasS:  call completo
        xor a
        ld (solo),a
        ld (tec),a
        ld (salta),a
        ld (quieto),a
        ld (son),a
        ld a,(volver)
        or a
        jp z,escritorio
        call usaTema
        call completo
        call fondo
        call barra
        call marcar
        call widgets
        ld a,1
        ld (rapido),a
        ld a,(volver)
        dec a
        cp 8
        jr z,trP
        ld (app),a
        jp abrir
trP:    ld a,2
        ld hl,^pomo
        jp ve

duerme: ld bc,0                 ; 0,11 s
pau1:   dec bc
        ld a,b
        or c
        jr nz,pau1
        ret
repon:  ld a,(vel)              ; deshace lo del arranque
        out (20h),a
        jp normal
        seccion comun
normal: xor a
        out (0),a               ; suelta el cable de enlace: el sistema lo espera libre
        out (0Fh),a
        ld a,81h
        out (7),a
        ret

        seccion 0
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
        seccion comun
; Deja lista para leer la variable que esta en la pagina A, direccion hl
situa:  or a
        jr z,sit1
        call fisica             ; archivada: esta en la Flash
        ld a,h
        and 3Fh
        or 80h
        ld h,a
        ret
sit1:   ld (dpag),a
        call normal
mudo:   ld a,CALLADO            ; el cable en reposo, si hay sonidos
        out (0),a
        ret
        seccion 0
; acarreo: no hay sitio en la RAM
datos:  ld a,(dhay)
        or a
        jr z,da1
        ld hl,(ddir)
        ld a,(dpag)
        call situa
        call abreDatos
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
        ld bc,12
        ldir
        or a
        ret
; Busca la marca desde hl (antes puede venir el nombre) y revisa. Acarreo: con A = 0 no sirve, con A = 1 no cabe
abreDatos:
        ld a,44h
        call marca
        jr z,ab7
ab8:    xor a
        scf
        ret
ab7:    call lee2
        ld a,d
        or a
        jr nz,ab8
        ld a,e
        cp FORMATO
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
        seccion comun
; Busca desde hl las letras B y A. z: hl queda despues de ellas
marca:  ld (dmar),a
        ld bc,3000h
ma5:    call lee
        ld e,a
        ld a,(dmar)
        cp e
        jr nz,ma6
        ld a,c
        cp 42h
        ret z
ma6:    ld c,e
        djnz ma5
        or 1
        ret
; La foto de fondo son 19 AppVars archivadas, de BrisaFA a BrisaFS. Aqui solo se anota donde estan
buscaFoto:
        xor a
        ld (hayf),a
        ld hl,0
        ld (fid),hl
        ld a,NTEMAS
        ld (ntem),a
        ld a,NTEMAS+NAJ
        ld (nfil),a
        xor a
bf1:    ld (fch),a
        ld hl,LAFOTO
        call nombra2
        ld a,(fch)
        add a,65
        ld (OP1+7),a
        xor a
        ld (OP1+8),a
        rst 28h
        dw BUSCAR
        ret c
        ld a,b
        or a
        ret z                   ; en la RAM: quedo a medias
        push de
        push af
        ld a,(fch)
        call trozo
        pop af
        pop de
        ld (hl),a
        inc hl
        ld (hl),e
        inc hl
        ld (hl),d
        ld a,(fch)
        inc a
        cp 19
        jr nz,bf1
        ld (hayf),a
        ret
; Revisa que las 19 sean de la misma foto, y trae su paleta y su nombre
foto:   ld a,(hayf)
        or a
        ret z
        xor a
        ld (hayf),a
ff1:    ld (fch),a
        call trozo
        push hl
        ld a,(hl)
        inc hl
        ld e,(hl)
        inc hl
        ld d,(hl)
        ex de,hl
        call fisica
        ld a,h
        and 3Fh
        or 80h
        ld h,a
        ld a,48h
        call marca
        pop bc
        ret nz
        push bc
        call lee                ; que trozo es
        ld e,a
        ld a,(fch)
        cp e
        jr nz,ff9
        call lee2               ; de que foto
        ld a,(fch)
        or a
        jr nz,ff2
        ld (idfo),de
ff2:    push hl
        ld hl,(idfo)
        sbc hl,de
        pop de
        pop bc
        ret nz
        ld a,(dpag)             ; donde empiezan sus puntos
        ld (bc),a
        inc bc
        ld a,e
        ld (bc),a
        inc bc
        ld a,d
        ld (bc),a
        ld a,(fch)
        inc a
        cp 19
        jr nz,ff1
        ex de,hl                ; el ultimo trae la paleta, la huella del nombre y el nombre
        ld de,PALF
        ld bc,512
ff3:    call lee
        ld (de),a
        inc de
        dec bc
        ld a,b
        or c
        jr nz,ff3
        call lee2
        ld (fnid),de
        ld de,FNOM
        ld b,21
ff4:    call lee
        ld (de),a
        inc de
        inc a
        jr z,ff5
        djnz ff4
        dec de
        ld a,0FFh
        ld (de),a
ff5:    ld hl,(idfo)
        ld (fid),hl
        ld a,1
        ld (hayf),a
        ld a,NTEMAS+1
        ld (ntem),a
        ld a,NTEMAS+NAJ+1
        ld (nfil),a
        ret
ff9:    pop bc
        ret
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

        seccion 0
; Lo que Brisa recuerda vive en la AppVar BrisaAju
; Lo del Pomodoro, el sonido y la pantalla siempre encendida va en su propia AppVar, para no cambiar la forma de la otra
cargaP: call buscaP
        jr nz,cp1
        ex de,hl
        ld de,pmag
        ld bc,PLARGO
        ldir
cp1:    ld hl,(pmag)
        ld de,MARCAP
        or a
        sbc hl,de
        ret z
        ld hl,pmag
        ld b,PLARGO
cp2:    ld (hl),0
        inc hl
        djnz cp2
        ld (pmag),de
        ld a,25
        ld (pmt),a
        ld a,5
        ld (pmd),a
        ld a,CONSON
        ld (soni),a
        ret
; z: de = sus datos. nz con acarreo: no existe. nz sin acarreo: no sirve
buscaP: ld hl,0
        ld (pmag),hl
buscaP1:
        ld hl,NPOM
        call nombra2
        rst 28h
        dw BUSCAR
        jr nc,bp1
        or 1
        scf
        ret
bp1:    ld a,b
        or a
        ret nz
        ld a,(de)
        cp PLARGO
        ret nz
        inc de
        ld a,(de)
        inc de
        or a
        ret
NPOM:   db 15h,66,114,105,115,97,80,111,109      ; BrisaPom
guardaP:
        call buscaP1
        jr z,gp1
        ret nc
        ld hl,NPOM
        call nombra2
        ld hl,PLARGO
        rst 28h
        dw CREAR
        inc de
        inc de
gp1:    ld hl,pmag
        ld bc,PLARGO
        ldir
        ret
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
        call guardaP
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
        jp nombra2
        seccion comun
nombra2:
        ld de,OP1
        ld bc,9
        ldir
        ret
        seccion 0
CONFIG: db 15h,66,114,105,115,97,65,106,117     ; "BrisaAju"
ENVIADO: db 15h,66,114,105,115,97,68,97,116    ; "BrisaDat"
        seccion comun
LAFOTO: db 15h,66,114,105,115,97,70,65,0         ; "BrisaFA"
; Archiva la variable que esta en OP1. Si no se puede, se queda en la RAM.
; Aqui, en la parte comun, porque tras un error el sistema puede volver con cualquiera de las dos paginas
archiva:
        ei
        ld hl,ar1c
        call CONERR
        rst 28h
        dw ARCHIVAR
        call SINERR
ar1c:   di
        ld hl,ar2c
        ld a,1
        jp ve
ar2c:   ret
        seccion 2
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
        ld de,B_TABN
        ld hl,E_TABN
        jr nz,hr5
        ld de,B_TABS
        ld hl,E_TABS
hr5:    push hl
        ex de,hl
        call grad
        call redondea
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
        ld hl,E_TXTA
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
        ld hl,B_AHO
        ld de,C_AHOB
        call resa1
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
        ld hl,18                ; raya entre clase y clase
        ld (rx),hl
        ld hl,284
        ld (rw),hl
        ld a,(fy)
        add a,18
        ld (ry),a
        ld a,1
        ld (rh),a
        ld de,C_SUAVE
        call caja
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
; ---------------------------------------------------------------- Pomodoro
; fase = 0 quieto, 1 trabajo, 2 descanso; mas 128 en pausa. pfin = segundo en que termina, del reloj de la calculadora (24 bits):
; por eso sigue bien aunque se apague o algo tarde. prest = segundos que faltan
pomo:   xor a
        ld (viva),a
        ld (psel),a
        ld (app),a
        inc a
        ld (enapp),a
        ld (enpom),a
        ld (rapido),a
        call marco
ypo1:    call pintaP
ypo2:    call espera
        cp 5
        jr z,poX
        cp 6
        jr z,poE
        cp 14
        jr z,poD
        ld b,a
        or a
        jr z,ypo2
        ld a,(fase)             ; las flechas solo cambian los minutos antes de empezar
        or a
        jr nz,ypo2
        ld a,b
        cp 1
        jr z,poF
        cp 4
        jr z,poF
        jr nc,ypo2
        ld hl,pmt
        ld a,(psel)
        or a
        ld c,60
        jr z,po3
        ld hl,pmd
        ld c,30
po3:    ld a,b
        cp 2
        ld a,(hl)
        jr z,po4
        cp c
        jr z,ypo2
        add a,5
        jr po5
po4:    sub 5
        jr z,ypo2
po5:    ld (hl),a
        jr ypo1
poF:    ld hl,psel
        ld a,(hl)
        xor 1
        ld (hl),a
        jr ypo1
poX:    xor a                   ; el Pomodoro sigue aunque se cierre
        ld (enpom),a
        jp cerrar
poD:    ld a,(fase)             ; DEL lo termina antes
        or a
        jr z,ypo2
        xor a
        ld (fase),a
        jr ypo1
poE:    ld a,(fase)
        or a
        jr nz,po6
        inc a
        ld (fase),a
        ld a,(pmt)
        call desdeYa
        jr ypo1
po6:    bit 7,a
        jr z,po7
        and 127
        ld (fase),a
        ld hl,(prest)
        call enHL
        jp ypo1
po7:    or 80h
        ld (fase),a
        call resta
        ld (prest),hl
        jp ypo1

; Empieza a contar A minutos, o hl segundos
desdeYa:
        call porMin
        ld (prest),hl
enHL:   ex de,hl
        push de
        call ahora24
        pop de
        add hl,de
        ld (pfin),hl
        jr nc,eh1
        inc a
eh1:    ld (pfinh),a
        ret
porMin: ld l,a                  ; hl = a * 60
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
        ret
ahora24:
        in a,(45h)
        ld l,a
        in a,(46h)
        ld h,a
        in a,(47h)
        ld e,a
        in a,(45h)
        cp l
        jr nz,ahora24
        ld a,e
        ret
resta:  call ahora24            ; a:hl = segundos que faltan; negativo si ya paso
        ex de,hl
        ld c,a
        ld hl,(pfin)
        or a
        sbc hl,de
        ld a,(pfinh)
        sbc a,c
        ret

; Cada segundo, desde cualquier parte
pulso:  ld a,(fase)
        dec a
        cp 2
        ret nc
        call resta
        bit 7,a
        jr nz,pu1
        ld a,h
        or l
        jr z,pu1
        ld (prest),hl
        ld a,(enpom)
        or a
        ret z
        jp bolaP
pu1:    ld a,(fase)             ; termino
        dec a
        jr nz,pu4
        push hl
        call hoyP
        ld hl,pnum
        inc (hl)
        pop hl
        ld a,h                  ; si hace mas de un minuto (estaba apagada), no empieza el descanso
        or l
        jr z,pu2
        inc h
        jr nz,pu4
        ld a,l
        cp 196
        jr c,pu4
pu2:    ld a,2
        ld (fase),a
        ld a,(pmd)
        call desdeYa
        jr pu5
pu4:    xor a
        ld (fase),a
pu5:    call alarma
        ld a,(enpom)
        or a
        ret z
        jp pintaP
hoyP:   ld hl,(dia)             ; la cuenta es de cada dia
        ld de,(pmday)
        or a
        sbc hl,de
        ret z
        ld hl,(dia)
        ld (pmday),hl
        xor a
        ld (pnum),a
        ret

; Dos parpadeos de la luz de la pantalla, que se ven aunque el sonido este apagado, y el sonido
alarma: ld b,2
al1:    in a,(3Ah)
        and 0DFh
        out (3Ah),a
        call unrato
        in a,(3Ah)
        or 20h
        out (3Ah),a
        call unrato
        djnz al1
        ld a,S_NOTI
        ld (son),a
        jp suena
unrato: ld de,0
ur1:    dec de
        ld a,d
        or e
        jr nz,ur1
        ret

; El minuto nuevo: avisa si empieza o termina una clase de hoy, y anota en desp si no conviene dormirse
minutoN:
        ld a,(siem)
        ld c,a
        ld a,(fase)
        dec a
        cp 2
        jr nc,mn1
        ld c,1
mn1:    push bc
        ld a,(ds)
        ld hl,(pdia)
        call tabla
        pop bc
        ld b,(hl)
        inc hl
        ld e,0                  ; e: 1 ya empezo alguna, 2 falta que termine alguna, 4 justo ahora
        inc b
        jr mn5
mn2:    push bc
        push hl
        call aver
        jr c,mn3                ; todavia no empieza
        ld a,e
        or 1
        ld e,a
mn3:    inc hl
        inc hl
        call aver
        jr nc,mn4
        ld a,e
        or 2
        ld e,a
mn4:    pop hl
        ld bc,12
        add hl,bc
        pop bc
mn5:    djnz mn2
        ld a,e
        and 3
        cp 3
        jr nz,mn6
        ld c,1
mn6:    ld a,c
        ld (desp),a
        bit 2,e
        ret z
        jr alarma
aver:   push hl                 ; compara ahora con la hora que esta en hl: acarreo si no ha llegado
        push de
        call apunta
        ex de,hl
        ld hl,(ahora)
        or a
        sbc hl,de
        pop de
        pop hl
        ret nz
        ld a,e
        or 4
        ld e,a
        ret

pintaP: call cuerpo
        call cinta
        @t CAB 18 36 "Pomodoro"
        call detalle
        ld a,(fase)
        or a
        jr nz,pp1
        @t PIE 18 178 "Flechas: minutos    ENTER: empezar"
        ld a,(psel)             ; los dos tiempos, con el elegido encendido
        or a
        ld a,68
        jr z,pp0
        ld a,90
pp0:    ld (ry),a
        ld hl,134
        ld (rx),hl
        ld hl,168
        ld (rw),hl
        ld a,17
        ld (rh),a
        call resalta
        ld a,(psel)
        or a
        ld hl,E_SEL
        jr z,pp2
        ld hl,E_TXT
pp2:    push hl
        @s "Trabajo"
        ex de,hl
        ld bc,(pmt)
        pop hl
        ld a,69
        call yfilaP
        ld a,(psel)
        or a
        ld hl,E_TXT
        jr z,pp3
        ld hl,E_SEL
pp3:    push hl
        @s "Descanso"
        ex de,hl
        ld bc,(pmd)
        pop hl
        ld a,91
        call yfilaP
        jp pp6
pp1:    bit 7,a
        jr nz,pp4
        @t PIE 18 178 "ENTER: pausa    DEL: terminar"
        jr pp5
pp4:    @t PIE 18 178 "ENTER: seguir    DEL: terminar"
pp5:    @p NEG 142 69
        ld a,(fase)
        @s "En pausa"
        bit 7,a
        jr nz,pp7
        dec a
        @s "Trabajando"
        jr z,pp7
        @s "Descansando"
pp7:    call texto
        call nuevo
        ld a,(fase)
        and 127
        dec a
        ld a,(pmd)
        @s "Luego, descanso de "
        jr z,pp8
        ld a,(pmt)
        @s "Luego, otro de "
pp8:    push af
        call pon
        pop af
        call num
        @p TXT 142 91
        call vuelca
        @t TXT 142 107 "minutos"
pp6:    call hoyP
        call nuevo
        @s "Hechos hoy: "
        call pon
        ld a,(pnum)
        call num
        @p GRI 142 136
        call vuelca
bolaP:  ld hl,24
        ld (bolx),hl
        ld a,68
        ld (boly),a
        xor a
        ld (bonda),a
        call cifras
        call nivelP
        ld a,(fase)
        or a
        @s "Pomodoro"
        jr z,bP1
        ld hl,ETIQ
        and 127
        call tabla
bP1:    call letrero
        jp bola
yfilaP:  push bc                 ; hl estilo, a fila, de nombre, c minutos
        push de
        push af
        call estilo
        pop af
        push af
        ld de,142
        call en
        pop af
        pop hl
        push af
        call texto
        call nuevo
        pop de
        pop bc
        push de
        ld a,c
        call num
        @s " min"
        call pon
        pop af
        ld de,250
        call en
        jp vuelca

; Los cinco signos de la burbuja: lo que falta del Pomodoro, o la hora
cifras: ld a,(fase)
        or a
        jr nz,ci2
        ld a,(enpom)
        or a
        jr z,ci1
        ld a,(pmt)              ; quieto: lo que duraria
        ld b,a
        ld c,0
        jr ci4
ci1:    ld a,(hr)
        ld b,a
        ld a,(mi)
        ld c,a
        jr ci4
ci2:    ld hl,(prest)
        ld b,0
        ld de,60
ci3:    or a
        sbc hl,de
        jr c,ci5
        inc b
        jr ci3
ci5:    add hl,de
        ld c,l
ci4:    ld a,b                  ; b:c
        call dosC
        ld (dig),hl
        ld a,10
        ld (dig+2),a
        ld a,c
        call dosC
        ld (dig+3),hl
        ld hl,dig
        ld a,(hl)
        or a
        ld a,0
        jr nz,ci6
        ld (hl),11              ; sin el cero de adelante, y todo un poco a la izquierda
        ld a,248
ci6:    ld (dcor),a
        ret
dosC:   ld l,0                  ; l, h = las dos cifras de a
do1:    sub 10
        jr c,do2
        inc l
        jr do1
do2:    add a,10
        ld h,a
        ret
; Desde que fila esta llena la burbuja
nivelP: ld a,(fase)
        and 127
        jr nz,nv1
        ld (nivel),a
        ret
nv1:    dec a
        ld a,(pmt)
        jr z,nv2
        ld a,(pmd)
nv2:    call porMin
        call octavo
        push hl
        ld hl,(prest)
        call octavo
        ex de,hl
        ld hl,0
        ld b,BOLA
nv3:    add hl,de
        djnz nv3
        pop de
        ld a,BOLA+1
nv4:    dec a
        jr z,nv5
        or a
        sbc hl,de
        jr nc,nv4
nv5:    ld (nivel),a
        ret
octavo: ld b,3
oc1:    srl h
        rr l
        djnz oc1
        ret

; La linea chica de la burbuja: el texto hl, centrado en LANCHO por LALTO, un byte por punto
letrero:
        push hl
        ld hl,LAB
        ld de,LAB+1
        ld bc,LANCHO*LALTO-1
        ld (hl),0
        ldir
        pop hl
        xor a
        call mide
        ld a,b
        or a
        ld a,0
        jr nz,lr1
        ld a,LANCHO
        sub c
        jr nc,lr0
        xor a
lr0:    srl a
lr1:    ld (lx),a
lr2:    ld a,(hl)
        inc hl
        cp 255
        ret z
        push hl
        call glifo
        ld b,(hl)
        inc hl
        ld a,(lx)
        ld c,a
        add a,b
        cp LANCHO+1
        jr nc,lr9
        ld (lx),a
        ld a,b                  ; bytes por renglon de la letra; los dos primeros renglones estan vacios
        add a,3
        srl a
        srl a
        ld e,a
        ld d,0
        add hl,de
        add hl,de
        push hl
        ld hl,LAB
        ld e,c
        add hl,de
        ex de,hl                ; de = donde va, hl = la letra, b = ancho
        pop hl
        ld c,LALTO
lr3:    push bc
        push de
lr4:    ld a,(hl)
        inc hl
        ld c,4
lr5:    rlca
        rlca
        push af
        and 3
        jr z,lr8
        cp 2                    ; 2 lleno, 1 medio: queda 2 y 3
        jr z,lr7
        ld a,3
lr7:    ld (de),a
lr8:    pop af
        inc de
        dec b
        jr z,lrA
        dec c
        jr nz,lr5
        jr lr4
lrA:    pop de
        push hl
        ld hl,LANCHO
        add hl,de
        ex de,hl
        pop hl
        pop bc
        dec c
        jr nz,lr3
        pop hl
        jr lr2
lr9:    pop hl
        ret

; Dibuja la burbuja en bolx, boly, con dos puntos de fondo alrededor. Arma cada fila en la RAM y la saca de una vez, para que no parpadee
bola:   ld hl,(bolx)
        ld (rx),hl
        ld a,(boly)
        ld (ry),a
        ld hl,BOLA+4
        ld (rw),hl
        ld a,l
        ld (rh),a
        call ventana
        ld a,BOLAP
        call pagina
        ld hl,8000h+1024
        ld (bsrc),hl
        call limpiaR
        xor a
        ld (cy),a
bo1:    cp BOLA+2
        call z,limpiaR
        cp 2
        jp c,bo8
        cp BOLA+2
        jp nc,bo8
        ld hl,(bsrc)
        ld de,RBUF+2
        ld bc,BOLA
        ldir
        ld (bsrc),hl
        sub 2+DIGY
        jr c,bo8
        cp DH
        jr nc,bo5
        ld l,a                  ; las cifras: DW puntos de ancho, 16
        ld h,0
        repite 4
        add hl,hl
        fin
        ld de,8000h+1024+(BOLA*BOLA)
        add hl,de
        ld (dgl),hl
        ld de,dig
        ld hl,DIGX
        ld b,5
bo2:    push bc
        push hl
        push de
        ld a,(dcor)
        add a,(hl)
        ld c,a
        ld a,(de)
        cp 11
        jr z,bo4
        ld hl,(dgl)
        ld de,DW*DH
        ld b,a
        inc b
        or a
        sbc hl,de
bo3:    add hl,de
        djnz bo3
        ex de,hl
        ld hl,RBUF+2
        add hl,bc
        ld b,DW
        call encima
bo4:    pop de
        pop hl
        pop bc
        inc hl
        inc de
        djnz bo2
        jr bo8
bo5:    sub LABY-DIGY
        jr c,bo8
        cp LALTO
        jr nc,bo8
        ld l,a                  ; la linea chica
        ld h,0
        repite 3
        add hl,hl
        fin
        ld d,h
        ld e,l
        repite 3
        add hl,hl
        fin
        add hl,de               ; por LANCHO, 72
        ld de,LAB
        add hl,de
        ex de,hl
        ld hl,RBUF+2+((BOLA-LANCHO)/2)
        ld b,LANCHO
        call encima
bo8:    ld de,C_BODY            ; el fondo de esta fila, y a la mitad con la orilla
        ld a,(bonda)
        or a
        jr z,bo9
        ld a,(boly)
        ld hl,cy
        add a,(hl)
        call nocheA
bo9:    ld (colf),de
        ld a,d
        and 0F7h
        ld d,a
        ld a,e
        and 0DEh
        ld e,a
        srl d
        rr e
        ld hl,ORILLA
        add hl,de
        ld (colo),hl
        ld a,(cy)
        sub 2
        ld hl,nivel
        cp (hl)
        ld h,80h
        jr nc,boA
        ld h,82h
boA:    ld de,RBUF
        ld b,BOLA+4
boB:    ld a,(de)
        inc de
        cp 2
        jr c,boD
        ld l,a
        ld a,(hl)
        out (lcdDat),a
        inc h
        ld a,(hl)
        out (lcdDat),a
        dec h
boC:    djnz boB
        ld hl,cy
        inc (hl)
        ld a,(hl)
        cp BOLA+4
        jp nz,bo1
        ret
boD:    push hl
        ld hl,(colf)
        or a
        jr z,boE
        ld hl,(colo)
boE:    ld a,h
        out (lcdDat),a
        ld a,l
        out (lcdDat),a
        pop hl
        jr boC
encima: ld a,(de)               ; pone encima de hl los puntos de de que no son 0
        inc de
        or a
        jr z,yen1
        ld (hl),a
yen1:    inc hl
        djnz encima
        ret
limpiaR:
        push af
        ld hl,RBUF
        ld b,BOLA+4
li1:    ld (hl),0
        inc hl
        djnz li1
        pop af
        ret
nocheA: ld l,a                  ; de = color del fondo del salvapantallas en la fila a
        ld h,0
        add hl,hl
        ld de,CIELOS
        add hl,de
        ld e,(hl)
        inc hl
        ld d,(hl)
        ret
DIGX:   db 10,26,38,50,66

; ---------------------------------------------------------------- Salvapantallas: la burbuja flota y rebota
salva:  xor a
        ld (son),a
        ld (enpom),a
        ld (cy),a
        call completo
        call ventana
flo1:    ld a,(cy)
        call nocheA
        ld c,lcdDat
        ld b,160
flo2:    out (c),d
        out (c),e
        out (c),d
        out (c),e
        djnz flo2
        ld hl,cy
        inc (hl)
        ld a,(hl)
        cp 240
        jr nz,flo1
        ld hl,112
        ld (bolx),hl
        ld a,60
        ld (boly),a
        ld a,1
        ld (bonda),a
        ld (svx),a
        ld (svy),a
flo3:    call letreroS
flo4:    ld hl,(bolx)            ; se mueve dos puntos de lado y uno de alto
        ld a,(svx)
        or a
        ld de,2
        jr nz,flo5
        ld de,0FFFEh
flo5:    add hl,de
        ld (bolx),hl
        ld a,h
        or l
        ld a,1
        jr z,flo6
        ld de,320-BOLA-4
        or a
        sbc hl,de
        jr nz,flo7
        xor a
flo6:    ld (svx),a
flo7:    ld a,(svy)
        or a
        ld a,(boly)
        jr z,flo8
        inc a
        jr flo9
flo8:    dec a
flo9:    ld (boly),a
        ld b,1
        or a
        jr z,floA
        cp 240-BOLA-4
        jr nz,floB
        dec b
floA:    ld a,b
        ld (svy),a
floB:    call cifras
        call nivelP
        call bola
        ld a,255
        out (1),a
        xor a
        out (1),a
        ld b,30
floC:    djnz floC
        in a,(1)
        inc a
        jr nz,floF
        in a,(4)
        bit 3,a
        jr z,floF
        ld a,(fase)
        ld b,a
        push bc
        call tic
        pop bc
        ld a,(fase)
        cp b
        jr nz,flo3
        call hora
        ld hl,miant
        cp (hl)
        jr z,flo4
        ld (hl),a
        call minutoN
        ld a,(desp)
        or a
        jp nz,flo3
        ld a,1                  ; ya no hay por que seguir despierta
        ld (solo),a
        xor a
        ld (volver),a
        ld hl,^apagaS
        jp ve
floF:    call sueltas
        jr nz,floF
        xor a
        ld hl,^trasS
        jp ve
; Trabajo o Descanso; si no, la clase de ahora, o la fecha
letreroS:
        ld a,(fase)
        or a
        jr z,ls1
        ld hl,ETIQ
        and 127
        call tabla
        jp letrero
ls1:    call proxima
        ld a,(pj)
        or a
        jr nz,ls2
        ld a,(pn)
        or a
        jr z,ls2
        ld hl,(pp)
        ld de,4
        add hl,de
        call apunta
        jp letrero
ls2:    call fecha
        call nuevo
        ld a,(dm)
        call num
        @s " "
        call pon
        ld a,(ms)
        ld hl,MESCORTO
        call tabla
        call pon
        ld hl,buf
        jp letrero

; ---------------------------------------------------------------- Sonido por el puerto de enlace
; Grabaciones a 4 bits: cada medio byte cambia el nivel (0 a 200) segun lo grande que fue el cambio anterior. Empiezan y terminan en 0.
; En silencio el cable se queda abajo, para que una bocina con transistor no gaste; se suelta antes de llamar al sistema (normal).
; Cada muestra suena en dos pulsos y entre pulso y pulso siempre pasa el mismo tiempo: cola1 a cola4 duran igual.
; b = nivel, c = estado * 16, de = por donde va. Lo corta cualquier tecla nueva
suena:  ld hl,son
        ld b,(hl)
        ld (hl),0
        ld a,(soni)
        or a
        ret z
        ld a,NSON
        or a
        ret z
        ld hl,SONES-4
        ld de,4
su2:    add hl,de
        djnz su2
        ld a,(hl)
        ld (spag),a
        inc hl
        ld d,(hl)
        inc hl
        ld a,(hl)
        ld (sfpag),a
        inc hl
        ld a,(hl)
        ld (sfa),a
        push de
        call hojaS
        ld a,255
        out (1),a
        xor a
        out (1),a
        ld b,30
su3:    djnz su3
        in a,(1)
        ld (kini),a
        ld de,1801h             ; del reposo al nivel 0, poco a poco
        ld bc,16                ; hasta 15
        ld h,1
        call rampa
        ld b,27                 ; el ultimo pulso ya mide lo que los del sonido: si no, se oye un golpe
su4:    djnz su4
        pop de
        ld e,0
        ld bc,0
        xor a
        out (0),a
        repite 11
        nop
        fin
        jp cola4
; Pulsos con el cable suelto e de cada 52 partes, 24 de cada ancho, sumando h hasta llegar a c. Vuelve con el cable abajo.
; Las cuentas se hacen con el cable abajo, para que todos los pulsos del mismo ancho duren igual
rampa:  ld a,3
        out (0),a
        dec d
        jr nz,ra1
        ld d,24
        ld a,e
        add a,h
        ld e,a
        cp c
        ret z
ra1:    ld a,52
        sub e
        ld b,a
ra2:    djnz ra2
        xor a
        out (0),a
        ld b,e
ra3:    djnz ra3
        jr rampa
hojaS:  ld a,(spag)             ; pone su pagina y hasta donde llega en ella
        ld b,a
        call pagina
        ld a,(sfpag)
        cp b
        ld a,(sfa)
        jr z,hs1
        ld a,0C0h
hs1:    ld (sfin),a
        ret
        align 256
CORTA1: repite 100
        nop
        fin
        xor a
        out (0),a
        ld a,100
        sub l
        ld l,a
        inc h
        jp (hl)
        align 256
        repite 100
        nop
        fin
        in a,(1)
        ld hl,kini
        cp (hl)
        jp nz,teclaS
co1b:   repite 18
        nop
        fin
        ld a,b
        inc a
        srl a
        ld l,a
        ld h,CORTA2/256
        ld a,3
        out (0),a
        jp (hl)
        align 256
CORTA2: repite 100
        nop
        fin
        xor a
        out (0),a
        ld a,100
        sub l
        ld l,a
        inc h
        jp (hl)
        align 256
        repite 100
        nop
        fin
        ld a,(de)
        and 15
        or c
        ld l,a
        ld h,TABLAS/256
        ld a,(hl)
        add a,b
        ld b,a
        inc h
        ld c,(hl)
        inc de
        repite 12
        nop
        fin
        ld a,b
        nop
        srl a
        ld l,a
        ld h,CORTA3/256
        ld a,3
        out (0),a
        jp (hl)
        align 256
CORTA3: repite 100
        nop
        fin
        xor a
        out (0),a
        ld a,100
        sub l
        ld l,a
        inc h
        jp (hl)
        align 256
        repite 100
        nop
        fin
        in a,(4)
        and 8
        jp z,cortaS
        repite 20
        nop
        fin
        ld a,b
        inc a
        srl a
        ld l,a
        ld h,CORTA4/256
        ld a,3
        out (0),a
        jp (hl)
teclaS: cp 255                  ; soltar la de antes no cuenta
        jp nz,cortaS
        ld (kini),a
        jp co1b
finS:   ld a,(spag)
        ld hl,sfpag
        cp (hl)
        jp z,callaS
        inc a
        ld (spag),a
        push bc
        call hojaS
        pop bc
        ld de,8000h
        jp cola4
        align 256
CORTA4: repite 100
        nop
        fin
        xor a
        out (0),a
        ld a,100
        sub l
        ld l,a
        inc h
        jp (hl)
        align 256
        repite 100
        nop
        fin
        ld a,d
        ld hl,sfin
        cp (hl)
        jp z,finS
cola4:  ld a,(de)
        rrca
        rrca
        rrca
        rrca
        and 15
        or c
        ld l,a
        ld h,TABLAS/256
        ld a,(hl)
        add a,b
        ld b,a
        inc h
        ld c,(hl)
        nop
        nop
        ld a,b
        nop
        srl a
        ld l,a
        ld h,CORTA1/256
        ld a,3
        out (0),a
        jp (hl)
cortaS: call baja
        xor a
        ld (tec),a              ; y la tecla que lo corto cuenta
        dec a
        ld (tecn),a
        ret
callaS: repite 16               ; que el ultimo pulso mida lo que los demas
        nop
        fin
baja:   ld a,3
        out (0),a
        ld a,b                  ; de donde este al reposo: b/8 + b/32 + b/64 + 15
        srl a
        srl a
        srl a
        ld c,a
        srl a
        srl a
        ld e,a
        srl a
        add a,e
        add a,c
        add a,15
        ld e,a
        ld d,24
        ld h,255
        ld c,0
        ld a,41                 ; las cuentas ya gastaron parte de este pulso
        sub e
        jr nc,bj1
        ld a,1
bj1:    inc a
        ld b,a
        jp ra2
