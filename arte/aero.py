"""Frutiger Aero: brillo, agua, pasto y luz. Se pinta grande con transparencia y al final se baja a 8 colores y 4 coberturas."""
import math,numpy as np
from PIL import Image,ImageDraw,ImageFilter
from trazos import curva
W,H,S=320,206,4
hx=lambda c:np.array([int(c[i:i+2],16) for i in (1,3,5)],float)
class Lienzo:
    def __init__(s,pal): s.pal=[hx(c) for c in pal]; s.rgb=np.zeros((H*S,W*S,3),np.float32); s.a=np.zeros((H*S,W*S),np.float32); s.t=np.full((H*S,W*S),1e9,np.float32); s.yy,s.xx=(np.mgrid[0:H*S,0:W*S]+.5)/S
    def pon(s,al,col,t):
        """al = cobertura 0..1 (todo el lienzo), col = color o arreglo, t = cuándo nace"""
        al=np.clip(al,0,1).astype(np.float32); c=col if isinstance(col,np.ndarray) and col.ndim==3 else np.broadcast_to(hx(col) if isinstance(col,str) else col,s.rgb.shape); n=al+s.a*(1-al); k=np.maximum(n,1e-6)[...,None]
        s.rgb=(c*al[...,None]+s.rgb*(s.a*(1-al))[...,None])/k; m=al>.12; s.t[m]=np.broadcast_to(t,s.a.shape)[m]; s.a=n
    def forma(s,P,cierra=True):
        im=Image.new('L',(W*S,H*S)); ImageDraw.Draw(im).polygon([(x*S,y*S) for x,y in P],fill=255); return np.asarray(im,np.float32)/255
    def suave(s,a,r): return np.asarray(Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r*S)),np.float32)/255
    def trazo(s,P,f=1):
        """Un trazo de grosor variable: cobertura, lugar a lo largo (0..1) y a lo ancho (-1..1)"""
        c=curva(P); al=np.zeros(s.a.shape,np.float32); u=np.zeros_like(al); v=np.zeros_like(al); n=len(c)
        for k in range(0,n,2):
            x,y,g,a=c[k]; r=max(.3,g/2*f); i0,i1,j0,j1=max(0,int((y-r-1)*S)),min(H*S,int((y+r+1)*S)),max(0,int((x-r-1)*S)),min(W*S,int((x+r+1)*S))
            if i0>=i1 or j0>=j1: continue
            X=s.xx[i0:i1,j0:j1]-x; Y=s.yy[i0:i1,j0:j1]-y; m=X*X+Y*Y<=r*r; al[i0:i1,j0:j1][m]=1; u[i0:i1,j0:j1][m]=k/n; v[i0:i1,j0:j1][m]=((-X*math.sin(a)+Y*math.cos(a))/r)[m]
        return al,u,v
    def puntos(s):
        r=lambda a:a.reshape(H,S,W,S,-1).mean((1,3)); a=r(s.a)[...,0]; c=r(s.rgb*s.a[...,None])/np.maximum(a,1e-6)[...,None]; t=s.t.reshape(H,S,W,S).min((1,3)); P=np.array(s.pal); w=np.array([.9,1.2,.7]); sale={}
        M=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16-.47
        for y in range(H):
            for x in range(W):
                if a[y,x]>.1 and t[y,x]<1e8:
                    q=c[y,x]+M[y%4,x%4]*16; k=int((((P-q)*w)**2).sum(1).argmin()); sale[x,y]=(float(np.clip(a[y,x]+M[y%4,x%4]*.14,0,1)),float(t[y,x]),k)
        return sale
