"""La bande son de la pub, fabriquée ici : 120 battements par minute, 17 s, aucun droit à payer."""
import numpy as np, wave
SR=48000; D=17.0; N=int(D*SR); g=np.random.default_rng(3); t_=lambda d: np.arange(int(d*SR))/SR
L={k:np.zeros((N+SR*3,2)) for k in ("kick","perc","bas","nappe","arp","fx")}
def pose(p,a,x,v=1,pan=0):
    i=int(round(a*SR)); x=np.asarray(x); L[p][i:i+len(x),0]+=x*v*min(1,1-pan); L[p][i:i+len(x),1]+=x*v*min(1,1+pan)
def filt(x,lo,hi):
    f=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(np.fft.rfft(x)*np.exp(-(lo/np.maximum(f,1))**4)*np.exp(-(f/hi)**4),len(x))
def bruit(d,lo,hi): x=filt(g.standard_normal(int(d*SR)),lo,hi); return x/np.abs(x).max()
def kick(): t=t_(.32); return np.sin(2*np.pi*(47*t+ (165-47)/34*(1-np.exp(-34*t))))*np.exp(-t*11)+bruit(.32,2000,7000)*np.exp(-t*260)*.25
def clap(): t=t_(.24); e=sum(np.exp(-np.maximum(t-a,0)*(130 if a<.02 else 26))*(t>=a) for a in (0,.011,.023)); return bruit(.24,900,6500)*e*.5
def hat(o=False): d=.16 if o else .05; return bruit(d,7000,15000)*np.exp(-t_(d)*(22 if o else 80))
def impact(): t=t_(1.5); return np.sin(2*np.pi*(36*t+70/16*(1-np.exp(-16*t))))*np.exp(-t*3.2)+bruit(1.5,60,1500)*np.exp(-t*9)*.55
def souffle(d,mont=True): t=t_(d); u=t/d; a=bruit(d,300,1800)*(1-u)+bruit(d,1500,8000)*u; return a*(u**2.4 if mont else (1-u)**2.2*np.minimum(1,u*30))
def clic(f=1900): t=t_(.05); return np.sin(2*np.pi*f*t)*np.exp(-t*140)+bruit(.05,2500,9000)*np.exp(-t*300)*.6
def cloche(f): t=t_(1.3); return sum(np.sin(2*np.pi*f*m*t)*np.exp(-t*(4+3*m))*a for m,a in ((1,1),(2,.35),(3.01,.16)))
hz=lambda m:440*2**((m-69)/12)
def corde(m,d,c0=4200):
    t=t_(d); f=hz(m); return sum(np.sin(2*np.pi*f*k*t)/k*np.exp(-t*(5+k*3.2)) for k in range(1,9) if f*k<c0*2)
A=[(45,[57,60,64,67]),(41,[57,60,65,69]),(48,[55,60,64,67]),(43,[55,59,62,67])]
coupes=[1.5,2.5,3,3.5,4,4.5,5,7.25,9.25,11.25]
pose("fx",0,impact(),.9); pose("fx",0,souffle(.8,False),.35)
for b in np.arange(1.5,13.25,.5): pose("kick",b,kick(),1)
for b in np.arange(2,13.2,1): pose("perc",b,clap(),.5)
for i,b in enumerate(np.arange(1.5,13.25,.25)): pose("perc",b,hat(i%2==1),.2 if i%2 else .12,.25 if i%4<2 else -.25)
for i,b in enumerate(np.arange(7.25,13.0,.125)): pose("perc",b,hat(),.06,-.4)
for s in range(7):
    a0=1.5+s*2-2 if s else 0; a0=[0,1.5,3.5,5.5,7.5,9.5,11.5][s]; fin=[1.5,3.5,5.5,7.5,9.5,11.5,13.25][s]; r,ac=A[(s-1)%4] if s else A[3]
    d=fin-a0; t=t_(d+.15); env=np.minimum(1,t/.06)*np.minimum(1,(d+.15-t)/.15)
    for q,m in enumerate(ac):
        for de in (-.06,.05): pose("nappe",a0,sum(np.sin(2*np.pi*hz(m+de)*k*t+k)/k**1.7 for k in range(1,6))*env,.045,(-.5,.5,-.25,.25)[q])
    if s:
        for b in np.arange(a0,fin-.01,.25):
            if round((b-a0)*4)%8 in (0,1,3,4,6): tt=t_(.24); pose("bas",b,np.tanh(1.6*np.sin(2*np.pi*hz(r-12)*tt)+.5*np.sin(2*np.pi*hz(r)*tt))*np.minimum(1,tt/.004)*np.exp(-tt*5),.42)
        for i,b in enumerate(np.arange(a0,fin-.01,.125)): pose("arp",b,corde((ac+[ac[0]+12])[[0,2,4,1,3,2,4,3][i%8]]+12,.45),.075 if i%2 else .1,.45*np.sin(i*1.3))
