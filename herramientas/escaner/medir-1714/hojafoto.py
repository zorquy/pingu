from hojas2 import *
mejor=None
for s in range(0,40):
    im,que,_=pagina(s,True); a=ahora(im); m=mejora(im); ba=sum(bool(a[i]) and a[i][1]>=.75 and k in a[i][0] for i,k in enumerate(que) if k is not None); bm=sum(bool(m[i]) and m[i][1]>=.75 and k in m[i][0] for i,k in enumerate(que) if k is not None); n=sum(k is not None for k in que)
    if bm==n and n>=8 and (mejor is None or ba<mejor[0]): mejor=(ba,s,n)
    if mejor and mejor[0]<=4: break
print(mejor); ba,s,n=mejor; im,que,_=pagina(s,True,W=900); a=ahora(im); m=mejora(im); A,W=im.shape[:2]
def raya(o,q,c,g=7): cv2.polylines(o,[np.int32(q)],True,c,g,cv2.LINE_AA)
def marca(o,x,y,ok):
    c=(96,138,11) if ok else (60,60,220); cv2.circle(o,(int(x),int(y)),34,(255,255,255),-1,cv2.LINE_AA); cv2.circle(o,(int(x),int(y)),29,c,-1,cv2.LINE_AA)
    if ok: cv2.polylines(o,[np.int32([[x-13,y+1],[x-4,y+11],[x+14,y-10]])],False,(255,255,255),6,cv2.LINE_AA)
    else: cv2.line(o,(int(x-10),int(y-10)),(int(x+10),int(y+10)),(255,255,255),6,cv2.LINE_AA); cv2.line(o,(int(x+10),int(y-10)),(int(x-10),int(y+10)),(255,255,255),6,cv2.LINE_AA)
o=im.copy(); gw=W*.94/3; gh=gw/P*1.02
if gh*3>A*.97: k=A*.95/(gh*3); gw*=k; gh*=k
X0,Y0=(W-gw*3)/2,(A-gh*3)/2
for i in range(9):
    f,c=divmod(i,3); x,y=X0+c*gw,Y0+f*gh; raya(o,[[x+6,y+6],[x+gw-6,y+6],[x+gw-6,y+gh-6],[x+6,y+gh-6]],(255,255,255),5)
    if que[i] is not None: marca(o,x+gw/2,y+gh/2,bool(a[i]) and a[i][1]>=.75 and que[i] in a[i][0])
cv2.imwrite('hoja-antes.jpg',o,[1,84]); o=im.copy()
for i in range(9):
    if m[i] and que[i] is not None: q=m[i][2]; raya(o,q,(74,180,228),8); marca(o,*q.mean(0),que[i] in m[i][0])
cv2.imwrite('hoja-despues.jpg',o,[1,84])
