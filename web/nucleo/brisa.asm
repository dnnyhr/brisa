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
LIBRE   equ 42DCh               ; _MemChk: hl = RAM libre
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
        ld (encal),a
        ld (pvis),a
        ld (pofu),a
        ld (todas),a
        ld (enini),a
        ld (nzon),a
        call cargar
        call cargaP
        call cargaS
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
        call efec
        xor a
        ld (quieto),a
        ld a,3
        ld hl,1038h             ; avanza en x y luego en y
        call lcdReg
        ld hl,^calibra
        call llama3
        ld a,(LPRIM)
        ld (sel),a
        call recuerda
        call ponS
        call hora
        ld (miant),a
        ld a,1
        ld (ritmo),a
        call leer               ; el ENTER con que se abrio no cuenta hasta que se suelte
        ld (tec),a
        xor a
        ld (cuadro),a
        ld (borra),a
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
        or a                    ; al volver de un juego el efecto ya esta: no crece otra vez
        ld a,1
        jr z,in3
        xor a
in3:    ld (efya),a
        ld a,2
        ld (efest),a
        ld a,(hayf)
        or a
        jp z,sinFondo
        ld a,(son)
        or a
        jp z,escritorio
; La pantalla de inicio, si se pidio
entrada:
        ld a,(inic)
        or a
        jp z,escritorio
        call usaTema
        ld a,3
        ld hl,^bienv
        jp ve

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
re1:    ld hl,(gtar)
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

; Sin un fondo entero no hay escritorio: lo dice, y sale con cualquier tecla o a los dos minutos
sinFondo:
        @c 0 0 320 120 #f7fcff
        @c 0 120 320 120 #f7fcff
        @t NEG 40 84 "Falta el fondo de Brisa"
        @t TXT 40 110 "Conecta la calculadora y, en la app"
        @t TXT 40 128 "de Brisa, usa "Guardar cambios"."
        ld hl,1000
sF1:    push hl
        call duerme
        call leer
        pop hl
        or a
        jp nz,fuera
        dec hl
        ld a,h
        or l
        jr nz,sF1
        jp fuera
escritorio:
        call usaTema
        call completo
        ld hl,efya              ; la primera vez, el fondo sale sin el efecto, y de ahi crece. Despues ya es parte del fondo
        ld a,(hl)
        ld (hl),1
        or a
        jr nz,esc1
        ld a,(anim)
        or a
        jr z,esc1
        ld a,(efnum)
        or a
        jr z,esc1
        xor a
        ld (efest),a
        ld (efpas),a
        ld (efcon),a
        ld (efesp),a
        ld (efhay),a
        ld (efacu),a
        call efTro              ; donde dice que puntos tapa
        ld de,3*PASOSF
        add hl,de
        call efCru
        ld (efpt),hl
        ld hl,^aparece
        call llama3
        jr esc2
esc1:    call efFin
        call fondo
esc2:    call marcar
        call barra
listo:  call widgets
        call marcaW
        xor a
        ld (enapp),a
        ld a,1
        ld (viva),a
bucle:  call zonasE
bu0:    call espera
        or a
        jr nz,b1
        call minuto
        jr bu0
b1:     cp 16
        jp nc,clicE
        cp 5                    ; CLEAR no sale de Brisa: para eso esta el menu
        jr z,bu0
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
        ld hl,LMOV-1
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
        jr b4
b3:     call desma
b4:     pop af
        ld (sel),a
        cp 6
        jr nc,b5
        ld a,(anim)
        or a
        call nz,mezcla
b5:     call marcar
        jp bucle
; Clic en el lugar A-16: lo elige, y si ya estaba elegido lo abre
clicE:  sub 16
        ld hl,sel
        cp (hl)
        jp z,entra
        push af
        call desmarca
        pop af
        ld (sel),a
        call marcar
        jp bucle
zonasE: call zona0              ; cada cosa del escritorio, con su numero
        xor a
zE1:    push af
        call hayL
        jr z,zE2
        pop af
        push af
        call rectA
        pop af
        push af
        call zonaA
zE2:    pop af
        inc a
        cp NLUGAR
        jr nz,zE1
        ret
; Los lugares: 0 a 5 accesos, 6 reloj, 7 clase, 8 pendiente, 9 pomodoro, 10 pecera, 11 tareas, 12 luna, 13 mes. Donde va cada uno, a donde lleva cada flecha desde el (254 nada, 255 menu) y que abre
; lo decide la app, y llega con el fondo: LSIT (columna, fila y un cero), LMOV, LAPP (que app abre cada acceso) y LDE (que acceso tiene cada app)
sitio:  add a,a                 ; hl = donde va A
        add a,a
        ld e,a
        ld d,0
        ld hl,LSIT
        add hl,de
        ret
hayL:   call sitio              ; z: en ese lugar no hay nada
        inc hl
        inc hl
        ld a,(hl)
        inc a
        ret
; Los cristales se escriben como si estuvieran en la orilla derecha, su lugar de fabrica; wox y woy dicen cuanto se movio el A
ponW:   push af
        call sitio
        ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        ld c,(hl)
        ld hl,-204
        add hl,de
        ld (wox),hl
        pop af
        ld e,a
        ld d,0
        ld hl,FABY-6
        add hl,de
        ld a,c
        sub (hl)
        ld (woy),a
        ret
FABY:   db 8,102,152,8,8,8,8,8
enC:    ld hl,(wox)             ; como en, pero en su cristal
        add hl,de
        ex de,hl
        ld hl,woy
        add a,(hl)
        call en
        ld hl,(wox)
        ld de,308
        add hl,de
        ld (lim),hl
        ret
minuto: ld a,1                  ; cambio el minuto: la pecera sigue igual, y la luna y el mes, si es el mismo dia
        ld (wmin),a
        call minutoT
        xor a
        ld (wmin),a
        ret
minutoT:
        call limpia             ; todos
        call widgets
marcaW: ld a,(sel)              ; el marco, solo si esta en un widget
        cp 6
        ret c
        jp marcar
; ENTER en el escritorio
entra:  ld a,(sel)
        cp 6
        jp z,calendario
        jr nc,ent3
        ld e,a
        ld d,0
        ld hl,LAPP
        add hl,de
        ld a,(hl)
ent1:   ld (app),a
        cp 8
        jp nz,abrir
ent4:   ld a,S_ABRE             ; la Calculadora
        ld (son),a
        ld a,4
        ld hl,^calcu
        jp ve
ent3:   cp 9
        jr nc,ent5
        cp 7
        ld a,6
        jr nz,ent1
ent2:   ld hl,sig               ; la clase que va despues
        ld a,(hl)
        xor 1
        ld (hl),a
        call limpiaC
        call marcar
        jp bucle
ent5:   jr z,ent7
        cp 11
        ld a,4                  ; las tareas
        jr z,ent1
        ld a,(sel)
        jr nc,ent6
        ld a,90                 ; los peces se alborotan
        ld (pzm),a
        jp bucle
ent6:   cp 13
        jp z,calendario
        ld hl,wlun              ; la luna: su nombre, o cuanto falta para que este llena
        ld a,(hl)
        xor 1
        ld (hl),a
        ld a,12
        call rectA
        call fondo
        call wLun
        call marcar
        jp bucle
ent7:   ld a,S_ABRE             ; el Pomodoro
        ld (son),a
        ld a,2
        ld hl,^pomo
        jp ve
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
menu:   ld a,(LTAPA)
        or a
        ld a,3                  ; sigue el segundero, pero no lo que crece
        jr z,me0
        xor a                   ; hay un cristal debajo del menu: nada se mueve hasta que se cierre
me0:    ld (viva),a
        xor a
        ld (mn),a
        ld a,PANILLO*4-8        ; el paso que abre el menu
        call animb
        call zona0
        ld a,1
        ld (zhov),a
        ld (zant),a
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
        ld a,(LTAPA)
        or a
        call z,minuto
        jr me2
me3:    cp 16
        jr nc,meZ
        cp 5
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
meZ:    sub 16
        ld hl,mn
        ld c,(hl)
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
        call deApp
        jr z,me10
        push af                 ; el seleccionador pasa a la app elegida, si tiene acceso
        call desmarca
        pop af
        ld (sel),a
me10:   call marcar
        ld a,(app)
        jp ent1
deApp:  ld a,(app)              ; a = el acceso de la app puesta. z: no tiene
        ld e,a
        ld d,0
        ld hl,LDE
        add hl,de
        ld a,(hl)
        cp 255
        ret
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
desma:  call rectSel            ; quita el marco: repone ese trozo del fondo
        jp fondo
quita:  ld a,PANILLO*4-4        ; y el que lo cierra
        call animb
        ld a,(LTAPA)
        or a
        ret z
        jp minutoT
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
        call zonaA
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
; ---------------------------------------------------------------- Cursor: una flecha que se mueve con las flechas del teclado
; curs = 1 si se usa; px, py = su punta; pvis = 1 si esta dibujada. Las pantallas dicen donde se puede hacer clic con zonaA, y espera vuelve con 16 mas la zona.
; pie = lo que vale un clic en la mitad izquierda y en la derecha de la franja de abajo
zona0:  ld hl,ZONAS             ; ninguna zona
        ld de,ZONAS+1
        ld bc,NZONAS*6-1
        ld (hl),0
        ldir
        ld hl,0
        ld (pie),hl
        xor a
        ld (nzon),a
        ld (zhov),a
        ld (zant),a
        ret
zonaA:  push hl                 ; la zona A es rx, ry, rw, rh
        push de
        push af
        ld hl,nzon
        cp (hl)
        jr c,zA1
        ld (hl),a
        inc (hl)
zA1:    add a,a
        ld e,a
        add a,a
        add a,e
        ld e,a
        ld d,0
        ld hl,ZONAS
        add hl,de
        ld de,(rx)
        ld (hl),e
        inc hl
        ld (hl),d
        inc hl
        ld a,(ry)
        ld (hl),a
        inc hl
        ld a,(rh)
        ld (hl),a
        inc hl
        ld de,(rw)
        ld (hl),e
        inc hl
        ld (hl),d
        pop af
        pop de
        pop hl
        ret
; Quita la flecha si esta puesta: hace falta antes de dibujar
sinFle: ld a,(pvis)
        or a
        ret z
        ld hl,^oculta
        jp llama3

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

; Ya crecio, o se tapo antes de terminar: desde aqui es el fondo
efFin:  ld a,(efest)
        or a
        ret nz
        ld (efcon),a
        ld (efesp),a
        ld (efhay),a
        ld h,a
        ld l,a
        ld (efdes),hl
        call esSig
        ld a,1
        jr nc,efF2
        inc a
efF2:   ld (efest),a
        ld a,PASOSF+EFCOLA      ; el primer destello, despues de un descanso
        ld (efcon),a
        ret
orilla: ld (rx),hl
        ld hl,2
        ld (rw),hl
        xor a
        ld (ry),a
        ld a,206
        ld (rh),a
        jp fondo
esSig:  ld a,(efnum)            ; sin acarreo si es sigilo
        cp EFSIG
        ret
abrir:  ld a,(efest)            ; si el efecto seguia creciendo, al cerrar ya estara completo: la ventana tapa todo menos las dos orillas
        or a
        jr nz,abr1
        call efFin
        ld hl,0
        call orilla
        ld hl,318
        call orilla
abr1:   call completo
        ld a,S_ABRE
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
        db 3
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
; Llama a hl, en la tercera o la cuarta pagina de programa, y vuelve a la de quien llama
llama3: ld d,3
        jr ll0
llama2: ld d,2
ll0:    ld a,(pagp)
        push af
        ld a,d
        ld de,ll1
        push de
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
        ld a,(enpom)
        or a
        call nz,sinFle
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
        ld hl,6*256
        ld (pie),hl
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
        cp 16
        jr nc,apZ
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
apZ:    sub 16                  ; clic en una casilla
        ld hl,tope
        add a,(hl)
        ld hl,hd
        cp (hl)
        jr z,ap9
        ld c,(hl)
        ld (hl),a
        jr ap6
ap9:    ld a,(hd)
        call modA
        jr c,ap8
        ld a,(hd)
        call ficA
        jp lanza
ap8:    ld a,S_ABRE             ; una de las de Brisa
        ld (son),a
        ld hl,3
        add hl,de
        ld a,(hl)
        inc hl
        call apunta
        jp ve
; de = ficha de la app A de Brisa (bit de su modulo, nombre, pagina, donde empieza, hoja, y su cuadro suelto y elegido). Sin acarreo: es del sistema
modA:   ld hl,nma
        cp (hl)
        ret nc
        ld e,a
        ld d,0
        ld hl,mlis
        add hl,de
        ld a,(hl)
        ld e,a
        add a,a
        add a,a
        add a,a
        add a,e
        ld e,a
        ld hl,MODAPP
        add hl,de
        ex de,hl
        scf
        ret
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
        xor a                   ; primero las que vienen con Brisa, si su modulo no esta apagado
        ld (nma),a
        ld (aik),a
        ld bc,NMODA*256
        ld hl,MODAPP
        ld de,mlis
bA2:    ld a,(mapag)
        and (hl)
        jr nz,bA3
        ld a,c
        ld (de),a
        inc de
        ld a,(nma)
        inc a
        ld (nma),a
bA3:    push de
        ld de,9
        add hl,de
        pop de
        inc c
        djnz bA2
        ld a,(nma)
        ld (napp),a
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
        ld hl,tope
        sub (hl)
        call zonaA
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
        call modA
        jr nc,cz8
        ex de,hl
        inc hl
        call apunta
        ld b,0
        jr cz4
cz8:    ld a,(it)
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
        ld a,(it)
        call modA
        pop hl
        jp nc,pintaJ
        ld hl,6                 ; las de Brisa llevan sus propios colores
        add hl,de
        ld c,(hl)
        inc hl
        ld a,(aik)
        or a
        jr z,cz6
        inc hl
cz6:    ld b,(hl)
        push bc
        ld a,c
        cp 255
        push af
        call z,coloresP
        pop af
        call nz,coloresH
        pop bc
        inc b
        ld hl,512-(AW*AH)
        ld de,AW*AH
cz7:    add hl,de
        djnz cz7
        call pintaJ
        jp coloresJ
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
        ld hl,6
        ld (pie),hl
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
        call zona0              ; clic en la mitad izquierda o en la derecha: otro mes. Afuera, cierra
        ld hl,PX
        ld (rx),hl
        ld hl,PWI/2
        ld (rw),hl
        ld a,PY
        ld (ry),a
        ld a,PHI
        ld (rh),a
        xor a
        call zonaA
        ld hl,PX+(PWI/2)
        ld (rx),hl
        ld a,1
        call zonaA
        ld hl,0
        ld (rx),hl
        ld hl,320
        ld (rw),hl
        xor a
        ld (ry),a
        ld a,208
        ld (rh),a
        ld a,2
        call zonaA
cd1:    call espera
        cp 18
        jr nz,cdF
        ld a,5
cdF:
        cp 16
        jr z,cd3
        cp 17
        jr z,cdS
        cp 5
        jr z,cd4
        cp 6
        jr z,cd4
        cp 2
        jr z,cd3
        cp 3
        jr nz,cd1
cdS:    ld a,(an)               ; mes que sigue; llega hasta 2099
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
        jp cd0
cd4:    ld hl,PX                ; cierra: repone lo que habia debajo
        ld (rx),hl
        ld a,PY
        ld (ry),a
        ld hl,PWI
        ld (rw),hl
        ld a,PHI
        ld (rh),a
        call fondo
        call minutoT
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
; NTAB = pagina y direccion de cada una, NLIS = las casillas ocupadas, nn = cuantas. nmod: 0 Notas, 1 Archivos, 2 Papelera.
; Las de la Papelera son iguales, de BrisaPA a BrisaPT: carp dice de cuales se trata
notas:  xor a
        jr ar0
archivos:
        ld a,1
ar0:    ld (nmod),a
        xor a
        ld (carp),a
        call marco
arV:    xor a
        ld (hd),a
        ld (tope),a
        call buscaN
        call mudo
ar1:    xor a
        ld (condel),a
        ld a,(salta)
        or a
        jp nz,cerrar
        ld a,(nn)               ; la primera fila es para escribir una nueva, ir a la Papelera o vaciarla
        inc a
        ld (ln),a
        ld hl,nmod
        bit 1,(hl)
        jr z,ar2
        cp 1
        jr nz,ar2
        call encab0
        @t TXT 18 60 "La Papelera está vacía."
        @t TXT 18 78 "Aquí llegan las notas que borres."
arW:    call espera
        cp 5
        jp z,ar9
        cp 6
        jp z,ar9
        jr arW
ar2:    call ajustaL
        call detalle
        ld hl,14*256+6
        ld (pie),hl
        ld a,(nmod)
        cp 2
        jr z,arP
        @t PIE 18 178 "ENTER: abrir     DEL: borrar"
        ld a,(nmod)
        ld hl,nn
        or (hl)
        cp 1
        jr nz,arQ
        ld a,(hl)
        or a
        jr nz,arQ
        @t TXT 18 82 "Lo que escribas en Notas se guarda aquí."
        jr arQ
arP:    @t PIE 18 178 "ENTER: recuperar     DEL: borrar"
arQ:    call listaN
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
        ld a,(nmod)
        cp 2
        jp z,recup
        call cargaN
        jp arE
ar7:    ld a,b
        cp 14
        jr nz,ar7b
        call li2
        jr ar6
ar7b:   ld a,(nmod)
        or a
        jr z,arN
        dec a
        jp nz,vacia
        ld a,2                  ; a la Papelera
arT:    ld (nmod),a
        srl a
        ld (carp),a
        xor a
        ld (condel),a
        call cuerpo
        jp arV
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
libreN: ld c,0                  ; c = la primera casilla libre
        ld hl,NTAB+2
arM:    ld a,(hl)
        or a
        ret z
        inc hl
        inc hl
        inc hl
        inc c
        jr arM
arL:    call libreN
        ld a,c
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
        ld a,(nmod)
        cp 2
        jr z,arB
        @s "¿Mover esta nota a la Papelera?"
        call pregun
        jr nz,arG
        ld a,1
        call pasa
        jr nc,arH
        @s "No cabe en la Papelera. ¿Borrarla?"
        call pregun
        jr nz,arG
        jr arI
arB:    @s "¿Borrar esta nota para siempre?"
        call pregun
        jr nz,arG
arI:    call normal
        call borraV
        call trasSis
arH:    ld a,S_BORRA
        ld (son),a
        jp arF
arG:    call cuerpo
        call buscaN
        call mudo
        jp ar1
; Pregunta hl sobre la nota ncas. z: si
pregun: push hl
        call cuerpo
        call detalle
        @t PIE 18 178 "ENTER: sí          CLEAR: no"
        ld hl,5*256+6
        ld (pie),hl
        @p NEG 18 40
        pop hl
        call texto
        @p TXT 18 60
        ld a,(ncas)
        call titulo
        call vuelca
        call esperaE
        cp 6
        ret
recup:  @s "¿Recuperar esta nota?"
        call pregun
        jr nz,arG
        xor a
        call pasa
        jp nc,arF
        call cuerpo
        @t NEG 18 40 "No se pudo recuperar"
        @t TXT 18 60 "Ya tienes 20 notas, o falta memoria."
        call esperaE
        jp arG
; Pasa la nota ncas a la carpeta A: 0 notas, 1 Papelera. Acarreo: no cabe, y todo queda igual
pasa:   ld b,a
        ld a,(carp)
        ld c,a
        ld a,(ncas)
        push bc
        push af
        push bc
        call cargaN
        pop bc
        ld a,b
        ld (carp),a
        call buscaN
        call mudo
        ld a,(nn)
        cp NOTASM
        ccf
        jr c,pas1
        call libreN
        ld a,c
        ld (ncas),a
        call guardaN
pas1:   pop bc                  ; b = la casilla de antes
        ld a,b
        ld (ncas),a
        pop bc
        ld a,c
        push af
        ld (carp),a
        call buscaN
        call mudo
        pop af
        ret c
        call normal
        call borraV
        call trasSis
        or a
        ret
vacia:  xor a
        ld (condel),a
        call cuerpo
        call detalle
        @t PIE 18 178 "ENTER: sí          CLEAR: no"
        ld hl,5*256+6
        ld (pie),hl
        @t NEG 18 40 "¿Vaciar la Papelera?"
        @t TXT 18 60 "Sus notas se borran para siempre."
        call esperaE
        cp 6
        jp nz,arG
        ld a,NOTASM
va1:    dec a
        ld (ncas),a
        push af
        call normal
        call borraV
        pop af
        or a
        jr nz,va1
        call trasSis
        jp arH
ar9:    xor a
        ld (condel),a
        ld a,(salta)
        or a
        jp nz,cerrar
        ld a,(nmod)             ; de la Papelera se vuelve a Archivos
        cp 2
        jp nz,cerrar
        ld a,1
        jp arT
esperaE:
        ld hl,(pie)
        ld a,h
        or l
        jr nz,eE0
        ld hl,5*256+6
        ld (pie),hl
eE0:    call espera             ; solo ENTER o CLEAR
        cp 5
        ret z
        cp 6
        jr nz,eE0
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
        cp 1
        @s "Calculadora  >  Notas"
        jp z,texto
        @s "Archivos  >  Papelera"
        jp nc,texto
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
deFila: ld a,(it)
        sub 1
        ret c
        ld hl,NLIS
        add a,l
        ld l,a
        ld a,(hl)
        or a
        ret
filaN:  ld de,18
        call enfila
        call deFila
        jr nc,fN1
        ld a,(nmod)
        cp 1
        @s "+  Escribir una nota"
        jp c,texto
        @s ">  Papelera"
        jp z,texto
        @s "x  Vaciar la Papelera"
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
        ld a,(carp)
        or a
        ret z
        ld a,80                 ; P de Papelera
        ld (OP1+6),a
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
        ld (tope),a
        inc a                   ; empieza en la primera nota, no en la Papelera
        ld (hd),a
        ld a,(nn)
        or a
        jr z,gS5
        inc a
        ld (ln),a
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
        jr c,gS5                ; la fila de la Papelera: vuelve a preguntar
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
        call foto
        jp efec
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
        cp 16
        jr nc,liZ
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
liZ:    sub 16                  ; clic en una fila: la elige, y si ya lo estaba vale ENTER. 7 y 8 son las flechas de arriba
        cp 7
        jr nc,liY
        ld hl,tope
        add a,(hl)
        ld hl,hd
        cp (hl)
        jr nz,li4
        ld a,6
        ret
liY:    ld a,(tope)
        jr nz,liX
        or a
        jr z,li2
        dec a
        jr li4
liX:    add a,7
        ld hl,ln
        cp (hl)
        jr nc,li2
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
        jp z,li2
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
        ld a,b
        call zonaA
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
        push de
        ld (rx),de
        ld hl,12
        ld (rw),hl
        ld a,34
        ld (ry),a
        ld a,22
        ld (rh),a
        ld a,c
        sub CUADRO-5
        call zonaA
        pop de
        ld a,36
        call en
        call nuevo
        pop bc
        ld a,c
        call car
        jp vuelca
en1:    ld hl,(lch)
        jp (hl)

        seccion comun
usaTema:                        ; el unico fondo que hay, el que envio la app
        ld a,FOTO
        ld (fpag),a
        ld a,PALF/256
        ld (pal),a
        ret

        seccion 0
; ---------------------------------------------------------------- Widgets del escritorio
limpia: ld a,6                  ; los cristales, sin lo que hay entre ellos
liA:    push af
        call tocaW
        jr z,liB
        pop af
        push af
        call rectA
        call fondo