def grad(a,b,u): return hx(a)+(hx(b)-hx(a))*np.clip(u,0,1)[...,None]
# ---- Pradera con rocío: pasto alto que sube desde abajo, margaritas, una catarina y gotas
def pradera():
    pal=["#ffffff","#d6ff8a","#8ddb34","#43a822","#1d7514","#6fcdf2","#ffc21f","#c8201a"]; l=Lienzo(pal); r=np.random.default_rng(7)
    def hoja(x,h,c,g,t,a="#1f7d14",b="#9be23a",al=1):
        P=[(x,210,g),(x+c*.18,210-h*.4,g*.92),(x+c*.5,210-h*.75,g*.6),(x+c,210-h,.5)]; m,u,v=l.trazo(P); T=t+u*26
        l.pon(m*al,grad(a,b,u*1.05),T); l.pon(m*np.clip(-v*1.4-.1,0,1)*.55*(u>.08),"#e6ff9a",T); l.pon(m*(np.abs(v)<.14)*.35,"#135c10",T); return P
    for x in range(-6,330,9):
        orilla=1-min(1,min(abs(x),abs(320-x))/95); h=22+orilla*78+r.random()*24; hoja(x+r.random()*6,h,(r.random()-.5)*46,5+r.random()*3,r.random()*9,"#2f9420","#78cf2c",.8)
    H_=[hoja(*q) for q in ((6,150,34,9,6),(22,104,-26,8,10),(34,128,40,7.5,8),(58,70,-30,7,12),(84,52,30,7,12),(128,44,-26,6.5,14),(168,50,30,6.5,12),(206,62,-34,7,12),(240,84,-38,7.5,10),(272,120,-44,8,8),(292,92,30,7.5,10),(308,158,-36,9,6),(318,110,-20,8,9))]
    def margarita(x,y,R,base,t,n=12):
        m,u,v=l.trazo([(base,210,2.6),((base+x)/2+4,(210+y)/2,2.2),(x,y,1.8)]); l.pon(m,grad("#1f7d14","#78cf2c",u),t+u*14)
        for k in range(n):
            a=k*2*math.pi/n+.2; w=R*(.92+.12*math.sin(k*2.3)); m,u,v=l.trazo([(x,y,R*.16),(x+math.cos(a)*w*.55,y+math.sin(a)*w*.5,R*.42),(x+math.cos(a)*w,y+math.sin(a)*w*.9,R*.26)]); T=t+15+u*6; l.pon(m,grad("#cfe2f2","#ffffff",u*2),T)
        d=np.hypot(l.xx-x,(l.yy-y)*1.1)/(R*.3); l.pon((d<1)*1.,grad("#ffe44d","#f09a12",(l.yy-y)/(R*.3)*.6+.4),t+22)
    margarita(28,118,15,14,8); margarita(186,178,10,178,14); margarita(294,104,13,302,10); margarita(74,166,11,66,13)
    def gota(x,y,R,t):
        d=np.hypot(l.xx-x,l.yy-y)/R; l.pon((d<1)*(.45+.35*d),grad("#e9fbff","#5cc4f0",(l.yy-y)/R*-.5+.5),t); q=np.hypot(l.xx-x+R*.3,l.yy-y+R*.35)/(R*.36); l.pon((q<1)*.95,"#ffffff",t); q=np.hypot(l.xx-x-R*.25,l.yy-y-R*.45)/(R*.3); l.pon((q<1)*.6,"#ffffff",t)
    for P,k,R in ((H_[0],2,4.5),(H_[2],2,3.6),(H_[9],2,4.4),(H_[11],2,4.8),(H_[8],2,3.4),(H_[5],2,3.2),(H_[7],1,3.4),(H_[0],1,3),(H_[11],1,3.2),(H_[3],2,3)): gota(P[k][0],P[k][1]+1,R,40+R)
    x,y=44,139; d=np.hypot((l.xx-x)/6.5,(l.yy-y)/5); l.pon((d<1)*1.,grad("#ff6a4d","#c8150f",(l.yy-y)/8+.5),44); l.pon((np.abs(l.xx-x)<.5)*(d<1),"#3a0d0a",44); l.pon((np.hypot(l.xx-x-6.4,l.yy-y)<2.8)*1.,"#3a0d0a",44)
    for a,b in ((-3,-1.6),(-2.6,2),(2.2,-2),(2.4,1.8)): l.pon((np.hypot(l.xx-x-a,l.yy-y-b)<1.1)*1.,"#3a0d0a",44)
    q=np.hypot((l.xx-x+1.5)/3,(l.yy-y+3)/1.2); l.pon((q<1)*.7,"#ffffff",44)
    return l,pal
