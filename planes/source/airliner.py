"""Toy airliner -> toy-plane.glb. glTF axes: +Y up, +Z forward, +X = plane's left."""
import numpy as np, json, struct
from scipy.interpolate import PchipInterpolator as Pch
ss=lambda t:(lambda t:t*t*(3-2*t))(np.clip(t,0,1))
MATS=[("Body",(0.955,.94,.9),.32,0),("Red",(.83,.075,.05),.32,0),("Yellow",(1,.52,.03),.32,0),
      ("Glass",(.018,.045,.12),.08,0),("Metal",(.62,.65,.7),.3,.6),("Dark",(.03,.035,.05),.6,0),("Glint",(.75,.88,1),.2,0)]
M={m[0]:i for i,m in enumerate(MATS)}
B=[("root",None,(0,0,0)),("body","root",(0,0,-.1)),("body_front","body",(0,0,.35)),("body_rear","body",(0,.03,-.6))]
for s,k in(("L",1),("R",-1)):
  B+=[(f"wing1_{s}","body",(.35*k,-.2,0)),(f"wing2_{s}",f"wing1_{s}",(1.15*k,-.12,-.12)),(f"wing3_{s}",f"wing2_{s}",(1.65*k,-.05,-.25)),
      (f"fan_{s}",f"wing1_{s}",(.95*k,-.47,.62)),(f"tailplane_{s}","body_rear",(.2*k,.25,-1.35))]
B+=[("fin","body_rear",(0,.5,-1.4))]
BI={b[0]:i for i,b in enumerate(B)}; NB=len(B)
Z0=-.1
MORPH={"Stretch":(.84,.84,1.38),"Squash":(1.2,1.2,.7),"Flatten":(1.2,.7,1.08)}
def body_def(p,s): return np.c_[p[:,0]*s[0],p[:,1]*s[1],(p[:,2]-Z0)*s[2]+Z0]
parts=[] # P,F,mat per face,W,deform
def normals(P,F):
  _,inv=np.unique(np.round(P,6),axis=0,return_inverse=True); inv=inv.ravel()
  a,b,c=(P[F[:,i]] for i in range(3)); n=np.cross(b-a,c-a); N=np.zeros((inv.max()+1,3))
  for i,(q,r) in enumerate(((1,2),(2,0),(0,1))):
    u=P[F[:,q]]-P[F[:,i]];v=P[F[:,r]]-P[F[:,i]]
    ang=np.arccos(np.clip((u*v).sum(1)/(np.linalg.norm(u,axis=1)*np.linalg.norm(v,axis=1)+1e-12),-1,1))
    np.add.at(N,inv[F[:,i]],n/(np.linalg.norm(n,axis=1)[:,None]+1e-12)*ang[:,None])
  N=N[inv]; return N/(np.linalg.norm(N,axis=1)[:,None]+1e-12)
def add(P,F,mat,W,D):
  P=np.asarray(P,float);F=np.asarray(F);mat=np.broadcast_to(mat,len(F)).copy()
  a,b,c=(P[F[:,i]] for i in range(3)); ok=np.linalg.norm(np.cross(b-a,c-a),axis=1)>1e-9
  parts.append((P,F[ok],mat[ok],W,D))
def grid(G,mat=0,wrap=True):
  """G rows x cols x 3; mat(row,col)->material"""
  r,c,_=G.shape;F=[];m=[]
  for i in range(r-1):
    for j in range(c if wrap else c-1):
      k=(j+1)%c;a,b,d,e=i*c+j,i*c+k,(i+1)*c+j,(i+1)*c+k
      q=mat(i,j) if callable(mat) else mat
      F+=[(a,b,e),(a,e,d)];m+=[q,q]
  return G.reshape(-1,3),np.array(F),np.array(m)
def outward(P,F,ref):
  a,b,c=(P[F[:,i]] for i in range(3)); s=(np.cross(b-a,c-a)*((a+b+c)/3-ref)).sum()
  return F if s>0 else F[:,::-1]
def rigid(name): return lambda P:(lambda W:(W.__setitem__((slice(None),BI[name]),1),W)[1])(np.zeros((len(P),NB)))
def bodyW(P):
  W=np.zeros((len(P),NB));f=ss((P[:,2]-.05)/.7);r=ss((-.2-P[:,2])/.8)
  W[:,BI["body_front"]]=f;W[:,BI["body_rear"]]=r;W[:,BI["body"]]=1-f-r;return W
