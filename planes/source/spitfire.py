"""Toy Spitfire -> toy-spitfire.glb. glTF axes: +Y up, +Z forward, +X = plane's left."""
import numpy as np, json, struct
from scipy.interpolate import PchipInterpolator as Pch
ss=lambda t:(lambda t:t*t*(3-2*t))(np.clip(t,0,1))
MATS=[("Body",(0.955,.94,.9),.32,0),("Red",(.83,.075,.05),.32,0),("Yellow",(1,.52,.03),.32,0),
      ("Glass",(.018,.045,.12),.08,0),("Metal",(.62,.65,.7),.3,.6),("Dark",(.03,.035,.05),.6,0),("Glint",(.75,.88,1),.2,0),("Navy",(.02,.07,.27),.32,0)]
M={m[0]:i for i,m in enumerate(MATS)}
B=[("root",None,(0,0,0)),("body","root",(0,0,-.1)),("body_front","body",(0,0,.35)),("body_rear","body",(0,.03,-.6))]
for s,k in(("L",1),("R",-1)):
  B+=[(f"wing1_{s}","body",(.35*k,-.2,0)),(f"wing2_{s}",f"wing1_{s}",(1.15*k,-.12,-.12)),(f"wing3_{s}",f"wing2_{s}",(1.65*k,-.05,-.25)),
      (f"tailplane_{s}","body_rear",(.15*k,.17,-1.5))]
B+=[("fin","body_rear",(0,.4,-1.5)),("prop","body_front",(0,0,1.42))]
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
# ---- fuselage: fat in the middle, long cowled nose, slim tail
ZM,LN,LT,R,RN=.1,1.27,2.0,.62,.31
def rad(z):
  z=np.asarray(z,float);u=np.clip((z-ZM)/LN,0,1);t=np.clip((ZM-z)/LT,0,1)
  return np.where(z>ZM,RN+(R-RN)*np.sqrt(1-u**2.2),R*(1-t**1.7)**.95)
def cy(z): return .2*np.clip((ZM-np.asarray(z))/LT,0,1)**1.6
def surf(z,th,off=0):
  r=rad(z)+off;return np.stack([r*np.cos(th),cy(z)+r*np.sin(th),np.broadcast_to(z,np.shape(r))],-1)
NC=60;ph=np.linspace(0,np.pi,49);z=np.where(ph<np.pi/2,ZM+LN*np.cos(ph),ZM+LT*np.cos(ph));th=np.arange(NC)*2*np.pi/NC
G=surf(z[:,None]+0*th,np.broadcast_to(th,(len(z),NC)))
cap=np.stack([0*th,0*th,0*th+ZM+LN],-1);G=np.concatenate([[cap],G])
def bm(i,j):
  if i<9:return M["Red"]
  d=(j+.5)*360/NC;d=d-360 if d>180 else d;low=abs(d+90)
  return M["Red"] if low<54 else M["Yellow"] if low<66 else M["Body"]
P,F,m=grid(G,bm);add(P,outward(P,F,np.array([0,.05,0])),m,bodyW(P),body_def)
ringmat=lambda i,j:M["Red"] if i<3 else M["Body"] if i<5 else M["Navy"]
def patch(zc,tc,hz,ht,mat,off=.012,n=2,nr=8,na=36):
  G=[]
  for q in np.linspace(0,1,nr+1):
    a=np.arange(na)*2*np.pi/na;co,si=np.cos(a),np.sin(a);k=(abs(co)**n+abs(si)**n)**(-1/n)*q
    G.append(surf(zc+hz*k*co,tc+ht*k*si,off*(1-q**6)-.004*q**6))
  P,F,m=grid(np.array(G),mat);c=surf(np.array([zc]),np.array([tc]),-.3)[0];add(P,outward(P,F,c),m,bodyW(P),body_def)
for t in(.2,np.pi-.2):patch(-.72,t,.2,.2/float(rad(-.72)),ringmat)
def blob(c,r,mat,rows=16,cols=20,sq=1):
  """ellipsoid, long axis Z"""
  p=np.linspace(0,np.pi,rows);a=np.arange(cols)*2*np.pi/cols;c=np.array(c)
  G=np.stack([r[0]*np.sin(p)[:,None]**sq*np.cos(a),r[1]*np.sin(p)[:,None]**sq*np.sin(a),r[2]*np.cos(p)[:,None]+0*a],-1)+c
  P,F,m=grid(G,mat);add(P,outward(P,F,c),m,bodyW(P),body_def)
