# shared parts for the toy fleet; runs inside each plane's own namespace
MATS+= [("Navy",(.02,.07,.27),.32,0),("Green",(.07,.36,.17),.32,0),("Blue",(.03,.17,.62),.32,0),("Teal",(.0,.27,.3),.32,0),("Silver",(.5,.57,.66),.3,.15),("Orange",(1,.2,.015),.32,0)]
M={m[0]:i for i,m in enumerate(MATS)};M["Cream"]=M["Body"]
stay=lambda p,s:p
class Wing:
  """superelliptic planform: p=2 is an ellipse, higher p gives squarer (still soft) tips"""
  def __init__(w,u0,u1,c,h,zc,v,p=2.25,flare=.5,curl=0):w.__dict__.update(u0=u0,u1=u1,c=c,h=h,z=zc,v=v,p=p,fl=flare,cu=curl)
  def at(w,s):
    L=lambda a:a[0]+(a[1]-a[0])*s
    e=np.sqrt(np.clip(1-s**w.p,0,1));fl=1+w.fl*(1-ss(s/.32))
    return L(w.c)*e*(1+.25*(fl-1)),L(w.h)*e**.8*fl,L(w.z),L(w.v)+w.cu*ss((s-.5)/.5)
  def grid(w,rows=38,cols=28):
    t=np.sin(np.linspace(0,np.pi/2,rows))**.9;a=np.arange(cols)*2*np.pi/cols;G=[]
    for s in t:
      c,h,zc,v=w.at(s);G.append(np.stack([0*a+w.u0+(w.u1-w.u0)*s,v+h*np.sin(a)*(.74+.26*np.cos(a)),zc+c/2*np.cos(a)],-1))
    return np.array(G),t
  def top(w,x,z,side=1):
    c,h,zc,v=w.at((x-w.u0)/(w.u1-w.u0));co=np.clip((z-zc)/(c/2),-1,1);return v+side*h*np.sqrt(1-co*co)*(.74+.26*co)
def setup(w,fin,tail=None,tailparent="body_rear",props=()):
  global B,BI,NB,W0
  W0=w;B=[("root",None,(0,0,0)),("body","root",(0,0,-.1)),("body_front","body",(0,0,.35)),("body_rear","body",(0,.03,-.6)),("fin","body_rear",fin)]
  for s,k in(("L",1),("R",-1)):
    for i,x in enumerate((.35,1.15,1.65)):
      _,_,z,v=w.at((x-w.u0)/(w.u1-w.u0));B.append((f"wing{i+1}_{s}",f"wing{i}_{s}" if i else "body",(x*k,float(v),float(z))))
    if tail:B.append((f"tailplane_{s}",tailparent,(tail[0]*k,tail[1],tail[2])))
  B+=props;BI={b[0]:i for i,b in enumerate(B)};NB=len(B)
def fuselage(mat,ZM_=.1,LN_=1.27,LT_=2.,R_=.62,RN_=.31,a=2.2,c=1.7,d=.95,rise=.2,sx=1,sy=1,RT=0,rows=49):
  global ZM,LN,LT,R,RN,SX,SY,rad,cy,surf
  ZM,LN,LT,R,RN,SX,SY=ZM_,LN_,LT_,R_,RN_,sx,sy
  def rad(z):
    z=np.asarray(z,float);u=np.clip((z-ZM)/LN,0,1);t=np.clip((ZM-z)/LT,0,1)
    return np.where(z>ZM,RN+(R-RN)*np.sqrt(1-u**a),RT+(R-RT)*(1-t**c)**d)
  def cy(z):return rise*np.clip((ZM-np.asarray(z))/LT,0,1)**1.6
  def surf(z,th,off=0):
    r=rad(z);return np.stack([(r*SX+off)*np.cos(th),cy(z)+(r*SY+off)*np.sin(th),np.broadcast_to(z,np.shape(r))],-1)
  NC=60;ph=np.linspace(0,np.pi,rows);z=np.where(ph<np.pi/2,ZM+LN*np.cos(ph),ZM+LT*np.cos(ph));th=np.arange(NC)*2*np.pi/NC
  G=surf(z[:,None]+0*th,np.broadcast_to(th,(rows,NC)));o=0*th
  G=np.concatenate([[np.stack([o,o,o+ZM+LN],-1)],G,[np.stack([o,o+rise,o+ZM-LT],-1)]]);zz=np.r_[z[0],z,z[-1]]
  def bm(i,j):
    q=(j+.5)*360/NC;q=q-360 if q>180 else q;return M[mat((zz[i]+zz[i+1])/2,abs(q+90) if q<=90 else 270-q)]  # angle 0=belly 180=spine
  P,F,m=grid(G,bm);add(P,outward(P,F,np.array([0,.05,0])),m,bodyW(P),body_def)
