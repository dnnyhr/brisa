"""Metal fundido: cada pieza es un campo de distancia; se unen con una mezcla suave (se funden), se inflan (Poisson) y reflejan un estudio de luz."""
from PIL import ImageFilter
from trazos import *
G=3
NIVEL=(1,.9,.76,.6,.44,.28,.14,.03)
PLATA=["#ffffff","#e3ebf5","#bccadb","#8f9fb6","#66758d","#414e64","#212a3a","#070a11"]
CALIENTE=["#ffffff","#ffffff","#f4f8fc","#dfe7f0","#bccadb","#8f9fb6","#66758d","#414e64"]  # recién salido, o cuando le pasa la luz: dos tonos más claro
class Metal:
    def __init__(s,k=1.3):
        s.k=k; s.E=np.zeros((H*G,W*G)); s.tm=np.full((H*G,W*G),1e9,np.float32); s.best=np.full((H*G,W*G),1e9,np.float32); s.yy,s.xx=np.mgrid[0:H*G,0:W*G]; s.xx=(s.xx+.5)/G; s.yy=(s.yy+.5)/G; s.hoyos=[]; s.ch=[]; s.de=np.full((H*G,W*G),-1,np.int16); s.va=np.zeros((H*G,W*G),np.float32); s.garras=[]; s.cual=-1; s.nace=garras
    def pieza(s,P,t=0,v=.12,k=None):
        c=curva(P)[::3]; m=9; x0,y0=c[:,0].min()-m-4,c[:,1].min()-m-4; x1,y1=c[:,0].max()+m+4,c[:,1].max()+m+4
        q=slice(max(0,int(y0*G)),min(H*G,max(0,int(y1*G)))),slice(max(0,int(x0*G)),min(W*G,max(0,int(x1*G))))
        if q[0].stop<=q[0].start or q[1].stop<=q[1].start: return
        X,Y=s.xx[q],s.yy[q]; d=np.full(X.shape,1e9); w=np.zeros(X.shape)
        for i,(x,y,g,a) in enumerate(c):
            e=np.hypot(X-x,Y-y)-max(.25,g/2); u=e<d; d[u]=e[u]; w[u]=i
        s.E[q]+=np.exp(-np.clip(d,-30,40)/(k or s.k)); b=d<s.best[q]; s.best[q][b]=d[b]; s.tm[q][b]=(t+w*3*v)[b]; s.de[q][b]=s.cual; s.va[q][b]=w[b]  # de qué garra es cada punto (-1 = cuerpo) y cuánto lleva recorrido
    def garra(s,x,y,g,L,c,w,t=0):
        """Garra: nace ancha, se curva y termina en aguja. c = cuánto dobla en total, en grados"""
        s.cual=len(s.garras); s.garras.append((x,y))
        P=[]; a=math.radians(g); n=7
        for i in range(n+1): u=i/n; P.append((x,y,w*(1-u)**1.15+.35)); a+=math.radians(c)*(.5+u)/n; x+=math.cos(a)*L/n; y+=math.sin(a)*L/n
        s.pieza(P,t); s.cual=-1
    def hoyo(s,P,w=None):  s.hoyos.append(curva(P)[::3])
    def chispa(s,x,y,r): s.ch.append((x,y,r))
    def acaba(s,luz=(-.42,-.9),brillo=0,onda=.13,ojo=1.0):
        f=-s.k*np.log(s.E+1e-30)
        for c in s.hoyos:
            d=np.full(f.shape,1e9); 
            for x,y,g,a in c:
                q=slice(max(0,int((y-g-4)*G)),max(0,int((y+g+4)*G))),slice(max(0,int((x-g-4)*G)),max(0,int((x+g+4)*G))); d[q]=np.minimum(d[q],np.hypot(s.xx[q]-x,s.yy[q]-y)-g/2)
            d=np.minimum(d,40); k=.5; f=k*np.log(np.exp(np.clip(f,-20,40)/k)+np.exp(-np.clip(d,-20,40)/k))
        m=f<0; z=np.zeros(f.shape); I,J=np.mgrid[0:f.shape[0],0:f.shape[1]]; rb=[((I+J)%2==c)&m for c in (0,1)]; h2=(1/G)**2
        for it in range(260):
            for r in rb: p=np.pad(z,1); n=(p[:-2,1:-1]+p[2:,1:-1]+p[1:-1,:-2]+p[1:-1,2:]+h2)/4; z[r]+=1.86*(n[r]-z[r])
        z=np.sqrt(np.maximum(0,2*z))*ojo; B=lambda a,r:np.array(Image.fromarray(a.astype(np.float32)).filter(ImageFilter.BoxBlur(r)) if r else a)
        gy,gx=np.gradient(z,1/G); gx=np.clip(gx,-4,4); gy=np.clip(gy,-4,4); nz=1/np.sqrt(1+gx*gx+gy*gy); nx,ny=-gx*nz,-gy*nz
        e=nx*luz[0]+ny*luz[1]+onda*(np.sin(s.xx*.13+s.yy*.07)*.6+np.sin(s.xx*.045-s.yy*.11+1)*.6)*nz+.1*nx*ny
        v=np.interp(e,[-1,-.86,-.66,-.42,-.2,-.04,.06,.16,.42,.56,.68,.82,.93,1],[.62,.86,.34,.03,.05,.16,.5,1,1,.82,.3,.55,.95,.8]); s.v=np.clip(v+brillo,0,1); s.f=f; return s
    def puntos(s):
        s.tm=np.where(s.tm<1e8,(lambda t:t-t[s.f<1].min())(s.nace(s)),s.tm)
        r=lambda a:a.reshape(H,G,W,G).mean((1,3)); cu=r(np.clip(.5-s.f*1.0,0,1)); bo=r(np.clip(1.25-s.f,0,1)); pe=r(s.v*np.clip(.5-s.f,0,1)); tot=np.maximum(bo,1e-6); b=(pe+.03*(bo-cu))/tot; t=s.tm.reshape(H,G,W,G).min((1,3)); sale={}
        for y in range(H):
            for x in range(W):
                if bo[y,x]>.12: sale[x,y]=(float(min(1,bo[y,x]*.95)) if cu[y,x]>.2 else float(bo[y,x]*.62),float(min(t[y,x],9e8)),min(range(8),key=lambda k:abs(b[y,x]-NIVEL[k])))
        fin=max(v[1] for v in sale.values() if v[1]<1e8)
        for x0,y0,rr in s.ch:
            for y in range(int(y0-rr),int(y0+rr)+1):
                for x in range(int(x0-rr),int(x0+rr)+1):
                    if 0<=x<W and 0<=y<H:
                        a=sum((abs(x+i/4-.37-x0)/rr)**.52+(abs(y+j/4-.37-y0)/rr)**.52<1 for i in range(4) for j in range(4))/16
                        if a>.1: sale[x,y]=(max(a,sale.get((x,y),(0,))[0]),fin+2+math.hypot(x-x0,y-y0),0)
        return sale


