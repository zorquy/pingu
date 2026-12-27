# La mejora tal y como irá en la app: solo se vuelven a mirar los huecos que faltan, y dos vueltas como mucho.
from hojas import *
def mejora(im,modo,filas=3,cols=3):
    A,W=im.shape[:2]; gw=W*.94/cols; gh=gw/P*1.02
    if gh*filas>A*.97: k=A*.95/(gh*filas); gw*=k; gh*=k
    X0,Y0=(W-gw*cols)/2,(A-gh*filas)/2; ini=np.array([[X0+(c+.5)*gw,Y0+(f+.5)*gh] for f in range(filas) for c in range(cols)]); pts=np.float32([[i%cols,i//cols] for i in range(filas*cols)])
    n=len(ini); cen=ini.copy(); an=gw; R=[None]*n; mir=0
    for v in range(3):
        for i in range(n):
            if R[i] and (R[i][1]>=.86 or not v and R[i][1]>=.75): continue
            mir+=1; q=mirahueco(im,cen[i][0],cen[i][1],an*1.3)
            if q is None: continue
            d=np.abs(q.mean(0)-cen[i]); h=an/P*1.02
            if (modo=='45' and (d[0]>an*.45 or d[1]>h*.45)) or (modo=='60' and np.hypot(*d)>an*.6): continue
            r=cual(im,q)
            if r[1]>=.6 and (R[i] is None or r[1]>R[i][1]): R[i]=(*r,q)
        for i in range(n):
            for j in range(i+1,n):
                if R[i] and R[j] and np.hypot(*(R[i][2].mean(0)-R[j][2].mean(0)))<an*.35:
                    k=i if np.hypot(*(R[i][2].mean(0)-cen[i]))>np.hypot(*(R[j][2].mean(0)-cen[j])) else j; R[k]=None
        B=[i for i in range(n) if R[i] and R[i][1]>=.75]
        if len(B)<4 or (len(B)==n and min(R[i][1] for i in B)>=.86): break
        # afín por mínimos cuadrados, quitando la peor si se sale: cabe en veinte líneas de JS
        U=B[:]; C={i:R[i][2].mean(0) for i in B}
        while True:
            X=np.c_[pts[U],np.ones(len(U))]
            if np.linalg.matrix_rank(X)<3: U=None; break
            M,*_=np.linalg.lstsq(X,np.array([C[i] for i in U]),rcond=None); e=np.hypot(*(X@M-np.array([C[i] for i in U])).T)
            if e.max()<=an*.14 or len(U)<=4: break
            U.pop(int(e.argmax()))
        if U is None: break
        g=np.c_[pts,np.ones(n)]@M
        if np.abs(g-ini).max()>gw*1.2: break
        for i in B:
            if i not in U and np.hypot(*(C[i]-g[i]))>an*.5: R[i]=None
        an=float(np.median([max(D(R[i][2],0,1),D(R[i][2],0,3)*P) for i in U]))/.9; cen=g
    return R,mir
if __name__=='__main__':
    ini=int(sys.argv[1])
    for tor in (False,True):
        N={m:[0,0,0,0,0] for m in ('ahora','45')}
        for s in range(ini,ini+int(sys.argv[2])):
            im,que,_=pagina(s,tor)
            for m in N:
                R,k9=(ahora(im),9) if m=='ahora' else mejora(im,m); N[m][4]+=k9
                for i,k in enumerate(que):
                    bien=bool(R[i]) and R[i][1]>=.75
                    if k is None: N[m][3]+=bien; continue
                    N[m][0]+=1; N[m][1]+= bien and k in R[i][0]; N[m][2]+= bien and k not in R[i][0]
        print('torcida ' if tor else 'encajada',N,flush=True)