# ---- fuselage
R,ZM,LN,LT=.69,.15,1.13,1.9
def rad(z):
  z=np.asarray(z,float)
  return R*np.where(z>ZM,(1-np.clip((z-ZM)/LN,0,1)**2.35)**.52,(1-np.clip((ZM-z)/LT,0,1)**2.1)**.8)
def cy(z): return .3*np.clip((ZM-np.asarray(z))/LT,0,1)**2
def surf(z,th,off=0): 
  r=rad(z)+off; return np.stack([r*np.cos(th),cy(z)+r*np.sin(th)*1.0,np.broadcast_to(z,np.shape(r))],-1)
NC=60; ph=np.linspace(0,np.pi,45); 
z=np.where(ph<np.pi/2,ZM+LN*np.cos(ph),ZM+LT*np.cos(ph))
th=np.arange(NC)*2*np.pi/NC
G=surf(z[:,None]+0*th,np.broadcast_to(th,(len(z),NC)))
def bm(i,j):
  d=(j+.5)*360/NC; d=d-360 if d>180 else d     # belly red, yellow cheatline above
  low=min(abs(d+90),180); return M["Red"] if low<60 else M["Yellow"] if low<72 else M["Body"]
P,F,m=grid(G,bm); add(P,outward(P,F,np.array([0,.05,0])),m,bodyW(P),body_def)
def patch(zc,tc,hz,ht,mat,off=.012,n=4,nr=6,na=32,skew=0):
  """domed superellipse decal lying on the fuselage"""
  G=[]
  for q in np.linspace(0,1,nr+1):
    a=np.arange(na)*2*np.pi/na; co,si=np.cos(a),np.sin(a)
    k=(abs(co)**n+abs(si)**n)**(-1/n)*q
    t=tc+ht*k*si; zz=zc+hz*k*co+skew*(k*si)**2
    G.append(surf(zz,t,off*(1-q**6)-.004*q**6))
  P,F,m=grid(np.array(G),mat); 
  c=surf(np.array([zc]),np.array([tc]),-.3)[0]; add(P,outward(P,F,c),m,bodyW(P),body_def)
for z0 in np.arange(-.78,.5,.245):
  for t in(.33,np.pi-.33): patch(z0,t,.066,.135,M["Glass"],n=3,nr=4,na=20)
patch(.86,np.pi/2-.0,.15,1.0,M["Glass"],off=.02,n=3.4,nr=10,na=48,skew=-.17)
patch(.885,np.pi/2+.42,.045,.17,M["Glint"],off=.026,n=2,nr=3,na=16)
patch(.905,np.pi/2+.1,.03,.05,M["Glint"],off=.026,n=2,nr=3,na=12)
# ---- lifting surfaces
def loft(u0,u1,chord,half,zc,v,rows=26,cols=28,round_=.4,flare=0,curl=0):
  t=np.sin(np.linspace(0,np.pi/2,rows));t=t; a=np.arange(cols)*2*np.pi/cols; G=[]
  for s in t:
    q=np.clip((s-(1-round_))/round_,0,1);e=np.sqrt(max(0,1-q*q))
    fl=1+flare*(1-ss(s/.3)); c=np.interp(s,(0,1),chord)*e*(1+.3*(fl-1)); h=np.interp(s,(0,1),half)*e**.8*fl
    G.append(np.stack([0*a+u0+(u1-u0)*s, np.interp(s,(0,1),v)+curl*ss((s-.55)/.45)+h*np.sin(a)*(.72+.28*np.cos(a)), np.interp(s,(0,1),zc)+c/2*np.cos(a)],-1))
  return np.array(G),t
def both(G,mat,Wf,D):
  for k,s in((1,"L"),(-1,"R")):
    H=G*np.array([k,1,1]);P,F,m=grid(H,mat);add(P,outward(P,F,H.reshape(-1,3).mean(0)),m,Wf(P,s),D)
stay=lambda p,s:p
def wingW(P,s):
  x=abs(P[:,0]);W=np.zeros((len(P),NB));a,b,c=ss((x-.25)/.35),ss((x-.95)/.45),ss((x-1.45)/.4)
  W[:,BI["body"]]=1-a;W[:,BI["wing1_"+s]]=a*(1-b);W[:,BI["wing2_"+s]]=a*b*(1-c);W[:,BI["wing3_"+s]]=a*b*c;return W