# ---- Cómo nace cada marco: cuándo le toca a cada punto
def ruido(esc,sem):
    n=np.random.default_rng(sem).random((int(H/esc)+3,int(W/esc)+3)); yy,xx=np.mgrid[0:H*G,0:W*G]/(G*esc); i,j=yy.astype(int),xx.astype(int); a,b=yy-i,xx-j; a=a*a*(3-2*a); b=b*b*(3-2*b)
    return n[i,j]*(1-a)*(1-b)+n[i+1,j]*a*(1-b)+n[i,j+1]*(1-a)*b+n[i+1,j+1]*a*b
def garras(s):
    """El cuerpo corre desde dos esquinas opuestas y luego las garras salen disparadas de una en una"""
    lejos=lambda x,y:np.minimum(np.hypot(x,y-206),np.hypot(x-320,y)); d=lejos(s.xx,s.yy); t=d/d.max()*26; n=len(s.garras)
    base=np.array([float(lejos(x,y)) for x,y in s.garras])+np.random.default_rng(4).random(n)*60; turno=np.argsort(np.argsort(base))
    for k in range(n):
        m=s.de==k
        if m.any(): v=s.va[m]-s.va[m].min(); t[m]=24+turno[k]/n*42+v/max(1,v.max())*6
    return t
def escurre(s):
    """El metal escurre desde arriba por los lados, se junta abajo y de ahí se levantan las puntas"""
    return np.where(s.yy<158,s.yy*.42+ruido(9,3)[:1].repeat(H*G,0)*22,72+(206-s.yy)*1.5+ruido(14,8)*16)
