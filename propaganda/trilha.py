# Trilha e efeitos originais, feitos só com contas. A abertura do estúdio usa a trilha dela (intro/trilha.mp3).
# Uso: python3 trilha.py <saida.wav>
import sys, os, subprocess, wave, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR=48000; INTRO=8.0; DURA=63.5; N=int((INTRO+DURA)*SR); rng=np.random.default_rng(7)
seco=np.zeros((N,2)); molhado=np.zeros((N,2)); pads=np.zeros((N,2)); fx=np.zeros((N,2)); fxm=np.zeros((N,2))
def poe(b,t,x,g=1,pan=0):
    i=int((t+INTRO)*SR); x=np.atleast_2d(x.T).T if x.ndim==1 else x
    if x.shape[1]==1: x=np.hstack([x*np.cos((pan+1)*np.pi/4),x*np.sin((pan+1)*np.pi/4)])*1.0
    n=min(len(x),N-i); b[i:i+n]+=x[:n]*g
T=lambda d: np.arange(int(d*SR))/SR
filt=lambda x,tp,f,o=2: sosfilt(butter(o,np.array(f)/(SR/2),tp,output='sos'),x,axis=0)
hz=lambda m: 440*2**((m-69)/12)
def borda(x,a=.003,r=.02):
    n=len(x); e=np.ones(n); k=max(1,int(a*SR)); e[:k]=np.linspace(0,1,k); k=int(r*SR); e[-k:]*=np.linspace(1,0,k); return (x.T*e).T
def tecla(m,d=2.2,br=1.0):       # piano de feltro
    t=T(d); f=hz(m); x=sum(np.sin(2*np.pi*f*n*np.sqrt(1+.0003*n*n)*t+n)*np.exp(-t*(1.3+.9*n)*(f/300)**.35)*br**(n-1)/n**1.25 for n in range(1,9) if f*n<16000)
    return borda(x+.15*filt(rng.standard_normal(len(t)),'low',900)*np.exp(-t*90),.004,.08)
def pluck(m,d=.7,br=.75):
    t=T(d); f=hz(m); x=sum(np.sin(2*np.pi*f*n*t)*np.exp(-t*(5+3.2*n))*br**(n-1)/n**.7 for n in range(1,10) if f*n<15000); return borda(x)
def pad(ms,d,br=.62,a=.25,r=.35):
    t=T(d); o=np.zeros((len(t),2))
    for m in ms:
        for c in (0,1):
            for det in (-.05,.06): f=hz(m+det*(1 if c else -1)); o[:,c]+=sum(np.sin(2*np.pi*f*n*t+rng.random()*6)*br**(n-1)/n for n in range(1,9))
    return borda(o/len(ms)/2,a,r)
def baixo(m,d):
    t=T(d); f=hz(m); return borda(np.tanh(1.6*(np.sin(2*np.pi*f*t)+.35*np.sin(4*np.pi*f*t)+.12*np.sin(6*np.pi*f*t)))*np.exp(-t*1.2),.006,.05)
def bumbo(g=1): t=T(.38); return borda(np.sin(2*np.pi*(46*t+ (118-46)/28*(1-np.exp(-28*t))))*np.exp(-t*9)*g+.18*filt(rng.standard_normal(len(t)),'high',2500)*np.exp(-t*260),.001,.03)
def palma(): t=T(.25); n=filt(rng.standard_normal(len(t)),'band',(900,5200)); e=sum(np.where(t>=k,np.exp(-(t-k)*120),0) for k in (0,.011,.022))+.7*np.exp(-t*20); return borda(n*e,.001)
def chimbal(d=.05): t=T(max(.06,d*2)); return borda(filt(rng.standard_normal(len(t)),'high',7500)*np.exp(-t/d*2.4),.001)
def sopro(d,f0,f1,pico=.6):
    t=T(d); n=rng.standard_normal(len(t)); o=np.zeros(len(t)); K=14
    for k in range(K):  # banda que caminha
        c=f0*(f1/f0)**((k+.5)/K); w=np.exp(-((t/d*K-k-.5)/1.1)**2); o+=filt(n,'band',(c*.7,min(c*1.4,20000)))*w
    return o*np.where(t/d<pico,(t/d/pico)**2,((1-t/d)/(1-pico))**1.5)
def papel(d=.42):
    t=T(d); x=sopro(d,1300,5200,.55); tr=np.interp(t,np.linspace(0,d,26),rng.random(26)*.8+.4); x=x*tr*1.5; k=int(.75*d*SR); b=T(.05); x[k:k+len(b)]+=filt(rng.standard_normal(len(b)),'band',(300,2600))*np.exp(-b*90)*1.1; return borda(x)
