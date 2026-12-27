from hojas import *
def mejora(im,filas=3,cols=3):
    A,W=im.shape[:2]; gw=W*.94/cols; gh=gw/P*1.02
    if gh*filas>A*.97: k=A*.95/(gh*filas); gw*=k; gh*=k
    X0,Y0=(W-gw*cols)/2,(A-gh*filas)/2; ini=np.array([[X0+(c+.5)*gw,Y0+(f+.5)*gh] for f in range(filas) for c in range(cols)]); pts=np.float32([[i%cols,i//cols] for i in range(filas*cols)])
    cen=ini; w=np.full(len(ini),gw); R=[None]*len(ini)
    for v in range(4):
        Q=[mirahueco(im,cen[i][0],cen[i][1],w[i]*1.3) for i in range(len(cen))]; O=[]
        for i,q in enumerate(Q):
            if q is None or np.hypot(*(q.mean(0)-cen[i]))>w[i]*.6: continue
            r=cual(im,q)
            if r[1]>=.75 and (R[i] is None or r[1]>R[i][1]): R[i]=(*r,q)
            elif r[1]>=.6 and R[i] is None: R[i]=(*r,q)
        # una carta no puede estar en dos huecos: se queda en el que le caiga más cerca
        for i in range(len(R)):
            for j in range(i+1,len(R)):
                if R[i] and R[j] and np.hypot(*(R[i][2].mean(0)-R[j][2].mean(0)))<w[i]*.35:
                    k=i if np.hypot(*(R[i][2].mean(0)-cen[i]))>np.hypot(*(R[j][2].mean(0)-cen[j])) else j; R[k]=None
        B=[i for i in range(len(R)) if R[i] and R[i][1]>=.75]
        if len(B)<4: break
        M,_=cv2.findHomography(pts[B],np.float32([R[i][2].mean(0) for i in B]),cv2.RANSAC,gw*.12) if len(B)>=5 else (None,None)
        if M is None: M=np.vstack([cv2.estimateAffine2D(pts[B],np.float32([R[i][2].mean(0) for i in B]))[0],[0,0,1]])
        g=cv2.perspectiveTransform(pts[None],np.float64(M))[0]
        if not np.isfinite(g).all() or np.abs(g-ini).max()>gw*1.2: break
        an=np.median([max(D(R[i][2],0,1),D(R[i][2],0,3)*P) for i in B])/.9; 
        if v and np.abs(g-cen).max()<gw*.03 and len(B)==antes: break
        antes=len(B); cen=g; w=np.full(len(g),an)
    return R
if __name__=='__main__':
    ini=int(sys.argv[1])
    for tor in (False,True):
        N={'ahora':[0,0,0,0],'mejora':[0,0,0,0]}
        for s in range(ini,ini+8):
            im,que,_=pagina(s,tor)
            for n,R in (('ahora',ahora(im)),('mejora',mejora(im))):
                for i,k in enumerate(que):
                    bien=bool(R[i]) and R[i][1]>=.75
                    if k is None: N[n][3]+=bien; continue
                    N[n][0]+=1; N[n][1]+= bool(R[i]) and k in R[i][0]; N[n][2]+= bien and k not in R[i][0]
        print('torcida' if tor else 'encajada',N)