def gotas(s):
    """Gotas sueltas que se hinchan, se tocan y se funden"""
    r=np.random.default_rng(11); m=np.argwhere((s.f<-1.2)&(s.de==-1)); t=np.full(s.f.shape,1e9)
    for i,j in m[r.choice(len(m),30,replace=False)]: t=np.minimum(t,np.hypot(s.yy-i/G,s.xx-j/G)*(.8+.5*r.random())+r.random()*16)
    return np.floor((t+np.clip(s.f,-4,1)*.8)/1.6)*1.6
# Cromo líquido: metal derretido que se escurre por las orillas
def liquido():
    l=Metal(2.0); p=l.pieza
    p([(-4,-4,16),(6,30,13),(3,62,9),(5,92,12),(2,120,9),(5,150,13),(8,182,22),(26,202,24)],0)
    p([(8,188,22),(40,203,19),(70,197,15),(96,205,17),(122,199,17),(150,206,15),(176,198,17),(206,206,19),(250,207,14),(292,203,20),(322,196,26)],10)
    p([(324,206,22),(316,160,11),(320,120,7),(315,86,10),(320,50,7),(314,18,13),(324,-4,16)],26)
    p([(-4,0,20),(34,1,13),(64,5,16),(98,-1,9),(128,4,15),(160,-1,8),(194,4,15),(226,-1,9),(262,2,12),(300,0,15),(324,-4,18)],6)
    for a in ((4,26,30,26,40,9),(2,60,20,18,-50,8),(4,90,-6,22,46,10),(2,118,26,15,-40,7),(5,150,-34,24,50,10),(14,180,-64,30,40,13),(30,194,-62,34,26,13),(52,198,-38,20,-60,9),(72,194,-82,32,34,12),(94,200,-58,18,50,8),(122,194,-96,34,-28,13),(138,199,-50,20,-40,8),(168,196,-104,26,30,11),(190,198,-70,38,-30,14),(214,202,-30,20,-50,9)): l.garra(*a,t=14)
    for a in ((34,4,80,13,-20,9),(64,8,70,24,30,13),(76,6,40,15,40,8),(128,8,96,26,-26,13),(140,5,50,15,40,8),(192,8,84,28,20,13),(206,4,40,14,40,7),(262,4,80,12,20,8),(316,20,150,16,-30,9),(315,86,170,15,40,9),(316,150,200,16,-40,9),(300,198,-120,18,30,11)): l.garra(*a,t=18)
    for P in ([(9,178,6),(13,189,8),(21,197,6)],[(41,200,5),(50,200,4)],[(96,203,5),(104,203,4)],[(120,196,5),(125,201,6)],[(188,200,5),(197,202,6),(206,203,5)],[(62,3,4),(68,6,5)],[(126,3,4),(131,6,5)],[(192,3,4),(197,6,5)],[(3,26,3),(5,36,4)],[(4,88,3),(5,97,3.5)],[(4,146,3),(6,156,4)],[(305,202,6),(313,197,8)]): l.hoyo(P)
    l.chispa(72,170,8); l.chispa(190,168,10); l.chispa(131,26,8)
    l.nace=escurre; return l.acaba(),PLATA