liB:    pop af
        inc a
        cp NLUGAR
        jr nz,liA
        ret
tocaW:  ld c,a                  ; z: no hay que pintar el lugar A: no esta, o cambio el minuto y a el no le importa
        call hayL
        ret z
        ld a,(wmin)
        or a
        jr z,tw1
        ld a,c
        cp 10
        ret z
        cp 12
        jr c,tw1
        ld a,(dia)
        ld hl,wdia
        cp (hl)
        ret
tw1:    or 1
        ret
limpiaC:                        ; solo el de la clase
        call limC
        jp datosw
limC:   ld a,7
        call hayL
        ret z
        ld a,7
        call rectA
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
        call widgA
        jp widgB
widgA:  ld a,6
        call hayL
        jr z,datosw
        ld a,6
        call ponW
        call manos
        ld a,0FFh               ; el segundero se dibuja en el siguiente paso
        ld (sgv),a
        call letras
        jr datosw
letras: call fecha
        @p WID 0 0
        call nuevo
        ld a,(ds)
        ld hl,DIAMIN
        call tabla
        call pon
        @s " "
        call pon
        call diames
        ld hl,(wox)
        ld de,258
        add hl,de
        ex de,hl
        ld a,(woy)
        add a,77
        ld hl,buf
        jp centro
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
        ld a,7
        call hayL
        jp z,wi5
        ld a,7
        call ponW
        ld a,(pj)
        cp 0FFh
        jr nz,wi4
        @w WID 211 116 "Sin clases"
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
wi14:   @w WIL 211 106 "Libertad"
        @v WIN 211 124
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
wi19:   @v WIL 211 106
        call vuelca
        @v WID 211 124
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
wi5:    ld a,8
        call hayL
        ret z
        ld a,8
        call ponW
        call examen
        ld a,(eh)
        or a
        jr nz,wi6
        @w WID 211 157 "Libre"
        @w WIN 211 174 "Sin pendientes"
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
wi8:    @v WID 211 157
        call vuelca
        @v WIN 211 174
        ld a,4
        call campoP
        jp texto

; ---------- Los demas: pomodoro, pecera, tareas, luna y mes. Lo que no cambia de cada uno ya viene en el fondo
widgB:  call wPom
        call wPez
        call wTar
        call wLun
        call wMes
        ld a,(dia)
        ld (wdia),a
        ret

; Pomodoro: que hace y cuanto le falta
wPom:   ld a,9
        call hayL
        ret z
        ld a,9
        call ponW
        ld a,(fase)
        ld (wfas),a
        or a
        @s "Pomodoro"
        jr z,wp1
        rla
        @s "En pausa"
        jr c,wp1
        and 2
        @s "Trabajo"
        jr nz,wp1
        @s "Descanso"
wp1:    push hl
        @v WIL 242 13
        pop hl
        call texto
wpT:    call nuevo
        ld a,(prest)
        ld (wseg),a
        ld a,(fase)
        or a
        ld a,(pmt)
        ld c,0
        jr z,wp3
        ld hl,(prest)
        ld de,60
        ld b,0
wp2:    or a
        sbc hl,de
        jr c,wp4
        inc b
        jr wp2
wp4:    add hl,de
        ld c,l
        ld a,b
wp3:    push bc
        call num2
        @s ":"
        call pon
        pop bc
        ld a,c
        call num2
        @v WID 242 31
        jp vuelca
; Cada vuelta, en el escritorio: si cambio el segundo, los numeros; si paso a otra cosa, todo
wTic:   ld a,9
        call hayL
        ret z
        ld a,(fase)
        ld hl,wfas
        cp (hl)
        jr nz,wt1
        or a
        ret z
        ld a,(prest)
        ld hl,wseg
        cp (hl)
        ret z
        ld a,9
        call ponW
        call tapaW
        jr wpT
wt1:    ld a,9
        call ponW
        call tapaW
        ld a,9
        call rectA
        call fondo
        call wPom
        ld a,(sel)
        cp 9
        ret nz
        jp marcar
tapaW:  ld hl,(wox)             ; quita el cursor, si esta encima
        ld de,204
        add hl,de
        ld a,(woy)
        add a,8
        ld b,a
        ld a,108
        jp tapa

; Tareas: cuantas faltan y la primera
wTar:   ld a,11
        call hayL
        ret z
        ld a,11
        call ponW
        call pendientes
        ld a,(tn)
        or a
        jr nz,wr1
        @w WIL 211 13 "Todo listo"
        @w WIN 211 30 "Nada por hacer"
        ret
wr1:    call nuevo
        ld a,(tn)
        call num
        @s " por hacer"
        call pon
        @v WIL 211 13
        call vuelca
        @v WID 211 30
        ld hl,(tp)
        call apunta
        jp texto

; Luna: la edad sale de contar lunaciones de 29.53 dias; en treintaidosavos de dia son 945. Hace 36 cada 1063 dias, y tres treintaidosavos mas
wLun:   ld a,12
        call tocaW
        ret z
        ld a,12
        call ponW
        ld hl,(dia)
        ld de,1063
        ld b,255
wl1:    inc b
        or a
        sbc hl,de
        jr nc,wl1
        add hl,de
        repite 5
        add hl,hl
        fin
        ld de,718               ; la primera luna nueva
        add hl,de
        ld a,b
        add a,a
        add a,b
        ld e,a
        ld d,0
        or a
        sbc hl,de
        ld de,945
wl2:    or a
        sbc hl,de
        jr nc,wl2
        add hl,de
        push hl
        ld de,15                ; c = en cual de las 63 partes va: 0 nueva, 31 llena
        ld c,255
wl3:    inc c
        or a
        sbc hl,de
        jr nc,wl3
        ld a,(wlun)
        or a
        jr nz,wl6
        ld hl,LFAS-3
        ld de,3
wl4:    add hl,de
        ld a,c
        cp (hl)
        jr nc,wl4
        inc hl
        call apunta
        pop de
        call nuevo2
        jr wl8
wl6:    pop de                  ; cuanto falta para la llena
        ld hl,472+16
        or a
        sbc hl,de
        jr nc,wl7
        ld de,945
        add hl,de
wl7:    repite 3
        add hl,hl
        fin
        ld a,h                  ; entre 32
        push bc
        push af
        call nuevo
        pop af
        or a
        @s "Llena hoy"
        jr z,wl9
        dec a
        @s "Llena mañana"
        jr z,wl9
        inc a
        push af
        @s "Llena en "
        call pon
        pop af
        call num
        @s " d"
wl9:    call pon
        pop bc
wl8:    push bc
        @p WID 0 0
        call medioW
        ld a,(woy)
        add a,77
        ld hl,buf
        call centro
        pop bc
; La sombra, fila por fila: la orilla es el ancho de la fila por el coseno de la fase
        ld b,0
        ld hl,LCOS
        add hl,bc
        ld a,(hl)
        ld (pzg),a
        xor a
        ld (cn),a
ws1:    ld hl,LANC
        ld a,(cn)
        ld e,a
        ld d,0
        add hl,de
        ld b,(hl)               ; medio ancho
        push bc
        ld a,(pzg)
        ld e,a
        ld hl,0
ws2:    add hl,de
        djnz ws2
        add hl,hl
        pop bc
        ld a,c                  ; antes del cuarto creciente y despues del menguante, la sombra pasa de la mitad
        cp 16
        jr c,ws3
        cp 47
        jr nc,ws3
        ld a,b
        sub h
        jr ws4
ws3:    ld a,b
        add a,h
ws4:    jr z,ws6
        ld e,a                  ; e = largo de la sombra
        ld d,0
        ld (rw),de
        ld a,c
        cp 32
        ld a,0
        jr c,ws5
        ld a,b                  ; menguando, la sombra va a la derecha
        add a,a
        sub e
ws5:    sub b                   ; de -b a b
        push bc
        add a,64                ; para sumar sin signo
        ld e,a
        ld hl,204+54-64
        add hl,de
        ld de,(wox)
        add hl,de
        ld (rx),hl
        ld a,(woy)
        add a,17
        ld hl,cn
        add a,(hl)
        ld (ry),a
        ld a,1
        ld (rh),a
        ld de,C_NOCHE
        call cajaN              ; el cielo de la luna se queda de noche
        pop bc
        ld a,(rw)               ; y un punto a medias entre la luz y la sombra
        ld e,a
        ld a,b
        add a,a
        sub e
        jr c,ws6
        cp 2
        jr c,ws6
        push bc
        ld hl,(rx)
        ld d,0
        ld a,c
        cp 32
        jr c,ws7
        ld de,-1
ws7:    add hl,de
        ld (rx),hl
        ld hl,1
        ld (rw),hl
        ld de,C_PENUM
        call cajaN
        pop bc
ws6:    ld hl,cn
        inc (hl)
        ld a,(hl)
        cp 55
        jp nz,ws1
        ret
nuevo2: push hl                 ; buf = el texto hl
        call nuevo
        pop hl
        jp pon
medioW: ld hl,(wox)             ; de = el centro del cristal
        ld de,258
        add hl,de
        ex de,hl
        ret

; Mes: los dias en numeros chicos. Hoy, en un cuadro; los que tienen un pendiente, en verde
wMes:   ld a,13
        call tocaW
        ret z
        ld a,13
        call ponW
        call fecha
        ld a,(ms)
        ld (cmes),a
        ld hl,MESLARGO
        call tabla
        call nuevo2
        @p WID 0 0
        call medioW
        ld a,(woy)
        add a,13
        ld hl,buf
        call centro
        ld a,(dm)
        dec a
        ld e,a
        ld d,0
        ld hl,(dia)
        or a
        sbc hl,de
        ld (cdi),hl
        call semana
        ld (ccol),a
        ld a,(woy)
        add a,30
        ld (fy),a
wm1:    ld hl,(cdi)
        call fechaDe
        ld a,(ms)
        ld hl,cmes
        cp (hl)
        jp nz,fecha
        call hayPen
        ld hl,E_WIN
        jr nz,wm2
        ld hl,E_WIL
wm2:    call estilo
        call nuevo
        ld a,(dm)
        ld b,CHICO-1
wm3:    inc b
        sub 10
        jr nc,wm3
        add a,10+CHICO
        ld c,a
        ld a,b
        cp CHICO
        call nz,car
        ld a,c
        call car
        call medioM
        ld a,(fy)
        ld hl,buf
        call centro
        ld hl,(cdi)
        ld de,(dia)
        or a
        sbc hl,de
        call z,hoyM
        ld hl,(cdi)
        inc hl
        ld (cdi),hl
        ld a,(ccol)
        inc a
        cp 7
        jr c,wm4
        ld a,(fy)
        add a,10
        ld (fy),a
        xor a
wm4:    ld (ccol),a
        jr wm1
medioM: ld hl,(wox)             ; de = centro de la columna
        ld de,204+13
        add hl,de
        ld de,14
        ld a,(ccol)
        or a
        jr z,mm2
mm1:    add hl,de
        dec a
        jr nz,mm1
mm2:    ex de,hl
        ret
hoyM:   call medioM             ; un cuadro alrededor
        ld hl,-7
        add hl,de
        ld (rx),hl
        ld hl,14
        ld (rw),hl
        ld a,(fy)
        ld (ry),a
        ld a,1
        ld (rh),a
        call hm1
        ld a,(ry)
        add a,10
        ld (ry),a
        call hm1
        ld a,(fy)
        ld (ry),a
        ld hl,1
        ld (rw),hl
        ld a,11
        ld (rh),a
        call hm1
        ld hl,(rx)
        ld de,13
        add hl,de
        ld (rx),hl
hm1:    ld de,C_AMAR
        jp caja

; Pecera: dos peces que van y vienen. pez1 y pez2: columna, hacia donde va (1 a la derecha) y cuantos pasos lleva
wPez:   ld a,10
        call tocaW
        ret z
        ld a,10
        call ponW
        xor a
        call pzDib
        ld a,1
        jr pzDib
pzFic:  ld hl,pez1
        or a
        ld bc,54*256
        jr z,pf1
        ld hl,pez2
        ld bc,14*256+1
pf1:    ld a,(hl)               ; la primera vez
        or a
        ret nz
        ld (hl),b
        inc hl
        ld (hl),c
        dec hl
        ret
peces:  ld a,10
        call hayL
        ret z
        ld hl,pzt
        ld a,(hl)
        or a
        jr z,pzA
        dec (hl)
        ret
pzA:    ld (hl),RITPEZ
        ld a,10
        call ponW
        ld a,(pzi)
        xor 1
        ld (pzi),a
        call pzFic
        ld a,(pzm)
        or a
        ld c,1
        jr z,pzB
        dec a
        ld (pzm),a
        ld c,3
pzB:    inc hl
        ld a,(hl)
        dec hl
        or a
        ld a,(hl)
        jr nz,pzE
        sub c
        cp 9
        jr nc,pzG
        ld b,1
        jr pzH
pzE:    add a,c
        cp 68
        jr c,pzG
        ld b,0
pzH:    inc hl
        ld (hl),b
        dec hl
pzG:    ld (hl),a
        inc hl
        inc hl
        inc (hl)
        ld a,(pzi)
; El pez A, con el agua de alrededor: asi se borra solo donde estaba
pzDib:  ld (pzf),a
        call pzFic
        ld e,(hl)
        inc hl
        ld a,(hl)
        ld (pzg),a
        inc hl
        ld c,(hl)
        ld d,0
        ld hl,(wox)
        add hl,de
        ld de,201
        add hl,de
        ld (rx),hl
        ld a,c                  ; sube y baja un poco
        rrca
        rrca
        rrca
        and 7
        cp 5
        jr c,pz8
        ld b,a
        ld a,8
        sub b
pz8:    ld hl,woy
        add a,(hl)
        add a,21
        ld b,a
        ld a,c                  ; la cola: abierta, a medias, cerrada, a medias
        rrca
        rrca
        and 3
        cp 3
        jr nz,pz9
        ld a,1
pz9:    ld hl,PECES             ; los dos peces vienen con el fondo, en su ultima pagina
        ld de,PEZW*PEZH
        or a
        jr z,pz0
pzI:    add hl,de
        dec a
        jr nz,pzI
pz0:    ld a,(pzf)
        or a
        ld a,b
        jr z,pzJ
        ld de,PEZW*PEZH*3
        add hl,de
        add a,24
pzJ:    ld (ry),a
        ld (cy),a
        ld de,APAL              ; el cuadro, a la RAM: la Flash hace falta para el agua
        ld b,PEZH
pzK:    push bc
        push de
        ld bc,PEZW
        ld a,FOTO+11
        call verT               ; de = donde se ve; hl ya avanzo
        pop bc
        push hl
        ex de,hl
        ld d,b
        ld e,c
        ld bc,PEZW
        ldir
        pop hl
        pop bc
        djnz pzK
        ld hl,APAL
        ld a,(pzg)
        or a
        jr z,pzL
        ld hl,APAL+PEZW-1       ; hacia la derecha, cada fila al reves
pzL:    ld (pzs),hl
        ld hl,PEZW+6
        ld (rw),hl
        ld a,PEZH+2
        ld (rh),a
        ld (cn),a
        ld hl,(rx)              ; el cursor se quita solo si el pez pasa por ahi
        ld a,(ry)
        ld b,a
        ld a,PEZW+6
        call tapa
        call ventana
wpz1_:  ld a,(cy)
        call dirfila
        ld a,(cn)
        cp PEZH+2
        jr z,pzV
        dec a
        jr z,pzV
        ld a,(pal)
        ld h,a
        ld b,3
        call pzP
        exx
        ld hl,(pzs)
        ld bc,1
        ld a,(pzg)
        or a
        jr z,wpz2_
        ld bc,-1
wpz2_:  exx
        ld b,PEZW
pz3:    ld a,(de)
        inc de
        exx
        ld d,a
        ld a,(hl)               ; 0 es agua; si no, un color de los mismos del fondo
        add hl,bc
        or a
        jr nz,pz5
        ld a,d
pz5:    exx
        ld l,a
        ld a,(hl)
        out (lcdDat),a
        inc h
        ld a,(hl)
        out (lcdDat),a
        dec h
        djnz pz3
        ld b,3
        call pzP
        ld hl,(pzs)
        ld de,PEZW
        add hl,de
        ld (pzs),hl
        jr pz7
pzV:    call linea
pz7:    ld hl,cy
        inc (hl)
        ld hl,cn
        dec (hl)
        jr nz,wpz1_
        ret
; Los adornos que se mueven (la lampara, el CD y el vinil). Cada cuadro ya trae su pedazo de fondo: solo se copia. LADO tiene tres fichas de 11:
; x (2), y, ancho, alto, cuantos cuadros (0: no hay), cada cuantas vueltas, pagina, donde empieza (/256), y lo de aqui: lo que falta y el cuadro que va
adorna: ld hl,LADO
        call ador1
        ld hl,LADO+11
        call ador1
        ld hl,LADO+22
ador1:  push hl
        ld de,5
        add hl,de
        ld a,(hl)
        or a
        jr z,adF
        ld b,a
        inc hl
        ld c,(hl)
        inc hl
        inc hl
        inc hl
        ld a,(hl)
        or a
        jr z,ad1
        dec (hl)
adF:    pop hl
        ret
ad1:    ld (hl),c
        inc hl
        ld a,(hl)
        inc a
        cp b
        jr c,ad2
        xor a
ad2:    ld (hl),a
        ld c,a
        pop hl
        ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        ld (rx),de
        ld a,(hl)
        inc hl
        ld (ry),a
        ld e,(hl)
        inc hl
        ld d,0
        ld (rw),de
        ld a,(hl)
        ld (rh),a
        inc hl
        inc hl
        inc hl
        ld b,(hl)               ; su pagina
        inc hl
        ld h,(hl)
        ld l,0
        push bc
        ld b,a
        ld a,c                  ; de = ancho por alto; el cuadro c empieza c veces mas adelante
        push hl
        ld hl,0
ad3:    add hl,de
        djnz ad3
        ex de,hl
        pop hl
        or a
        jr z,ad5
ad4:    add hl,de
        dec a
        jr nz,ad4
ad5:    pop bc
        ld a,b
        ld (tpag),a
        push hl
        ld hl,(rx)              ; el cursor se quita solo si pasa por ahi
        ld a,(ry)
        ld b,a
        ld a,(rh)
        call tapa
        pop de
        jp pega
pzP:    ld a,(de)               ; b puntos de agua
        inc de
        ld l,a
        ld a,(hl)
        out (lcdDat),a
        inc h
        ld a,(hl)
        out (lcdDat),a
        dec h
        djnz pzP
        ret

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
        ld de,(wox)
        add hl,de
        ld (rx),hl
        ld hl,(ay)
        ld de,(dy)
        add hl,de
        ld (ay),hl
        call parte
        ld a,(woy)
        add a,l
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

        seccion comun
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
        push af
        ld a,(tinon)
        or a
        jr nz,eti1
        pop af
        ret
eti1:    push hl                 ; con otros colores: la letra, y el fondo liso o la franja entera
        ld hl,est+6
        call tinteM
        ld a,(est+1)
        or a
        jr nz,eti2
        ld hl,est+2
        call tinteM
        call tinteM
        jr eti4
eti2:    dec a
        jr z,eti4                ; sobre la foto
        ld hl,(tinq)            ; si es la misma franja de antes, ya esta
        ld de,(est+2)
        or a
        sbc hl,de
        jr z,eti3
        ld (tinq),de
        ex de,hl
        ld de,TINFR
        ld bc,64
        ldir
        ld hl,TINFR
        ld b,32
eti5:    call tinteM
        djnz eti5
eti3:    ld hl,TINFR
        ld (est+2),hl
eti4:    pop hl
        pop af
        ret
; El color de hl, tenido. hl queda en el que sigue. No toca bc
tinteM: ld e,(hl)
        inc hl
        ld d,(hl)
        call tinte
        ld (hl),d
        dec hl
        ld (hl),e
        inc hl
        inc hl
        ret
; de = el color que va en lugar de de. Solo cambian los azules: los que tienen mas azul que rojo. TINTA viene con el fondo (tonos.js):
; para cada nivel de verde, el color de los azules vivos y, 128 mas adelante, el de los grises azulados
tinte:  ld a,(tinon)
        or a
        ret z
tintS:  push hl
        ld a,d
        rrca
        rrca
        rrca
        and 31
        ld h,a
        ld a,e
        and 31
        sub h
        jr c,tnt2
        cp 2
        jr c,tnt2
        cp 6
        ld h,TINTA/256
        ld a,0
        jr nc,tnt1
        ld a,128
tnt1:    ld l,a
        ld a,d                  ; el verde, de 0 a 63
        and 7
        add a,a
        add a,a
        add a,a
        or l
        ld l,a
        ld a,e
        rlca
        rlca
        rlca
        and 7
        or l
        ld l,a
        ld d,(hl)
        set 6,l
        ld e,(hl)
tnt2:    pop hl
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
marco:  call zona0
        ld a,(rapido)           ; de una app a otra: sin animacion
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
        ld hl,DIBUJOS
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
        ld a,(tpag)
        bit 7,a
        jr nz,pg2
pg1:    call linea
        ld hl,cn
        dec (hl)
        jr nz,pg1
        ret
pg2:    ex de,hl                ; de la foto
pg3:    ld bc,(rw)
        ld a,(tpag)
        call verT
pg4:    push hl
        call linea
        ld hl,cn
        dec (hl)
        jr z,pg6
        ld hl,(rw)
        add hl,de
        ld bc,(sfe)
        or a
        sbc hl,bc
        pop hl
        jr z,pg5
        jr nc,pg3
pg5:    ld bc,(rw)
        add hl,bc
        jr pg4
pg6:    pop de
        ret
        seccion 0
; Encoge la ventana hacia su icono y vuelve al escritorio
cierra: ld a,S_CIERRA
        ld (son),a
        xor a
        ld (enpom),a
        ld (encal),a
        ld a,(salta)            ; se cerro con una tecla de la barra: sigue con esa
        or a
        jr z,ce1
        ld b,a
        xor a
        ld (salta),a
        ld a,b
        cp 13
        jp z,apaga
        cp 15                   ; con la X: solo cierra
        jr z,ce1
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
ce4:    ld b,1
        call anima
        call deApp              ; se abrio sin seleccionar su acceso: hay que reponerlo
        jr z,ce3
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
animb:  ld l,a                  ; A = paso por 4. Estan en la pagina ANIMP del fondo: dependen de donde va cada cosa
        ld h,0
        ld bc,4
        ld a,ANIMP
        call verT
        ex de,hl
        ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        ld b,(hl)
        ex de,hl
an1:    push bc
        ld bc,8
        ld a,ANIMP
        call verT
        push hl
        ex de,hl
        ld de,lbuf
        ld bc,8
        ldir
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
coloresH:                       ; la hoja A de dibujos
        add a,a
        add a,a
        ld e,a
        ld d,0
        ld hl,HOJAS
        add hl,de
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
        call tinte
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

cuerpo: call zona0
        ld hl,CUERPO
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
caja:   call tinte
cajaN:  push de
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
espera: call esB
        push af
        call sinFle
        pop af
        ret
esB:    ld a,(salta)
        or a
        jr z,es0
        ld a,5
        ret
es0:    ld a,(son)              ; lo que haya que sonar, ya con todo dibujado
        or a
        jr z,es8
        ld hl,^suena
        call llama2
es8:    ld a,(curs)
        or a
        jr z,esT
        ld hl,^puntero
        call llama3
        ld a,(pcod)
        or a
        ret nz
