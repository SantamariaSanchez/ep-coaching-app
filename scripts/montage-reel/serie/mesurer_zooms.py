"""Les zooms d'une vidéo en chiffres, sur ses 20 premières secondes : taille du visage, et de combien il bouge à l'écran.

    $P mesurer_zooms.py video.mp4 ...     vertical (95 % du temps) : Leila Hormozi 1 à 3 %, à garder sous 6 %
"""
import cv2,sys,numpy as np,pathlib
from concurrent.futures import ProcessPoolExecutor
Y=str(pathlib.Path.home()/'.cache/ep-montage/modeles/yunet.onnx')
def f(p):
    cv2.setNumThreads(1)
    import subprocess
    w,h0=map(int,subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=width,height','-of','csv=p=0',p]).decode().strip().strip(',').split(',')[:2])
    H=round(h0/w*360/2)*2; R=[]; d=cv2.FaceDetectorYN.create(Y,'',(360,H),.8)
    q=subprocess.Popen(['ffmpeg','-v','quiet','-threads','1','-t','20','-i',p,'-vf',f'fps=10,scale=360:{H}:flags=fast_bilinear','-f','rawvideo','-pix_fmt','bgr24','-'],stdout=subprocess.PIPE).stdout
    n=0
    while True:
        z=q.read(360*H*3)
        if len(z)<360*H*3: break
        im=np.frombuffer(z,np.uint8).reshape(H,360,3).copy(); _,g=d.detect(im)
        if g is not None:
            g=max(g,key=lambda a:a[2]); R.append((n/10,g[3]/360,(g[1]+g[3]/2)/H,(g[0]+g[2]/2)/360,H/360))
        n+=1
    if len(R)<20: return p[-14:],None
    R=np.array(R);t,h,y,x=R[:,0],R[:,1],R[:,2],R[:,3]
    med=lambda a:np.array([np.median(a[max(0,i-2):i+3]) for i in range(len(a))])
    h,y=med(h),med(y); 
    s=[];ys=[]
    for i in range(4,len(t)-4):
        if t[i+3]-t[i-3]<1.2:
            r=h[i+3]/h[i-3]; s.append(max(r,1/r)); ys.append(abs(y[i+3]-y[i-3]))
    s,ys=np.array(s),np.array(ys)
    return p[-14:],(t[-1],np.median(h),np.percentile(h,90)/np.percentile(h,10),np.percentile(s,99),np.percentile(y,95)-np.percentile(y,5),np.percentile(ys,95),np.percentile(ys,99),(ys>.04).sum()/10/t[-1]*60)
if __name__ == "__main__":
    print("fichier          visage   avance   vertical")
    with ProcessPoolExecutor(4) as e:
        for n, r in e.map(f, sys.argv[1:]):
            print(n.ljust(15), f"{r[1]:7.2f}  {100 * (r[2] - 1):6.1f} %  {100 * r[4]:6.1f} %" if r else "  visage pas trouvé", flush=True)