# Espinas: dos tiras que se trenzan y dejan huecos, con garras largas a los dos lados
def espinas():
    l=Metal(1.25); p=l.pieza
    p([(20,-6,5),(9,14,8),(13,36,5),(5,58,4),(3,82,5),(11,98,8),(5,116,4),(4,140,5),(11,160,8),(8,180,7),(22,193,9),(40,188,7),(58,198,9),(80,197,6),(98,188,8),(118,192,7),(134,202,8),(158,197,6),(176,188,9),(196,193,7),(212,204,8),(250,199,5),(284,204,7),(312,192,9)],0)
    p([(4,0,6),(5,20,5),(3,38,6),(12,60,4),(12,80,4),(3,98,6),(2,118,4),(11,138,4),(3,158,6),(14,176,6),(10,194,7),(30,203,8),(50,190,5),(70,188,5),(88,203,7),(110,203,6),(126,190,5),(146,190,5),(166,203,7),(186,203,6),(204,191,6),(232,206,5),(268,198,5),(300,204,8),(318,198,6)],8)
    p([(310,200,8),(317,178,5),(313,156,7),(318,132,3),(314,108,6),(318,84,3),(313,58,6),(318,34,4),(311,12,8),(320,-6,5)],24); p([(320,206,6),(311,184,5),(318,160,4),(313,132,4),(319,108,4),(312,84,4),(319,60,4),(312,34,5),(318,12,6)],28)
    p([(6,4,8),(30,2,6),(52,9,5),(72,4,8),(96,1,4),(118,8,5),(136,3,8),(160,1,4),(182,8,5),(200,3,8),(230,1,4),(262,5,5),(290,2,7),(316,6,8)],4); p([(4,14,6),(24,10,5),(46,1,5),(70,11,5),(94,8,3),(116,0,5),(136,11,5),(158,8,3),(180,0,5),(202,11,5),(232,6,3),(268,-1,4),(312,14,6)],8)
    for a in ((10,30,20,26,70,5),(8,56,60,24,80,4.5),(10,82,-20,22,-70,4.5),(11,98,10,46,-34,7),(10,100,70,22,-80,5),(8,136,-40,22,80,4.5),(11,160,-10,26,-60,6),(16,182,-50,40,70,7.5),(24,190,-85,44,46,8),(42,186,-60,30,90,6),(44,190,-20,22,-60,5),(60,194,-100,48,-44,8),(74,190,-60,28,84,6),(98,186,-120,34,-60,7),(100,188,-70,42,56,7.5),(122,190,-40,24,-70,5),(132,196,-90,52,-36,8.5),(146,190,-50,26,80,5.5),(172,188,-120,36,-60,7),(178,188,-76,50,50,8),(198,190,-40,30,-64,6),(206,196,-100,30,-50,6),(34,203,20,20,-50,5),(88,204,24,20,-60,5)): l.garra(*a,t=12)
    for a in ((28,6,50,20,70,5),(50,7,120,16,60,4.5),(70,8,95,42,-50,7.5),(74,6,40,26,74,6),(94,4,120,20,60,4),(118,7,50,20,70,4.5),(134,8,84,46,46,7.5),(140,6,30,24,80,5.5),(160,4,120,18,60,4),(184,6,50,22,70,5),(199,8,100,44,-40,7.5),(204,6,40,24,80,5.5),(234,4,110,14,60,4),(292,4,70,16,70,5),(314,58,190,16,60,5),(314,108,160,16,-60,5),(313,156,200,18,60,5),(308,196,-130,30,60,7)): l.garra(*a,t=16)
    l.chispa(100,93,8); l.chispa(38,92,6); l.chispa(160,168,7); l.chispa(232,99,6)
    return l.acaba(onda=.08),PLATA