def toque(f=900): t=T(.09); return borda(np.sin(2*np.pi*f*t*(1-1.2*t))*np.exp(-t*60)+.25*filt(rng.standard_normal(len(t)),'band',(1500,6000))*np.exp(-t*200),.001)
def nhac():
    t=T(.55); x=1.1*np.sin(2*np.pi*(52*t+3.2*(1-np.exp(-32*t))))*np.exp(-t*12)
    for k,g in ((0,1.2),(.028,.6),(.055,.85),(.095,.45),(.14,.3)):
        m=t>=k; b=np.where(m,np.exp(-np.maximum(0,t-k)*70),0); x+=filt(rng.standard_normal(len(t)),'band',(650,4800))*b*g*1.5
    return borda(x,.0008)
AC={'G':(43,[55,59,62,66]),'D':(42,[54,57,62,64]),'Em':(40,[52,55,59,66]),'C':(36,[52,55,60,62]),'Dsus':(38,[50,57,62,67])}
prog=lambda t: 'Dsus' if 38<=t<40 else ['G','D','Em','C'][int((t-6)//2)%4]
# 0-6: quase nada
poe(pads,0,pad([43,50],6.1,.5,2.0,.4),.30); poe(pads,3,pad([55,62,66],3.1,.5,1.6,.3),.26)
for t,m in ((.55,74),(1.05,71),(1.55,67),(2.05,66),(3.0,62),(3.5,67),(4.0,71),(4.5,74)): poe(molhado,t,tecla(m,3,.6),.17)
# 6-40: cresce a cada parte
bate=[]
for b in range(6,40,2):
    raiz,ns=AC[prog(b)]; calmo=21<=b+1<25 and b>=21 or b in (22,)
    poe(pads,b,pad([n+(0 if b<12 else 12*(i%2)) for i,n in enumerate(ns)],2.25),.30 if b<12 else .38)
    if b>=12: poe(pads,b,pad([raiz+12],2.1,.4,.05,.1),.16)
    seq=[0,2,1,3,2,1,3,2]
    for i in range(8):
        t=b+i*.25; m=ns[seq[i]]+12; poe(molhado,t,pluck(m),(.17 if b<12 else .21)*(1 if i%4==0 else .75),pan=(-.4,.4)[i%2])
    if b>=25-1:
        for i in range(4): poe(molhado,b+i*.5+.25,pluck(ns[(i*2+3)%4]+24,.5,.6),.09,pan=(.5,-.5)[i%2])
    # baixo
    if b>=12 and not calmo:
        for t,d in ((0,.45),(.75,.22),(1.0,.45),(1.5,.22),(1.75,.22)): poe(seco,b+t,baixo(raiz if raiz>=38 else raiz+12 if raiz<34 else raiz,d),.30)
    elif calmo: poe(seco,b,baixo(raiz,1.9),.22)
for k in np.arange(12,40,.5):
    if 21<=k<24.5 or k>=39.5: continue
    bate.append(k); poe(seco,k,bumbo(),.62)
for k in np.arange(16.5,39.5,1):
    if 21<=k<25: continue
    poe(molhado,k,palma(),.17)
for k in np.arange(12,39.75,.25):
    if 21<=k<24: continue
    poe(seco,k,chimbal(.09 if k%.5 else .035),.085 if k%.5 else .05,pan=.25)
# melodia: aparece na família
for t,m,d in ((25,74,.8),(25.75,76,.6),(26.5,78,1),(27.5,76,.8),(28,74,.9),(29,71,.8),(29.5,74,.8),(30,79,1.6),(31,78,.8),(31.5,76,.6),(32,78,1.4),(33,81,.9),(33.5,79,.8),(34,78,1.2),(34.75,76,.7),(35.25,74,.9),(36,76,1.2),(37,79,1.0),(38,81,1.0),(38.5,83,.9),(39,86,.9)):
    poe(molhado,t,tecla(m,d+1.0,.8),.24); poe(molhado,t,tecla(m-12,d+1.0,.6),.10)
poe(fx,38.0,sopro(2.0,500,9000,.97),.30); poe(fx,11.0,sopro(1.0,500,7000,.95),.16); poe(fx,24.0,sopro(1.0,500,7000,.95),.16)
# efeitos
poe(fxm,.12,papel(.55),.42)
for i in range(6): poe(fxm,3.05+i*.09,toque(520+i*90),.10,pan=(i%3-1)*.4)
poe(fxm,2.95,sopro(.6,400,3000),.14)
poe(fx,5.0,nhac(),.55); poe(fxm,5.0,nhac(),.18)
poe(fxm,7.0,sopro(1.0,600,3500,.5),.08); poe(fxm,10.57,papel(.55),.42)
for t in (12.45,13.2): poe(fxm,t,sopro(.28,700,4200),.16)
poe(fxm,13.95,papel(.42),.34); poe(fx,15.0,nhac(),.46)
for i,t in enumerate((16.75,17.25,17.75)): poe(fxm,t,toque(700+i*180),.26)
for t in (18.4,19.4): poe(fxm,t,sopro(.7,500,5000),.18)
for t in (25.2,26.0,30.28,31.2): poe(fxm,t,toque(950),.30)
tt=T(1.45); poe(fx,25.05,borda(filt(rng.standard_normal((len(tt),2)),'high',1200),.3,.5),.022)
for k in rng.random(14)*.6+25.95: poe(fx,k,chimbal(.012),.16*rng.random()+.05,pan=rng.random()-.5)
for i in range(6): poe(fxm,29.05+i*.083,toque(1300+60*(i%2)),.10)
for t,m in ((31.3,83),(31.42,88)): poe(fxm,t,pluck(m,.9,.4),.20)
for i in range(3): poe(fxm,36.05+i*.16,sopro(.45,400,2600),.13); poe(fxm,38.4+i*.5,toque(620+i*110),.34); poe(fxm,37.95+i*.5,sopro(.45,600,3800,.8),.12)
# parada seca em 40; a logo morde em 41
def corta(b,t):
    i=int((t+INTRO)*SR); r=int(.012*SR); b[i-r:i]*=np.linspace(1,0,r)[:,None]; b[i:]=0
def sala(x,d=1.9,pre=.012):
    t=T(d); ir=rng.standard_normal((len(t),2))*np.exp(-t*3.6/d*1.9)[:,None]; ir=filt(filt(ir,'low',6500),'high',220); ir[:int(pre*SR)]=0; ir/=np.sqrt((ir**2).sum(0)); return np.stack([fftconvolve(x[:,c],ir[:,c])[:N] for c in (0,1)],1)
duck=np.ones(N)
for k in bate: i=int((k+INTRO)*SR); d=T(.30); duck[i:i+len(d)]=np.minimum(duck[i:i+len(d)],1-.55*np.exp(-d*9))
musica=(pads+molhado*.85+sala(molhado*.55+pads*.18))*duck[:,None]+seco+fx+fxm*.8+sala(fxm*.4)
corta(musica,40.0)
# final: um acorde quente e o piano calmo enquanto o QR fica na tela
A=np.zeros((N,2)); B=np.zeros((N,2)); C=np.zeros((N,2)); poe(A,41.0,nhac(),.62); poe(B,41.0,nhac(),.2)
for i,m in enumerate((43,55,62,66,71,74,79)): poe(B,41.4+i*.035,tecla(m,5,.8),.30)
poe(C,41.4,pad([43,55,62,66,69],7.4,.5,.9,2.4),.36); poe(A,41.4,baixo(43,2.4),.20); poe(fxm*0+B,44.7,toque(700),0)
poe(B,44.75,sopro(.7,500,3200),.14); fim=['Em','C','G','D','Em','C','G']
for j,c in enumerate(fim):
    b=47.0+j*2.25; raiz,ns=AC[c]; ult=j==len(fim)-1; g=.9 if not ult else .8
    poe(C,b-.3,pad([raiz+12]+ns[1:],3.0 if not ult else 3.2,.45,.7,.9 if not ult else 2.3),.24*g)
    for i,n in enumerate((0,2,1,3,2,3) if not ult else (0,1,2,3)): poe(B,b+i*(.375 if not ult else .12),tecla(ns[n]+12,2.8,.6),.17*g,pan=(-.3,.3)[i%2])
    poe(B,b,tecla(raiz+12,3,.6),.16*g); 
    if not ult: poe(B,b,tecla((78,79,74,81,78,76)[j],3,.6),.19*g)
musica+=A+B*.9+C+sala(B*.6+C*.2,2.4)
musica=filt(musica,'high',28); r=int(1.2*SR); musica[-r:]*=(np.linspace(1,0,r)**1.5)[:,None]
# abertura do estúdio
raiz=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); cru=subprocess.run(['ffmpeg','-v','error','-i',os.path.join(raiz,'intro/trilha.mp3'),'-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True,check=True).stdout
ab=np.frombuffer(cru,'<f4').reshape(-1,2).astype(float); n=int(INTRO*SR); ab=ab[:n].copy(); r=int(.25*SR); ab[-r:]*=np.linspace(1,0,r)[:,None]
rms=lambda x: np.sqrt((x**2).mean()); print('abertura',len(ab)/SR,'pico',abs(ab).max(),'rms',rms(ab),'| filme pico',abs(musica).max(),'rms',rms(musica[int(20*SR):int(48*SR)]))
corpo=musica*(.17/rms(musica[int(33*SR):int(48*SR)])); corpo=np.where(abs(corpo)>.6,np.sign(corpo)*(.6+.3*np.tanh((abs(corpo)-.6)/.3)),corpo) # limitador macio, nunca passa de 0.9
ab*=min(.85/abs(ab).max(),.15/rms(ab)); corpo[:len(ab)]+=ab; print('pico final',abs(corpo).max())
w=wave.open(sys.argv[1],'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(corpo,-1,1)*32767).astype('<i2').tobytes()); w.close()