# canopy with frames, spine fairing, glints
CC,CR=np.array([0,.5,-.1]),np.array([.3,.37,.5])
blob(CC,CR,lambda i,j:M["Body"] if i in(14,24) else M["Glass"],rows=41,cols=36,sq=.85)
t=np.linspace(0,1,30)[:,None];a=np.arange(28)*2*np.pi/28;k=np.minimum(1,(t/.12)**.5)*(1-t**1.5)**.9
G=np.stack([.25*k*np.cos(a),.44-.24*t+.32*k*np.sin(a),-.2-1.5*t+0*a],-1);P,F,m=grid(G,M["Body"]);add(P,outward(P,F,P.mean(0)),m,bodyW(P),body_def)
def glint(p0,a0,hp,ha):
  G=[]
  for q in np.linspace(0,1,4):
    t=np.arange(16)*2*np.pi/16;p=p0+hp*q*np.cos(t);a=a0+ha*q*np.sin(t);w=np.sin(p)**.85
    G.append(CC+CR*(1.022-.03*q**6)*np.stack([w*np.cos(a),w*np.sin(a),np.cos(p)],-1))
  P,F,m=grid(np.array(G),M["Glint"]);add(P,outward(P,F,CC),m,bodyW(P),body_def)
glint(.83,1.05,.13,.17);glint(1.42,.95,.2,.12);glint(.8,1.45,.06,.08)
# exhaust stubs
for k in(1,-1):
  for z0 in(.46,.63,.8,.97):
    s=surf(np.array([z0]),np.array([.36]),.012)[0];blob((k*s[0],s[1],z0),(.05,.045,.068),M["Metal"],rows=9,cols=12)
# ---- elliptical lifting surfaces
class Wing:
  def __init__(w,u0,u1,chord,half,zc,v,flare=0,curl=0):w.__dict__.update(u0=u0,u1=u1,c=chord,h=half,z=zc,v=v,fl=flare,cu=curl)
  def at(w,s):
    e=np.sqrt(np.clip(1-s**2.25,0,1));fl=1+w.fl*(1-ss(s/.32))
    return w.c*e*(1+.25*(fl-1)),w.h*e**.8*fl,w.z[0]+(w.z[1]-w.z[0])*s,w.v[0]+(w.v[1]-w.v[0])*s+w.cu*ss((s-.5)/.5)
  def grid(w,rows,cols):
    t=np.sin(np.linspace(0,np.pi/2,rows));a=np.arange(cols)*2*np.pi/cols;G=[]
    for s in t:
      c,h,zc,v=w.at(s);G.append(np.stack([0*a+w.u0+(w.u1-w.u0)*s,v+h*np.sin(a)*(.74+.26*np.cos(a)),zc+c/2*np.cos(a)],-1))
    return np.array(G),t
  def top(w,x,z,side=1):
    c,h,zc,v=w.at((x-w.u0)/(w.u1-w.u0));co=np.clip((z-zc)/(c/2),-1,1);return v+side*h*np.sqrt(1-co*co)*(.74+.26*co)
def both(G,mat,Wf,D):
  for k,s in((1,"L"),(-1,"R")):
    H=G*np.array([k,1,1]);P,F,m=grid(H,mat);add(P,outward(P,F,H.reshape(-1,3).mean(0)),m,Wf(P,s),D)
stay=lambda p,s:p
def wingW(P,s):
  x=abs(P[:,0]);W=np.zeros((len(P),NB));a,b,c=ss((x-.25)/.35),ss((x-.95)/.45),ss((x-1.45)/.4)
  W[:,BI["body"]]=1-a;W[:,BI["wing1_"+s]]=a*(1-b);W[:,BI["wing2_"+s]]=a*b*(1-c);W[:,BI["wing3_"+s]]=a*b*c;return W
w=Wing(.12,2.15,1.24,.125,(.1,.02),(-.27,-.04),flare=.5,curl=.06)
G,t=w.grid(40,32);both(G,lambda i,j:M["Red"] if t[i]>.84 else M["Yellow"],wingW,stay)
for side in(1,-1):   # roundels, above and below
  G=[];a=np.arange(40)*2*np.pi/40
  for q in np.linspace(0,1,9):
    x=1.3+.29*q*np.cos(a);zz=.05+.29*q*np.sin(a);G.append(np.stack([x,w.top(x,zz,side)+side*(.012*(1-q**6)-.004*q**6),zz],-1))
  G=np.array(G)
  for k,s in((1,"L"),(-1,"R")):
    H=G*np.array([k,1,1]);P,F,m=grid(H,ringmat);add(P,outward(P,F,H.reshape(-1,3).mean(0)-[0,side*.5,0]),m,wingW(P,s),stay)
def follow(b):
  b=np.array([b],float);return lambda p,s:p+(body_def(b,s)-b)
TB=(0,.16,-1.45)
def tpW(P,s):
  a=ss((abs(P[:,0])-.08)/.22);W=np.zeros((len(P),NB));W[:,BI["body_rear"]]=1-a;W[:,BI["tailplane_"+s]]=a;return W