G,t=loft(.12,2.1,(1.04,.74),(.13,.105),(.02,-.42),(-.22,-.08),rows=30,round_=.5,flare=.5,curl=.1)
both(G,lambda i,j:M["Red"] if t[i]>.8 else M["Yellow"],wingW,stay)
def follow(b): 
  b=np.array([b],float);return lambda p,s:p+(body_def(b,s)-b)
def tpW(P,s):
  a=ss((abs(P[:,0])-.12)/.25);W=np.zeros((len(P),NB));W[:,BI["body_rear"]]=1-a;W[:,BI["tailplane_"+s]]=a;return W
G,_=loft(.02,.92,(.58,.46),(.09,.075),(-1.3,-1.5),(.24,.32),rows=20,cols=22,round_=.5,flare=.4)
both(G,M["Red"],tpW,follow((0,.24,-1.35)))
G,_=loft(.25,1.3,(.82,.56),(.11,.085),(-1.18,-1.62),(0,0),rows=22,cols=22,round_=.42,flare=.4)
G=np.stack([G[...,1],G[...,0],G[...,2]],-1);P,F,m=grid(G,M["Red"])
a=ss((P[:,1]-.4)/.3);W=np.zeros((len(P),NB));W[:,BI["body_rear"]]=1-a;W[:,BI["fin"]]=a
add(P,outward(P,F,P.mean(0)),m,W,follow((0,.24,-1.35)))
# ---- engines
EC=np.array([.95,-.47,.34])
def rev(prof,mat,n=32):
  a=np.arange(n)*2*np.pi/n;pr=np.array(prof,float)
  return np.stack([pr[:,1:2]*np.cos(a),pr[:,1:2]*np.sin(a),pr[:,0:1]+0*a],-1)+EC
kn=np.array([(-.36,.13),(-.2,.19),(0,.232),(.2,.236),(.33,.215),(.375,.19),(.35,.166),(.2,.162),(.1,.162)])
u=np.r_[0,np.cumsum(np.linalg.norm(np.diff(kn,axis=0),axis=1))];uu=np.linspace(0,u[-1],30)
pr=np.c_[Pch(u,kn[:,0])(uu),Pch(u,kn[:,1])(uu)]
def eng(G,mat,bone,flip=False):
  for k,s in((1,"L"),(-1,"R")):
    P,F,m=grid(G*np.array([k,1,1]),mat)
    F=F if (k>0)!=flip else F[:,::-1]; add(P,F,m,rigid(f"{bone}_{s}")(P),stay)
lip=lambda i,j:M["Body"] if uu[i]>u[3]+.09 else M["Red"]
eng(rev(pr,0),lip,"wing1")
eng(rev([(.12,.165),(.12,0)],0),M["Dark"],"wing1")
eng(rev([(-.52,0),(-.5,.03),(-.4,.075),(-.33,.1)],0),M["Metal"],"wing1")
eng(rev([(-.33,.1),(-.355,.133)],0),M["Dark"],"wing1")
eng(rev([(.2,.06),(.25,.055),(.3,.032),(.32,0)],0,20),M["Yellow"],"fan")
def blades():
  for i in range(7):
    an=i*2*np.pi/7;G,_=loft(.03,.153,(.09,.11),(.012,.01),(0,0),(0,0),rows=6,cols=8,round_=.5)
    x,y,zz=G[...,0],G[...,1],G[...,2];c,s=np.cos(.9),np.sin(.9);y,zz=y*c-zz*s,y*s+zz*c
    yield np.stack([x*np.cos(an)-y*np.sin(an),x*np.sin(an)+y*np.cos(an),zz+.2],-1)+EC
for G in blades():
  for k,s in((1,"L"),(-1,"R")):
    P,F,m=grid(G*np.array([k,1,1]),M["Metal"]);add(P,outward(P,F,P.mean(0)),m,rigid("fan_"+s)(P),stay)
G,_=loft(0,.2,(.42,.5),(.05,.05),(.15,.05),(0,0),rows=4,cols=16,round_=.001)
G=G[:-1];G=np.stack([G[...,1]+.95,G[...,0]-.3,G[...,2]],-1);both(G,M["Red"],lambda P,s:rigid("wing1_"+s)(P),stay)