def bands(top,belly,stripe=None,nose=None,nz=9,b=54,w=12):
  return lambda z,a:nose if nose and z>nz else belly if a<b else (stripe or top) if a<b+w else top
def ell(c,r,mat,rows=16,cols=20,sq=1,Wf=None,D=None):
  p=np.linspace(0,np.pi,rows);a=np.arange(cols)*2*np.pi/cols;c=np.array(c)
  G=np.stack([r[0]*np.sin(p)[:,None]**sq*np.cos(a),r[1]*np.sin(p)[:,None]**sq*np.sin(a),r[2]*np.cos(p)[:,None]+0*a],-1)+c
  P,F,m=grid(G,mat);add(P,outward(P,F,c),m,(Wf or bodyW)(P),D or body_def)
def canopy(c,r,frame="Cream",hoops=(14,24),rail=False,glints=True):
  c,r=np.array(c),np.array(r)
  ell(c,r,lambda i,j:M[frame] if i in hoops or(rail and j in(10,11,3,17)) else M["Glass"],41,36 if not rail else 42,.85)
  def gl(p0,a0,hp,ha):
    G=[]
    for q in np.linspace(0,1,4):
      t=np.arange(16)*2*np.pi/16;p=p0+hp*q*np.cos(t);a=a0+ha*q*np.sin(t);w=np.sin(p)**.85
      G.append(c+r*(1.022-.03*q**6)*np.stack([w*np.cos(a),w*np.sin(a),np.cos(p)],-1))
    P,F,m=grid(np.array(G),M["Glint"]);add(P,outward(P,F,c),m,bodyW(P),body_def)
  if glints:gl(.83,1.05,.13,.15);gl(1.42,.95,.18,.1);gl(.8,1.38,.06,.07)
def spine(z0,z1,y0,y1,rx,ry,col="Cream"):
  t=np.linspace(0,1,30)[:,None];a=np.arange(28)*2*np.pi/28;k=np.minimum(1,(t/.12)**.5)*(1-t**1.5)**.9
  G=np.stack([rx*k*np.cos(a),y0+(y1-y0)*t+ry*k*np.sin(a),z0+(z1-z0)*t+0*a],-1);P,F,m=grid(G,M[col]);add(P,outward(P,F,P.mean(0)),m,bodyW(P),body_def)
def both(G,mat,Wf,D):
  for k,s in((1,"L"),(-1,"R")):
    H=G*np.array([k,1,1]);P,F,m=grid(H,mat);add(P,outward(P,F,H.reshape(-1,3).mean(0)),m,Wf(P,s),D)
def wingW(P,s):
  x=abs(P[:,0]);W=np.zeros((len(P),NB));a,b,c=ss((x-.25)/.35),ss((x-.95)/.45),ss((x-1.45)/.4)
  W[:,BI["body"]]=1-a;W[:,BI["wing1_"+s]]=a*(1-b);W[:,BI["wing2_"+s]]=a*b*(1-c);W[:,BI["wing3_"+s]]=a*b*c;return W
def wings(main,tip,at=.84):
  G,t=W0.grid(40,32);both(G,lambda i,j:M[tip] if t[i]>at else M[main],wingW,stay)
def follow(b):
  b=np.array([b],float);return lambda p,s:p+(body_def(b,s)-b)
def tailplane(w,col,TB,x0=.08,base="body_rear"):
  def tw(P,s):
    a=ss((abs(P[:,0])-x0)/.22);W=np.zeros((len(P),NB));W[:,BI[base]]=1-a;W[:,BI["tailplane_"+s]]=a;return W
  G,_=w.grid(22,24);both(G,M[col],tw,follow(TB))
def fin(w,col,TB,y0=.28,tip=None,at=.8):
  G,t=w.grid(26,24);G=np.stack([G[...,1],G[...,0],G[...,2]],-1);P,F,m=grid(G,lambda i,j:M[tip] if tip and t[i]>at else M[col])
  a=ss((P[:,1]-y0)/.25);W=np.zeros((len(P),NB));W[:,BI["body_rear"]]=1-a;W[:,BI["fin"]]=a;add(P,outward(P,F,P.mean(0)),m,W,follow(TB))
def rev(prof,c,sx=1,sy=1,n=28):
  a=np.arange(n)*2*np.pi/n;pr=np.array(prof,float)
  return np.stack([pr[:,1:2]*np.cos(a)*sx,pr[:,1:2]*np.sin(a)*sy,pr[:,0:1]+0*a],-1)+np.array(c)
def shell(G,mat,W,D,k=1):
  P,F,m=grid(G*np.array([k,1,1]),mat);add(P,F if k>0 else F[:,::-1],m,W(P),D)