esT:    call leer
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
es4:    cp 6
        jr nz,esE
        ld a,(pvis)
        or a
        ld a,6
        ret z
        ld hl,^clic             ; con el cursor, ENTER es un clic: vale segun donde este
        call llama3
        ld a,(pcod)
        or a
        jp z,esB
esE:    bit 7,a
        jr nz,esL
        cp 16
        jr nc,esG
        cp 5
        jr nc,es6
esG:    ld hl,son
        ld (hl),S_CLIC
        ret
esL:    ld hl,pofu              ; al escribir, el cursor se esconde
        ld (hl),1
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
        call sinFle
        ld a,(enini)            ; la pantalla de inicio no tiene barra
        or a
        call z,barra
        xor a
        ret
es5:    ld a,(encal)
        or a
        call nz,^qGuarda        ; la Calculadora, que va en esta misma pagina
        xor a                   ; mucho rato sin teclas: se duerme, o pone el salvapantallas
        ld (quieto),a
        inc a
        ld (solo),a
        ld a,(enini)            ; esperando la clave, sale: asi, si se olvido, puede quitarse desde la computadora
        or a
        jr z,es11
        ld hl,(clave)
        ld a,h
        or l
        jp nz,fuera
es11:   ld a,(desp)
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
        jr z,es10
        ld a,9
es10:   ld b,a
        ld a,(encal)
        or a
        ld a,b
        jr z,es9
        ld a,10
es9:    ld (volver),a
        ld a,13
        jp es4
es3:    ld a,(viva)
        or a
        call nz,^paso           ; solo en el escritorio y el menu, que van en esa pagina
        jp esB

        seccion 0
; ---------------------------------------------------------------- Escritorio en movimiento
paso:   call wTic
        ld a,(anim)
        or a
        ret z
        ld hl,ritmo
        dec (hl)
        jr nz,pa3
        ld (hl),24
        ld a,6                  ; segundero, si hay reloj
        call hayL
        jr z,pa3
        ld a,6
        call ponW
        ld a,(sg)
        ld hl,sgv
        cp (hl)
        jr z,pa3
        ld a,(hl)
        cp 0FFh
        jr z,pa2
        ld c,a
        push bc
        ld hl,(wox)
        ld de,228
        add hl,de
        ld a,(woy)
        add a,13
        ld b,a
        ld a,60
        call tapa
        pop bc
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
pa3:    ld a,(viva)             ; con el menu abierto, lo que crece espera
        dec a
        ret nz
        call peces
        call adorna
        ld a,(anim)
        or a
        ret z
        ld a,(efnum)
        or a
        ret z
; ---------- El efecto. Ya terminado, es parte del fondo: lo dibuja la app. Solo crece la primera vez, al abrir Brisa: aparece pinta el fondo sin el, y
; aqui se va descubriendo por pasos. Los sigilo, ademas, tienen un destello que pasa de vez en cuando, y espera mientras se usa la calculadora.
; El formato, en escritorio.js. En cada vuelta se dibujan solo unos pocos tramos y se vuelve a mirar el teclado. Nunca pasa por el icono elegido ni por lo escrito
; efya: 1 si ya salio. efest: 0 crece, 1 con destellos, 2 quieto. efpas = pasos a la vista; efcon = por donde va el destello; efesp = si toca apagarlo;
; efqui = cuanto falta para seguir. efmod: 0 lo descubre, 2 lo pinta con destello
EFPAUSA equ 1500
efecto: ld a,(curs)
        or a
        jr z,ef4
        ld a,(pace)             ; el cursor va primero
        or a
        jr nz,ef3
ef4:    ld a,(tec)
        or a
        jr z,ef5
ef3:    ld hl,EFPAUSA
        ld (efqui),hl
        ret
ef5:    ld a,(efest)
        or a
        jr z,ef1
        dec a
        ret nz
        ld hl,(efqui)
        ld a,h
        or l
        jr z,ef1
        dec hl
        ld (efqui),hl
        ret
ef1:    ld a,(sel)              ; el icono elegido no se toca
        cp 6
        ld c,0
        jr nc,ef2
        call unBit
        ld c,a
ef2:    ld a,c
        xor 255
        ld (efsit),a
        ld a,(efhay)
        or a
        jr z,efE
        ld a,(efacu)            ; en treintaidosavos de tramo por vuelta
        ld hl,efvel
        add a,(hl)
        ld b,a
        and 31
        ld (efacu),a
        ld a,b
        rlca
        rlca
        rlca
        and 7
        ret z
        ld b,a
        call efPan
        jp efDib
; Que toca ahora
efE:    ld a,(efest)
        or a
        jr nz,efV
        call esSig
        jr nc,efC2
        ld hl,efpas             ; crece un paso
        ld a,(hl)
        cp PASOSF
        jp nc,efFin
        inc (hl)
        ld c,0
        jp efAbre
efC2:   ld a,(efcon)            ; el metal nace encendido y se enfria unos pasos despues
        cp PASOSF+EFCOLA
        jr c,efS2
        jp efFin
efV:    ld a,(efcon)            ; pasa un destello, y descansa
        cp PASOSF+EFCOLA
        jr nc,efR
efS2:   ld a,(efesp)            ; el destello de un paso, y luego se apaga el de unos antes
        xor 1
        ld (efesp),a
        ld hl,efcon
        jr z,efS3
        ld a,(hl)
        cp PASOSF
        ret nc
        ld c,2
        jp efRap
efS3:   ld a,(hl)
        inc (hl)
        sub EFCOLA
        ret c
        ld c,0
        jp efRap
efR:    ld hl,(efdes)
        inc hl
        ld (efdes),hl
        ld a,h
        cp 24                   ; unas 6000 vueltas
        ret c
        ld hl,0
        ld (efdes),hl
        xor a
        ld (efcon),a
        ld (efesp),a
        ret
; Prepara el paso A en el modo C; efRap, al doble de prisa
efRap:  call efAbre
        ld a,(efvel)
        add a,a
        jr c,efR2
        cp 224
        jr c,efR3
efR2:   ld a,223
efR3:   ld (efvel),a
        ret
efAbre: ld (efnp),a
        ld a,c
        ld (efmod),a
        ld bc,PASOSF*2          ; cuantos tramos por vuelta
        call efTab
        call lee
        ld (efvel),a
        ld a,(efnp)             ; y donde empieza
        ld c,a
        ld b,0
        call efTab
        call lee2
        ld a,d
        rlca
        rlca
        and 3
        push de
        call efTro
        pop de
        ld a,d
        and 3Fh
        ld d,a
        add hl,de
        call efCru
        ld (efpt),hl
        xor a
        ld (efgr),a
        inc a
        ld (efhay),a
        ret
efTab:  push bc                 ; hl = lo que hay en el lugar bc + el paso, desde el principio del efecto, con su pagina puesta
        xor a
        call efTro
        pop bc
        add hl,bc
        ld a,(efnp)
        ld c,a
        ld b,0
        add hl,bc
        jr efCru
efTro:  ld e,a                  ; pone la pagina del trozo A del efecto; hl = donde empieza
        add a,a
        add a,e
        ld e,a
        ld d,0
        ld hl,EFTAB
        add hl,de
        ld a,(hl)
        ld (efpag),a
        inc hl
        ld e,(hl)
        inc hl
        ld d,(hl)
        ex de,hl
        ld a,(efpag)
        jp fisica
; Un trozo puede empezar en una pagina de la Flash y seguir en la otra
efCru:  ld a,h
        cp 0C0h
        ret c
        sub 40h
        ld h,a
        ld a,(efpag)
        inc a
        ld (efpag),a
        jp fisica
; Ya cerca del final de la pagina, lo que sigue se lee de una copia en la RAM, que junta las dos
efCer:  ld a,h
        cp 0BFh
        ret c
        ld a,l
        cp 0E8h
        ret c
        push bc
        push de
        push hl
        ld de,-EFBUF
        add hl,de
        ld (efdel),hl
        pop hl
        ld de,EFBUF
        ld b,24
eR1:    call lee
        ld (de),a
        inc de
        djnz eR1
        ld hl,EFBUF
        pop de
        pop bc
        ret
efVue:  ld a,h                  ; y de la copia se vuelve al lugar que toca
        cp 0C0h
        ret c
        push de
        ld de,(efdel)
        add hl,de
        pop de
        ld a,h
        cp 0C0h
        ld a,(efpag)
        jp c,fisica
        jr efCru
efPan:  push bc                 ; la pantalla entera: despues basta con decir donde empieza cada tramo
        ld hl,0
        ld a,50h
        call lcdReg
        ld a,52h
        call lcdReg
        ld hl,239
        ld a,51h
        call lcdReg
        ld hl,319
        ld a,53h
        call lcdReg
        pop bc
        ret
unBit:  ld b,a                  ; A = el bit A
        inc b
        xor a
        scf
ub1:    rla
        djnz ub1
        ret
efVa:   ld a,(efgr)             ; z si ese grupo cae donde no hay que pintar
        rlca
        rlca
        rlca
        and 7
        push bc
        call unBit
        pop bc
        ld e,a
        ld a,(efsit)
        and e
        ret
; Hasta B tramos mas de lo que se dibuja. Deja en B los que sobraron
efDib:  xor a
        ld (rw+1),a
        ld a,(efpag)
        call fisica
        ld hl,(efpt)
        ld a,(efgr)
        or a
        jr z,gd1z
        call efVa               ; pudo elegirse ese icono mientras tanto
        jr nz,gd2z
gd0:    ld a,(efpag+1)
        ld (efpag),a
        call fisica
        ld hl,(efgua)
gd1z:    call efCer
        ld a,(hl)
        inc hl
        ld (efgr),a
        or a
        jr z,gd5z
        ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        call efVue
        push hl
        add hl,de               ; donde empieza el otro grupo: pagina y lugar
        ld a,(efpag)
        ld e,a
        ld a,h
        cp 0C0h
        jr c,gd6z
        sub 40h
        ld h,a
        inc e
gd6z:    ld (efgua),hl
        ld a,e
        ld (efpag+1),a
        pop hl
        call efVa
        jr z,gd0
gd2z:    ld a,(efgr)
        rrca
        rrca
        rrca
        rrca
        and 1
        ld (rx+1),a
gd3z:    call efCer
        ld a,(hl)
        or a
        inc hl
        jr z,gd4z
        call efTra
        djnz gd3z
        ld (efpt),hl
        ret
gd4z:    call efVue
        jr gd1z
gd5z:    ld (efhay),a
        ret
; Un tramo: A = cuanto baja * 64 + cuantos puntos, hl = lo que sigue
efTra:  push bc
        ld c,a
        and 63
        ld (rw),a
        ld a,c
        rlca
        rlca
        and 3
        cp 3
        jr nz,et1z
        ld a,(hl)
        inc hl
        jr et2z
et1z:   ld e,a
        ld a,(efy)
        add a,e
et2z:   ld (efy),a
        ld a,(hl)
        inc hl
        ld (rx),a
        push hl                 ; donde sigue el otro
        ld a,(pvis)
        or a
        call nz,efCur
        ld b,0
        ld a,20h
        ld hl,(efy)
        ld h,b
        call lcdReg
        ld a,21h
        ld hl,(rx)
        call lcdReg
        xor a
        out (lcdCmd),a
        ld a,22h
        out (lcdCmd),a
        ld a,(efy)
        call dirfila
        ld a,(efmod)
        or a
        jr nz,et10
        call linea
        jr etF
et10:   ld a,(rw)               ; la mitad del fondo mas la mitad del color del destello
        ld b,a
        exx
        ld de,(cdes)
        exx
        ld a,(pal)
        ld h,a
et11:   ld a,(de)
        inc de
        ld l,a
        ld a,(hl)
        srl a
        ld c,a
        inc h
        ld a,(hl)
        dec h
        rra
        and 0EFh
        exx
        add a,e
        ld l,a
        exx
        ld a,c
        res 7,a
        res 2,a
        exx
        adc a,d
        out (lcdDat),a
        ld a,l
        out (lcdDat),a
        exx
        djnz et11
etF:    ld a,(efpag)
        call fisica
        pop hl
        pop bc
        jp efVue
efCur:  ld hl,(rx)
        ld a,(efy)
        ld b,a
        ld a,(rw)
        call tapa
        ld a,(pvis)
        or a
        ret nz
        jp efPan
; Quita el cursor si toca el cuadro de A puntos que empieza en hl, b
tapa:   ld c,a
        ld a,(pvis)
        or a
        ret z
        ld a,(py)
        add a,17
        sub b
        ret c
        ld e,a
        ld a,c
        add a,17
        cp e
        ret c
        ex de,hl
        ld hl,(px)
        ld a,l
        add a,11
        ld l,a
        jr nc,tp1
        inc h
tp1:    or a
        sbc hl,de
        ret c
        ld a,h
        or a
        ret nz
        ld a,c
        add a,11
        cp l
        ret c
        jp sinFle
segundo:
        ld b,24
        ld a,1
        jp mano

        seccion comun
leer:   call mudo
        ld b,13
        in a,(4)                ; ON
        bit 3,a
        jp z,hay
        ld b,4
        ld a,(curs)             ; con el cursor, las flechas lo mueven a el
        or a
        jr nz,leC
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
leC:    ld a,0FDh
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
        ld c,a
        ld a,(todas)            ; si la pantalla pide todo el teclado: 128 mas la tecla, como en leeT
        or a
        jr nz,leT
        ld a,(pvis)
        or a
        ret z
        ld b,6                  ; 2ND tambien hace clic
        bit 5,c
        jr z,hay
        xor a
        ret
leT:    call leeT
        cp 255
        jr z,leN
        cp 4
        jr c,leN
        or 80h
        ret
leN:    xor a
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
        ld bc,(rw)
        call verT
        ld hl,(sfe)             ; cuantas filas mas hay seguidas, a lo seguro: tres cuartos de las paginitas de 256 que quedan
        or a
        sbc hl,de
        ld a,1
        jr c,df2                ; paso por la RAM: solo esta
        ld bc,(rw)
        sbc hl,bc
        srl h
        add a,h
        srl h
        add a,h
df2:    ld hl,fres
        cp (hl)
        ret nc
        ld (hl),a
        ret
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
rectA:  ld c,a                  ; lo mismo, del lugar A
        call sitio
        ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        ld a,(hl)
        ld (rx),de
        ld (ry),a
        ld a,c
        ld hl,PW
        ld c,PH
        cp 6
        jr c,rA1
        ld hl,108
        ld c,88
        jr z,rA1
        ld c,44
        cp 9
        jr z,rA1
        cp 11
        jr z,rA1
        cp 8
        jr c,rA1
        jr z,rA1
        ld c,88
rA1:    ld (rw),hl
        ld a,c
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
        ld hl,0C000h
        ld (mfi),hl
        call ventana
        ld a,(ry)
        ld (cy),a
        ld a,PH
        ld (cn),a
mz1:    ld hl,(mfi)             ; de la foto: recuerda su tramo aparte, porque se lee de dos lugares a la vez
        ld bc,PW
        add hl,bc
        ld de,(mfe)
        or a
        sbc hl,de
        jr z,mz5
        jr nc,mz7
mz5:    ld hl,(mptr)
        add hl,bc
        ld (mptr),hl
        ld hl,(mpp)
        ld a,h
        out (0Fh),a
        ld a,l
        out (7),a
        ld hl,(mfi)
        jr mz8
mz7:    ld a,(mpag)
        ld hl,(mptr)
        call verT
        ld (mptr),hl
        ld hl,(spag)
        ld (mpp),hl
        ld hl,(sfe)
        ld (mfe),hl
        ex de,hl
        ld bc,PW
mz8:    ld de,lbuf
        ldir
        ld (mfi),hl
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
; de = donde ver BC bytes de la foto desde HL, en su pagina A. hl queda despues.
; La foto va en trozos que pueden quedar en cualquier parte de la Flash. Donde esta cada uno se anota al abrir, y aqui se recuerda el tramo seguido
; en que se esta leyendo (pagina sa, de slo a shi): mientras no se salga de el, no hay que buscar nada. Solo los puntos partidos entre dos tramos pasan por la RAM
verT:   and 127
        res 7,h                 ; las fichas de los dibujos dicen 8000h en adelante
        ld (fpf),a
        ld e,a
        ld a,(sa)
        cp e
        jr nz,vt3
        ld de,(slo)
        or a
        sbc hl,de
        add hl,de
        jr c,vt3
        ld de,(shi)
        add hl,bc
        or a
        sbc hl,de
        jr c,vt1
        jr nz,vt2
vt1:    add hl,de
        push hl
        or a
        sbc hl,bc
        ld de,(sdel)
        add hl,de
        ex de,hl
        ld hl,(spag)
        ld a,h
        out (0Fh),a
        ld a,l
        out (7),a
        pop hl
        ret
vt2:    add hl,de
        or a
        sbc hl,bc
vt3:    call tramoF             ; otro tramo
        ld de,(shi)
        add hl,bc
        or a
        sbc hl,de
        jr c,vt1
        jr z,vt1
        add hl,de               ; partido
        push hl
        or a
        sbc hl,bc
        ld de,FILAB
        ld a,(fpf)
        call traeF
        ld de,FILAB
        pop hl
        ret
; El tramo seguido donde esta el lugar hl de la pagina fpf. No toca bc ni hl
tramoF: push bc
        push hl
        ld a,(fpf)
        ld (sa),a
        add a,a
        ld bc,0                 ; donde empieza su trozo
        bit 5,h
        jr z,trF1
        inc a
        ld b,20h
trF1:    call trozo
        ld a,(hl)
        inc hl
        ld e,(hl)
        inc hl
        ld d,(hl)
        ld h,d
        ld l,e
        or a
        sbc hl,bc
        ex de,hl                ; de = cuanto hay que sumar
        ld hl,0C000h            ; donde se acaba esa pagina de la Flash
        or a
        sbc hl,de
        ld (shi),hl
        ld (slo),bc
        ld h,b
        ld l,c
        ld bc,2000h
        add hl,bc
        ld b,h
        ld c,l                  ; bc = donde termina el trozo
        pop hl
        push hl
        push de
        ld de,(shi)
        or a
        sbc hl,de
        pop de
        jr c,trF2
        ld hl,(shi)             ; sigue en la otra pagina
        ld (slo),hl
        ld (shi),bc
        ld hl,0C000h
        add hl,de
        ex de,hl
        inc a
        jr trF3
trF2:    ld hl,(shi)
        sbc hl,bc               ; con acarreo: si son iguales da lo mismo
        jr c,trF3
        ld (shi),bc
trF3:    ld (sdel),de
        ld hl,(shi)
        add hl,de
        ld (sfe),hl
        ld e,a
        rlca
        and 1
        ld d,a
        ld a,e
        and 127
        ld e,a
        ld (spag),de
        pop hl
        pop bc
        ret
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
        jp entrada
; Del salvapantallas: al dormirse o de vuelta a lo que estaba abierto
trasS:  call completo
        xor a
        ld (solo),a
        ld (tec),a
        ld (salta),a
        ld (quieto),a
        ld (son),a
        ld a,(enini)
        or a
        jp nz,entrada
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
        cp 9
        jr z,trC
        ld (app),a
        jp abrir
trP:    ld a,2
        ld hl,^pomo
        jp ve
trC:    ld a,4
        ld hl,^calcu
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
mudo:   ld a,(mapag)            ; el cable en reposo, si hay sonidos
        and M_SONIDO
        ld a,0
        jr nz,mudo1
        ld a,CALLADO
mudo1:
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
; El fondo son 26 AppVars archivadas, de BrisaFA a BrisaFZ; el efecto, de una a cuatro, de BrisaEA a BrisaED. Aqui solo se anota donde estan
buscaFoto:
        ld a,70
        ld de,FTAB
        ld c,TROZOSF
        call buscaV
        sub TROZOSF
        sub 1
        sbc a,a
        ld (hayf),a
        ld a,69
        ld de,EFTAB
        ld c,4
        call buscaV
        ld (efn),a
        ret
buscaV: ld (bvl),a              ; hasta C, las de la letra A, en la tabla de. a = cuantas hay seguidas
        ld (bvt),de
        ld a,c
        ld (bvm),a
        xor a
bf1:    ld (fch),a
        ld hl,LAFOTO
        call nombra2
        ld a,(bvl)
        ld (OP1+6),a
        ld a,(fch)
        add a,65
        ld (OP1+7),a
        rst 28h
        dw BUSCAR
        jr c,bf2
        ld a,b
        or a
        jr z,bf2                ; en la RAM: quedo a medias
        ld hl,(bvt)
        ld (hl),a
        inc hl
        ld (hl),e
        inc hl
        ld (hl),d
        inc hl
        ld (bvt),hl
        ld a,(fch)
        inc a
        ld hl,bvm
        cp (hl)
        jr nz,bf1
        ret
bf2:    ld a,(fch)
        ret
; El trozo fch de la tabla bvt, con la marca A: que sea ese y de lo mismo que el primero. nz: no lo es. z: hl = lo que trae, y queda anotado
revisa: ld c,a
        ld a,(fch)
        ld e,a
        add a,a
        add a,e
        ld e,a
        ld d,0
        ld hl,(bvt)
        add hl,de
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
        ld a,c
        call marca
        pop bc
        ret nz
        call lee                ; que trozo es
        ld e,a
        ld a,(fch)
        cp e
        ret nz
        call lee2               ; de que fondo
        ld a,(fch)
        or a
        jr nz,ff2
        ld (idfo),de
ff2:    push hl
        ld hl,(idfo)
        or a
        sbc hl,de
        pop hl
        ret nz
apuntaV: ld a,(dpag)             ; donde empiezan sus puntos
        ld (bc),a
        inc bc
        ld a,l
        ld (bc),a
        inc bc
        ld a,h
        ld (bc),a
        xor a
        ret
; Revisa que todas sean del mismo fondo, y trae sus colores, sus lugares y su nombre
foto:   xor a
        ld (tinon),a
        ld hl,C_FRANJA
        ld (cfra),hl
        ld a,(hayf)
        or a
        ret z
        xor a
        ld (hayf),a
        dec a
        ld (sa),a               ; el tramo que recordaba ya no vale
        ld hl,FTAB
        ld (bvt),hl
        xor a
ff1:    ld (fch),a
        ld a,4Bh
        call revisa
        ret nz
        ld a,(fch)
        inc a
        cp TROZOSF
        jr nz,ff1
        ld de,PALF
        ld bc,512
        call leeN
        ld de,LUGAR
        ld bc,LLARGO
        call leeN
        ld de,FNOM
        ld bc,21
        call leeN
        ld a,1
        ld (hayf),a
        ld hl,TINTA9            ; los colores de las ventanas, si no son los de siempre
        ld de,TINTA
        ld bc,256
        ld a,ANIMP-FOTO
        call traeF
        ld hl,TINTA9+256
        ld de,tinon
        ld bc,1
        ld a,ANIMP-FOTO
        call traeF
        ld hl,0
        ld (tinq),hl
        ld de,C_FRANJA
        call tinte
        ld (cfra),de
        ret
leeN:   call lee                ; bc bytes de la Flash, desde hl, a de
        ld (de),a
        inc de
        dec bc
        ld a,b
        or c
        jr nz,leeN
        ret
; Lo mismo con el efecto: solo sirve si se hizo para este escritorio, porque crece entre sus iconos. efnum = cual es, o 0
efec:   xor a
        ld (efnum),a
        ld (efhay),a
        ld a,(hayf)
        or a
        ret z
        ld hl,EFTAB
        ld (bvt),hl
        ld a,(efn)
        or a
        ret z
        xor a
        ld (fch),a
        ld a,46h
        call revisa
        ret nz
        call lee
        ld (ebn),a
        call lee
        ld (ebc),a
        ld b,a
        ld a,(efn)
        cp b
        ret c                   ; falta alguno
        call lee2
        push hl
        ld hl,(LHUE)
        or a
        sbc hl,de
        pop hl
        ret nz
        call lee2
        ld (cdes),de
        ld bc,EFTAB
        call apuntaV
        ld a,1