# Esquinas: el peso cargado en dos esquinas opuestas, y cerrado por todo el borde
def esquinas():
    l=Metal(1.5); p=l.pieza; G=lambda a,t: [l.garra(x,y,g,L,c,w,t) for x,y,g,L,c,w in a]
    # esquina de abajo a la izquierda y lo que sale de ella
    p([(-6,210,26),(12,194,22),(32,189,15),(54,194,13),(76,203,12),(98,199,12),(118,189,12),(138,191,9),(158,201,9),(182,203,10),(206,196,9),(228,199,7),(254,205,7),(286,202,9),(324,200,13)],0)
    p([(-6,206,22),(9,180,18),(13,158,11),(7,136,11),(2,114,9),(8,92,11),(11,72,7),(5,52,7),(4,30,8),(8,12,10),(-2,-6,12)],0)
    p([(10,188,10),(30,204,10),(50,204,8),(68,191,8),(88,188,8),(106,203,9),(128,203,8),(148,190,6),(170,193,7),(192,205,8),(216,205,6),(240,197,5),(270,197,5),(308,206,9)],4)
    p([(16,186,10),(2,164,8),(5,146,6),(14,126,7),(11,104,7),(2,86,6),(3,68,5),(12,48,5),(11,26,6),(2,8,8)],4); p([(8,162,8),(21,171,8),(36,182,8),(56,189,7)],6)
    for P in ([(8,192,6),(16,199,7),(24,201,5)],[(38,196,5),(44,198,5)],[(8,172,5),(11,179,5)],[(20,181,4),(26,185,4.5)]): l.hoyo(P)
    G(((18,184,-76,62,62,13),(30,184,-46,54,72,11),(40,188,-16,46,-80,9),(13,166,-100,34,50,10),(56,192,-74,36,62,8),(76,198,-58,30,-76,7),(104,196,-134,36,60,8.5),(114,188,-98,54,-46,12),(124,189,-58,46,66,10),(140,192,-26,30,-76,7),(162,199,-84,34,60,8),(184,201,-112,40,-46,9),(202,197,-54,30,66,7),(10,146,-28,42,-76,9),(12,128,18,30,76,7),(4,112,-60,22,66,6),(9,92,6,46,-52,9.5),(11,74,40,26,76,6),(6,50,-20,20,-70,5),(6,30,26,24,70,6)),10)
    # la otra esquina: pesa menos y mira al revés
    p([(326,-6,26),(306,9,19),(284,6,13),(262,3,11),(238,8,10),(214,9,10),(192,3,8),(168,3,8),(144,9,8),(120,7,7),(96,1,7),(70,3,8),(44,7,8),(20,3,9),(-4,2,12)],14)
    p([(326,-4,22),(312,22,16),(308,44,12),(315,66,9),(318,88,9),(312,110,10),(311,130,7),(317,150,7),(316,172,8),(312,190,12),(322,208,16)],14)
    p([(308,16,9),(292,0,8),(270,11,7),(248,12,6),(226,1,7),(202,0,6),(180,10,6),(156,11,5),(132,0,5),(108,8,4),(84,10,5),(58,0,5),(30,9,6)],18); p([(302,12,8),(318,38,7),(317,58,6),(309,78,6),(310,98,6),(318,120,5),(318,138,4),(310,160,5),(310,178,6)],18)
    for P in ([(302,7,4.5),(309,12,5)],[(312,26,4),(313,33,4)],[(288,5,3.5),(292,6,3.5)]): l.hoyo(P)
    G(((296,14,138,54,-62,11),(304,26,116,46,62,10),(280,9,158,34,-70,8),(240,9,112,24,-60,7),(216,11,104,34,-50,9),(208,10,58,28,64,7),(190,6,128,24,-60,6),(146,10,94,42,-46,9.5),(138,9,48,24,70,6),(122,8,126,18,60,5),(72,5,92,26,46,7.5),(64,4,128,18,-60,5),(46,8,54,18,66,5.5),(309,48,158,40,-66,8.5),(313,64,204,26,66,7),(313,110,160,30,-66,7),(312,118,208,24,60,6),(316,170,196,26,-60,7),(312,188,-136,40,56,9)),22)
    l.chispa(100,93,9); l.chispa(69,92,6); l.chispa(160,164,7); l.chispa(232,99,6); l.nace=gotas; return l.acaba(onda=.1),PLATA