# ---- merge, one primitive per material
prims={}
for P,F,m,W,D in parts:
  N=normals(P,F);md=[]
  for s in MORPH.values(): Q=D(P,s);md.append((Q-P,normals(Q,F)-N))
  for q in np.unique(m):
    f=F[m==q];ix,inv=np.unique(f,return_inverse=True);p=prims.setdefault(int(q),dict(P=[],N=[],W=[],D=[],I=[],n=0))
    p["P"].append(P[ix]);p["N"].append(N[ix]);p["W"].append(W[ix]);p["D"].append([(a[ix],b[ix]) for a,b in md]);p["I"].append(inv.reshape(-1,3)+p["n"]);p["n"]+=len(ix)
buf=bytearray();views=[];acc=[]
def push(a,ct,ty,target=None,mm=False):
  while len(buf)%4:buf.append(0)
  v=dict(buffer=0,byteOffset=len(buf),byteLength=a.nbytes); 
  if target:v["target"]=target
  buf.extend(a.tobytes());views.append(v);A=dict(bufferView=len(views)-1,componentType=ct,count=len(a),type=ty)
  if mm:A["min"]=np.atleast_2d(a.reshape(len(a),-1)).min(0).tolist();A["max"]=a.reshape(len(a),-1).max(0).tolist()
  acc.append(A);return len(acc)-1
f3=lambda a,mm=False,t=34962:push(np.asarray(a,np.float32),5126,"VEC3",t,mm)
out=[];nv=nt=0
for q,p in sorted(prims.items()):
  P,N,W,I=(np.concatenate(p[k]) for k in"PNWI");nv+=len(P);nt+=len(I)
  j=np.argsort(-W,axis=1)[:,:4];w=np.take_along_axis(W,j,1);w/=w.sum(1,keepdims=True);j[w<=0]=0
  out.append(dict(attributes=dict(POSITION=f3(P,True),NORMAL=f3(N),JOINTS_0=push(j.astype(np.uint8),5121,"VEC4",34962),WEIGHTS_0=push(w.astype(np.float32),5126,"VEC4",34962)),
   indices=push(I.astype(np.uint16).ravel(),5123,"SCALAR",34963),material=q,
   targets=[dict(POSITION=f3(np.concatenate([d[k][0] for d in p["D"]]),True),NORMAL=f3(np.concatenate([d[k][1] for d in p["D"]]))) for k in range(3)]))
pos={b[0]:np.array(b[2],float) for b in B}
nodes=[dict(name=n,translation=(pos[n]-(pos[p] if p else 0)).tolist()) for n,p,_ in B]
for i,(n,p,_) in enumerate(B):
  if p:nodes[BI[p]].setdefault("children",[]).append(i)
ibm=np.tile(np.eye(4,dtype=np.float32),(NB,1,1))
for i,b in enumerate(B):ibm[i,3,:3]=-np.array(b[2])
nodes+=[dict(name="ToyPlane",mesh=0,skin=0),dict(name="ToyPlane_Rig",children=[0,NB])]
# ---- clips
def quat(ax,a):
  a=np.asarray(a);v=np.zeros((len(a),4),np.float32);v[:,"xyz".index(ax)]=np.sin(a/2);v[:,3]=np.cos(a/2);return v
anims=[]
def clip(name,dur,rot={},morph=None,move=None):
  t=np.linspace(0,1,int(round(dur*30))+1);ti=push((t*dur).astype(np.float32),5126,"SCALAR",None,True);S=[];C=[]
  def ch(o,node,path):S.append(dict(input=ti,output=o,interpolation="LINEAR"));C.append(dict(sampler=len(S)-1,target=dict(node=node,path=path)))
  for n,(ax,fn) in rot.items():ch(push(quat(ax,fn(t)),5126,"VEC4"),BI[n],"rotation")
  if move:ch(push(np.stack([0*t,move(t),0*t],1).astype(np.float32),5126,"VEC3"),0,"translation")
  if morph:ch(push(np.stack([morph[k](t) if k in morph else 0*t for k in MORPH],1).astype(np.float32).ravel(),5126,"SCALAR"),NB,"weights")
  anims.append(dict(name=name,samplers=S,channels=C))
def wings(f,lag=.07,amt=(1,.9,.8)):  # +f = tips up
  d={}
  for s,k in(("L",1),("R",-1)):
    for i in range(3):d[f"wing{i+1}_{s}"]=("z",lambda t,i=i,k=k:k*amt[i]*f(t-lag*i))
  return d