eb3:    ld hl,ebc
        cp (hl)
        jr nc,eb4
        ld (fch),a
        ld a,46h
        call revisa
        ret nz
        ld a,(fch)
        inc a
        jr eb3
eb4:    ld a,(ebn)
        ld (efnum),a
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
; Como quiere cada quien su Brisa va en la AppVar BrisaSis, que tambien escribe el editor:
;   marca BS, formato 1, cursor, pantalla de inicio, efecto, animaciones, encender directo, siempre encendida, sonidos, clave (2), modulos apagados y tres libres. Efecto: 0 quieto; si no, cual puso la app
cargaS: ld hl,0
        ld (smag),hl
        call buscaS
        ret nz
        ex de,hl
        ld de,smag
        ld bc,SLARGO
        ldir
        ret
ponS:   ld hl,(smag)            ; lo lleva a su lugar; la primera vez, lo que ya habia, con los sonidos apagados y la pantalla de inicio puesta
        ld de,MARCAS
        or a
        sbc hl,de
        jr nz,pS9
        ld a,(smag+2)
        cp 1
        jr nz,pS9
        ld hl,smag+3
        ld de,SDONDE
        ld b,7
pS7:    push bc
        ld a,(hl)
        inc hl
        push hl
        ld c,a
        ex de,hl
        ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        ld a,c
        ld (de),a
        ex de,hl
        pop hl
        pop bc
        djnz pS7
        ld a,(hl)
        ld (clave),a
        inc hl
        ld a,(hl)
        ld (clave+1),a
        inc hl
        ld a,(hl)
        ld (mapag),a            ; los modulos apagados
        and M_POMODORO
        jr z,pS8
        xor a
        ld (fase),a
pS8:    ld hl,160
        ld (px),hl
        ld a,110
        ld (py),a
        ld a,(lcdk)
        or a
        ret nz
        ld (curs),a
        ret
pS9:    xor a
        ld (mapag),a
        ld (curs),a
        ld (soni),a
        ld h,a
        ld l,a
        ld (clave),hl
        inc a
        ld (inic),a
        jr pS8
juntaS: ld hl,MARCAS            ; y lo junta para guardarlo
        ld (smag),hl
        ld a,1
        ld (smag+2),a
        ld hl,smag+3
        ld de,SDONDE
        ld b,7
ju1:    push hl
        ex de,hl
        ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        ld a,(de)
        ex de,hl
        pop hl
        ld (hl),a
        inc hl
        djnz ju1
        ld de,(clave)
        ld (hl),e
        inc hl
        ld (hl),d
        inc hl
        ld a,(mapag)
        ld (hl),a
        ld b,3
ju2:    inc hl
        ld (hl),0
        djnz ju2
        ret
SDONDE: dw curs,inic,burb,anim,auto,siem,soni
NSIS:   db 15h,66,114,105,115,97,83,105,115      ; BrisaSis
guardaS0:
        call juntaS
        call buscaS
        jr z,gs1
        ret nc
        ld hl,NSIS
        call nombra2
        ld hl,SLARGO
        rst 28h
        dw CREAR
        inc de
        inc de
gs1:    ld hl,smag
        ld bc,SLARGO
        ldir
        ret
buscaS: ld hl,NSIS
        call nombra2
        rst 28h
        dw BUSCAR
        jr nc,bs1
        or 1
        scf
        ret
bs1:    ld a,b
        or a
        ret nz
        ld a,(de)
        cp SLARGO
        ret nz
        inc de
        ld a,(de)
        inc de
        or a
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
        call guardaS0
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
        call zonaA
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
        jp nz,hr2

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
        cp 16
        jr nc,hrZ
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
hrZ:    sub 16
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
        cp 16
        jr nc,poZ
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
poW:    ld hl,pmt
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
poZ:    sub 16                  ; clic: 0 y 1 los dos tiempos, 2 y 3 menos y mas
        cp 2
        jr nc,poY
        ld (psel),a
        jr ypo1
poY:    ld b,a
        jr poW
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
        jp ypo1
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
        jp nz,pp1
        ld a,(curs)
        or a
        jr nz,ppC
        @t PIE 18 178 "Flechas: minutos    ENTER: empezar"
        jr ppB
ppC:    @t PIE 18 178 "ENTER: empezar"
        ld hl,6
        ld (pie),hl
        ld hl,134               ; donde se puede hacer clic
        ld (rx),hl
        ld hl,100
        ld (rw),hl
        ld a,68
        ld (ry),a
        ld a,17
        ld (rh),a
        xor a
        call zonaA
        ld a,90
        ld (ry),a
        ld a,1
        call zonaA
        ld hl,234
        ld (rx),hl
        ld hl,16
        ld (rw),hl
        ld a,68
        ld (ry),a
        ld a,39
        ld (rh),a
        ld a,2
        call zonaA
        ld hl,288
        ld (rx),hl
        ld a,3
        call zonaA
ppB:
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
        ld a,(curs)
        or a
        jr z,ppD
        ld hl,E_SEL
        call estilo
        ld a,(ry)
        inc a
        ld (fy),a
        ld de,240
        call en
        @s "<"
        call texto
        ld a,(fy)
        ld de,292
        call en
        @s ">"
        call texto
ppD:    ld a,(psel)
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
pp5:    ld hl,14*256+6
        ld (pie),hl
        @p NEG 142 69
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
        ld (encal),a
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
        ld a,(mapag)
        and M_SONIDO
        ret nz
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
        seccion 3
; ---------------------------------------------------------------- Cursor: dibujarlo, moverlo y hacer clic
; Para no perder lo que hay debajo, se lee de la memoria de la pantalla. lcdk = cuantas lecturas hacen falta hasta la parte alta del color; 0 = no se pudo
calibra:                        ; escribe dos puntos conocidos y mira como vuelven
        call toda
        ld hl,0
        ld (pcol),hl
        xor a
        ld (prow),a
        ld (lcdk),a
        ld (lcdr),a
        call apuntaL
        ld hl,1357h
        out (c),h
        out (c),l
        ld hl,8ACEh
        out (c),h
        out (c),l
        call apuntaL
        ld hl,lbuf
        ld b,7
cb1:    in a,(lcdDat)
        ld (hl),a
        inc hl
        djnz cb1
        ld hl,lbuf
        ld bc,6*256+1
cb2:    ld d,(hl)
        inc hl
        ld e,(hl)
        push hl
        ld hl,1357h
        or a
        sbc hl,de
        pop hl
        jr z,cb4
        push hl
        ld hl,0BB42h            ; con el rojo y el azul cambiados
        or a
        sbc hl,de
        pop hl
        jr z,cb3
        inc c
        djnz cb2
        jr cb5
cb3:    ld a,1
        ld (lcdr),a
cb4:    ld a,c
        ld (lcdk),a
        ld hl,1                 ; el segundo punto confirma
        ld (pcol),hl
        call leeP
        ld hl,8ACEh
        or a
        sbc hl,de
        ret z
cb5:    xor a
        ld (lcdk),a
        ld (curs),a
        ret
; de = color del punto pcol, prow
leeP:   call apuntaL
        ld a,(lcdk)
        ld b,a
lp0:    in a,(lcdDat)
        djnz lp0
        ld d,a
        in a,(lcdDat)
        ld e,a
        ld a,(lcdr)
        or a
        ret z
        ld a,e                  ; cambia rojo por azul
        and 1Fh
        rlca
        rlca
        rlca
        ld b,a
        ld a,d
        rrca
        rrca
        rrca
        and 1Fh
        ld c,a
        ld a,d
        and 7
        or b
        ld d,a
        ld a,e
        and 0E0h
        or c
        ld e,a
        ret
toda:   call completo
        jp ventana
apuntaL:                        ; la pantalla queda lista para leer o escribir en pcol, prow
        ld c,lcdDat
        xor a
        out (lcdCmd),a
        ld a,20h
        out (lcdCmd),a
        xor a
        out (lcdDat),a
        ld a,(prow)
        out (lcdDat),a
        xor a
        out (lcdCmd),a
        ld a,21h
        out (lcdCmd),a
        ld a,(pcol+1)
        out (lcdDat),a
        ld a,(pcol)
        out (lcdDat),a
        xor a
        out (lcdCmd),a
        ld a,22h
        out (lcdCmd),a
        ret
; FLECHA = tramos: fila, columna, cuantos y sus colores (0 orilla, 1 relleno); 255 al final. Aqui lee uno: b = cuantos. Acarreo: no hay mas
tramo:  ld a,(hl)
        inc hl
        cp 255
        ccf
        ret c
        ld b,a
        ld a,(py)
        add a,b
        ld (prow),a
        ld c,(hl)
        inc hl
        push hl
        ld b,0
        ld hl,(px)
        add hl,bc
        ld (pcol),hl
        pop hl
        ld b,(hl)
        inc hl
        or a
        ret
muestra:
        ld a,1
        ld (pvis),a
        call toda
        ld hl,FLECHA            ; guarda lo que va a tapar
        ld de,PBUF
mu1:    call tramo
        jr c,mu3
mu2:    push bc
        push de
        call leeP
        ld b,d
        ld c,e
        pop de
        ld a,b
        ld (de),a
        inc de
        ld a,c
        ld (de),a
        inc de
        push hl
        ld hl,(pcol)
        inc hl
        ld (pcol),hl
        pop hl
        inc hl
        pop bc
        djnz mu2
        jr mu1
mu3:    ld hl,FLECHA
mu4:    call tramo
        ret c
        call apuntaL
mu5:    ld a,(hl)
        inc hl
        or a
        ld de,C_MANO
        jr z,mu6
        ld de,0FFFFh
mu6:    out (c),d
        out (c),e
        djnz mu5
        jr mu4
; Puede tocar quitarla a medio dibujo (tapa): el cuadro que se estaba dibujando queda como estaba
oculta: ld hl,(rx)
        push hl
        ld hl,(rw)
        push hl
        ld a,(ry)
        ld h,a
        ld a,(rh)
        ld l,a
        push hl
        call ocQ
        pop hl
        ld a,l
        ld (rh),a
        ld a,h
        ld (ry),a
        pop hl
        ld (rw),hl
        pop hl
        ld (rx),hl
        ret
ocQ:    xor a
        ld (pvis),a
        call toda
        ld hl,FLECHA
        ld de,PBUF
ocA:    call tramo
        ret c
        call apuntaL
oc2:    inc hl
        ld a,(de)
        inc de
        out (lcdDat),a
        ld a,(de)
        inc de
        out (lcdDat),a
        djnz oc2
        jr ocA
; Una vuelta de espera con el cursor: lo muestra, y lo mueve si hay flechas apretadas. pcod = 16 mas la zona, si acaba de entrar en una y la pantalla lo pide
puntero:
        xor a
        ld (pcod),a
        ld a,0FEh
        call grupo
        xor 255
        and 15
        ld b,a                  ; 1 abajo, 2 izquierda, 4 derecha, 8 arriba
        jr nz,pt1
        ld (pace),a
        ld a,(pofu)             ; al escribir se esconde, hasta que se mueva
        or a
        ret nz
        ld a,(pvis)
        or a
        ret nz
        jp muestra
pt1:    xor a
        ld (pofu),a
        ld (quieto),a
        ld (solo),a
        ld a,(pvis)
        or a
        jr nz,pt2
        push bc
        call muestra
        pop bc
pt2:    ld hl,pace              ; un punto al tocar; si sigue apretada, espera un poco y luego va cada vez mas rapido
        inc (hl)
        jr nz,pt3
        dec (hl)
pt3:    ld a,(hl)
        ld c,1
        cp 2
        jr c,pt4
        cp 16
        jr c,ptR
        inc c
        cp 22
        jr c,pt4
        ld c,4
        cp 30
        jr c,pt4
        ld c,6
pt4:    ld hl,(px)
        ld d,0
        ld e,c
        bit 2,b
        jr z,pt5
        add hl,de
pt5:    bit 1,b
        jr z,pt6
        or a
        sbc hl,de
        jr nc,pt6
        ld hl,0
pt6:    ld de,309
        or a
        sbc hl,de
        add hl,de
        jr c,pt7
        ld hl,308
pt7:    ld a,(py)
        bit 0,b
        jr z,pt8
        add a,c
        cp 223
        jr c,pt8
        ld a,222
pt8:    bit 3,b
        jr z,pt9
        sub c
        jr nc,pt9
        xor a
pt9:    push hl
        push af
        call oculta
        pop af
        ld (py),a
        pop hl
        ld (px),hl
        call muestra
        ld a,(zhov)
        or a
        jr z,ptR
        call zonaP
        ld hl,zant
        cp (hl)
        jr z,ptR
        or a
        jr z,ptR
        ld (hl),a
        add a,15
        ld (pcod),a
ptR:    ld de,2900              ; unos 5 ms
pt10:   dec de
        ld a,d
        or e
        jr nz,pt10
        ret
; Un clic: pcod = la tecla que vale
clic:   ld a,(pvis)             ; sin flecha a la vista, ENTER es ENTER
        or a
        ld b,6
        jp z,clF
        ld a,(enini)
        or a
        jr nz,cl4
        ld a,(enapp)            ; la X de la ventana
        or a
        jr z,cl2
        ld a,(py)
        cp 21
        jr nc,cl2
        ld hl,(px)
        ld de,270
        or a
        sbc hl,de
        jr c,cl2
        ld de,39
        sbc hl,de
        jr nc,cl2
        ld a,15
        ld (salta),a
        ld b,5
        jr clF
cl2:    ld a,(py)               ; la barra
        cp 208
        jr c,cl4
        ld b,0
        ld hl,(px)
        ld a,h
        or a
        jr nz,clF
        ld a,l
        sub 8
        jr c,clF
        ld b,8
        cp 78
        jr c,clF
        sub 80
        jr c,cl0
        cp 124
        jr nc,cl0
cl3:    inc b
        sub 31
        jr nc,cl3
        jr clF
cl4:    call zonaP
        jr z,cl5
        ld hl,zant
        cp (hl)
        ld (hl),a
        jr nz,cl6
        ld a,(zhov)             ; donde la zona sigue a la flecha, ya esta elegida
        or a
        ld b,6
        jr nz,clF
        ld a,(hl)
cl6:    add a,15
        ld b,a
        jr clF
cl5:    ld hl,(pie)
        ld a,h
        or l
        jr z,cl7
        ld a,(py)
        sub 175
        cp 21
        jr nc,cl7
        ld b,l
        ld de,(px)
        ld a,d
        or a
        jr nz,cl8
        ld a,e
        cp 118
        jr c,clF
cl8:    ld b,h
        jr clF
cl7:    ld a,(zhov)             ; fuera del menu, lo cierra
        or a
        ld b,5
        jr nz,clF
        ld a,(nzon)             ; donde no hay nada que elegir ni preguntas, ENTER
        ld hl,pie
        or (hl)
        inc hl
        or (hl)
        ld b,6
        jr z,clF
cl0:    ld b,0
clF:    ld a,b
        ld (pcod),a
        ret
; A = 1 mas la zona en que esta la punta; cero si en ninguna
zonaP:  ld a,(nzon)
        or a
        ret z
        ld b,a
        ld c,1
        ld hl,ZONAS
zp1:    push hl
        ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        ld a,(py)
        sub (hl)
        jr c,zp2
        inc hl
        cp (hl)
        jr nc,zp2
        inc hl
        push hl
        ld hl,(px)
        or a
        sbc hl,de
        ex de,hl
        pop hl
        jr c,zp2
        ld a,(hl)
        inc hl
        ld h,(hl)
        ld l,a
        ex de,hl
        or a
        sbc hl,de
        jr nc,zp2
        pop hl
        ld a,c
        or a
        ret
zp2:    pop hl
        ld de,6
        add hl,de
        inc c
        djnz zp1
        xor a
        ret

; ---------------------------------------------------------------- Ajustes: un panel de control
ajustes:
        ld a,(mapag)            ; Sonidos, la ultima, solo si esta ese modulo
        and M_SONIDO
        ld a,NPANEL
        jr z,pcN
        sub CONSON
pcN:    ld (npan),a
        xor a
        ld (hd),a
        call marco
        jr pc0
pcV:    xor a                   ; de vuelta de una de sus partes
        ld (unclic),a
        ld a,(pcel)
        ld (hd),a
        call cuerpo
pc0:    call cinta
        @t CAB 18 36 "Panel de control"
        call detalle
        @t PIE 18 178 "ENTER: abrir"
        ld hl,6
        ld (pie),hl
        xor a
pc1:    push af
        call celdaP
        pop af
        inc a
        ld hl,npan
        cp (hl)
        jr nz,pc1
pc2:    call espera
        ld b,a
        cp 5
        jp z,cerrar
        cp 6
        jr z,pcE
        sub 16
        jr nc,pc4
        ld a,b
        dec a
        cp 4
        jr nc,pc2
        ld e,a                  ; flechas
        ld d,0
        ld hl,PASOP
        add hl,de
        ld a,(hd)
        add a,(hl)
        cp 128
        jr nc,pc2
        ld hl,npan
        cp (hl)
        jr c,pc3
        ld a,b
        dec a
        jr nz,pc2
        ld a,(hd)
        cp 4
        jr nc,pc2
        ld a,(npan)
        dec a
        jr pc3
pc4:    ld hl,hd                ; clic: elige, y si ya estaba elegida la abre
        cp (hl)
        jr z,pcE
pc3:    ld c,a
        ld a,(hd)
        ld b,a
        ld a,c
        ld (hd),a
        push bc
        ld a,b
        call celdaP
        pop bc
        ld a,c
        call celdaP
        jr pc2
PASOP:  db 4,255,1,252
pcE:    ld a,S_ABRE
        ld (son),a
        ld a,(hd)
pcE3:   ld (hd),a
        ld (pcel),a
        push af
        call cuerpo
        call cinta
        call detalle
        call nuevo
        @s "Panel de control  >  "
        call pon
        ld a,(hd)
        ld hl,PANELN
        call tabla
        call pon
        @p CAB 18 36
        call vuelca
        pop af
        ld hl,PARTES
        call tabla
        jp (hl)
PARTES: dw pantP,cursP,cuenP,enerP,equiP,soniP
; La casilla A, con su icono
celdaP: ld (it),a
        ld b,a
        and 3
        inc a
        ld hl,17-72
        ld de,72
cP1:    add hl,de
        dec a
        jr nz,cP1
        ld (axx),hl
        ld (rx),hl
        ld a,b
        cp 4
        ld a,55
        jr c,cP2
        ld a,115
cP2:    ld (ayy),a
        ld (ry),a
        ld hl,70
        ld (rw),hl
        ld a,59
        ld (rh),a
        ld a,b
        call zonaA
        ld hl,hd
        cp (hl)
        ld a,0
        ld de,C_BODY
        ld hl,E_TXT
        jr nz,cP3
        ld de,C_LITB
        call caja
        call redondea
        ld hl,rx
        inc (hl)
        ld hl,ry
        inc (hl)
        ld hl,68
        ld (rw),hl
        ld a,57
        ld (rh),a
        ld a,3
        ld de,C_LIT
        ld hl,E_MES
cP3:    ld (aik),a
        push hl
        call caja
        pop hl
        call estilo
        ld hl,(axx)
        ld de,35
        add hl,de
        push hl
        ld a,(it)
        ld hl,PANELN
        call tabla
        pop de
        ld a,(ayy)
        add a,45
        call centro
        ld a,(ayy)
        add a,1
        ld (ry),a
        ld hl,(axx)
        ld de,10
        add hl,de
        ld (rx),hl
        ld a,(aik)
        ld c,a
        ld a,(it)
        cp 3                    ; en las hojas hay uno mas, que ya no se usa
        jr c,iconoP
        inc a
; Icono A de las hojas, en rx, ry; c = 3 si va sobre una casilla elegida. Hay tres en cada hoja
iconoP: ld b,0FFh
iP1:    inc b
        sub 3
        jr nc,iP1
        add a,3
        add a,c
        inc a
        ld c,a
        push bc
        ld a,b
        call coloresH
        pop bc
        ld hl,AW
        ld (rw),hl
        ld a,AH
        ld (rh),a
        ld b,c
        ld hl,512-(AW*AH)
        ld de,AW*AH
iP2:    add hl,de
        djnz iP2
        jp pintaJ
; ---------- las partes del panel
; Lista de ln filas, con hd la elegida; lfn dibuja la fila it. Vuelve con 5, 6, o lo que no conoce. Con unclic = 1 un solo clic basta
listaP: ld hl,lfn
        ld (hl),e
        inc hl
        ld (hl),d
        ld hl,292
        ld (anc),hl
listaQ: xor a
lP1:    push af
        call filaQ
        pop af
        inc a
        ld hl,ln
        cp (hl)
        jr nz,lP1
lP2:    call espera
        or a
        jr z,lP2
        ld b,a
        cp 16
        jr nc,lP5
        cp 5
        ret nc
        cp 1
        ld a,(hd)
        jr z,lP3
        ld c,a
        ld a,b
        cp 4
        ret nz                  ; izquierda y derecha
        ld a,c
        or a
        jr z,lP2
        dec a
        jr lP4
lP3:    inc a
        ld hl,ln
        cp (hl)
        jr nc,lP2
lP4:    ld hl,hd
        ld c,(hl)
        ld (hl),a
        push af
        ld a,c
        call filaQ
        pop af
        call filaQ
        ld hl,(alca)            ; por si hay algo mas que poner al dia
        ld a,h
        or l
        call nz,irHL
        jr lP2
lP5:    sub 16
        ld hl,hd
        cp (hl)
        jr z,lP6
        ld c,a
        ld a,(unclic)
        or a
        ld a,c
        jr z,lP4
        ld c,(hl)
        ld (hl),a
        ld a,c
        call filaQ
lP6:    ld a,6
        ret
irHL:   jp (hl)
filaQ:  ld (it),a
        ld b,a
        add a,a
        add a,a
        add a,a
        add a,a
        add a,b
        add a,60
        ld (fy),a
        ld (ry),a
        ld hl,14
        ld (rx),hl
        ld hl,(anc)
        ld (rw),hl
        ld a,17
        ld (rh),a
        ld a,b
        call zonaA
        ld hl,hd
        cp (hl)
        jr nz,fP1
        call resalta
        ld hl,E_SEL
        jr fP2
fP1:    ld de,C_BODY
        call caja
        ld hl,E_TXT
fP2:    call estilo
        ld hl,(lfn)
        jp (hl)
; Una casilla marcada si A no es cero, y al lado el texto hl
casilla:
        push hl
        or a
        ld c,CUADRO
        jr z,cs1
        inc c
cs1:    push bc
        ld de,20
        call enfila
        call nuevo
        pop bc
        ld a,c
        call car
        call vuelca
        ld de,40
        call enfila
        pop hl
        jp texto
; Partes que solo encienden y apagan: A = la primera de AJNOM, B = cuantas
enerP:  ld bc,2*256
        jr conm
soniP:  ld bc,256+2
conm:   ld a,b
        ld (ln),a
        ld a,c
        ld (psub),a
        ld a,1
        ld (unclic),a
        xor a
        ld (hd),a
        ld hl,0
        ld (alca),hl
        @t PIE 18 178 "ENTER: cambiar"
        ld hl,6
        ld (pie),hl
        @p GRI 18 104
        ld a,(psub)
        srl a
        ld hl,AJDICE
        call tabla2
        ld a,(psub)
        srl a
        ld hl,AJDICE2
        call tabla
        ld a,122
        ld de,18
        push hl
        call en
        pop hl
        call texto
        ld de,filaC
        call listaP