# ---- Aurora: listones de luz que ondean, con destellos
def aurora():
    pal=["#ffffff","#dff8ff","#a5ecff","#4fcdf5","#19a9e6","#d8ffa0","#96e650","#4fc43a"]; l=Lienzo(pal); U=l.xx
    def liston(f,g,c1,c2,t,al=.75,filo=1):
        y=f(U); w=g(U); v=(l.yy-y)/np.maximum(.4,w); m=np.clip((1-np.abs(v))*w*1.2,0,1); T=t+U*.16+np.minimum(1,np.abs(v+.5))**1.5*7  # la punta va adelante
        l.pon(m*al*(.35+.65*np.clip(1-(v+1)/2,0,1)**1.2),grad(c1,c2,U/320),T); l.pon(np.clip(1-np.abs(v+.93)*w*.55,0,1)*filo*.95*(w>1),"#ffffff",T); l.pon(np.clip(1-np.abs(v-.95)*w*.9,0,1)*.4*(w>1),"#ffffff",T)
    s=np.sin
    liston(lambda x:150+34*s(x*.0155+2.3)+10*s(x*.041),lambda x:17+11*s(x*.017+.6),"#19b6f2","#7ce04a",0,.8)
    liston(lambda x:162+26*s(x*.019+3.6)-8*s(x*.035+1),lambda x:12+9*s(x*.021+2.4),"#8be84e","#24c6e8",12,.8)
    liston(lambda x:24+18*s(x*.0165+4.9)+6*s(x*.044),lambda x:11+8*s(x*.019+4),"#b6f3ff","#35c3f3",22,.7)
    liston(lambda x:104+52*s(x*.0125+3.9),lambda x:7+5.5*s(x*.024),"#e8ffb8","#8be84e",30,.7)
    for f,t in ((lambda x:156+40*s(x*.0165+2.7),34),(lambda x:140+46*s(x*.0145+2.2),38),(lambda x:30+26*s(x*.018+4.4),42)): y=f(U); l.pon(np.clip(1.1-np.abs(l.yy-y)*1.1,0,1)*.85,"#ffffff",t+U*.1)
    r=np.random.default_rng(3)
    for x,y,R in ((72,172,9),(160,98,7),(196,186,5),(14,96,6),(300,196,8),(120,12,7),(208,148,4),(40,196,5),(262,99,5)):
        a=np.abs(l.xx-x)/R; b=np.abs(l.yy-y)/R; m=np.clip((1-(a**.5+b**.5))*4,0,1); l.pon(np.clip(1-np.hypot(a,b)*1.1,0,1)**2*.5,"#ffffff",66); l.pon(m,"#ffffff",66)
    return l,pal
# ---- Lluvia en el vidrio: gotas gordas que se pegan a la pantalla, con su arco de luz
def gotas():
    pal=["#ffffff","#e4faff","#b4ecff","#7fd3f7","#46aee8","#1f86cf","#1164ab","#0b4680"]; l=Lienzo(pal); r=np.random.default_rng(21); L=[]
    def gota(x,y,R,t,est=1.):
        a=np.arctan2(l.yy-y,l.xx-x); d=np.hypot(l.xx-x,(l.yy-y)/est)/(R*(1+.06*np.sin(a*2+x)+.04*np.sin(a*3+y))); m=np.clip((1-d)*R*1.3,0,1); v=(l.yy-y)/(R*est)
        l.pon(m*(.22+.6*np.clip(d,0,1)**2.5*(v<.2)+.1),grad("#0f6fbe","#c8f4ff",v*.5+.5),t+d*2); l.pon(m*np.clip((v-.1)*1.3,0,1)*np.clip((d-.35)*2.4,0,1)*.9,"#ffffff",t+d*2)
        q=np.hypot((l.xx-x+R*.3)/(R*.36),(l.yy-y+R*.42*est)/(R*.22)); l.pon(np.clip((1-q)*3,0,1),"#ffffff",t+d*2)
    for x,y,R,e in ((24,176,15,1.05),(66,186,10,1),(118,178,17,1.1),(160,190,8,1),(194,172,12,1.15),(8,98,10,1.1),(68,94,8,1.1),(130,97,7,1),(190,98,9,1.05),(312,98,9,1.3),(100,10,9,1),(196,22,7,1.3),(40,198,6,1),(6,24,8,1.2),(312,196,10,1),(140,198,6,1),(150,8,5,1),(66,20,5,1.4),(66,130,6,1.3),(128,138,6,1.3),(314,40,7,1.4),(240,98,5,1),(280,199,6,1),(222,198,7,1)): gota(x,y,R,r.random()*46,e); L.append((x,y,R))
    for _ in range(150):
        x,y,R=r.random()*320,r.random()*204,1.1+r.random()**2*2.8
        if all(math.hypot(x-a,y-b)>R+c+1 for a,b,c in L): gota(x,y,R,r.random()*60); L.append((x,y,R))
    return l,pal