G,_=Wing(.0,.86,.62,.075,(-1.5,-1.54),(.18,.24),flare=.3).grid(22,24);both(G,M["Red"],tpW,follow(TB))
G,_=Wing(.1,1.02,.78,.085,(-1.42,-1.68),(0,0),flare=.3).grid(24,24)
G=np.stack([G[...,1],G[...,0],G[...,2]],-1);P,F,m=grid(G,M["Red"])
a=ss((P[:,1]-.28)/.25);W=np.zeros((len(P),NB));W[:,BI["body_rear"]]=1-a;W[:,BI["fin"]]=a
add(P,outward(P,F,P.mean(0)),m,W,follow(TB))
# ---- radiators under the wings
def rev(prof,c,sx=1,sy=1,n=28):
  a=np.arange(n)*2*np.pi/n;pr=np.array(prof,float)
  return np.stack([pr[:,1:2]*np.cos(a)*sx,pr[:,1:2]*np.sin(a)*sy,pr[:,0:1]+0*a],-1)+np.array(c)
def shell(G,mat,W,D,k=1):
  P,F,m=grid(G*np.array([k,1,1]),mat);add(P,F if k>0 else F[:,::-1],m,W(P),D)
for k,s in((1,"L"),(-1,"R")):
  C=(.78,-.36,.1);wf=rigid("wing1_"+s)
  shell(rev([(-.36,0),(-.35,.04),(-.27,.1),(-.12,.145),(.05,.155),(.17,.145),(.2,.128),(.18,.11),(.1,.105)],C,1.15,.8),lambda i,j:M["Body"] if i>=5 else M["Red"],wf,stay,k)
  shell(rev([(.11,.108),(.11,0)],C,1.15,.8),M["Dark"],wf,stay,k)
# ---- propeller
ZP=ZM+LN
def spinD(p,s):
  q=p.copy();u=(s[0]+s[1])/2;q[:,:2]*=u;q[:,2]=(p[:,2]-ZP)*(1+(s[2]-1)*.5)+(ZP-Z0)*s[2]+Z0;return q
u=np.linspace(0,1,16);shell(rev(np.c_[ZP-.03+.55*np.sin(u*np.pi/2),.29*np.cos(u*np.pi/2)**1.05],(0,0,0),n=32),M["Yellow"],rigid("prop"),spinD)
bw=Wing(.1,.98,.27,.035,(0,0),(0,0));G,t=bw.grid(22,14);tw=.55
for i in range(3):
  an=np.pi/2+i*2*np.pi/3;x,y,zz=G[...,0],G[...,1],G[...,2]
  # widest two-thirds out, like a wooden paddle blade
  f=(.55+.75*ss((x-.1)/.55));zz=zz*f;c,s=np.cos(tw),np.sin(tw);y,zz=y*s+zz*c,-y*c+zz*s
  H=np.stack([x*np.cos(an)-y*np.sin(an),x*np.sin(an)+y*np.cos(an),zz+ZP+.12],-1)
  P,F,m=grid(H,lambda i,j:M["Yellow"] if t[i]>.8 else M["Navy"]);add(P,outward(P,F,P.mean(0)),m,rigid("prop")(P),follow((0,0,ZP)))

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
nodes+=[dict(name="ToySpitfire",mesh=0,skin=0),dict(name="ToySpitfire_Rig",children=[0,NB])]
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
fans=lambda n:{"prop":("z",lambda t:-t*tau*n)}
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
g=dict(asset=dict(version="2.0",generator="toy-spitfire build.py"),scene=0,scenes=[dict(name="ToySpitfire",nodes=[NB+1])],nodes=nodes,
 meshes=[dict(name="ToySpitfire",primitives=out,weights=[0,0,0],extras=dict(targetNames=list(MORPH)))],
 skins=[dict(name="PlaneRig",joints=list(range(NB)),skeleton=0,inverseBindMatrices=push(ibm.reshape(NB,16),5126,"MAT4"))],animations=anims,
 materials=[dict(name=n,pbrMetallicRoughness=dict(baseColorFactor=[*c,1],roughnessFactor=r,metallicFactor=me)) for n,c,r,me in MATS],
 accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(buf))])
js=json.dumps(g,separators=(",",":")).encode();js+=b" "*(-len(js)%4)
while len(buf)%4:buf.append(0)
g["buffers"][0]["byteLength"]=len(buf)
open("../models/toy-spitfire.glb","wb").write(struct.pack("<III",0x46546C67,2,28+len(js)+len(buf))+struct.pack("<II",len(js),0x4E4F534A)+js+struct.pack("<II",len(buf),0x004E4942)+buf)
print("verts",nv,"tris",nt,"bytes",28+len(js)+len(buf),[a["name"] for a in anims])