cn1:    cp 5
        jp z,pcV
        cp 6
        jr nz,cn2
        ld a,(hd)
        call deAj
        ld a,(hl)
        xor 1
        ld (hl),a
        ld a,S_ABRE             ; si es el del sonido, para oirlo
        ld (son),a
cn2:    call listaQ
        jr cn1
tabla2: call tabla
        jp texto
filaC:  ld a,(it)
        ld hl,psub
        add a,(hl)
        ld hl,AJNOM
        call tabla
        push hl
        ld a,(it)
        call deAj
        ld a,(hl)
        pop hl
        jp casilla
deAj:   ld hl,psub
        add a,(hl)
        ld hl,LAJUS
        jp tabla
LAJUS:  dw auto,siem,soni
; ---------- Pantalla: una muestra del fondo y del efecto que envio la app, y si se mueven
pantP:  xor a
        ld (hd),a
        ld hl,0
        ld (alca),hl
        inc a
        ld (unclic),a
        ld a,1
        ld (ln),a
        ld hl,CUERPOM
        call cajas
        call muestraT
        @t GRI 18 112 "Fondo"
        @p TXT 70 112
        ld hl,184
        ld (lim),hl
        ld hl,FNOM
        call texto
        @t GRI 18 130 "Efecto"
        @p TXT 70 130
        ld a,(efnum)
        ld hl,EFNOM
        call tabla
        call texto
        @t GRI 18 152 "Se cambian desde la app."
        ld hl,filaE
        ld (lfn),hl
        ld hl,150
        ld (anc),hl
        @t PIE 18 178 "ENTER: cambiar"
        ld hl,6
        ld (pie),hl
pn3:    call listaQ
        cp 5
        jp z,pcV
        cp 6
        jr nz,pn3
        ld hl,anim
        ld a,(hl)
        xor 1
        ld (hl),a
        jr pn3
filaE:  ld de,164
        ld (lim),de
        ld a,(anim)
        @s "Animaciones"
        jp casilla
CUERPOM: db 4                   ; monitor: pie, cuello, marco y orilla
        dw 222
        db 152,5
        dw 36,C_GRIS
        dw 234
        db 144,8
        dw 12,C_GRIS
        dw 190
        db 74,72
        dw 100,C_MANO
        dw 192
        db 76,68
        dw 96,C_HUECO
muestraT:                       ; 80 por 60 puntos del fondo: uno de cada cuatro
        ld hl,200
        ld (rx),hl
        ld a,80
        ld (ry),a
        ld hl,80
        ld (rw),hl
        ld a,60
        ld (rh),a
        call ventana
        ld hl,0
        ld (rx),hl
        ld hl,320
        ld (rw),hl
        xor a
mT1:    ld (cy),a
        call dirfila
        ld a,(pal)
        ld h,a
        ld b,80
mT2:    ld a,(de)
        ld l,a
        ld a,(hl)
        out (lcdDat),a
        inc h
        ld a,(hl)
        out (lcdDat),a
        dec h
        inc de
        inc de
        inc de
        inc de
        djnz mT2
        ld a,(cy)
        add a,4
        cp 240
        jr nz,mT1
        ret
; ---------- Cursor
cursP:  ld a,2
        ld (ln),a
        ld a,1
        ld (unclic),a
        ld a,(curs)
        ld (hd),a
        ld hl,0
        ld (alca),hl
        @t PIE 18 178 "ENTER: usar"
        ld hl,6
        ld (pie),hl
        call diceC
        ld de,filaU
        call listaP
cuA:    cp 5
        jp z,pcV
        cp 6
        jr nz,cu2
        ld a,(hd)
        ld hl,curs
        cp (hl)
        jr z,cu2
        ld (hl),a
        or a
        jr z,cu3
        ld a,(lcdk)
        or a
        jr nz,cu3
        ld (hl),a               ; esta pantalla no se deja leer
        ld (hd),a
        @t AZU 18 140 "Esta pantalla no lo permite."
        jr cu2
cu3:    call diceC
cu2:    call listaQ
        jr cuA
diceC:  ld hl,18
        ld (rx),hl
        ld hl,284
        ld (rw),hl
        ld a,104
        ld (ry),a
        ld a,52
        ld (rh),a
        ld de,C_BODY
        call caja
        ld a,(curs)
        or a
        jr nz,dc1
        @t GRI 18 104 "Las flechas pasan de una cosa"
        @t GRI 18 122 "a la que tiene al lado."
        ret
dc1:    @t GRI 18 104 "Las flechas mueven el cursor."
        @t GRI 18 122 "ENTER o 2ND hacen clic."
        ret
filaU:  ld a,(it)
        ld hl,curs
        cp (hl)
        ld b,0
        jr nz,fu1
        inc b
fu1:    or a
        @s "Flechas"
        jr z,fu2
        @s "Cursor"
fu2:    ld a,b
        jp casilla
; ---------- Equipo
equiP:
        ld hl,22
        ld (rx),hl
        ld a,66
        ld (ry),a
        ld a,5
        ld c,0
        call iconoP
        @p NEG 86 62
        ld hl,VERSION
        call texto
        @t TXT 86 82 "TI-84 Plus C Silver Edition"
        @t TXT 86 99 "Procesador Z80 a 15 MHz"
        call normal             ; la memoria que dice el sistema, en KB
        rst 28h
        dw LIBRE
        di
        srl h
        srl h
        ld a,h
        push af
        call mudo
        call nuevo
        @s "RAM libre: "
        call pon
        pop af
        call num
        @s " KB"
        call pon
        @p TXT 86 116
        call vuelca
        call nuevo
        @s "Batería: "
        call pon
        ld a,(bat)
        call num
        @s " de 4"
        call pon
        @p TXT 86 133
        call vuelca
eq1:    call espera
        cp 5
        jp z,pcV
        cp 6
        jp z,pcV
        jr eq1
; ---------- Cuenta: pantalla de inicio, dibujo y clave
cuenP:  ld a,2
        ld (ln),a
        ld a,1
        ld (unclic),a
        xor a
        ld (hd),a
        ld hl,0
        ld (alca),hl
cn0:    @t PIE 18 178 "ENTER: cambiar"
        ld hl,6
        ld (pie),hl
        ld hl,24
        ld (rx),hl
        ld a,106
        ld (ry),a
        call usuario
        call nombreU
        push hl
        @p NEG 98 112
        pop hl
        call texto
        @t GRI 98 132 "Tu nombre y tu foto se cambian"
        @t GRI 98 148 "desde la computadora."
        ld de,filaK
        call listaP
ck1:    cp 5
        jp z,pcV
        cp 6
        jr nz,ck2
        ld a,(hd)
        or a
        jr nz,ck3
        ld hl,inic
        ld a,(hl)
        xor 1
        ld (hl),a
        jr nz,ck2
        ld h,a                  ; sin pantalla de inicio no se pide clave
        ld l,a
        ld (clave),hl
        ld a,1
        call filaQ
ck2:    call listaQ
        jr ck1
ck3:    call cambiaK
        call cuerpo
        call cinta
        call detalle
        @t CAB 18 36 "Panel de control  >  Cuenta"
        ld a,1
        ld (hd),a
        jp cn0
filaK:  ld de,20
        call enfila
        ld a,(it)
        ld hl,CUENTAN
        call tabla
        call texto
        ld de,200
        call enfila
        ld a,(it)
        or a
        jr nz,fk1
        ld a,(inic)
        or a
        @s "sí"
        jp nz,texto
        @s "no"
        jp texto
fk1:    ld hl,(clave)
        ld a,h
        or l
        @s "ninguna"
        jp z,texto
        @s "puesta"
        jp texto
; La foto de usuario, en rx, ry. La manda el editor en la AppVar BrisaUsu (marca BU, formato 1, colores y puntos); si no esta, va un dibujo
NFOT:   db 15h,66,114,105,115,97,85,115,117
usuario:
        ld hl,UW
        ld (rw),hl
        ld a,UW
        ld (rh),a
        call normal
        ld hl,NFOT
        call nombra2
        rst 28h
        dw BUSCAR
        di
        jr c,us3
        ld a,b
        ld (dpag),a
        ex de,hl
        call situa
        ld a,55h
        call marca
        jr nz,us3
        call lee
        dec a
        jr nz,us3
        ld de,APAL
        ld bc,512
us1:    call lee
        ld (de),a
        inc de
        dec bc
        ld a,b
        or c
        jr nz,us1
        push hl
        call ventana
        pop hl
        ld bc,UW*UW
us2:    call lee
        push hl
        ld l,a
        ld h,APAL/256
        ld a,(hl)
        out (lcdDat),a
        inc h
        ld a,(hl)
        out (lcdDat),a
        pop hl
        dec bc
        ld a,b
        or c
        jr nz,us2
        jp mudo
us3:    call mudo
        ld a,3
        call coloresH
        ld hl,512
        jp pintaJ
nombreU:                        ; hl = el nombre, sin la coma con que se saluda en Hoy
        ld hl,(pnom)
        ld a,(hl)
        inc hl
        inc hl
        cp 255
        ret nz
        @s "Mi calculadora"
        ret
; Pone, cambia o quita la clave
cambiaK:
        ld hl,(clave)
        ld a,h
        or l
        jr z,kk1
        @s "Escribe tu clave de ahora"
        call pideC
        ret c
        ld de,(clave)
        or a
        sbc hl,de
        jr nz,kkN
kk1:    @s "Escribe la clave nueva"
        call pideC
        ret c
        ld (clavN),hl
        ld a,h
        or l
        jr z,kk2                ; vacia: la quita
        @s "Escríbela otra vez"
        call pideC
        ret c
        ld de,(clavN)
        or a
        sbc hl,de
        jr nz,kkN
        ld a,1
        ld (inic),a
kk2:    ld hl,(clavN)
        ld (clave),hl
        ret
kkN:    call cuerpo
        @t NEG 18 46 "No es la misma clave"
        @t TXT 18 66 "No cambió nada."
kk3:    call espera
        cp 5
        ret z
        cp 6
        ret z
        jr kk3
pideC:  push hl                 ; pide una clave con el titulo hl. Acarreo: se arrepintio
        call cuerpo
        call detalle
        @t PIE 18 178 "ENTER: seguir     CLEAR: cancelar"
        @t GRI 18 114 "Hasta 8 números. Vacía: sin clave."
        @p NEG 18 46
        pop hl
        call texto
        ld hl,CAMPOK
        call cajas
        ld hl,76
        ld (kx),hl
        ld a,75
        ld (ky),a
        ld hl,6+(5*256)
        ld (pie),hl
        call limpiaK
pi2:    call teclaK
        cp 5
        scf
        ret z
        cp 6
        jr nz,pi2
        ld hl,(kh)
        ld a,(kn)
        or a
        jr nz,pi3
        ld h,a
        ld l,a
pi3:    or a
        ret
CAMPOK: db 2
        dw 68
        db 70,26
        dw 184,C_LITB
        dw 69
        db 71,24
        dw 182,0FFFFh
limpiaK:                        ; kh = huella de lo escrito, kn = cuantos numeros. Se dibuja un asterisco por cada uno en kx, ky
        ld hl,1505h
        ld (kh),hl
        xor a
        ld (kn),a
        ret
; Espera una tecla. Los numeros y DEL los atiende aqui
teclaK: ld a,1
        ld (todas),a
        call espera
        push af
        xor a
        ld (todas),a
        pop af
        cp 14
        jr z,tk3
        bit 7,a
        ret z
        and 127
        ld b,10
        ld hl,CIFRAS+9
tk1:    cp (hl)
        jr z,tk2
        dec hl
        djnz tk1
        ld a,254
        ret
tk2:    dec b                   ; b = el numero
        ld a,(kn)
        cp 8
        ld a,254
        ret z
        ld hl,(kh)              ; huella = huella * 33 + numero
        push hl
        add hl,hl
        add hl,hl
        add hl,hl
        add hl,hl
        add hl,hl
        pop de
        add hl,de
        ld e,b
        ld d,0
        add hl,de
        ld a,h
        or l
        jr nz,tk4
        inc hl
tk4:    ld (kh),hl
        ld hl,kn
        inc (hl)
        ld a,(hl)
        dec a
        push af
        call z,limpC
        pop af
        call lugarK
        push hl
        ld hl,E_CAMPO
        call estilo
        pop de
        ld a,(ky)
        call en
        @s "*"
        call texto
        ld a,254
        ret
tk3:    call limpiaK            ; DEL borra todo
        call limpC
        ld a,254
        ret
limpC:  ld hl,(kx)
        ld (rx),hl
        ld a,(ky)
        ld (ry),a
        ld hl,100
        ld (rw),hl
        ld a,16
        ld (rh),a
        ld de,0FFFFh
        jp caja
lugarK: ld e,a                  ; hl = donde va el asterisco A, de seis en seis
        add a,a
        add a,e
        add a,a
        ld e,a
        ld d,0
        ld hl,(kx)
        add hl,de
        ret
CIFRAS: db 32,33,25,17,34,26,18,35,27,19        ; del 0 al 9, como los lee leeT

; ---------------------------------------------------------------- Pantalla de inicio
; Detras va el fondo de pantalla limpio, que se guarda a la mitad (160 por 120) y aqui se agranda mezclando cada punto con sus vecinos.
; Todo esto usa el lugar de las notas: dos filas de colores de 161 palabras, y variables
FILA1   equ NOTA
FILA2   equ NOTA+336
lfil    equ NOTA+680            ; fila, de 0 a 119, y donde parar
lfin    equ NOTA+681
lpa     equ NOTA+682            ; las dos filas, que se turnan
lpb     equ NOTA+684
lpf     equ NOTA+686
lsp     equ NOTA+688
ltx     equ NOTA+698
lty     equ NOTA+700
lan     equ NOTA+701
lgp     equ NOTA+702
lx0     equ NOTA+704
lcol    equ NOTA+706
lum     equ NOTA+708
lkey    equ NOTA+709
lerr    equ NOTA+710
lado    equ NOTA+711
lvue    equ NOTA+712
FRANJA  equ 100                 ; desde esta fila va la franja de abajo, mas oscura
fondoL: ld a,b                  ; dibuja las filas b a c-1
        ld (lfil),a
        add a,a
        ld (ry),a
        ld a,c
        ld (lfin),a
        sub b
        add a,a
        ld (rh),a
        ld hl,0
        ld (rx),hl
        ld hl,320
        ld (rw),hl
        call ventana
        ld hl,FILA2
        ld (lpb),hl
        ld hl,FILA1
        ld (lpa),hl
        ld a,(lfil)
        call filaL
fl5:    ld hl,(lpa)
        call sacaL
        ld a,(lfil)
        inc a
        cp 120
        jr c,fl6
        dec a
fl6:    ld hl,(lpb)
        call filaL
        call mediaL
        ld hl,(lpa)
        call sacaL
        ld hl,(lpa)
        ld de,(lpb)
        ld (lpb),hl
        ld (lpa),de
        ld hl,lfil
        inc (hl)
        ld a,(lfin)
        cp (hl)
        jr nz,fl5
        ret
; de = donde ver lxn puntos del fondo limpio, desde la columna lxo de la fila A (a la mitad)
traeL:  ld c,0
        cp 100
        jr c,zfl1
        sub 100
        inc c
zfl1:    ld l,a                  ; por 160
        ld h,0
        add hl,hl
        add hl,hl
        add hl,hl
        add hl,hl
        add hl,hl
        ld d,h
        ld e,l
        add hl,hl
        add hl,hl
        add hl,de
        ld de,(lxo)
        add hl,de
        ld a,FOTO+10
        add a,c
        ld bc,(lxn)
        jp verT
filaL:  push af                 ; trae los colores de la fila A a hl
        ld de,322
        add hl,de
        ld (lpf),hl
        ld hl,0
        ld (lxo),hl
        ld l,160
        ld (lxn),hl
        call traeL
        ld hl,159               ; se guardan con la pila, del ultimo al primero; el ultimo va doble
        add hl,de
        ex de,hl
        ld a,(pal)
        ld h,a
        ld (lsp),sp
        ld sp,(lpf)
        exx
        ld b,160
        exx
        ld a,(de)
        ld l,a
        ld b,(hl)
        inc h
        ld c,(hl)
        dec h
        push bc
fl3:    ld a,(de)
        dec de
        ld l,a
        ld b,(hl)
        inc h
        ld c,(hl)
        dec h
        push bc
        exx
        dec b
        exx
        jp nz,fl3
        ld sp,(lsp)
        pop af
        cp FRANJA
        ret c
        ld hl,(lpf)             ; la franja: la mitad de la luz, y algo de azul
        ld de,-322
        add hl,de
        ld b,161
fl4:    ld a,(hl)
        and 0DEh
        ld e,a
        inc hl
        ld a,(hl)
        and 0F7h
        srl a
        ld d,a
        rr e
        push hl
        ld hl,(cfra)
        add hl,de
        ex de,hl
        pop hl
        ld (hl),d
        dec hl
        ld (hl),e
        inc hl
        inc hl
        djnz fl4
        ret
sacaL:  ld (lsp),sp             ; 320 puntos desde los 160 de hl: cada uno, y su mezcla con el que sigue
        ld sp,hl
        exx
        ld b,160
        exx
        pop de
sl1:    ld a,d
        out (lcdDat),a
        ld a,e
        out (lcdDat),a
        pop bc
        ld a,d
        xor b
        and 0F7h
        ld h,a
        ld a,e
        xor c
        and 0DEh
        ld l,a
        srl h
        rr l
        ld a,d
        and b
        ld d,a
        ld a,e
        and c
        ld e,a
        add hl,de
        ld a,h
        out (lcdDat),a
        ld a,l
        out (lcdDat),a
        ld d,b
        ld e,c
        exx
        dec b
        exx
        jp nz,sl1
        ld sp,(lsp)
        ret
mediaL: ld (lsp),sp             ; lpa = mezcla de lpa y lpb
        ld hl,(lpb)
        ld sp,(lpa)
        exx
        ld b,161
        exx
ml1:    pop de
        ld a,(hl)
        xor e
        and 0DEh
        ld c,a
        ld a,(hl)
        and e
        ld e,a
        inc hl
        ld a,(hl)
        xor d
        and 0F7h
        ld b,a
        ld a,(hl)
        and d
        ld d,a
        inc hl
        srl b
        rr c
        ld a,e
        add a,c
        ld e,a
        ld a,d
        adc a,b
        ld d,a
        push de
        inc sp
        inc sp
        exx
        dec b
        exx
        jp nz,ml1
        ld sp,(lsp)
        ret
; Texto hl, con el centro en de y en la fila A, directamente sobre el fondo: blanco con sombra
zletrero:
        ld (lty),a
        call mide
        srl b
        rr c
        ex de,hl
        or a
        sbc hl,bc
        ld (ltx),hl
        ex de,hl
        push hl
        call toda
        pop hl
let1:   ld a,(hl)
        cp 0FFh
        ret z
        inc hl
        push hl
        call glifo
        ld a,(hl)
        inc hl
        ld (lan),a
        ld (lgp),hl
        ld de,(ltx)
        inc de
        ld a,(lty)
        inc a
        ld bc,C_SOMBRA
        ld l,0
        call pasada
        ld de,(ltx)
        ld a,(lty)
        ld bc,0FFFFh
        ld l,1
        call pasada
        ld hl,(ltx)
        ld de,(lan)
        ld d,0
        add hl,de
        ld (ltx),hl
        pop hl
        jr let1
pasada: ld (prow),a             ; una letra de color bc en de, A; l = 1 sin su orilla
        ld (lx0),de
        ld (lcol),bc
        ld a,l
        ld (lum),a
        ld hl,(lgp)
        ld b,FH
zpT1:    push bc
        ld de,(lx0)
        ld (pcol),de
        ld a,(lan)
        ld b,a
        ld d,0
pT2:    ld a,d
        or a
        jr nz,pT3
        ld e,(hl)
        inc hl
        ld d,4
pT3:    dec d
        ld a,e
        sla e
        sla e
        and 0C0h
        jr z,pT5
        cp 40h
        jr nz,pT4
        ld a,(lum)
        or a
        jr nz,pT5
pT4:    push hl
        push bc
        call apuntaL
        ld hl,(lcol)
        out (c),h
        out (c),l
        pop bc
        pop hl
pT5:    push hl
        ld hl,(pcol)
        inc hl
        ld (pcol),hl
        pop hl
        djnz pT2
        ld a,(prow)
        inc a
        ld (prow),a
        pop bc
        djnz zpT1
        ret
; El dibujo que empieza en hl de la hoja puesta, en rx, ry, rw, rh, sin los puntos iguales al primero
zpintaT: push hl
        ld hl,(rx)
        push hl
        ld hl,(rw)
        push hl
        ld a,(ry)
        ld l,a
        ld a,(rh)
        ld h,a
        push hl
        call toda
        pop hl
        ld a,l
        ld (ry),a
        ld a,h
        ld (rh),a
        pop hl
        ld (rw),hl
        pop hl
        ld (rx),hl
        call deJ
        pop hl
        add hl,de
        ex de,hl
        ld a,(de)
        ld (lkey),a
        ld a,(ry)
        ld (prow),a
        ld a,(rh)
        ld b,a
pq1:    push bc
        ld hl,(rx)
        ld (pcol),hl
        ld a,(rw)
        ld b,a
pq2:    ld a,(de)
        inc de
        ld l,a
        ld a,(lkey)
        cp l
        jr z,pq3
        push bc
        call apuntaL
        ld h,APAL/256
        ld a,(hl)
        out (lcdDat),a
        inc h
        ld a,(hl)
        out (lcdDat),a
        pop bc
pq3:    ld hl,(pcol)
        inc hl
        ld (pcol),hl
        djnz pq2
        ld a,(prow)
        inc a
        ld (prow),a
        pop bc
        djnz pq1
        ret
; El marco de la foto, de lado A, con el centro en UCX, UCY
UCX     equ 160
UCY     equ 76
marcoU: ld (lado),a
        ld c,0
        ld de,C_MARO
        call capaU
        ld c,1
        ld de,C_MARC
capaU:  ld hl,CANTOS            ; un cuadro de esquinas redondas, c puntos mas adentro
        ld b,4
zcu1:    push bc
        push de
        ld a,(hl)               ; cuanto se mete de lado, y de arriba
        inc hl
        add a,c
        ld e,a
        ld a,(hl)
        inc hl
        add a,c
        ld d,a
        push hl
        ld a,(lado)
        srl a
        ld l,a
        ld a,UCX
        sub l
        add a,e
        ld (rx),a
        xor a
        ld (rx+1),a
        ld (rw+1),a
        ld a,UCY
        sub l
        add a,d
        ld (ry),a
        ld a,(lado)
        sub e
        sub e
        ld (rw),a
        ld a,(lado)
        sub d
        sub d
        ld (rh),a
        pop hl
        pop de
        push hl
        call caja
        pop hl
        pop bc
        djnz zcu1
        ret