def pod(C,S,col,lip,Wf,D,k=1,sx=1.15,sy=.8,back=1,tilt=0):
  q=[(-.36*back,0),(-.35*back,.03),(-.27*back,.09),(-.12*back,.14),(.05,.155),(.17,.145),(.2,.128),(.18,.11),(.1,.105)]
  G=rev([(a*S,b*S) for a,b in q],C,sx,sy);G[...,1]+=tilt*np.clip(C[2]-G[...,2],0,None)
  shell(G,lambda i,j:M[lip] if i>=5 else M[col],Wf,D,k);shell(rev([(.11*S,.108*S),(.11*S,0)],C,sx,sy),M["Dark"],Wf,D,k)
def spinD(ZP):
  def f(p,s):
    q=p.copy();q[:,:2]*=(s[0]+s[1])/2;q[:,2]=(p[:,2]-ZP)*(1+(s[2]-1)*.5)+(ZP-Z0)*s[2]+Z0;return q
  return f
def prop(ZP,n,L,sr,sl,spin,bone="prop",x=0,y=0,k=1,D=None,chord=.27,col="Navy",tip="Yellow"):
  C=np.array([x*k,y,0]);u=np.linspace(0,1,16)
  shell(rev(np.c_[ZP-.03+sl*np.sin(u*np.pi/2),sr*np.cos(u*np.pi/2)**1.05],C,n=32),M[spin],rigid(bone),D or spinD(ZP))
  G,t=Wing(sr*.35,L,(chord,chord),(.035,.035),(0,0),(0,0)).grid(22,14)
  for i in range(n):
    an=np.pi/2+i*2*np.pi/n;X,Y,Z=G[...,0],G[...,1],G[...,2];f=.55+.75*ss((X/L-.1)/.55);Z=Z*f;c,s=np.cos(.55),np.sin(.55);Y,Z=Y*s+Z*c,-Y*c+Z*s
    H=np.stack([X*np.cos(an)-Y*np.sin(an),X*np.sin(an)+Y*np.cos(an),Z+ZP+min(.12,sl*.3)],-1)+C
    P,F,m=grid(H,lambda i,j:M[tip] if t[i]>.8 else M[col]);add(P,outward(P,F,P.mean(0)),m,rigid(bone)(P),D or follow((0,0,ZP)))
def exhausts(zs,th=.36):
  for k in(1,-1):
    for z0 in zs:
      s=surf(np.array([z0]),np.array([th]),.012)[0];ell((k*s[0],s[1],z0),(.05,.045,.068),M["Metal"],9,12)
# ---- markings: any outline laid on the wing or fuselage skin
circ=lambda r,cu=0,cv=0,n=36:np.stack([cu+r*np.cos(np.arange(n)*2*np.pi/n),cv+r*np.sin(np.arange(n)*2*np.pi/n)],1)
def poly(pts,s=1,cu=0,cv=0,per=4):
  p=np.array(pts,float);q=np.roll(p,-1,0);return np.concatenate([p[i]+(q[i]-p[i])*np.arange(per)[:,None]/per for i in range(len(p))])*s+[cu,cv]
star=lambda r,cu=0,cv=0:poly([(q*r*np.cos(np.pi/2+i*np.pi/5),q*r*np.sin(np.pi/2+i*np.pi/5)) for i in range(10) for q in[1 if i%2==0 else .42]],1,cu,cv)
crown=lambda s,cu,cv:poly([(-.8,-.75),(.8,-.75),(1.1,.65),(.5,.05),(0,.95),(-.5,.05),(-1.1,.65)],s,cu,cv)
rect=lambda x0,x1,h:poly([(x0,-h),(x1,-h),(x1,h),(x0,h)],1,per=6)
def layer(pts,col,off,put,nr=5):
  c=(pts.max(0)+pts.min(0))/2;put(np.array([c+(pts-c)*q for q in np.linspace(0,1,nr+1)]),M[col],np.array([off]*nr+[off-.012])[:,None])
def mark(layers,wing=(1.3,.05),body=None,below=True):
  def onwing(side):
    def put(U,col,off):
      x,z=wing[0]+U[...,0],wing[1]+U[...,1];G=np.stack([x,W0.top(x,z,side)+side*off,z],-1)
      for k,s in((1,"L"),(-1,"R")):
        H=G*np.array([k,1,1]);P,F,m=grid(H,col);add(P,outward(P,F,H.reshape(-1,3).mean(0)-[0,side*.5,0]),m,wingW(P,s),stay)
    return put
  def onbody(k):
    def put(U,col,off):
      z=body[0]-U[...,0]*body[2];th=body[1]+U[...,1]*body[2]/float(rad(body[0]));G=surf(z,th,off)*np.array([k,1,1])
      P,F,m=grid(G,col);add(P,outward(P,F,G.reshape(-1,3).mean(0)-[k*.4,0,0]),m,bodyW(P),body_def)
    return put
  puts=[onwing(1)]+([onwing(-1)] if below else [])+([onbody(1),onbody(-1)] if body else [])
  for p in puts:
    for i,(pts,col) in enumerate(layers):layer(pts,col,.012+.007*i,p)
