"""Vector de tinta plana: cada forma es una silueta de un solo color, a 4x, que al final se baja a puntos con 4 coberturas."""
import math, numpy as np
from PIL import Image, ImageDraw
W,H,S=320,206,4
class V:
    def __init__(s): s.lab=np.full((H*S,W*S),-1,np.int16); s.tm=np.zeros((H*S,W*S),np.float32); s.yy,s.xx=np.mgrid[0:H*S,0:W*S]; s.xx=(s.xx+.5)/S; s.yy=(s.yy+.5)/S
    def _c(s,x0,y0,x1,y1): return slice(max(0,int(y0*S)-1),max(0,min(H*S,int(y1*S)+2))),slice(max(0,int(x0*S)-1),max(0,min(W*S,int(x1*S)+2)))
    def disco(s,x,y,r,t,c,r0=0):
        q=s._c(x-r,y-r,x+r,y+r); d=(s.xx[q]-x)**2+(s.yy[q]-y)**2; m=(d<=r*r)&(d>=r0*r0); n=m&(s.lab[q]!=c); s.lab[q][m]=c; s.tm[q][n]=t
    def anillo(s,x,y,r,w,t,c): s.disco(x,y,r,t,c,r-w)
    def poli(s,p,t,c,o=None,v=.3):
        xs=[a for a,_ in p]; ys=[b for _,b in p]; im=Image.new('1',(W*S,H*S)); ImageDraw.Draw(im).polygon([(a*S,b*S) for a,b in p],fill=1); m=np.array(im); n=m&(s.lab!=c); s.lab[m]=c; o=o or p[0]; s.tm[n]=t+v*np.hypot(s.xx-o[0],s.yy-o[1])[n]
    def trazo(s,c,w,t,v,col):
        n=len(c)
        for k,(x,y,a) in enumerate(c): s.disco(x,y,max(.18,w(k/max(1,n-1))/2),t+k*v,col)
        return lambda k:t+k*v
    def borra(s,c,w):  # un hueco fino: la línea de tinta que falta
        for x,y,a in c:
            r=w/2; q=s._c(x-r,y-r,x+r,y+r); m=(s.xx[q]-x)**2+(s.yy[q]-y)**2<=r*r; s.lab[q][m]=-1
    def puntos(s):
        sale={}
        for y in range(H):
            for x in range(W):
                b=s.lab[y*S:y*S+S,x*S:x*S+S]; m=b>=0
                if m.any():
                    u,k=np.unique(b[m],return_counts=True); sale[x,y]=(m.sum()/16,float(s.tm[y*S:y*S+S,x*S:x*S+S][m].min()),int(u[k.argmax()]))
        return sale
P=.3
def camino(x,y,rumbo,tramos,paso=P):
    a=math.radians(rumbo); s=[(x,y,a)]
    for l,g0,g1 in tramos:
        n=max(1,round(l/paso))
        for k in range(n): a+=math.radians(g0+(g1-g0)*k/n)*paso; x+=math.cos(a)*paso; y+=math.sin(a)*paso; s.append((x,y,a))
    return s
def voluta(x,y,a,lado,R,giro=430,rf=2,p=.85,paso=P):
    """Un arco casi redondo que se cierra en espiral"""
    s=[(x,y,a)]; th=0; T=math.radians(giro)
    while th<T:
        r=R*(rf/R)**((th/T)**p); d=paso/r; th+=d; a+=lado*d; x+=math.cos(a)*paso; y+=math.sin(a)*paso; s.append((x,y,a))
    return s
def en(c,px): return c[min(len(c)-1,max(0,round(px/P)))]
def largo(c): return len(c)*P
# perfiles de grosor
panza=lambda w,f=.45: (lambda u: w*(.45+.55*math.sin(math.pi*min(1,u/.5)/2) if u<.5 else f+(1-f)*math.cos(math.pi*(u-.5)/1.0)))
def afila(w,f=.25): return lambda u: w*(1-(1-f)*u**.9)
coma=lambda w: (lambda u: w*math.sin(math.pi*min(1,u*1.0)**.6)**.9)
navaja=lambda w,p=.3: (lambda u: w*((u/p)**.6 if u<p else ((1-u)/(1-p))**.85))