tau=2*np.pi;env=lambda t:np.sin(np.pi*np.clip(t,0,1))
fans=lambda n:{"fan_L":("z",lambda t:-t*tau*n),"fan_R":("z",lambda t:-t*tau*n)}
clip("Idle",2,{**wings(lambda t:.06*np.sin(tau*t)),"tailplane_L":("z",lambda t:.05*np.sin(tau*(t-.2))),"tailplane_R":("z",lambda t:-.05*np.sin(tau*(t-.2))),**fans(3)},
  {"Stretch":lambda t:.05+.05*np.sin(tau*t)},lambda t:.04*np.sin(tau*(t-.12)))
clip("Flap",.8,{**wings(lambda t:.3*np.sin(tau*t),.09),**fans(2)},{"Flatten":lambda t:.18*(1-np.cos(tau*t))/2},lambda t:-.09*np.sin(tau*t))
pc=lambda x,y:(lambda f:lambda t:f(np.clip(t,0,1)))(Pch(x,y))
clip("Boost",1.6,{**wings(lambda t:pc([0,.14,.3,.65,.8,.9,1],[0,.14,-.17,-.12,.08,-.03,0])(t),.03),**fans(6)},
  {"Squash":pc([0,.13,.24,1],[0,.7,0,0]),"Stretch":pc([0,.16,.3,.62,.76,.86,.94,1],[0,0,1,.8,-.18,.1,-.03,0])})
clip("Bounce",1.1,{**wings(lambda t:pc([0,.1,.28,.45,.62,.8,1],[0,-.28,.24,-.14,.07,-.03,0])(t),.04)},
  {"Squash":pc([0,.09,.24,1],[0,1,0,0]),"Stretch":pc([0,.12,.28,.45,.62,.8,1],[0,0,.6,-.25,.14,-.05,0])})
roll=lambda t:tau*ss((np.clip(t,0,1)-.12)/.76)-.2*env(np.clip(t,0,1)/.16)*(t<.16)+.16*env((t-.86)/.14)*(t>.86)
rl={"root":("z",roll)}
for s,k in(("L",1),("R",-1)):
  for i in range(3):rl[f"wing{i+1}_{s}"]=("z",lambda t,i=i:-(.16+.05*i)*env((t-.1-.03*i)/.75)*(abs(t-.5)<.5))
clip("BarrelRoll",1.3,{**rl,**fans(5)},{"Stretch":lambda t:.45*env((t-.1)/.8)})
def turn(n,k):
  e=pc([0,.25,.75,.9,1],[0,1,1,-.08,0])
  r={"root":("z",lambda t:-k*.95*e(t)),"body_front":("y",lambda t:k*.3*e(t)),"body_rear":("y",lambda t:-k*.34*e(t-.04))}
  r.update(wings(lambda t:.13*e(t),.04));r["fin"]=("x",lambda t:0*t);del r["fin"];clip(n,1.5,r,{"Stretch":lambda t:.25*e(t)})
turn("TurnLeft",1);turn("TurnRight",-1)
g=dict(asset=dict(version="2.0",generator="toy-plane build.py"),scene=0,scenes=[dict(name="ToyPlane",nodes=[NB+1])],nodes=nodes,
 meshes=[dict(name="ToyPlane",primitives=out,weights=[0,0,0],extras=dict(targetNames=list(MORPH)))],
 skins=[dict(name="PlaneRig",joints=list(range(NB)),skeleton=0,inverseBindMatrices=push(ibm.reshape(NB,16),5126,"MAT4"))],animations=anims,
 materials=[dict(name=n,pbrMetallicRoughness=dict(baseColorFactor=[*c,1],roughnessFactor=r,metallicFactor=me)) for n,c,r,me in MATS],
 accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(buf))])
js=json.dumps(g,separators=(",",":")).encode();js+=b" "*(-len(js)%4)
while len(buf)%4:buf.append(0)
g["buffers"][0]["byteLength"]=len(buf)
open("../models/toy-plane.glb","wb").write(struct.pack("<III",0x46546C67,2,28+len(js)+len(buf))+struct.pack("<II",len(js),0x4E4F534A)+js+struct.pack("<II",len(buf),0x004E4942)+buf)
print("verts",nv,"tris",nt,"bytes",28+len(js)+len(buf),[a["name"] for a in anims])