for c in coupes: pose("fx",c-.22,souffle(.22),.16); pose("fx",c,impact()[:int(.5*SR)]*np.linspace(1,0,int(.5*SR)),.24)
for i in range(4): pose("fx",1.5+i*.25,clic(1500+i*220),.16)
pose("fx",2.72,clic(700),.4); pose("fx",5.4,clic(1300),.35); pose("fx",5.42,souffle(.4),.16)
pose("fx",8.33,clic(1300),.35); pose("fx",8.36,cloche(hz(84)),.12); pose("fx",8.44,cloche(hz(88)),.1)
for i in range(16): pose("fx",9.97+i*.047,clic(2300+g.integers(-300,300)),.07)
for i in range(3): pose("fx",11.78+i*.1,cloche(hz([76,79,84][i])),.08)
pose("fx",12.25,souffle(1.25),.3)
for i in range(6): pose("fx",12.75+i*.125,clap(),.22+.05*i)
pose("fx",13.5,impact(),1.0)
t=t_(3.6)
for q,m in enumerate((36,48,55,60,64,67,74)): 
    for de in (-.05,.05): pose("nappe",13.5,sum(np.sin(2*np.pi*hz(m+de)*k*t+k)/k**1.6 for k in range(1,6))*np.minimum(1,t/.02)*np.exp(-t*.85),.075,(0,-.2,.4,-.4,.4,-.5,.5)[q])
for i,m in enumerate((72,76,79,84,86)): pose("fx",13.5+i*.09,cloche(hz(m)),.09,(-.4,.4)[i%2])
pose("fx",15.25,clic(900),.16); pose("fx",16.11,clic(1300),.38)
# la musique respire sous le coup de grosse caisse
duck=np.ones(N+SR*3)
for b in np.arange(1.5,13.25,.5): i=int(b*SR); u=t_(.3); duck[i:i+len(u)]=np.minimum(duck[i:i+len(u)],.35+.65*(u/.3)**1.3)
m=L["kick"]*.62+L["perc"]*.62+L["fx"]*.8+(L["bas"]*.7+L["nappe"]*1.1+L["arp"]*1.0)*duck[:,None]
u=t_(1.6); w=(L["perc"]*.25+L["fx"]*.35+L["arp"]*.9+L["nappe"]*.4); n2=len(w)+len(u)
for c in (0,1):
    ir=filt(g.standard_normal(len(u)),250,6500)*np.exp(-u*4.2); ir/=np.sqrt((ir**2).sum()); m[:,c]+=np.fft.irfft(np.fft.rfft(w[:,c],n2)*np.fft.rfft(ir,n2),n2)[:len(w)]*.28
m=m[:N]; f=np.ones(N); k=int(.5*SR); f[-k:]=np.linspace(1,0,k)**1.5; m*=f[:,None]
m=np.tanh(m/np.abs(m).max()*2.0); m*=.84/np.abs(m).max()
o=wave.open("musique.wav","wb"); o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR); o.writeframes((m*32767).astype("<i2").tobytes()); o.close()