CANTOS: db 5,0,3,1,1,3,0,5
bienv:  xor a
        ld (viva),a
        ld (enapp),a
        ld (salta),a
        ld (pvis),a
        ld (lerr),a
        inc a
        ld (enini),a
        call zona0
        ld bc,120
        call fondoL
        ld hl,RAYAF             ; el filo de la franja
        call cajas
        ld a,4
        call coloresH
        ld hl,22
        ld (rw),hl
        ld a,22
        ld (rh),a
        ld hl,290
        ld (rx),hl
        ld a,209
        ld (ry),a
        ld hl,512
        call zpintaT
        ld a,1
        call zonaA
        ld hl,UCX-(LW/2)
        ld (rx),hl
        ld hl,LW
        ld (rw),hl
        ld a,207
        ld (ry),a
        ld a,LH
        ld (rh),a
        ld hl,512+(22*22*2)
        call zpintaT
        ld a,(anim)             ; la foto se abre desde el centro
        or a
        jr z,bi1
        ld a,16
bi0:    push af
        call marcoU
        call pausa
        pop af
        add a,20
        cp 76
        jr nz,bi0
bi1:    ld a,76
        call marcoU
        ld hl,UCX-36            ; con brillo por dentro
        ld (rx),hl
        ld hl,72
        ld (rw),hl
        ld a,UCY-33
        ld (ry),a
        ld a,66
        ld (rh),a
        ld hl,B_MAR
        call grad
        ld hl,UCX-31
        ld (rx),hl
        ld hl,62
        ld (rw),hl
        ld a,UCY-31
        ld (ry),a
        ld a,62
        ld (rh),a
        ld de,C_MARO
        call caja
        ld hl,UCX-38
        ld (rx),hl
        ld hl,76
        ld (rw),hl
        ld a,UCY-38
        ld (ry),a
        ld a,76
        ld (rh),a
        xor a
        call zonaA
        ld hl,UCX-30
        ld (rx),hl
        ld a,UCY-30
        ld (ry),a
        call usuario
        call nombreU
        ld de,UCX
        ld a,118
        call zletrero
        ld hl,(clave)
        ld a,h
        or l
        ld hl,UCX-11
        jr z,bi3
        ld hl,CAMPOI
        call cajas
        ld hl,100
        ld (kx),hl
        ld a,144
        ld (ky),a
        call limpiaK
        call vacioK
        ld hl,209
bi3:    ld (rx),hl              ; la flecha
        ld hl,22
        ld (rw),hl
        ld a,22
        ld (rh),a
        ld a,141
        ld (ry),a
        ld a,2
        call zonaA
        ld a,4
        call coloresH
        ld hl,512+(22*22)
        call zpintaT
bi4:    ld hl,(clave)
        ld a,h
        or l
        jr z,bi5
        call teclaK
        push af
        ld a,(kn)
        or a
        push af
        call z,vacioK
        pop af
        ld hl,lerr
        jr z,bi7
        ld a,(hl)               ; al volver a escribir se quita el aviso
        or a
        jr z,bi7
        ld (hl),0
        ld bc,82*256+92
        call fondoL
bi7:    pop af
        jr bi6
bi5:    call espera
bi6:    cp 5
        jr z,biC
        cp 6
        jr z,biE
        cp 13
        jr z,biA
        cp 16
        jr z,biU
        cp 17
        jr z,biA
        cp 18
        jr z,biE
        jr bi4
biA:    ld hl,^apaga
        xor a
        jp ve
biC:    ld hl,(clave)           ; CLEAR borra lo escrito
        ld a,h
        or l
        jr z,bi4
        call tk3
        call vacioK
        jr bi4
biU:    ld hl,(clave)
        ld a,h
        or l
        jr nz,bi4
biE:    ld hl,(clave)
        ld a,h
        or l
        jr z,biS
        ld a,(kn)
        or a
        jr z,bi4
        ld de,(kh)
        sbc hl,de
        jr z,biS
        call tk3                ; no es esa
        call vacioK
        ld a,(lerr)
        or a
        jr nz,biN
        inc a
        ld (lerr),a
        @s "Esa no es la clave"
        ld de,UCX
        ld a,166
        call zletrero
biN:    ld a,S_NOTI
        ld (son),a
        jp bi4
biS:    ld a,(anim)             ; adentro
        or a
        call nz,vuela
        xor a
        ld (enini),a
        ld hl,^escritorio
        jp ve
vacioK: ld a,(kn)               ; el campo vacio dice que va ahi
        or a
        ret nz
        ld hl,E_VAC
        call estilo
        ld de,(kx)
        ld a,(ky)
        call en
        @s "Clave"
        jp texto
; Al entrar, los iconos llegan volando desde las orillas, los cristales entran por la derecha y la barra sube. VUELO trae, por cuadro, cuanto se ve
; de los cristales y de la barra y donde va cada icono; SILUETA, de donde a donde tiene puntos cada fila de cada icono
VTAM    equ 26
TMPB    equ NOTA                ; una fila del fondo limpio, y la que se arma
BUFB    equ NOTA+200
fx      equ NOTA+720            ; el cuadro que se pinta: lugar (puede quedar afuera), medidas, y que icono lleva (255: ninguno)
ufy     equ NOTA+722
fwi     equ NOTA+724
fhi     equ NOTA+725
fico    equ NOTA+726
flx     equ NOTA+727            ; hasta que columna
fsx     equ NOTA+729            ; cuantas columnas quedan afuera por la izquierda
fwv     equ NOTA+730            ; lo que si se ve
fxv     equ NOTA+731
fyr     equ NOTA+733
fnr     equ NOTA+734
byv     equ NOTA+735
fspa    equ NOTA+736
fsry    equ NOTA+739
lxo     equ NOTA+740
lxn     equ NOTA+742
vpt     equ NOTA+744
vcu     equ NOTA+746
vic     equ NOTA+747
vol     equ NOTA+748            ; un icono: donde estaba y adonde va
fsrx    equ NOTA+756
VUELO   equ NOTA+758            ; los cuadros, y de donde a donde tiene puntos cada fila del icono que toca: se traen del fondo
SILUETA equ NOTA+758+(VTAM*NVUELO)
vuela:  ld hl,(LVUE)
        ld de,VUELO
        ld bc,VTAM*NVUELO
        ld a,ANIMP-FOTO
        call traeF
        ld hl,86                ; se quita lo de en medio
        ld (fx),hl
        ld hl,36
        ld (ufy),hl
        ld hl,148*256+148
        ld (fwi),hl
        ld hl,320
        ld (flx),hl
        ld a,255
        ld (fico),a
        call cuadroF
        ld hl,(LHASTA)          ; si los cristales no estan a la derecha, los iconos pueden pasar por todas partes
        ld (flx),hl
        ld hl,VUELO
        xor a
vu1:    ld (vcu),a
        ld (vpt),hl
        or a
        jr z,vu3
        xor a                   ; borra lo que cada icono deja atras
vu2:    ld (vic),a
        ld hl,LNAC
        cp (hl)
        jr nc,vu3
        call ponV
        call uborraV
        ld a,(vic)
        inc a
        jr vu2
vu3:    xor a
vu4:    ld (vic),a
        ld hl,LNAC
        cp (hl)
        jr nc,vu7
        call ponV
        call iconoV
        ld a,(vic)
        inc a
        jr vu4
vu7:    ld hl,(vpt)
        ld e,(hl)
        inc hl
        ld c,(hl)
        ld a,e                  ; los cristales, si se movieron
        or a
        jr z,vu5
        push bc
        ld d,0
        ld (rw),de
        ld hl,320
        or a
        sbc hl,de
        ld (rx),hl
        ld a,7
        ld (ry),a
        ld a,191
        ld (rh),a
        call ventana
        ld hl,200
        ld (rx),hl
        call fondo+3
        pop bc
vu5:    ld a,c                  ; la barra
        or a
        jr z,vu6
        ld (rh),a
        ld a,240
        sub c
        ld (ry),a
        ld hl,0
        ld (rx),hl
        ld hl,320
        ld (rw),hl
        call ventana
        ld a,199
        ld (ry),a
        call fondo+3
vu6:    ld hl,(vpt)
        ld de,VTAM
        add hl,de
        ld a,(vcu)
        inc a
        cp NVUELO
        jp nz,vu1
        ret
ponV:   add a,a                 ; vol = donde estaba y adonde va el icono A
        add a,a
        add a,2
        ld e,a
        ld d,0
        ld hl,(vpt)
        add hl,de
        push hl
        ld de,-VTAM
        add hl,de
        ld de,vol
        ld bc,4
        ldir
        pop hl
        ld bc,4
        ldir
        ld hl,IHF*256+IWF
        ld (fwi),hl
        ld a,255
        ld (fico),a
        ret
uborraV: ld hl,(vol)             ; una franja de lado
        ld (fx),hl
        ld hl,(vol+2)
        ld (ufy),hl
        ld hl,(vol+4)
        ld de,(vol)
        ld b,IWF
        call uresta
        ld (fwi),a
        ld hl,(vol)
        call c,otroL
        ld (fx),hl
        ld a,(fwi)
        or a
        call nz,cuadroF
        ld a,IWF                ; y una de arriba o de abajo
        ld (fwi),a
        ld hl,(vol)
        ld (fx),hl
        ld hl,(vol+6)
        ld de,(vol+2)
        ld b,IHF
        call uresta
        ld (fhi),a
        ld hl,(vol+2)
        call c,otroL
        ld (ufy),hl
        ld a,(fhi)
        or a
        jp nz,cuadroF
        ret
otroL:  ld e,a                  ; se fue hacia el otro lado: hl + b - a
        ld a,b
        sub e
        ld e,a
        ld d,0
        add hl,de
        ret
uresta:  or a                    ; a = cuanto se movio, hasta b; acarreo si fue hacia atras
        sbc hl,de
        bit 7,h
        jr nz,ure1
        ld a,h
        or a
        ld a,b
        ret nz
        ld a,l
        cp b
        jr c,re0
        ld a,b
re0:    or a
        ret
ure1:    ex de,hl
        ld hl,0
        or a
        sbc hl,de
        ld a,h
        or a
        ld a,b
        jr nz,ure2
        ld a,l
        cp b
        jr c,ure2
        ld a,b
ure2:    scf
        ret
iconoV: ld hl,(LSIL)            ; su silueta
        ld de,IHF*2
        ld a,(vic)
        inc a
vu8:    dec a
        jr z,vu9
        add hl,de
        jr vu8
vu9:    ld b,d
        ld c,e
        ld de,SILUETA
        ld a,ANIMP-FOTO
        call traeF
        ld hl,(vol+4)
        ld (fx),hl
        ld hl,(vol+6)
        ld (ufy),hl
        ld a,(vic)
        ld (fico),a
; Pinta fwi x fhi puntos del fondo limpio en fx, ufy, con el icono fico encima
cuadroF:
        ld hl,(ufy)
        bit 7,h
        jr z,cf1
        ex de,hl
        ld hl,0
        or a
        sbc hl,de
        ld a,h
        or a
        ret nz
        ld a,(fhi)
        sub l
        ret z
        ret c
        ld (rh),a
        xor a
        ld (ry),a
        jr cf2
cf1:    ld a,h
        or a
        ret nz
        ld a,l
        cp 199
        ret nc
        ld (ry),a
        ld b,a
        ld a,199
        sub b
        ld hl,fhi
        cp (hl)
        jr c,cfA
        ld a,(hl)
cfA:    ld (rh),a
        ld l,0
cf2:    ld a,(fico)
        cp 255
        jr z,cfB
        push hl                 ; l = cuantas filas quedan arriba
        add a,a
        add a,a
        ld e,a
        ld d,0
        ld hl,LSIT
        add hl,de
        ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        ld a,(hl)
        ld hl,IXF
        add hl,de
        ld (fsrx),hl
        pop hl
        add a,IYF
        add a,l
        ld (fsry),a
        ld h,0
        add hl,hl
        ld bc,SILUETA
        add hl,bc
        ld (fspa),hl
cfB:    xor a
        ld (rw+1),a
        ld (fsx),a
        ld hl,(fx)
        bit 7,h
        jr z,cf3
        ex de,hl
        ld hl,0
        or a
        sbc hl,de
        ld a,h
        or a
        ret nz
        ld a,l
        ld (fsx),a
        ld a,(fwi)
        sub l
        ret z
        ret c
        ld hl,0
        jr cf4
cf3:    push hl
        ex de,hl
        ld hl,(flx)
        or a
        sbc hl,de
        ex de,hl
        pop hl
        ret z
        ret c
        ld a,d
        or a
        ld a,(fwi)
        jr nz,cf4
        cp e
        jr c,cf4
        ld a,e
cf4:    ld (rw),a
        ld (fwv),a
        ld (rx),hl
        ld (fxv),hl
        call ventana
        ld a,(ry)
        ld (fyr),a
        ld a,(rh)
        ld (fnr),a
        ld a,255
        ld (byv),a
cfL:    ld a,(fyr)
        srl a
        ld hl,byv
        cp (hl)
        jr z,cf6
        ld (hl),a
        ld hl,(fxv)
        srl h
        rr l
        ld (lxo),hl
        ld hl,(fwv)
        srl l
        ld h,0
        inc hl
        inc hl
        ld (lxn),hl
        call traeL
        ex de,hl
        ld de,TMPB
        ld bc,(lxn)
        ldir
        ld hl,TMPB
        ld de,BUFB
        ld a,(fwv)
        srl a
        inc a
        ld b,a
        ld a,(fxv)
        rra
        jr nc,cf8
        ld a,(hl)
        inc hl
        ld (de),a
        inc de
cf8:    ld a,(hl)
        inc hl
        ld (de),a
        inc de
        ld (de),a
        inc de
        djnz cf8
cf6:    ld a,(fico)
        cp 255
        jr z,cf9
        ld hl,fsry
        inc (hl)
        ld hl,(fspa)
        ld b,(hl)
        inc hl
        ld c,(hl)
        inc hl
        ld (fspa),hl
        ld a,(fsx)
        ld e,a
        ld a,b
        cp e
        jr nc,cfE
        ld b,e
cfE:    ld a,(fwv)
        add a,e
        cp c
        jr nc,cfF
        ld c,a
cfF:    ld a,c
        sub b
        jr z,cf9
        jr c,cf9
        ld d,a                  ; b = desde donde, d = cuantos, e = los que quedan afuera
        ld a,b
        sub e
        push de
        push bc
        jr z,cfG
        ld (rw),a               ; fondo a la izquierda
        ld de,BUFB
        call linea
cfG:    pop bc
        pop de
        push de
        push bc
        ld a,d
        ld (rw),a
        ld hl,(fsrx)
        ld e,b
        ld d,0
        add hl,de
        ld (rx),hl
        ld a,(fsry)
        dec a
        call dirfila            ; el icono
        call linea
        pop bc
        pop de
        ld a,b
        sub e
        add a,d                 ; y fondo a la derecha
        ld e,a
        ld a,(fwv)
        sub e
        jr z,cf7
        ld (rw),a
        ld d,0
        ld hl,BUFB
        add hl,de
        ex de,hl
        call linea
cf7:    ld a,(fwv)
        ld (rw),a
        jr cfH
cf9:    ld de,BUFB
        call linea
cfH:    ld hl,fyr
        inc (hl)
        ld hl,fnr
        dec (hl)
        jp nz,cfL
        ret
; La primera vez: el fondo entero, con el fondo limpio donde va el efecto. La app dice donde, fila por fila: cuantos tramos, y de cada uno cuantos puntos salta y cuantos tapa
aparece:
        call completo
        call ventana
        xor a
        ld (fyr),a
        ld h,a
        ld l,a
        ld (lxo),hl
        ld hl,160
        ld (lxn),hl
        ld a,255
        ld (byv),a
apN:    ld a,(fyr)
        call dirfila
        ex de,hl
        ld de,BUFB
        ld bc,320
        ldir
        ld a,(fyr)
        cp 206
        jr nc,apS
        srl a
        ld hl,byv
        cp (hl)
        jr z,apM
        ld (hl),a
        call traeL
        ex de,hl
        ld de,TMPB
        ld bc,160
        ldir
apM:    ld a,(efpag)
        call fisica
        ld hl,(efpt)
        call lee
        ld b,a
        ld de,0
        or a
        jr z,apF
apT:    push bc
        call lee
        add a,e
        ld e,a
        jr nc,apU
        inc d
apU:    call lee
        or a
        jr z,apW
        ld b,a
        push hl
apV:    ld h,d                  ; un punto: el de la mitad de chico
        ld l,e
        srl h
        rr l
        ld a,l
        add a,TMPB&255
        ld l,a
        ld a,h
        adc a,TMPB/256
        ld h,a
        ld c,(hl)
        ld hl,BUFB
        add hl,de
        ld (hl),c
        inc de
        djnz apV
        pop hl
apW:    pop bc
        djnz apT
apF:    ld (efpt),hl
        ld a,(dpag)
        ld (efpag),a
apS:    ld de,BUFB
        call linea
        ld hl,fyr
        inc (hl)
        ld a,(hl)
        cp 240
        jp nz,apN
        ret
RAYAF:  db 2
        dw 0
        db 199,1
        dw 320,C_MARO
        dw 0
        db 200,1
        dw 320,C_FILO
CAMPOI: db 2
        dw 95
        db 142,20
        dw 112,C_MARO
        dw 96
        db 143,18
        dw 110,0FFFFh
        seccion comun
; Calcula lo escrito atrapando los errores del sistema: cerr = 0 si salio bien. En la parte comun, como archiva
qAtrapa:
        xor a
        ld (cerr),a
        call normal
        ld hl,qA1
        call CONERR
        call ^qEvalua
        call SINERR
        jr qA2
qA1:    and 7Fh
        jr nz,qA3
        inc a
qA3:    ld (cerr),a
qA2:    di
        push iy
        pop hl
        ld a,(cmod)
        ld (hl),a
        ld hl,qA4
        ld a,4
        jp ve
qA4:    ret
        seccion 4
; ---------------------------------------------------------------- Calculadora
; Las cuentas las hacen las rutinas del sistema, con sus 14 cifras; lo demas es de aqui. Lo escrito es una lista de signos de un byte (los de QTOK en armar.js),
; con su largo delante. Todo vive donde las notas, que no se usan a la vez; las dos marcas dicen si sigue ahi al volver del salvapantallas
FSUMA   equ 406Fh
FRESTA  equ 406Ch
FMULT   equ 4081h
FDIV    equ 4096h
FINV    equ 4093h
FRAIZ   equ 4099h
FSEN    equ 40BAh
FCOS    equ 40BDh
FTAN    equ 40C0h
FASEN   equ 40E1h
FACOS   equ 40DBh
FATAN   equ 40DEh
FLN     equ 40A8h
FLOG    equ 40ABh
FEXP    equ 40B1h
OP2     equ 84B9h
TOPET   equ 60                  ; signos por linea
CMAG    equ NOTA
ctab    equ NOTA+2              ; 0 calcular, 1 grafica, 2 convertir
c2nd    equ NOTA+3
crad    equ NOTA+4              ; 1 en radianes
cerr    equ NOTA+5              ; lo que dijo el sistema, o 100 si esta mal escrito
ctok    equ NOTA+6              ; la linea que se escribe
ccur    equ NOTA+8              ; donde va el cursor de escribir
cini    equ NOTA+9              ; primer signo a la vista
etp     equ NOTA+10
esp0    equ NOTA+12
fsp     equ NOTA+14
eqd     equ NOTA+16
cniv    equ NOTA+17
nh      equ NOTA+18             ; cuentas en el historial
hrec    equ NOTA+19             ; la que se recupero con la flecha de arriba
cz      equ NOTA+20             ; acercamiento, de 0 a 5
cox     equ NOTA+21             ; centro de la grafica, en puntos
coy     equ NOTA+23
cvis    equ NOTA+25             ; 1 si se ve la grafica, 0 si se escribe la funcion
ccat    equ NOTA+26
cuni    equ NOTA+27
nsig    equ NOTA+28
nexp    equ NOTA+29
npun    equ NOTA+30
upn     equ NOTA+31
pneg    equ NOTA+33
gcol    equ NOTA+34
gant    equ NOTA+36
ghay    equ NOTA+38
qx0     equ NOTA+39
nuevoV  equ NOTA+41             ; 1: lo que se escriba reemplaza la cantidad
cmod    equ NOTA+42
cpie    equ NOTA+43             ; el pie dice un error
CMAG2   equ 0E900h
TOKC    equ 0E904h
TOKG    equ 0E944h
TOKV    equ 0E984h
ANS     equ 0E9C4h
XVAL    equ 0E9D0h
FNUM    equ 0E9DCh
FBAS    equ 0E9E8h
FEXPO   equ 0E9F4h
FRES    equ 0EA00h
DIGS    equ 0EA0Ch
HIST    equ 0EA20h
HLEN    equ 84                  ; largo y signos, y en la 62 el resultado ya escrito
NHIST   equ 6
PILAF   equ 0EC20h
PILAM   equ 30*9

calcu:  ld a,8
        ld (app),a
        xor a
        ld (viva),a
        inc a
        ld (enapp),a
        ld (encal),a
        ld hl,(CMAG)            ; 0FEh y 0C5h no son letras: una nota no los tiene
        ld de,0C5FEh
        or a
        sbc hl,de
        jr nz,qc1
        ld hl,(CMAG2)
        or a
        sbc hl,de
        jr z,qc2
qc1:    call normal             ; lo de la ultima vez
        call qBusca
        jr nz,qc3
        ld hl,CMAG
        ex de,hl
        ld bc,CLARGO
        ldir
        call mudo
        jr qc2
qc3:    call mudo
        ld hl,CMAG
        ld de,CMAG+1
        ld bc,63
        ld (hl),0
        ldir
        ld hl,CMAG2
        ld de,CMAG2+1
        ld bc,300
        ld (hl),0
        ldir
        ld hl,0C5FEh
        ld (CMAG),hl
        ld (CMAG2),hl
        ld a,2
        ld (cz),a
        ld a,80h                ; ceros, como los escribe el sistema
        ld (ANS+1),a
        ld (XVAL+1),a
        ld a,1
        ld (TOKV),a
        ld (TOKV+1),a
        ld (nuevoV),a
qc2:    call marco
        jr qt1
qTab:   call cuerpo             ; dibuja la parte ctab entera
qt1:    xor a
        ld (c2nd),a
        call cinta
        xor a
qt2:    ld (it),a               ; tres pestanas
        ld b,a
        ld hl,14-76
        ld de,76
        inc b
qt3:    add hl,de
        djnz qt3
        ld (rx),hl
        ld hl,74
        ld (rw),hl
        ld a,35
        ld (ry),a
        ld a,18
        ld (rh),a
        ld a,(it)
        call zonaA
        ld hl,ctab
        cp (hl)
        ld hl,E_CAB
        jr nz,qt4
        ld hl,B_TABS
        call grad
        call redondea
        ld hl,E_TABS
qt4:    call estilo
        ld hl,(rx)
        ld de,37
        add hl,de
        push hl
        ld a,(it)
        ld hl,QTABS
        call tabla
        pop de
        ld a,36
        call centro
        ld a,(it)
        inc a
        cp 3
        jr nz,qt2
        ld a,(ctab)
        or a
        jp z,qCalc
        dec a
        jp z,qGraf
        jp qConv
; Las cuentas, la funcion y las medidas quedan en la AppVar BrisaCal
CLARGO  equ 856
NCAL:   db 15h,66,114,105,115,97,67,97,108
qBusca: ld hl,NCAL              ; z: de = sus datos. nz con acarreo: no existe
        ld de,OP1
        call qNueve
        rst 28h
        dw BUSCAR
        di
        jr nc,qbu1
        or 1
        scf
        ret
qbu1:   ld a,b
        or a
        ret nz
        ld a,(de)
        cp CLARGO&255
        ret nz
        inc de
        ld a,(de)
        inc de
        cp CLARGO/256
        ret nz
        ld a,(de)
        cp 0FEh
        ret
