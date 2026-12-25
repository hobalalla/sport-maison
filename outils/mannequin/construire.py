"""
Mannequin de l'appli : corps du projet TalktoFit (licence MIT, voir LICENCE-talktofit.txt) posé sur notre squelette.

Usage : python3 construire.py <dépôt talktofit-3d-exercises> <src/engine3d>

Le maillage reste dans sa position d'origine ; pour chaque os, une matrice fixe « T » l'amène sur notre squelette au repos.
Les poids viennent de notre premier mannequin (makehuman/, domaine public), au point le plus proche, puis sont lissés.
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy.sparse import csr_matrix
from scipy.spatial import cKDTree

DEPOT, SORTIE = sys.argv[1:3]
ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(DEPOT, 'motions'))
import muscles as MU
from rig import Rig

def premier():
    """Notre premier mannequin : squelette et poids."""
    c=json.load(open(ICI+'/makehuman/corps.json'));b=open(ICI+'/makehuman/corps.bin','rb').read();n=c['sommets'];o=0;r={}
    for k,t,m in(('pos','<i2',3),('nor','i1',4),('os','u1',4),('w','u1',4),('mu','u1',2),('mw','u1',2),('ti','u1',2)):
        l=n*m*np.dtype(t).itemsize;r[k]=np.frombuffer(b[o:o+l],t).reshape(n,m);o+=l
    r['tri']=np.frombuffer(b[o:],'<u2').reshape(-1,3).astype(int);r['P']=r['pos']*1.2/32767
    # les doigts font partie de la main : leur poids lui revient
    noms=[x for x in c['os'] if not x.startswith('doigt')]
    vers=np.array([noms.index(x if x in noms else 'main'+x[-1]) for x in c['os']])
    W=np.zeros((n,len(noms)));np.add.at(W,(np.arange(n)[:,None],vers[r['os']]),r['w']/255.);r['W']=W/W.sum(1,keepdims=True)
    c['os']=noms;c['joints']={k:c['joints'][k] for k in noms}
    return c,r

axes=lambda p:np.stack([p[...,2],p[...,1],-p[...,0]],-1)   # leur repère -> le nôtre
CEN=dict(hip=(.092,.955,-.015),knee=(.126,.53,-.045),ankle=(.145,.085,-.066),neck=(0,1.525,-.055))
c,r=premier();J={k:np.array(v) for k,v in c['joints'].items()};noms=c['os'];iN={n:i for i,n in enumerate(noms)}
R=Rig('body-palm-male');G=Rig('body-grip-male');DY=np.array([0,.995,0]);N=len(R.rest)
unit=lambda v:v/np.linalg.norm(v)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def base(u,n):
    y=unit(n-u*u.dot(n));return np.stack([u,y,np.cross(u,y)],1)
T={}   # leur repos -> notre repos, une matrice 3x4 par os
def rigide(j0,j1,Rot,axe=None,k=1.,K=None):
    M=Rot@(np.eye(3)+(k-1)*np.outer(axe,axe) if axe is not None else np.eye(3) if K is None else K)
    return np.c_[M,j1-M@j0]
# buste : un seul changement (échelle + léger redressement), donc aucune couture
ky=.51/.468;K=np.array([[1,.075,0],[0,ky,0],[0,0,1.036]])
hipm=np.array([-.015,-.04,0]);TB=np.c_[K,np.array([.022,-.04,0])-K@hipm]
for n in('bassin','col1','col2','col3','thorax'):T[n]=TB
nk=axes(np.array(CEN['neck']))-DY;nk1=TB[:,:3]@nk+TB[:,3]
T['cou']=T['tete']=np.c_[np.eye(3)*.95,nk1-.95*nk]
mainInfo={}
for co,L,s in(('D','L',1),('G','R',-1)):
    q=lambda k:axes(np.array(CEN[k])*[-s,1,1])-DY
    ep,el,po=(axes(R.at[k+L])-DY for k in('shoulder','elbow','wrist'));ha,ge,ch=q('hip'),q('knee'),q('ankle')
    T['clavicule'+co]=TB
    E,C,M=J['bras1'+co],J['avbras1'+co],J['main'+co]
    u,f,u1,f1=unit(el-ep),unit(po-el),unit(C-E),unit(M-C);ax1=unit(np.cross(u1,f1))
    # charnière du coude chez eux : perpendiculaire au bras, dans le plan de face
    ax=unit(np.cross(u,[1.,0,0])) ; ax*=np.sign(ax@np.cross(u,f))
    T['bras1'+co]=T['bras2'+co]=rigide(ep,E,base(u1,ax1)@base(u,ax).T,u,.29/np.linalg.norm(el-ep))
    T['avbras1'+co]=T['avbras2'+co]=rigide(el,C,base(f1,ax1)@base(f,ax).T,f,.27/np.linalg.norm(po-el))
    along=axes(R.at['gripR'+L][:,1]);mi=c['mains'][co];d1,p1=np.array(mi['doigts']),np.array(mi['paume'])
    b0,b1=base(along,np.array([1.,0,0])),base(d1,p1)
    a=np.radians(12)   # redresse les doigts dans l'axe
    incl=np.array([[np.cos(a),np.sin(a),0],[-np.sin(a),np.cos(a),0],[0,0,1]])
    T['main'+co]=rigide(po,M,b1@incl@b0.T)
    al2=axes(G.at['gripR'+L][:,1]);T['poing'+co]=rigide(po,M,b1@base(al2,np.array([1.,0,0])).T)
    H,Ge,Ch=J['cuisse1'+co],J['jambe1'+co],J['pied'+co];Z=np.array([0,0,-1.])
    u,f,u1,f1=unit(ge-ha),unit(ch-ge),unit(Ge-H),unit(Ch-Ge)
    T['cuisse1'+co]=T['cuisse2'+co]=rigide(ha,H,base(u1,Z)@base(u,Z).T,u,.43/np.linalg.norm(ge-ha))
    T['jambe1'+co]=T['jambe2'+co]=rigide(ge,Ge,base(f1,Z)@base(f,Z).T,f,.42/np.linalg.norm(ch-ge))
    P=axes(R.rest)-DY;m=R.weight[:,R.joints.index('foot'+L)]>.6;F=P[m];o=F[F[:,0]>F[:,0].max()-.05].mean(0)-F[F[:,0]<F[:,0].min()+.05].mean(0);o[1]=0;o=unit(o)
    pi=np.array(mi['pied']);y=np.array([0,1.,0]);
    T['pied'+co]=T['orteils'+co]=rigide(ch,Ch,base(pi,y)@base(o,y).T@np.diag([1,.077/(ch[1]-F[:,1].min()),1]))
P=axes(R.rest)-DY;W0=R.weight;jt=R.joints.index
# premier placement pour chercher les points correspondants
JM=dict(pelvis='bassin',chest='thorax',head='tete')
for co,L in(('D','L'),('G','R')):
    JM.update({'thigh'+L:'cuisse2'+co,'shin'+L:'jambe1'+co,'foot'+L:'pied'+co,'upper'+L:'bras2'+co,'fore0'+L:'avbras1'+co,'fore1'+L:'avbras1'+co,'fore2'+L:'avbras1'+co,'grip'+L:'main'+co})
def place(P,W,noms_):
    Q=np.zeros_like(P)
    for i,n in enumerate(noms_):
        m=W[:,i]>0
        if m.any():Q[m]+=W[m,i:i+1]*(P[m]@T[n][:,:3].T+T[n][:,3])
    return Q
Q=place(P,W0,[JM[n] for n in R.joints])
def normales(P,tri):
    n=np.zeros_like(P);t=np.cross(P[tri[:,1]]-P[tri[:,0]],P[tri[:,2]]-P[tri[:,0]])
    for k in range(3):np.add.at(n,tri[:,k],t)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
tri=R.tri;NQ=normales(Q,tri)
# poids de notre mannequin au point le plus proche (même orientation)
NP=r['nor'][:,:3]/127.;tr_=r['tri'];bar=np.array([[1,0,0],[0,1,0],[0,0,1],[.5,.5,0],[0,.5,.5],[.5,0,.5],[1/3]*3])
def ech(X):return np.concatenate([np.tensordot(b,X[tr_].transpose(1,0,2),1) for b in bar])
sp,sn,sw=ech(r['P']),ech(NP),ech(r['W'])
# un point ne prend ses poids que sur la même partie du corps
membre=lambda nm:np.array([[n in s for n in nm] for s in nm])
grp=np.zeros(len(noms),int)
for i,n in enumerate(noms):
    s=1 if n[-1]=='D' else 2
    if n.startswith(('bras','avbras','main')):grp[i]=s
    elif n.startswith(('cuisse','jambe','pied','orteils')):grp[i]=2+s
gs=np.stack([sw[:,grp==g].sum(1) for g in range(5)],1)
g0=np.zeros((N,5))
for i,n in enumerate(R.joints):g0[:,grp[iN[JM[n]]]]+=W0[:,i]
V=np.zeros((N,len(noms)))
for g in range(5):
    m=g0[:,g]>0;k=np.where(gs[:,g]>.02)[0]
    A=np.c_[sp[k],sn[k]*.03];di,ix=cKDTree(A).query(np.c_[Q[m],NQ[m]*.03],k=8)
    w=1/(di**2+1e-5);w/=w.sum(1,keepdims=True);v=np.einsum('ij,ijk->ik',w,sw[k[ix]]);v[:,grp!=g]=0;v/=np.maximum(v.sum(1,keepdims=True),1e-9)
    V[m]+=v*g0[m,g:g+1]
# adjacence et lissage
e=np.concatenate([tri[:,[0,1]],tri[:,[1,2]],tri[:,[2,0]]]);e=np.concatenate([e,e[:,::-1]]);AD=csr_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(N,N));AD.data[:]=1
AD=csr_matrix(AD.multiply(1/np.maximum(np.asarray(AD.sum(1)),1)))
def lisser(X,n,p=.5):
    for _ in range(n):X=X+p*(AD@X-X)
    return X
# main : leurs propres poids au poignet, pour garder la main d'une pièce
for co,L in(('D','L'),('G','R')):
    h=W0[:,jt('grip'+L)];im=iN['main'+co];ot=np.arange(len(noms))!=im
    o=V[:,ot].sum(1);sel=(h>0)|(V[:,im]>0);av=iN['avbras2'+co]
    V[sel&(o<1e-6),av]+=1e-6;o=V[:,ot].sum(1)
    V[np.ix_(sel,ot)]*=((1-h[sel])/o[sel])[:,None];V[sel,im]=h[sel]
# points voisins dans l'espace (plis sculptés) : mêmes poids, sans mélanger bras/buste ni les deux jambes
_,vo=cKDTree(P).query(P,k=40);dv=np.linalg.norm(P[vo]-P[:,None],axis=2)
bras_=g0[:,1]+g0[:,2];jd,jg=g0[:,3],g0[:,4]
ok=(dv<.022)&(np.abs(bras_[vo]-bras_[:,None])<.35)&(np.minimum(jd[vo],jg[:,None])<.05)&(np.minimum(jg[vo],jd[:,None])<.05)
ok[:,0]=True;vo[:,0]=np.arange(N);dv[:,0]=0
pv=ok*(1-dv/.022+1e-3);pv/=pv.sum(1,keepdims=True)
mains_=W0[:,jt('gripL')]+W0[:,jt('gripR')]>0
for _ in range(5):
    Vn=np.einsum('ij,ijk->ik',pv,V[vo]);V=np.where(mains_[:,None],V,Vn)
V=lisser(V,2);
for co,L in(('D','L'),('G','R')):
    h=W0[:,jt('grip'+L)];V[h>.999]=0;V[h>.999,iN['main'+co]]=1
V/=V.sum(1,keepdims=True)
ix=np.argsort(-V,1)[:,:4];w4=np.take_along_axis(V,ix,1);w4/=w4.sum(1,keepdims=True)
# --- main fermée : seuls quelques points changent
gm=[jt('gripL'),jt('gripR')]
Pg=axes(G.rest)-DY
for co,L in(('D','L'),('G','R')):   # le poing est rangé dans le repère de la main ouverte
    m=W0[:,jt('grip'+L)]>0;A,B=T['main'+co],T['poing'+co];X=Pg@B[:,:3].T+B[:,3]
    X=(X-A[:,3])@np.linalg.inv(A[:,:3]).T;h=W0[:,jt('grip'+L)][:,None];Pg=np.where(m[:,None],X*h+Pg*(1-h),Pg)
dif=np.where(np.abs(Pg-P).max(1)>2e-4)[0]
# --- muscles
A=MU.areas(R);carte={'pectoraux':['Chest'],'epaules-avant':['Front Delts'],'epaules-milieu':['Side Delts'],'epaules-arriere':['Rear Delts'],'triceps':['Triceps'],'biceps':['Biceps'],'avant-bras':['Forearms'],
 'haut-du-dos':['Upper Back','Traps'],'dorsaux':['Lats'],'lombaires':['Lower Back'],'abdos':['Core'],'obliques':['Obliques'],'fessiers':['Glutes'],'quadriceps':['Quads'],'ischios':['Hamstrings'],'mollets':['Calves'],'flechisseurs-hanche':['Hip Flexors'],'adducteurs':['Adductors'],'tibias':['Tibialis']}
c['muscles']=[*c['muscles'],*(k for k in carte if k not in c['muscles'])]
MM=np.zeros((N,len(c['muscles'])));deg=np.zeros(N);np.add.at(deg,tri.ravel(),1);pris=np.zeros(len(tri),bool)
for k in carte:
    m=np.logical_or.reduce([A[a] for a in carte[k]])&~pris;pris|=m;v=np.zeros(N);np.add.at(v,tri[m].ravel(),1);MM[:,c['muscles'].index(k)]=v/np.maximum(deg,1)
MM=lisser(MM,3);m2=np.argsort(-MM,1)[:,:2];mw=np.take_along_axis(MM,m2,1)
# --- relief peint : leur image ramenée à un ton par point
im=np.asarray(Image.open(os.path.join(DEPOT,'data/skins/male.jpg')).convert('L').resize((1024,1024),Image.BOX)).astype(float)/255
uv=R.uv;t=im[np.clip((uv[:,1]*1024).astype(int),0,1023),np.clip((uv[:,0]*1024).astype(int),0,1023)]
ton=np.zeros(N);cnt=np.zeros(N);np.add.at(ton,R.weld,t);np.add.at(cnt,R.weld,1);ton/=np.maximum(cnt,1)
q8=lambda a:np.clip(np.round(a*255),0,255).astype('u1')
c=dict(os=noms,joints=c['joints'],muscles=c['muscles'],mains=c['mains'],sommets=N,triangles=len(tri),poing=len(dif),T={n:np.round(T[n],6).ravel().tolist() for n in noms})
json.dump(c,open(SORTIE+'/corps.json','w'),separators=(',',':'))
ec=1.2/32767
parts=[('pos',np.round(P/ec).astype('<i2')),('os',ix.astype('u1')),('w',q8(w4)),('mu',m2.astype('u1')),('mw',q8(mw)),('ton',q8(ton)),('pi',dif.astype('<u2')),('pp',np.round(Pg[dif]/ec).astype('<i2')),('tri',tri.astype('<u2'))]
if N%2:parts[5]=('ton',np.r_[q8(ton),np.uint8(0)])
b=b''.join(x.tobytes() for _,x in parts);open(SORTIE+'/corps.bin','wb').write(b)
print(N,'points',len(tri),'triangles',len(b),'octets')