# ---- Dibujo a mano: curvas que pasan por puntos (x, y, grosor), en las medidas de la hoja donde se dibujó, y luego se acomodan en la pantalla
def curva(pts,paso=.3):
    """Catmull-Rom centrípeta por los puntos; el grosor también corre suave"""
    p=np.array([(a[0],a[1],a[2] if len(a)>2 else 1) for a in pts],float); p=np.vstack([2*p[0]-p[1],p,2*p[-1]-p[-2]]); s=[]
    for i in range(1,len(p)-2):
        a,b,c,d=p[i-1:i+3]; L=np.hypot(*(c-b)[:2]); n=max(2,int(L/paso))
        t=[0]; 
        for u,v in ((a,b),(b,c),(c,d)): t.append(t[-1]+max(1e-3,np.hypot(*(v-u)[:2]))**.5)
        for k in range(n):
            x=t[1]+(t[2]-t[1])*k/n; A1=(a*(t[1]-x)+b*x)/t[1]; A2=(b*(t[2]-x)+c*(x-t[1]))/(t[2]-t[1]); A3=(c*(t[3]-x)+d*(x-t[2]))/(t[3]-t[2]); B1=(A1*(t[2]-x)+A2*x)/t[2]; B2=(A2*(t[3]-x)+A3*(x-t[1]))/(t[3]-t[1]); C=(B1*(t[2]-x)+B2*(x-t[1]))/(t[2]-t[1]); C[2]=max(min(b[2],c[2])*.8,C[2]); s.append(C)
    s.append(p[-2]); s=np.array(s); g=np.gradient(s[:,0]),np.gradient(s[:,1]); return np.column_stack([s,np.arctan2(g[1],g[0])])
class Hoja:
    """Coloca un dibujo: (ox,oy) de la hoja va a (x,y) de la pantalla, con escala, giro y espejo"""
    def __init__(s,l,o,a,e,giro=0,esp=1,col=0,t0=0,v=.16,gr=1,mn=.55): s.l,s.o,s.a,s.e,s.g,s.esp,s.col,s.t0,s.v,s.gr,s.mn=l,o,a,e,math.radians(giro),esp,col,t0,v,gr,mn
    def q(s,x,y): x=(x-s.o[0])*s.e*s.esp; y=(y-s.o[1])*s.e; c,n=math.cos(s.g),math.sin(s.g); return s.a[0]+x*c-y*n,s.a[1]+x*n+y*c
    def pts(s,P): return [(*s.q(a[0],a[1]),(a[2] if len(a)>2 else 1)*s.e*s.gr) for a in P]
    def trazo(s,P,t=0,col=None):
        c=curva(s.pts(P)); s.ult=c
        for k,(x,y,w,a) in enumerate(c): s.l.disco(x,y,max(s.mn,w)/2,s.t0+t+k*s.v,s.col if col is None else col)
        return s.t0+t+len(c)*s.v
    def pelo(s,P,w=.6,t=0): c=curva(s.pts(P)); s.l.borra([(x,y,a) for x,y,_,a in c],w)
    def cuentas(s,P,sep,t=0,col=None,mn=.45):  # hilera de puntos: el grosor es el tamaño del punto
        c=curva(s.pts(P)); d=0; k=0
        while k<len(c):
            x,y,w,_=c[k]; s.l.disco(x,y,max(mn,w/2),s.t0+t+k*s.v,s.col if col is None else col); k+=max(1,int((max(mn*2,w)+sep*s.e)/.3))
    def mancha(s,P,t=0,col=None):
        c=curva([*s.pts(P),s.pts(P[:1])[0]],1); s.l.poli([(x,y) for x,y,_,_ in c],s.t0+t,s.col if col is None else col)
    def disco(s,x,y,r,t=0,col=None): s.l.disco(*s.q(x,y),max(.5,r*s.e),s.t0+t,s.col if col is None else col)
    def aro(s,x,y,r,w,t=0,col=None): s.l.anillo(*s.q(x,y),r*s.e,max(.7,w*s.e),s.t0+t,s.col if col is None else col)