qGuarda:
        call normal
        call qBusca
        jr z,qgu1
        jr nc,qgu2
        rst 28h
        dw LIBRE
        di
        ld a,h
        cp 8
        jr c,qgu2               ; sin sitio, no se guarda
        ld hl,NCAL
        ld de,OP1
        call qNueve
        ld hl,CLARGO
        rst 28h
        dw CREAR
        di
        inc de
        inc de
qgu1:   ld hl,CMAG
        ld bc,CLARGO
        ldir
qgu2:   jp mudo
; Lo que hace cada tecla en las tres partes. A = lo que dio espera; acarreo: ya esta atendida
qComun: cp 5
        jr z,qcm1
        cp 16
        jr c,qcm0
        cp 19
        jr nc,qcm0
        sub 16
        ld hl,ctab
        cp (hl)
        scf
        ret z
        ld (hl),a
        jr qcm3
qcm0:   cp 128+54               ; MODE: la parte que sigue
        jr z,qcm2
        cp 128+46               ; MATH: grados o radianes
        jr nz,qcm4
        ld a,(c2nd)
        or a
        ld a,128+46
        jr nz,qcm4
        ld hl,crad
        ld a,(hl)
        xor 1
        ld (hl),a
        jr qcm3
qcm2:   ld hl,ctab
        ld a,(hl)
        inc a
        cp 3
        jr c,qcm5
        xor a
qcm5:   ld (hl),a
qcm3:   pop hl                  ; no vuelve a quien llamo
        jp qTab
qcm1:   ld a,(salta)
        or a
        jr nz,qcmX
        ld hl,(ctok)            ; CLEAR borra lo escrito, y si no hay nada cierra
        ld a,(hl)
        or a
        jr z,qcmX
        ld (hl),0
        xor a
        ld (ccur),a
        ld (cini),a
        scf
        ret
qcmX:   pop hl
        call qGuarda
        xor a
        ld (encal),a
        jp cerrar
qcm4:   or a
        ret
qTecla: ld a,1                  ; espera una tecla de todo el teclado
        ld (todas),a
        call espera
        push af
        xor a
        ld (todas),a
        pop af
        ret
; ---------- Calcular
qCalc:  ld hl,TOKC
        call qUsa
        call qPie
        call qMarco
        call qHist
qk3:    call qCampo
qk4:    call qTecla
        or a
        jr z,qk4
        call qComun
        jr c,qk3
        cp 6
        jr z,qkE
        cp 4
        jr z,qkU
        cp 22
        jr z,qkE
        cp 19                   ; clic en una cuenta: la trae
        jr c,qk5
        cp 22
        jr nc,qk5
        sub 19
        ld hl,qx0
        add a,(hl)
        jr qkR
qk5:    call qEdita
        jr c,qk3
        jr qk4
qkU:    ld a,(nh)               ; flecha de arriba: la cuenta anterior
        or a
        jr z,qk4
        ld b,a
        ld a,(hrec)
        or a
        jr nz,qkV
        ld a,b
qkV:    dec a
qkR:    ld b,a
        ld a,(nh)
        ld c,a
        ld a,b
        cp c
        jr nc,qk4
        ld (hrec),a
        call qLug
        ld de,TOKC
        ld bc,TOPET+1
        ldir
        ld a,(TOKC)
        ld (ccur),a
        xor a
        ld (cini),a
        jr qk3
qkE:    ld a,(TOKC)
        or a
        jr z,qk4
        call qAtrapa
        ld a,(cerr)
        or a
        jr nz,qkM
        ld hl,OP1
        ld de,ANS
        call qNueve
        call qTexto
        call mudo
        ld a,(nh)               ; al historial; si ya esta lleno, se va la mas vieja
        cp NHIST
        jr c,qkF
        ld hl,HIST+HLEN
        ld de,HIST
        ld bc,HLEN*(NHIST-1)
        ldir
        ld a,NHIST-1
qkF:    push af
        call qLug
        ex de,hl
        ld hl,TOKC
        ld bc,TOPET+1
        ldir
        inc de
        ld hl,buf
        ld bc,20
        ldir
        pop af
        inc a
        ld (nh),a
        xor a
        ld (TOKC),a
        ld (ccur),a
        ld (cini),a
        ld (hrec),a
        call qHist
        jp qk3
qkM:    call mudo
        call qError
        jp qk4
qPie:   xor a
        ld (cpie),a
        call detalle
        ld a,(ctab)
        or a
        jr nz,qk2
        ld a,(crad)
        or a
        jr nz,qk1
        @t PIE 18 178 "MODE: gráfica     MATH: usar radianes"
        ret
qk1:    @t PIE 18 178 "MODE: gráfica     MATH: usar grados"
        ret
qk2:    @t PIE 18 178 "ENTER: dibujar     MODE: convertir"
        ret
; Dice que paso, en lugar del pie, hasta la tecla que sigue
qError: ld a,S_NOTI
        ld (son),a
        ld (cpie),a
        call detalle
        @p AZU 18 178
        ld a,(cerr)
        cp 100
        @s "Revisa lo que escribiste."
        jp z,texto
        cp 2
        @s "No se puede dividir entre cero."
        jp z,texto
        cp 1
        @s "El resultado es demasiado grande."
        jp z,texto
        cp 4
        @s "Eso no tiene resultado real."
        jp z,texto
        @s "No se puede calcular."
        jp texto
qLug:   ld hl,HIST-HLEN         ; hl = cuenta A del historial
        ld de,HLEN
        inc a
qlg1:   add hl,de
        dec a
        jr nz,qlg1
        ret
qHist:  ld hl,12                ; las tres ultimas: la cuenta en gris y el resultado a la derecha
        ld (rx),hl
        ld a,57
        ld (ry),a
        ld hl,296
        ld (rw),hl
        ld a,95
        ld (rh),a
        ld de,C_BODY
        call caja
        ld a,(nh)
        or a
        jr nz,qh0
        @t GRI 18 62 "2ND: asin, acos, atan, raíz, e, π y Ans"
        @t GRI 18 80 "Flecha arriba: la cuenta anterior"
        ret
qh0:    sub 3
        jr nc,qh1
        xor a
qh1:    ld (qx0),a
        ld a,58
        ld (fy),a
        xor a
qh2:    ld (it),a
        ld hl,qx0
        add a,(hl)
        ld hl,nh
        cp (hl)
        ret nc
        call qLug
        push hl
        ld hl,E_GRI
        call estilo
        ld de,18
        call enfila
        pop hl
        push hl
        ld b,(hl)
        inc hl
        call qTira
        ld hl,E_NEG
        call estilo
        pop hl
        ld de,62
        add hl,de
        ld a,(fy)
        add a,14
        ld de,302
        call derecha
        ld hl,14
        ld (rx),hl
        ld hl,292
        ld (rw),hl
        ld a,(fy)
        ld (ry),a
        add a,31
        ld (fy),a
        ld a,31
        ld (rh),a
        ld a,(it)
        add a,3
        call zonaA
        sub 2
        cp 3
        jr nz,qh2
        ret
; Escribe b signos desde hl
qTira:  ld a,b
        or a
        ret z
qti1:   push bc
        ld a,(hl)
        inc hl
        push hl
        ld hl,QTOK
        call tabla
        call texto
        pop hl
        pop bc
        djnz qti1
        ret
; ---------- La linea que se escribe
qUsa:   ld (ctok),hl
        ld a,(hl)
        ld (ccur),a
        xor a
        ld (cini),a
        ret
qMarco: ld hl,QCAJA
        call cajas
        ld hl,0                 ; en cualquier otra parte, un clic es ENTER
        ld (rx),hl
        ld hl,320
        ld (rw),hl
        xor a
        ld (ry),a
        ld a,207
        ld (rh),a
        ld a,6
        jp zonaA
QCAJA:  db 1
        dw 14
        db 152,21
        dw 292,C_LITB
qCampo: ld a,(cpie)
        or a
        call nz,qPie
        ld hl,15                ; la linea, con su cursor
        ld (rx),hl
        ld a,153
        ld (ry),a
        ld hl,290
        ld (rw),hl
        ld a,19
        ld (rh),a
        ld de,0FFFFh
        call caja
        ld hl,E_CAM
        call estilo
        ld de,18
        ld a,154
        call en
        ld a,(ctab)
        dec a
        jr nz,qf0
        @s "y = "
        call texto
qf0:    ld hl,(tx)
        ld (kx),hl
        ld hl,ccur              ; que se vea hasta el cursor
        ld a,(cini)
        cp (hl)
        jr c,qf1
        ld a,(hl)
        ld (cini),a
qf1:    call qMide
        ld hl,(kx)
        add hl,bc
        ld de,276
        or a
        sbc hl,de
        jr c,qf2
        ld hl,cini
        inc (hl)
        jr qf1
qf2:    add hl,de
        ld (kh),hl              ; aqui va el cursor
        ld hl,300
        ld (lim),hl
        ld hl,(ctok)
        ld a,(hl)
        inc hl
        ld de,(cini)
        ld d,0
        sub e
        ld b,a
        add hl,de
        call qTira
        ld hl,(kh)
        ld (rx),hl
        ld hl,2
        ld (rw),hl
        ld a,155
        ld (ry),a
        ld a,15
        ld (rh),a
        ld de,C_AZUL
        call caja
        ld a,(c2nd)
        or a
        ret z
        ld hl,E_CAM2
        call estilo
        @s "2ND"
        ld de,302
        ld a,154
        jp derecha
qMide:  ld hl,0                 ; bc = puntos de cini a ccur
        ld (upn),hl
        ld a,(ty)
        ld hl,(ctok)
        inc hl
        ld de,(cini)
        ld d,0
        add hl,de
        ld a,(ccur)
        sub e
        ld b,a
        jr z,qm2
qm1:    push bc
        ld a,(hl)
        inc hl
        push hl
        ld hl,QTOK
        call tabla
        ld a,154
        call mide
        ld hl,(upn)
        add hl,bc
        ld (upn),hl
        pop hl
        pop bc
        djnz qm1
qm2:    ld bc,(upn)
        ret
; Atiende una tecla de escribir. Acarreo: cambio algo
qEdita: cp 14
        jr z,qdB
        cp 2
        jr z,qdI
        cp 3
        jr z,qdD
        bit 7,a
        ret z
        and 7Fh
        cp 53
        jr nz,qd1
        ld hl,c2nd
        ld a,(hl)
        xor 1
        ld (hl),a
        scf
        ret
qdI:    ld hl,ccur
        ld a,(hl)
        or a
        ret z
        dec (hl)
        scf
        ret
qdD:    ld hl,(ctok)
        ld a,(ccur)
        cp (hl)
        ret nc
        ld hl,ccur
        inc (hl)
        scf
        ret
qdB:    ld a,(ccur)             ; DEL: el signo de antes
        or a
        ret z
        dec a
        ld (ccur),a
        ld c,a
        ld b,0
        ld hl,(ctok)
        ld a,(hl)
        dec (hl)
        inc hl
        sub c                   ; cuantos se corren, contando el que se va
        add hl,bc
        ld d,h
        ld e,l
        inc hl
        ld c,a
        ldir
        scf
        ret
qd1:    ld b,a
        ld hl,QTEC
        ld a,(c2nd)
        or a
        jr z,qd2
        ld hl,QTEC2
qd2:    ld a,(hl)
        cp 255
        jr z,qd0
        inc hl
        ld c,(hl)
        inc hl
        cp b
        jr nz,qd2
        xor a
        ld (c2nd),a
        ld a,(ctab)
        or a
        jr nz,qd3
        ld a,(TOKC)             ; una operacion con la linea vacia sigue con el resultado de antes
        or a
        jr nz,qd3
        ld a,c
        call qSigue
        jr nz,qd3
        push bc
        ld a,32
        call qPone
        pop bc
qd3:    ld a,c
        cp 200
        jr nc,qd4
        call qPone
        scf
        ret
qd4:    ld hl,QVAR              ; varias de una vez
        jr z,qd5
        ld hl,QVAR2
        cp 201
        jr z,qd5
        ld hl,QVAR3
qd5:    ld a,(hl)
        cp 255
        scf
        ret z
        inc hl
        push hl
        call qPone
        pop hl
        jr qd5
qd0:    or a
        ret
qSigue: cp 200                  ; z: es una operacion
        ret z
        cp 34
        ret z
        cp 20
        ret z
        cp 12
        jr c,qs1
        cp 17
        jr nc,qs1
        cp a
        ret
qs1:    or 1
        ret
qPone:  ld c,a                  ; pone el signo A donde esta el cursor
        cp 33                   ; x solo en la grafica
        jr nz,qp1
        ld a,(ctab)
        dec a
        ret nz
qp1:    ld hl,(ctok)
        ld a,(hl)
        cp TOPET
        ret nc
        inc (hl)
        ld e,a
        ld d,0
        add hl,de
        ld d,h
        ld e,l
        inc de                  ; de = lugar nuevo al final, hl = el ultimo
        ld b,a
        ld a,(ccur)
        sub b
        jr z,qp3
        xor 255
        inc a                   ; cuantos hay despues del cursor
        ld b,a
qp2:    ld a,(hl)
        ld (de),a
        dec hl
        dec de
        djnz qp2
qp3:    ld a,c
        ld (de),a
        ld hl,ccur
        inc (hl)
        ret
QTEC:   db 32,0,33,1,25,2,17,3,34,4,26,5,18,6,35,7,27,8,19,9,24,10,36,11,9,12,10,13,11,14,12,15,13,16,28,17,20,18,16,19,44,20,45,200,37,22,29,23,21,24,42,28,43,29,39,33,255
QTEC2:  db 37,25,29,26,21,27,44,21,42,201,43,202,13,30,12,31,16,32,36,11,46,34,255
QVAR:   db 16,19,1,255
QVAR2:  db 31,16,17,255
QVAR3:  db 1,0,16,17,255

; ---------------------------------------------------------------- Las cuentas
qNueve: ld bc,9
        ldir
        ret
qEvalua:
        ld (esp0),sp
        push iy                 ; los angulos como diga crad, sin tocar lo que tenia puesto la calculadora
        pop hl
        ld a,(hl)
        ld (cmod),a
        and 0FBh
        ld b,a
        ld a,(crad)
        or a
        ld a,b
        jr nz,qe1
        or 4
qe1:    ld (hl),a
        ld hl,(ctok)
        ld a,(hl)
        ld (eqd),a
        inc hl
        ld (etp),hl
        ld hl,PILAF
        ld (fsp),hl
        xor a
        ld (cniv),a
        call qExpr
        ld a,(eqd)              ; sobra algo
        or a
        ret z
qMal:   ld a,100
qMalA:  ld (cerr),a
        ld sp,(esp0)
        ret
qDom:   ld a,4
        jr qMalA
qMira:  ld a,(eqd)              ; A = signo que sigue, 255 al final
        or a
        ld a,255
        ret z
        ld hl,(etp)
        ld a,(hl)
        ret
qPasa:  ld hl,(etp)
        inc hl
        ld (etp),hl
        ld hl,eqd
        dec (hl)
        ret
qMete:  ld hl,(fsp)             ; OP1 a la pila
        ld de,PILAF+PILAM
        or a
        sbc hl,de
        jr nc,qMal
        add hl,de
        ex de,hl
        ld hl,OP1
        call qNueve
        ld (fsp),de
        ret
qSaca:  ld hl,OP1               ; OP2 = OP1, y OP1 = lo ultimo de la pila
        ld de,OP2
        call qNueve
        ld hl,(fsp)
        ld de,9
        or a
        sbc hl,de
        ld (fsp),hl
        ld de,OP1
        jp qNueve
qExpr:  call qTerm
qx1:    call qMira
        cp 12
        jr z,qx2
        cp 13
        ret nz
        call qMete
        call qPasa
        call qTerm
        call qSaca
        rst 28h
        dw FRESTA
        jr qx1
qx2:    call qMete
        call qPasa
        call qTerm
        call qSaca
        rst 28h
        dw FSUMA
        jr qx1
qTerm:  call qUni
qy1:    call qMira
        cp 14
        jr z,qy2
        cp 15
        jr z,qy4
        cp 11
        jr c,qy3
        cp 17
        jr z,qy3
        cp 21
        ret c
        cp 34
        ret nc
qy3:    call qMete              ; seguido, como 2π: tambien multiplica
        jr qy5
qy2:    call qMete
        call qPasa
qy5:    call qUni
        call qSaca
        rst 28h
        dw FMULT
        jr qy1
qy4:    call qMete
        call qPasa
        call qUni
        call qSaca
        rst 28h
        dw FDIV
        jr qy1
qSigno: call qMira              ; z: un signo menos
        cp 19
        ret z
        cp 13
        ret
qUni:   call qSigno
        jr nz,qPot
        call qPasa
        call qUni
qNeg:   ld a,(OP1+2)            ; el cero no lleva signo
        or a
        ret z
        ld a,(OP1)
        xor 80h
        ld (OP1),a
        ret
qPot:   call qPost
qz1:    call qMira
        cp 16
        ret nz
        call qMete
        call qPasa
        call qExpo
        call qSaca
        call qEleva
        jr qz1
qExpo:  call qSigno
        jr nz,qPost
        call qPasa
        call qExpo
        jr qNeg
qPost:  call qPrim
qo1:    call qMira
        cp 20
        jr z,qo2
        cp 34
        ret nz
        call qPasa
        call qFact
        jr qo1
qo2:    call qPasa
        ld hl,OP1
        ld de,OP2
        call qNueve
        rst 28h
        dw FMULT
        jr qo1
qPrim:  call qMira
        cp 11
        jp c,qNum
        cp 17
        jr z,qi1
        cp 21
        jp c,qMal
        cp 30
        jr c,qi2
        cp 34
        jp nc,qMal
        sub 30
        push af
        call qPasa
        pop af
        ld hl,QCONS
        call tabla
        ld de,OP1
        jp qNueve
QCONS:  dw QPI,QE,ANS,XVAL
QPI:    db 0,80h,31h,41h,59h,26h,53h,58h,98h
QE:     db 0,80h,27h,18h,28h,18h,28h,45h,90h
qi1:    call qPasa
qPar:   ld hl,cniv
        inc (hl)
        ld a,(hl)
        cp 15
        jp nc,qMal
        call qExpr
        ld hl,cniv
        dec (hl)
        call qMira
        cp 255                  ; al final pueden faltar
        ret z
        cp 18
        jp nz,qMal
        jp qPasa
qi2:    push af
        call qPasa
        call qPar
        pop af
        sub 21
        ld hl,QFUN
        call tabla
        jp (hl)
QFUN:   dw qf21,qf22,qf23,qf24,qf25,qf26,qf27,qf28,qf29
qf21:   rst 28h
        dw FRAIZ
        ret
qf22:   rst 28h
        dw FSEN
        ret
qf23:   rst 28h
        dw FCOS
        ret
qf24:   rst 28h
        dw FTAN
        ret
qf25:   rst 28h
        dw FASEN
        ret
qf26:   rst 28h
        dw FACOS
        ret
qf27:   rst 28h
        dw FATAN
        ret
qf28:   rst 28h
        dw FLN
        ret
qf29:   rst 28h
        dw FLOG
        ret
; Un numero, cifra por cifra. Queda en FNUM y en OP1
qNace:  ld hl,FNUM
        ld b,9
qn1:    ld (hl),0
        inc hl
        djnz qn1
        ld hl,0
        ld (nsig),hl            ; y nexp
        xor a
        ld (npun),a
        ret
qCifra: ld c,a
        ld a,(nsig)
        or a
        jr nz,qn3
        ld a,c
        or a
        jr nz,qn4
        ld a,(npun)             ; ceros de adelante
        or a
        ret z
        ld hl,nexp
        dec (hl)
        ret
qn3:    ld b,a
        ld a,(npun)
        or a
        ld a,b
        jr nz,qn4
        ld hl,nexp
        inc (hl)
qn4:    ld a,(nsig)
        cp 14
        ret nc
        ld e,a
        inc a
        ld (nsig),a
        srl e
        ld d,0
        ld hl,FNUM+2
        add hl,de
        ld a,(nsig)
        bit 0,a
        ld a,c
        jr z,qn5
        rlca
        rlca
        rlca
        rlca
qn5:    or (hl)
        ld (hl),a
        ret
qListo: ld a,(nsig)
        or a
        ld a,80h
        jr z,qn6
        ld a,(nexp)
        add a,80h
qn6:    ld (FNUM+1),a
        ld hl,FNUM
        ld de,OP1
        jp qNueve
qNum:   call qNace
        ld hl,0
        ld (upn),hl              ; cuantas cifras
qu1:    call qMira
        cp 10
        jr c,qu2
        jr nz,qu3
        ld hl,npun              ; el punto
        ld a,(hl)
        or a
        jp nz,qMal
        inc (hl)
        ld a,(nsig)
        or a
        jr nz,qu4
        ld a,255
        ld (nexp),a
        jr qu4
qu2:    call qCifra
        ld hl,upn
        inc (hl)
qu4:    call qPasa
        jr qu1
qu3:    ld b,a
        ld a,(upn)
        or a
        jp z,qMal
        ld a,b
        cp 11
        jr nz,qListo
        call qPasa              ; por diez a la tanto
        call qSigno
        ld a,0
        jr nz,qu5
        call qPasa
        ld a,1
qu5:    ld (pneg),a
        call qMira
        cp 10
        jp nc,qMal
        ld c,a
        push bc
        call qPasa
        call qMira
        pop bc
        cp 10
        jr nc,qu6
        ld b,a
        ld a,c
        add a,a
        add a,a
        add a,c
        add a,a
        add a,b
        ld c,a
        push bc
        call qPasa
        pop bc
qu6:    ld a,(pneg)
        or a
        ld a,c
        jr z,qu7
        xor 255
        inc a
qu7:    ld hl,nexp
        add a,(hl)
        ld (hl),a
        add a,99
        cp 199
        jp c,qListo
        ld a,1
        jp qMalA
; A = cifra A de OP1
qDig:   cp 14
        jr nc,qg2
        ld e,a
        srl e
        ld d,0
        ld hl,OP1+2
        add hl,de
        bit 0,a
        ld a,(hl)
        jr nz,qg1
        rrca
        rrca
        rrca
        rrca
qg1:    and 15
        ret
qg2:    xor a
        ret
; hl = OP1 redondeado, sin signo. Acarreo: pasa de 9999
qEntero:
        ld hl,0
        ld a,(OP1+2)
        or a
        ret z
        ld a,(OP1+1)
        sub 7Fh                 ; cifras antes del punto
        jr c,qr3
        cp 5
        ccf
        ret c
        ld b,a
        ld c,0
        or a
        jr z,qr2
qr1:    push hl
        ld a,c
        call qDig
        pop hl
        ld d,h
        ld e,l
        add hl,hl
        add hl,hl
        add hl,de
        add hl,hl
        ld e,a
        ld d,0
        add hl,de
        inc c
        djnz qr1
qr2:    push hl
        ld a,c
        call qDig
        pop hl
        cp 5
        jr c,qr3
        inc hl
qr3:    or a
        ret
; Igual, pero acarreo tambien si no es entero
qExacto:
        ld a,(OP1+2)
        or a
        jr z,qEntero
        ld a,(OP1+1)
        cp 80h
        ret c
        sub 7Fh
        cp 5
        ccf
        ret c
        ld c,a
qq1:    ld a,c
        call qDig
        or a
        scf
        ret nz
        inc c
        ld a,c
        cp 14
        jr c,qq1
        jr qEntero
qUno:   ld hl,QUNO              ; OP1 = 1
        ld de,OP1
        jp qNueve
