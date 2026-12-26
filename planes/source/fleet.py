import sys
src=open('airliner.py').read();H=src[:src.index("# ---- fuselage")];T=src[src.index("# ---- merge"):]
H=H[:H.index("B=[")]+H[H.index("Z0=-.1"):]
T=T.replace('"fan_L":("z",lambda t:-t*tau*n),"fan_R":("z",lambda t:-t*tau*n)','**{b:("z",lambda t:-t*tau*n) for b in BI if b.startswith("prop")}').replace("for n,(ax,fn) in rot.items():ch(","for n,(ax,fn) in rot.items():\n    if n in BI:ch(").replace("toy-plane build.py","toy fleet build.py")
exec(open('fleet_planes.py').read());lib=open('fleet_parts.py').read()
for k,(name,code) in PL.items():
  if len(sys.argv)>1 and k not in sys.argv[1:]:continue
  ns={};exec(H,ns);exec(lib,ns);exec(code,ns);print(k,end=" ");exec(T.replace("../models/toy-plane.glb",f"../models/toy-{k}.glb").replace("ToyPlane",name),ns)