QUNO:   db 0,80h,10h,0,0,0,0,0,0
; OP1 elevado a OP2
qEleva: ld hl,OP1
        ld de,FBAS
        call qNueve
        ld hl,OP2
        ld de,FEXPO
        call qNueve
        ld hl,OP2
        ld de,OP1
        call qNueve
        call qExacto
        jr c,qvR
        ld (upn),hl
        ld a,h
        or l
        jr nz,qv1
        ld a,(FBAS+2)           ; a la cero
        or a
        jp z,qDom
        jr qUno
qv1:    call qUno
        ld hl,OP1
        ld de,FRES
        call qNueve
qv2:    ld hl,(upn)
        srl h
        rr l
        ld (upn),hl
        jr nc,qv3
        ld hl,FRES
        call qPor
        ld hl,OP1
        ld de,FRES
        call qNueve
qv3:    ld hl,(upn)
        ld a,h
        or l
        jr z,qv4
        ld hl,FBAS
        call qPor
        ld hl,OP1
        ld de,FBAS
        call qNueve
        jr qv2
qv4:    ld hl,FRES
        ld de,OP1
        call qNueve
        ld a,(FEXPO)
        bit 7,a
        ret z
        rst 28h
        dw FINV
        ret
qPor:   ld de,OP1               ; lo que hay en hl por la base
        call qNueve
        ld hl,FBAS
        ld de,OP2
        call qNueve
        rst 28h
        dw FMULT
        ret
qvR:    ld hl,FBAS              ; con decimales: por logaritmos
        ld de,OP1
        call qNueve
        ld a,(OP1+2)
        or a
        jr nz,qv5
        ld a,(FEXPO)
        bit 7,a
        ret z
        ld a,2
        jp qMalA
qv5:    ld a,(OP1)
        bit 7,a
        jp nz,qDom
        rst 28h
        dw FLN
        ld hl,FEXPO
        ld de,OP2
        call qNueve
        rst 28h
        dw FMULT
        rst 28h
        dw FEXP
        ret
qFact:  call qExacto
        jp c,qDom
        ld a,(OP1)
        bit 7,a
        jp nz,qDom
        ld a,h
        or a
        jr nz,qw3
        ld a,l
        cp 70
        jr nc,qw3
        push af
        call qUno
        ld hl,OP1
        ld de,FRES
        call qNueve
        ld hl,OP1
        ld de,FBAS
        call qNueve
        pop af
qw1:    cp 2
        jr c,qw2
        push af
        ld hl,FBAS              ; uno mas
        ld de,OP1
        call qNueve
        ld hl,QUNO
        ld de,OP2
        call qNueve
        rst 28h
        dw FSUMA
        ld hl,OP1
        ld de,FBAS
        call qNueve
        ld hl,FRES
        call qPor
        ld hl,OP1
        ld de,FRES
        call qNueve
        pop af
        dec a
        jr qw1
qw2:    ld hl,FRES
        ld de,OP1
        jp qNueve
qw3:    ld a,1
        jp qMalA
; buf = OP1 escrito, con diez cifras
qTexto: ld b,14
        ld c,0
        ld hl,DIGS+1
qb1:    push hl
        ld a,c
        call qDig
        pop hl
        ld (hl),a
        inc hl
        inc c
        djnz qb1
        xor a
        ld (DIGS),a
        ld a,(OP1+1)
        sub 80h
        ld (nexp),a
        ld a,(DIGS+11)          ; redondea
        cp 5
        jr c,qb3
        ld hl,DIGS+10
qb2:    inc (hl)
        ld a,(hl)
        cp 10
        jr c,qb3
        ld (hl),0
        dec hl
        jr qb2
qb3:    ld a,(DIGS)
        or a
        jr z,qb4
        ld hl,DIGS+9            ; 9.99 paso a 10: todo un lugar a la derecha
        ld de,DIGS+10
        ld bc,10
qb9:    ld a,(hl)
        ld (de),a
        dec hl
        dec de
        dec c
        jr nz,qb9
        ld hl,nexp
        inc (hl)
qb4:    ld hl,DIGS+10           ; c = cuantas cifras, sin los ceros del final
        ld c,10
qb5:    ld a,(hl)
        or a
        jr nz,qb6
        dec hl
        dec c
        jr nz,qb5
        call nuevo              ; cero
        ld a,CERO
        jp car
qb6:    call nuevo
        ld a,(OP1)
        bit 7,a
        ld a,C_MENOS
        call nz,car
        ld hl,DIGS+1
        ld a,(nexp)
        bit 7,a
        jr nz,qbN
        cp 10
        jr nc,qbC
        ld b,a                  ; b cifras mas antes del punto
        inc b
qb7:    call qb8
        djnz qb7
        ld a,c
        cp 128
        ret nc
        or a
        ret z
qbP:    ld a,C_PUNTO
        push hl
        call car
        pop hl
qbQ:    ld a,c
        or a
        ret z
        cp 128
        ret nc
        call qb8
        jr qbQ
qb8:    ld a,(hl)               ; una cifra
        inc hl
        dec c
        add a,CERO
        push hl
        call car
        pop hl
        ret
qbN:    cp 252
        jr c,qbC
        ld b,a
        push hl
        ld a,CERO
        call car
        ld a,C_PUNTO
        call car
        pop hl
qbM:    inc b
        jr z,qbQ
        push hl
        ld a,CERO
        call car
        pop hl
        jr qbM
qbC:    call qb8                ; muy grande o muy chico: 1.5E12
        ld a,c
        or a
        call nz,qbP
        ld a,C_EXP
        call car
        ld a,(nexp)
        bit 7,a
        jp z,num
        xor 255
        inc a
        push af
        ld a,C_MENOS
        call car
        pop af
        jp num
; OP1 = hl, con signo
qDeInt: push hl
        call qNace
        pop hl
        bit 7,h
        jr z,qj1
        ld a,80h
        ld (FNUM),a
        ld a,h
        xor 255
        ld h,a
        ld a,l
        xor 255
        ld l,a
        inc hl
qj1:    ld de,QPOT
qj2:    ld a,(de)
        ld c,a
        inc de
        ld a,(de)
        ld b,a
        inc de
        push de
        ld a,255
qj3:    inc a
        or a
        sbc hl,bc
        jr nc,qj3
        add hl,bc
        push hl
        push bc
        call qCifra
        pop bc
        pop hl
        pop de
        ld a,c
        cp 1
        jr nz,qj2
        jp qListo
QPOT:   dw 10000,1000,100,10,1

; ---------------------------------------------------------------- Grafica
; La pantalla muestra 296 por 94 puntos. cz dice cuantos puntos mide una unidad: 3, 6, 12, 24, 48 o 96; cox y coy, que punto queda en el centro
GX      equ 12
GY      equ 57
GW      equ 296
GH      equ 94
qGraf:  ld hl,TOKG
        call qUsa
        ld a,(TOKG)
        or a
        ld a,(cvis)
        jr nz,qga0
        xor a
        ld (cvis),a
qga0:   or a
        jp nz,qVe
        call qPie
        call qPlano
        call qMarco
qga1:   call qCampo
qga2:   call qTecla
        or a
        jr z,qga2
        call qComun
        jr c,qga1
        cp 6
        jr z,qga3
        cp 22
        jr z,qga3
        call qEdita
        jr c,qga1
        jr qga2
qga3:   ld a,(TOKG)
        or a
        jr z,qga2
        call qAtrapa
        call mudo
        ld a,(cerr)
        cp 100
        jr nz,qga4
        call qError
        jr qga2
qga4:   ld a,1
        ld (cvis),a
        jp qTab
qVe:    call detalle            ; ya dibujada
        ld a,(curs)
        or a
        jr z,qve1
        @t PIE 18 178 "+ y –: zoom     DEL: editar"
        jr qve2
qve1:   @t PIE 18 178 "+ y –: zoom    Flechas: mover    DEL: editar"
qve2:   call qMarco
        call qCampo
qve3:   call qDibuja
qve4:   call qTecla
        or a
        jr z,qve4
        cp 14
        jr z,qveE
        cp 5
        jr nz,qve5
        ld a,(salta)
        or a
        ld a,5
        jr nz,qve5
qveE:   xor a
        ld (cvis),a
        jp qTab
qve5:   call qComun
        jr c,qve4
        cp 128+9
        jr z,qvM
        cp 128+10
        jr z,qvN
        cp 5
        jr c,qvF
        cp 22
        jr nz,qve4
        ld a,(curs)             ; clic: ese punto al centro
        or a
        jr z,qve4
        ld a,(py)
        cp GY+GH                ; en lo de abajo: a cambiarla
        jr nc,qveE
        sub GY
        jr c,qve4
        ld b,a
        ld a,GH/2
        sub b
        ld e,a
        rla
        sbc a,a
        ld d,a
        ld hl,(coy)
        add hl,de
        ld (coy),hl
        ld hl,(px)
        ld de,GX+(GW/2)
        or a
        sbc hl,de
        ld de,(cox)
        add hl,de
        ld (cox),hl
        jr qve3
qvF:    ld de,48                ; flechas
        ld hl,coy
        cp 4
        jr z,qvf2
        ld de,-48
        cp 1
        jr z,qvf2
        ld hl,cox
        cp 2
        jr z,qvf2
        ld de,48
qvf2:   ld c,(hl)
        inc hl
        ld b,(hl)
        ex de,hl
        add hl,bc
        ex de,hl
        ld (hl),d
        dec hl
        ld (hl),e
        jp qve3
qvM:    ld a,(cz)
        cp 5
        jp z,qve4
        inc a
        ld (cz),a
        ld hl,(cox)             ; el centro sigue siendo el mismo
        add hl,hl
        ld (cox),hl
        ld hl,(coy)
        add hl,hl
        ld (coy),hl
        jp qve3
qvN:    ld a,(cz)
        or a
        jp z,qve4
        dec a
        ld (cz),a
        ld hl,(cox)
        call qMitad
        ld (cox),hl
        ld hl,(coy)
        call qMitad
        ld (coy),hl
        jp qve3
qMitad: ld a,h
        rla
        rr h
        rr l
        ret
; El plano: cuadricula, ejes y cuanto mide cada cuadro
qPlano: ld hl,GX
        ld (rx),hl
        ld hl,GW
        ld (rw),hl
        ld a,GY
        ld (ry),a
        ld a,GH
        ld (rh),a
        ld de,0FFFFh
        call caja
        ld a,(cz)
        ld hl,QPASO
        ld e,a
        ld d,0
        add hl,de
        ld a,(hl)
        ld (gcol),a             ; puntos por cuadro
        ld de,(cox)             ; lineas verticales: las que cumplen (columna + cox - centro) = multiplo
        ld hl,GW/2
        or a
        sbc hl,de
        call qResto
        ld l,a
        ld h,0
qpl1:   push hl
        ld de,GX
        add hl,de
        ld (rx),hl
        ld hl,1
        ld (rw),hl
        ld a,GY
        ld (ry),a
        ld a,GH
        ld (rh),a
        ld de,C_LINEA
        call caja
        pop hl
        ld a,(gcol)
        ld e,a
        ld d,0
        add hl,de
        push hl
        ld de,GW
        or a
        sbc hl,de
        pop hl
        jr c,qpl1
        ld hl,(coy)
        ld de,GH/2
        add hl,de
        call qResto
qpl2:   push af
        add a,GY
        ld (ry),a
        ld hl,GX
        ld (rx),hl
        ld hl,GW
        ld (rw),hl
        ld a,1
        ld (rh),a
        ld de,C_LINEA
        call caja
        pop af
        ld hl,gcol
        add a,(hl)
        cp GH
        jr c,qpl2
        ld hl,GW/2              ; los ejes
        ld de,(cox)
        or a
        sbc hl,de
        ld de,GW
        or a
        sbc hl,de
        add hl,de
        jr nc,qpl3
        ld de,GX
        add hl,de
        ld (rx),hl
        ld hl,1
        ld (rw),hl
        ld a,GY
        ld (ry),a
        ld a,GH
        ld (rh),a
        ld de,C_GRIS
        call caja
qpl3:   ld hl,(coy)
        ld de,GH/2
        add hl,de
        ld a,h
        or a
        jr nz,qpl4
        ld a,l
        cp GH
        jr nc,qpl4
        add a,GY
        ld (ry),a
        ld hl,GX
        ld (rx),hl
        ld hl,GW
        ld (rw),hl
        ld a,1
        ld (rh),a
        ld de,C_GRIS
        call caja
qpl4:   ld a,(cz)
        ld hl,QCUAD
        call tabla
        push hl
        ld hl,E_CAMG
        call estilo
        pop hl
        ld de,304
        ld a,GY+GH-16
        jp derecha
qResto: bit 7,h                 ; A = hl modulo gcol, siempre positivo
        jr z,qre1
        ld de,96*100            ; 96 es multiplo de todos menos del 15 y el 30
        ld a,(cz)
        cp 2
        jr nc,qre0
        ld de,30*300
qre0:   add hl,de
        bit 7,h
        jr nz,qre0
qre1:   ld a,(gcol)
        ld e,a
        ld d,0
qre2:   or a
        sbc hl,de
        jr nc,qre2
        add hl,de
        ld a,l
        ret
QPASO:  db 15,30,12,24,48,96
QMED:   dw 3,6,12,24,48,96
qDibuja:
        call qPlano
        xor a
        ld (ghay),a
        ld hl,0
        ld (kx),hl
qdi1:   ld hl,(kx)              ; x de esta columna
        ld de,(cox)
        add hl,de
        ld de,GW/2
        or a
        sbc hl,de
        push hl
        call normal
        pop hl
        call qDeInt
        ld a,(cz)               ; por lo que mide un punto: se divide, que es exacto en los enteros
        ld hl,QMED
        call tabla
        push hl
        ld hl,OP1
        ld de,FRES
        call qNueve
        pop hl
        call qDeInt
        ld hl,OP1
        ld de,OP2
        call qNueve
        ld hl,FRES
        ld de,OP1
        call qNueve
        rst 28h
        dw FDIV
        di
        ld hl,OP1
        ld de,XVAL
        call qNueve
        call qAtrapa
        ld a,(cerr)
        or a
        jr nz,qdiN
        ld hl,OP1               ; y en puntos
        ld de,FRES
        call qNueve
        ld a,(OP1+1)
        cp 84h
        jr nc,qdiN              ; lejos de la pantalla
        ld a,(cz)
        ld hl,QMED
        call tabla
        call qDeInt
        ld hl,FRES
        ld de,OP2
        call qNueve
        rst 28h
        dw FMULT
        di
        call qEntero
        jr c,qdiN
        ld a,(OP1)
        ex de,hl
        ld hl,(coy)
        bit 7,a
        jr z,qdi2
        add hl,de
        jr qdi3
qdi2:   or a
        sbc hl,de
qdi3:   ld de,GH/2
        add hl,de               ; hl = fila
        ld (upn),hl
        ld a,(ghay)
        or a
        jr nz,qdi4
        ld (gant),hl
qdi4:   call qTramo
        ld hl,(upn)
        ld (gant),hl
        ld a,1
        jr qdi5
qdiN:   xor a
qdi5:   ld (ghay),a
        ld hl,(kx)
        inc hl
        inc hl
        ld (kx),hl
        ld de,GW
        or a
        sbc hl,de
        jp c,qdi1
        jp mudo
; Une la fila de antes, gant, con la de ahora, upn
qTramo: ld hl,(gant)            ; sumando 8000h, para comparar con signo
        ld bc,8000h
        add hl,bc
        ex de,hl
        ld hl,(upn)
        add hl,bc
        push hl
        or a
        sbc hl,de
        add hl,de
        jr c,qtr1
        ex de,hl
qtr1:   push hl                 ; hl = la de arriba, de = la de abajo
        push de
        ex de,hl
        or a
        sbc hl,de
        ld de,GH*2              ; un salto tan grande no es la curva
        or a
        sbc hl,de
        pop de
        pop hl
        pop bc
        jr c,qtr2
        ld h,b
        ld l,c
        ld d,b
        ld e,c
qtr2:   ld a,h
        xor 80h
        ld h,a
        ld a,d
        xor 80h
        ld d,a
        bit 7,d
        ret nz
        bit 7,h
        jr z,qtr5
        ld hl,0
qtr5:   ld a,h
        or a
        ret nz
        ld a,l
        cp GH
        ret nc
        ld c,a
        ld a,d
        or a
        jr nz,qtr6
        ld a,e
        cp GH-1
        jr c,qtr7
qtr6:   ld a,GH-2
qtr7:   sub c
        jr nc,qtr8
        xor a
qtr8:   add a,2
        ld (rh),a
        ld a,c
        cp GH-1
        jr c,qtr9
        dec a
qtr9:   add a,GY
        ld (ry),a
        ld hl,(kx)
        ld de,GX
        add hl,de
        ld (rx),hl
        ld hl,2
        ld (rw),hl
        ld de,C_AZUL
        jp caja

; ---------------------------------------------------------------- Convertir
; QCATS = por cada clase: su nombre, cuantas unidades y donde estan. Cada unidad: nombre, lo que se le suma y lo que mide
qConv:  ld hl,TOKV
        call qUsa
        call detalle
        @t PIE 18 178 "Izquierda y derecha: otra medida"
        ld hl,12
        ld (rx),hl
        ld a,56
        ld (ry),a
        ld hl,42
        ld (rw),hl
        ld a,20
        ld (rh),a
        ld a,10
        call zonaA
        ld hl,264
        ld (rx),hl
        ld a,11
        call zonaA
        call qClase
        push hl
        ld hl,E_AZU
        call estilo
        pop hl
        ld de,160
        ld a,58
        call centro
        @t GRI 24 58 "<"
        @t GRI 288 58 ">"
qcv1:   ld a,(cuni)
        call qUnidad            ; lo escrito, en la medida base
        push hl
        call qAtrapa
        pop hl
        ld a,(cerr)
        or a
        jr nz,qcv2
        call qMueve
        ld hl,OP1
        ld de,FEXPO
        call qNueve
qcv2:   call mudo
        xor a
qcv3:   ld (it),a
        ld b,a
        add a,a
        add a,a
        add a,a
        add a,a
        add a,77
        ld (fy),a
        ld (ry),a
        ld hl,14
        ld (rx),hl
        ld hl,292
        ld (rw),hl
        ld a,16
        ld (rh),a
        ld a,b
        add a,3
        call zonaA
        ld a,(it)
        ld hl,cuni
        cp (hl)
        jr nz,qcv4
        call resalta
        ld hl,E_SEL
        jr qcv5
qcv4:   ld de,C_BODY
        call caja
        ld hl,E_TXT
qcv5:   call estilo
        ld de,22
        ld a,(fy)
        dec a
        call en
        ld a,(it)
        call qUnidad
        push hl
        call apunta
        call texto
        pop hl
        ld a,(it)
        ld de,cuni
        ld b,a
        ld a,(de)
        cp b
        jr z,qcvM
        ld a,(cerr)
        or a
        jr nz,qcv7
        call qVuelta
        call mudo
        ld hl,buf
        jr qcv6
qcvM:   ld hl,(ctok)            ; la que se escribe
        ld a,(hl)
        or a
        jr z,qcv7
        ld hl,0
        ld (upn),hl
        call qMide2
        ld hl,298
        or a
        sbc hl,bc
        ex de,hl
        ld a,(fy)
        dec a
        call en
        ld hl,(ctok)
        ld b,(hl)
        inc hl
        call qTira
        jr qcv7
qcv6:   ld a,(fy)
        dec a
        ld de,298
        call derecha
qcv7:   call qClase
        ld b,a
        ld a,(it)
        inc a
        cp b
        jp nz,qcv3
qcv8:   call qTecla
        or a
        jr z,qcv8
        call qComun
        jr c,qcvV
        cp 2
        jr z,qcvI
        cp 3
        jr z,qcvD
        cp 26
        jr z,qcvI
        cp 27
        jr z,qcvD
        cp 1
        jr z,qcvB
        cp 4
        jr z,qcvA
        cp 19
        jr c,qcv9
        cp 26
        jr nc,qcv9
        sub 19
        jr qcvS
qcvA:   ld a,(cuni)
        or a
        jr z,qcv8
        dec a
        jr qcvS
qcvB:   call qClase
        ld b,a
        ld a,(cuni)
        inc a
        cp b
        jr nc,qcv8
qcvS:   ld (cuni),a
        ld a,1
        ld (nuevoV),a
        jp qcv1
qcvI:   ld a,(ccat)
        or a
        jr nz,qcvJ
        ld a,NCATS
qcvJ:   dec a
        jr qcvC
qcvD:   ld a,(ccat)
        inc a
        cp NCATS
        jr c,qcvC
        xor a
qcvC:   ld (ccat),a
        xor a
        ld (cuni),a
        jp qTab
qcvV:   xor a
        ld (nuevoV),a
        jp qcv1
qcv9:   cp 14
        jr z,qcvW
        bit 7,a
        jp z,qcv8
        cp 128+53
        jr z,qcvW
        ld b,a
        ld a,(nuevoV)           ; lo primero que se escribe reemplaza lo que habia
        or a
        ld a,b
        jr z,qcvW
        ld hl,TOKV
        ld (hl),0
        push af
        xor a
        ld (ccur),a
        pop af
qcvW:   call qEdita
        jr c,qcvX
        ld a,(TOKV)
        or a
        jp nz,qcv8
        jr qcvV
qcvX:
        ld hl,TOKV
        ld a,(hl)
        cp 18
        jr c,qcvV
        dec (hl)
        ld a,(hl)
        ld (ccur),a
        jr qcvV
qMide2: ld a,(ccur)
        push af
        ld hl,(ctok)
        ld a,(hl)
        ld (ccur),a
        xor a
        ld (cini),a
        call qMide
        pop af
        ld (ccur),a
        ret
qClase: ld a,(ccat)             ; hl = nombre de la clase, A = cuantas unidades, de = la primera
        ld e,a
        add a,a
        add a,a
        add a,e
        ld e,a
        ld d,0
        ld hl,QCATS
        add hl,de
        ld e,(hl)
        inc hl
        ld d,(hl)
        inc hl
        push de
        ld a,(hl)
        inc hl
        ld e,(hl)
        inc hl
        ld d,(hl)
        pop hl
        ret
qUnidad:                        ; hl = unidad A de la clase
        push af
        call qClase
        pop af
        ex de,hl
        ld de,20
        or a
        ret z
qun1:   add hl,de
        dec a
        jr nz,qun1
        ret
qMueve: inc hl                  ; OP1 = (OP1 + lo que se suma) por lo que mide
        inc hl
        push hl
        ld de,OP2
        call qNueve
        rst 28h
        dw FSUMA
        pop hl
        ld de,9
        add hl,de
        ld de,OP2
        call qNueve
        rst 28h
        dw FMULT
        di
        ret
qVuelta:                        ; buf = la cantidad base, en la unidad hl
        inc hl
        inc hl
        push hl
        call normal
        ld hl,FEXPO
        ld de,OP1
        call qNueve
        pop hl
        push hl
        ld de,9
        add hl,de
        ld de,OP2
        call qNueve
        rst 28h
        dw FDIV
        pop hl
        ld de,OP2
        call qNueve
        ld a,(OP2+2)
        push af
        rst 28h
        dw FRESTA
        di
        pop af
        or a
        jp z,qTexto
        ld a,(OP1+1)            ; en los grados, lo que sobra de redondear es cero
        cp 77h
        jp nc,qTexto
        xor a
        ld (OP1+2),a
        ld hl,OP1+3
        ld b,6
qvu1:   ld (hl),a
        inc hl
        djnz qvu1
        jp qTexto
