"""Genera world.json da dati aperti (OSM, terrarium DEM, f1-circuits). Uso: build_world.py <dir dati> <out.json>"""
import json,math,sys,random
import numpy as np
from PIL import Image
from scipy.interpolate import PchipInterpolator,splprep,splev
from scipy.ndimage import gaussian_filter,gaussian_filter1d,map_coordinates
from scipy.optimize import lsq_linear
from scipy import sparse
from scipy.spatial import cKDTree
from shapely.geometry import *
from shapely.ops import polygonize,unary_union,linemerge
from shapely import affinity,prepared,STRtree
import mapbox_earcut as earcut
D,OUT=sys.argv[1],sys.argv[2]
random.seed(7)
LON0,LAT0=7.4255,43.737
KX=111320*math.cos(math.radians(LAT0)); KY=111132
P=lambda lon,lat:((lon-LON0)*KX,-(lat-LAT0)*KY)     # x est, z sud
def inv(x,z): return LON0+x/KX,LAT0-z/KY
# ---- DEM
def mosaic(pref,xs,ys):
    rows=[]
    for y in ys:
        rows.append(np.hstack([np.asarray(Image.open(f'{D}/{pref}_{x}_{y}.png').convert('RGB')).astype(float) for x in xs]))
    a=np.vstack(rows); return a[...,0]*256+a[...,1]+a[...,2]/256-32768
def sampler(a,z,x0,y0):
    n=2**z
    def f(x,zz):
        lon,lat=inv(np.asarray(x,float),np.asarray(zz,float))
        px=((lon+180)/360*n-x0)*256; py=((1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2*n-y0)*256
        return map_coordinates(a,[py,px],order=1,mode='nearest')
    return f
dem=sampler(gaussian_filter(mosaic('t',[17058,17059,17060],[11946,11947,11948,11949]),5),15,17058,11946)
far=sampler(gaussian_filter(mosaic('f',[2131,2132,2133],[1492,1493,1494]),1),12,2131,1492)
# ---- tracciato
g=json.load(open(f'{D}/c.geojson'))['features'][0]['geometry']['coordinates'][:-1]
c=np.array([P(*q) for q in g])
i0=int(np.argmin(np.hypot(*(c-np.array(P(7.421232,43.73525))).T))); c=np.roll(c,-i0,axis=0)
cc=np.vstack([c,c[:1]])
tck,u=splprep(cc.T,s=len(cc)*0.35,per=1,k=3)
f=np.array(splev(np.linspace(0,1,12000),tck)).T
dl=np.r_[0,np.cumsum(np.hypot(*np.diff(f,axis=0).T))]; L=dl[-1]
N=round(L/3); s=np.arange(N)*L/N
T=np.c_[np.interp(s,dl,f[:,0]),np.interp(s,dl,f[:,1])]
T=np.c_[gaussian_filter1d(T[:,0],1.2,mode='wrap'),gaussian_filter1d(T[:,1],1.2,mode='wrap')]
def near(lon,lat): return int(np.argmin(np.hypot(*(T-np.array(P(lon,lat))).T)))
kp=[(7.421232,43.73525,4.5),(7.421452,43.736696,9),(7.421774,43.737007,11),(7.423717,43.737283,25),(7.424875,43.737439,33),(7.426439,43.737869,40.5),(7.427828,43.738364,43),(7.427257,43.739299,43),(7.427339,43.739764,41),(7.428628,43.741015,32),(7.429125,43.740843,28.5),(7.429381,43.74043,25),(7.429676,43.740219,22),(7.429617,43.740422,20),(7.429296,43.740742,16.5),(7.429683,43.740978,13),(7.430238,43.74109,10.5),(7.430331,43.740359,8.5),(7.429383,43.738491,7.5),(7.428004,43.737767,6),(7.42549,43.737219,2.8),(7.42369,43.736937,2.6),(7.422178,43.736723,2.5),(7.422413,43.734295,2.4),(7.422948,43.732874,2.4),(7.422467,43.732417,2.6),(7.421753,43.733435,3.4)]
ks=[(near(a,b),h) for a,b,h in kp]; ks[0]=(0,4.5); ks.sort()
print(ks)
xs=[k-N for k,_ in ks]+[k for k,_ in ks]+[k+N for k,_ in ks]; ys=[h for _,h in ks]*3
H=gaussian_filter1d(PchipInterpolator(xs,ys)(np.arange(N)),7,mode='wrap')
tan=np.roll(T,-1,0)-np.roll(T,1,0); tan/=np.hypot(*tan.T)[:,None]
nor=np.c_[-tan[:,1],tan[:,0]]     # destra nel verso di marcia (x est, z sud)
hw=np.full(N,5.5)
hw[:near(7.42145,43.7366)]=6.3; hw[near(7.421472,43.734142):]=6.3
hp=near(7.429676,43.740219); hw[hp-14:hp+14]=7.4
hw=gaussian_filter1d(hw,6,mode='wrap')
# racing line a curvatura minima
B=hw-1.45
I=sparse.eye(N,format='csr'); S1=sparse.csr_matrix(np.roll(np.eye(N),1,axis=1)); S2=S1.T
off=np.zeros(N)
for it in range(8):      # curvatura vera: riscalo sulla spaziatura effettiva della linea corrente
    Q=T+nor*off[:,None]; ds=(np.hypot(*(np.roll(Q,-1,0)-Q).T)+np.hypot(*(Q-np.roll(Q,1,0)).T))/2
    tq=np.roll(Q,-1,0)-np.roll(Q,1,0); tq/=np.hypot(*tq.T)[:,None]; nq=np.c_[-tq[:,1],tq[:,0]]
    W_=sparse.diags(1/ds**1.5); A=(W_@(S1+S2-2*I)).tocsr()
    M=sparse.vstack([sparse.diags(nq[:,0])@A@sparse.diags(nor[:,0])+sparse.diags(nq[:,1])@A@sparse.diags(nor[:,1]),I*4e-4]).tocsr()
    rhs=-np.r_[nq[:,0]*(A@T[:,0])+nq[:,1]*(A@T[:,1]),np.zeros(N)]
    r=lsq_linear(M,rhs,bounds=(-B,B),max_iter=30,tol=1e-7); off=off+(r.x-off)*.65
off=gaussian_filter1d(off,1.2,mode='wrap')
RL=T+nor*off[:,None]
def curv(Q):
    a=np.roll(Q,-1,0)-Q; b=Q-np.roll(Q,1,0); a1=np.arctan2(a[:,1],a[:,0])-np.arctan2(b[:,1],b[:,0])
    return ((a1+math.pi)%(2*math.pi)-math.pi)/((np.hypot(*a.T)+np.hypot(*b.T))/2)
k=gaussian_filter1d(curv(RL),1.2,mode='wrap')
print('L',L,'N',N,'min R line',1/np.abs(k).max(),'center',1/np.abs(curv(T)).max())
# ---- terra
env=json.load(open(f'{D}/env.json'))['elements']
geo=lambda e:[P(q['lon'],q['lat']) for q in e['geometry']]
X0,Z1=P(7.4135,43.7300); X1,Z0=P(7.4345,43.7452)
box_=box(X0,Z0,X1,Z1)
coast=[LineString(geo(e)) for e in env if e['type']=='way' and e['tags'].get('natural')=='coastline']
lines=unary_union([l.intersection(box_) for l in coast]+[box_.exterior])
left=[]
for l in coast:
    q=list(l.coords)
    for a,b in zip(q,q[1:]):
        m=((a[0]+b[0])/2,(a[1]+b[1])/2); d=math.hypot(b[0]-a[0],b[1]-a[1])
        if d>1: left.append(Point(m[0]+(b[1]-a[1])/d*.4,m[1]-(b[0]-a[0])/d*.4))   # terra a sinistra (z e' invertita)
land=[]
for p in polygonize(lines):
    pp=prepared.prep(p); 
    ins=sum(pp.contains(q) for q in left)
    if ins>0: land.append(p)
    print('poly',round(p.area),ins)
piers=[]
for e in env:
    if e['type']!='way': continue
    if e['tags'].get('man_made') in('pier','quay','breakwater'):
        q=geo(e)
        piers.append(Polygon(q).buffer(0) if q[0]==q[-1] and len(q)>3 else LineString(q).buffer(2.2,cap_style=2))
road=LinearRing(T); corr=road.buffer(8.4,quad_segs=4)
LAND=unary_union(land+[p.intersection(box_) for p in piers]+[road.buffer(12)]).buffer(.3).simplify(.5)
LAND=unary_union([p for p in (LAND.geoms if hasattr(LAND,'geoms') else [LAND]) if p.area>40])
print('land',LAND.area)
tree=cKDTree(T)
def ground(x,z):
    x=np.atleast_1d(x).astype(float);z=np.atleast_1d(z).astype(float)
    d,i=tree.query(np.c_[x,z],k=24); w_=1/(d+.5)**4; h=(H[i]*w_).sum(1)/w_.sum(1)
    t=np.clip((d[:,0]-9)/(42-9),0,1); t=t*t*(3-2*t)
    return h*(1-t)+np.maximum(dem(x,z),2.0)*t
# mesh terreno: celle 14 m ritagliate su terra - carreggiata
G=LAND.difference(corr); pg=prepared.prep(G); V={};vl=[];idx=[]
def vid(x,z):
    q=(round(x,1),round(z,1))
    if q not in V: V[q]=len(vl); vl.append(q)
    return V[q]
C=14
for a in np.arange(X0,X1,C):
    for b in np.arange(Z0,Z1,C):
        cell=box(a,b,min(a+C,X1),min(b+C,Z1))
        if not pg.intersects(cell): continue
        ps=[cell] if pg.contains(cell) else [q for q in getattr(cell.intersection(G),'geoms',[cell.intersection(G)]) if q.geom_type=='Polygon' and q.area>.2]
        for p in ps:
            rings=[list(p.exterior.coords)[:-1]]+[list(r.coords)[:-1] for r in p.interiors]
            v=np.array(sum(rings,[]),float); e=np.cumsum([len(r) for r in rings]).astype(np.uint32)
            t=earcut.triangulate_float64(v,e).reshape(-1,3)
            for tr in t:
                q=[vid(*v[j]) for j in tr]
                (ax,az),(bx,bz),(cx,cz)=[vl[j] for j in q]
                ar=(bx-ax)*(cz-az)-(bz-az)*(cx-ax)
                if abs(ar)<.05: continue
                idx+= q if ar<0 else [q[0],q[2],q[1]]
va=np.array(vl); vh=ground(va[:,0],va[:,1])
print('terrain v',len(vl),'t',len(idx)//3)
rings=[]
for p in getattr(LAND,'geoms',[LAND]):
    for r_ in [p.exterior,*p.interiors]:
        q=np.array(r_.coords); rings.append([[round(a,1),round(b,1),round(h,1)] for (a,b),h in zip(q,ground(q[:,0],q[:,1]))])
# ---- galleria e edifici
t0=near(7.4303262,43.7407)-6; t1=near(7.4280368,43.737802)
tun=LineString(T[t0:t1]).buffer(9.5,cap_style=2)
els=json.load(open(f'{D}/osm.json'))['elements']; B_=[]
for e in json.load(open(f'{D}/rel.json'))['elements']:
    ls=[LineString(geo(m)) for m in e.get('members',[]) if m.get('role')=='outer' and m.get('geometry')]
    for p in polygonize(unary_union(ls)) if ls else []:
        els.append(dict(id=e['id'],tags=e['tags'],poly=p))
blk=[]
for e in els:
    t=e['tags']; q=geo(e) if 'geometry' in e else list(e['poly'].exterior.coords)
    try: lay=float(t.get('layer','0'))
    except: lay=0
    if lay<0 or len(q)<4 or t['building'] in('roof','no','construction'): continue
    p=Polygon(q).buffer(0)
    if p.area<18: continue
    def num(k_):
        try: return float(str(t.get(k_,'')).split(';')[0].replace('m','').strip())
        except: return None
    c_=p.centroid; rnd=random.Random(e['id'])
    lv=num('building:levels'); hh=num('height')
    rock=c_.x<P(7.4315,0)[0] and c_.y>P(0,43.7325)[1] and c_.x<P(7.428,0)[0]
    if not hh:
        if lv: hh=lv*3.2+1
        elif t['building'] in('church','chapel','cathedral'): hh=17
        elif rock: hh=rnd.choice([3,3,4,4,5])*3.2+1
        elif p.area<70: hh=rnd.choice([1,2,3])*3.2
        elif p.area<350: hh=rnd.choice([4,5,5,6,7,8])*3.2+1
        else: hh=rnd.choice([5,6,7,8,9,11,14])*3.2+1
    if c_.x>150 and 60<c_.y<520: hh=min(hh,rnd.choice([5,7,9]))
    name=t.get('name','')
    dist=road.distance(p)
    style=0 if rock or (hh<24 and rnd.random()<.72) else (1 if rnd.random()<.86 else 2)
    if 'Casino' in name or 'Hôtel de Paris' in name or 'Hermitage' in name: style=0
    parts=[(p.difference(corr),0)]
    if p.intersects(tun): parts=[(p.difference(tun.union(corr)),0),(p.intersection(tun),1)]
    for pp,over in parts:
        for m in getattr(pp,'geoms',[pp]):
            if m.geom_type!='Polygon' or m.area<16: continue
            m=Polygon(m.exterior).simplify(.45)
            if m.is_empty or m.geom_type!='Polygon' or not m.is_valid: continue
            q=np.array(m.exterior.coords)[:-1]
            if not m.exterior.is_ccw: q=q[::-1]
            gh=ground(q[:,0],q[:,1])
            if over: base=H[tree.query([m.centroid.x,m.centroid.y])[1]]+6.6
            else: base=gh.min()-1.5
            top=max(gh.max(),np.median(gh))+hh if not over else max(base+4,gh.mean()+hh)
            B_.append([style,round(base,1),round(top,1),round(road.distance(m)),rnd.randrange(1000),[round(float(v),1) for v in q.ravel()]]); blk.append(m)
print('buildings',len(B_))
bt=STRtree(blk); hit=lambda p:any(blk[i].intersects(p) for i in bt.query(p))
# ---- tribune, box, yacht, alberi
def rect(i,side,d0,d1,half):
    c_=T[i]+nor[i]*side*(d0+d1)/2; ang=math.degrees(math.atan2(tan[i][1],tan[i][0]))
    return affinity.translate(affinity.rotate(box(-half,-(d1-d0)/2,half,(d1-d0)/2),ang,origin=(0,0)),*c_)
stands=[];used=[]
pit=rect(8,1,16,28,60)
LP=prepared.prep(LAND)
low=near(7.42549,43.737219)
for i in range(0,N,5):
    for side in(1,-1):
        flat=i>low or i<75
        if not flat and not(near(7.427523,43.738093)<i<near(7.4274,43.7399) or near(7.42145,43.7366)<i<near(7.4222,43.73704)): continue
        if t0-5<i<t1+5: continue
        p=rect(i,side,9.2,18.5,6.9)
        if side==1 and (i<34 or i>N-34): continue
        if not LP.contains(p) or hit(p) or any(p.intersects(q) for q in used): continue
        if rect(i,side,10,18.5,6.9).intersects(corr): continue
        k_=abs(curv(T)[max(0,i-3):i+4]).max()
        if k_>1/35: continue
        used.append(p); stands.append([i,side])
print('stands',len(stands))
people=[];posts=[];cranes=[];nxt=20
for i in range(2,N,2):
    for side in(1,-1):
        if t0-6<i<t1+6: continue
        def free(p): return LP.contains(p) and not hit(p) and not p.intersects(corr) and not p.intersects(pit) and not any(p.intersects(q) for q in used)
        if i>=nxt and side==(1 if (i//40)%2 else -1) and free(rect(i,side,9,11,1.5)): used.append(rect(i,side,9,11,1.5)); posts.append([i,side]); nxt=i+34; continue
        if len(cranes)<7 and i>len(cranes)*150+30 and free(rect(i,side,9.3,13.5,3.2)): used.append(rect(i,side,9.3,13.5,3.2)); cranes.append([i,side]); continue
        q=rect(i,side,8.75,9.7,2.6)
        if random.random()<.62 and free(q): people.append([i,side])
print('people',len(people),'posts',len(posts),'cranes',len(cranes))
WATER=box_.difference(LAND); harb=box(*P(7.4205,43.7385),*P(7.4310,43.7310)).intersection(WATER)
PW=prepared.prep(WATER)
yachts=[];yp=[]
for p in getattr(LAND,'geoms',[LAND]):
    for r_ in [p.exterior,*p.interiors]:
        d=0
        while d<r_.length:
            a=r_.interpolate(d);b=r_.interpolate(d+1); tx,tz=b.x-a.x,b.y-a.y; m=math.hypot(tx,tz) or 1; tx/=m;tz/=m
            ok=False
            if P(7.4210,0)[0]<a.x<P(7.4295,0)[0] and P(0,43.7372)[1]-15<a.y<P(0,43.7318)[1]:
              nt=np.hypot(*(T-np.array([a.x,a.y])).T).min()
              for ln in ([46,38,30,24,18,12,8] if nt<45 or random.random()<.3 else [26,18,13,9]):
                ln*=random.uniform(.9,1.08); wd=ln*.2+1.2
                for sg in(1,-1):
                    nx,nz=-tz*sg,tx*sg; cx,cz=a.x+nx*(ln/2+2),a.y+nz*(ln/2+2); an=math.atan2(nz,nx)
                    q=affinity.translate(affinity.rotate(box(-ln/2-.5,-wd/2-.5,ln/2+.5,wd/2+.5),math.degrees(an),origin=(0,0)),cx,cz)
                    if PW.contains(q) and not any(q.intersects(o) for o in yp[-60:]) and not any(q.intersects(o) for o in yp[:-60]):
                        yp.append(q); yachts.append([round(cx,1),round(cz,1),round(an,2),round(ln,1)]); ok=True;break
                if ok: break
            d+= (wd+1.2) if ok else 5
nf=0
for _ in range(900):
    x=random.uniform(P(7.426,0)[0],X1+500); z=random.uniform(P(0,43.7395)[1],Z1+300)
    ln=random.choice([22,35,50,70,95]); q=Point(x,z).buffer(ln*1.4)
    if q.intersects(LAND) or not Point(x,z).buffer(1).intersects(box(P(7.4262,0)[0],P(0,43.7395)[1],9999,9999)) or any(q.intersects(o) for o in yp): continue
    yp.append(q); yachts.append([round(x,1),round(z,1),round(random.gauss(.5,.35),2),ln])
    nf+=1
    if nf>22: break
print('yachts',len(yachts))
for e in els:
    if any(k_ in e['tags'].get('name','') for k_ in('Casino','Fairmont','Hermitage','Paris','Yacht')): print(e['tags'].get('name'),e['tags'].get('height'),e['tags'].get('building:levels'))
ob=unary_union(used+[pit]); cz=corr.buffer(.8)
trees=[]
def addtree(x,z,kind):
    p=Point(x,z)
    if not LAND.contains(p) or cz.contains(p) or ob.intersects(p) or hit(p.buffer(.8)): return
    trees.append([round(x,1),round(z,1),round(float(ground(x,z)[0]),1),kind])
for e in env:
    if e['type']=='node': addtree(*P(e['lon'],e['lat']),1 if random.random()<.55 else 0)
for e in env:
    if e['type']=='way' and e['tags'].get('leisure') in('park','garden'):
        p=Polygon(geo(e)).buffer(0); a,b,c1,d1=p.bounds
        for _ in range(min(110,int(p.area/55))):
            q=Point(random.uniform(a,c1),random.uniform(b,d1))
            if p.contains(q): addtree(q.x,q.y,random.choice([0,0,1]))
for i in range(0,N,6):
    if t0-4<i<t1+4: continue
    for sd in(1,-1):
        q=T[i]+nor[i]*sd*10.3
        if random.random()<.55: addtree(q[0],q[1],1)
pools=[[round(v,1) for q in geo(e) for v in q]+[round(float(ground(*geo(e)[0])[0]),1)] for e in env if e['type']=='way' and e['tags'].get('leisure')=='swimming_pool' and not Polygon(geo(e)).intersects(corr) and not hit(Polygon(geo(e)).buffer(0))]
# colline lontane
fn=70; fx=np.linspace(-6500,6500,fn); fz=np.linspace(-6500,6500,fn); FX,FZ=np.meshgrid(fx,fz)
FH=far(FX.ravel(),FZ.ravel()); inside=(FX.ravel()>X0-60)&(FX.ravel()<X1+60)&(FZ.ravel()>Z0-60)&(FZ.ravel()<Z1+60)
FH=np.where(FH<1.5,-25,FH); FH=np.where(inside,-25,FH)
cn=[('Sainte-Dévote',7.421452,43.736696),('Beau Rivage',7.423717,43.737283),('Massenet',7.427523,43.738093),('Casino',7.427388,43.73921),('Mirabeau Haute',7.428814,43.741114),('Tornantino Fairmont',7.429601,43.740203),('Mirabeau Bas',7.429317,43.740848),('Portier',7.430329,43.741057),('Tunnel',7.430072,43.739356),('Nouvelle Chicane',7.425447,43.737127),('Tabac',7.422178,43.736723),('Louis Chiron',7.422468,43.73407+.0002),('Piscine',7.422324,43.733976),('Rascasse',7.42344,43.732600),('Anthony Noghès',7.42242,43.732452)]
r2=lambda a,n=2:[round(float(v),n) for v in a]
W=dict(L=round(L,3),N=N,x=r2(T[:,0]),z=r2(T[:,1]),h=r2(H),hw=r2(hw),off=r2(off),k=r2(k,5),tunnel=[t0,t1],corners=[[n,near(a,b)] for n,a,b in cn],
 terrain=dict(v=r2(np.c_[va[:,0],vh,va[:,1]].ravel(),1),i=[int(q) for q in idx]),coast=rings,bld=B_,stands=stands,people=people,posts=posts,cranes=cranes,yachts=yachts,trees=trees,pools=pools,far=dict(n=fn,s=6500,h=[int(v) for v in FH]))
print(W['corners'],'trees',len(trees),'pools',len(pools))
json.dump(W,open(OUT,'w'),separators=(',',':'),ensure_ascii=False)
import os;print(os.path.getsize(OUT)//1024,'KB')
# mappa di controllo
from PIL import ImageDraw
sc=.9; im=Image.new('RGB',(int((X1-X0)*sc),int((Z1-Z0)*sc)),(40,110,160)); dr=ImageDraw.Draw(im); q=lambda a:[((x-X0)*sc,(z-Z0)*sc) for x,z in a]
for p in getattr(LAND,'geoms',[LAND]):
    dr.polygon(q(p.exterior.coords),(205,200,185))
    for r_ in p.interiors: dr.polygon(q(r_.coords),(40,110,160))
for p in blk: dr.polygon(q(p.exterior.coords),(150,120,100))
for p in used: dr.polygon(q(p.exterior.coords),(220,60,160))
dr.polygon(q(pit.exterior.coords),(90,0,160))
for p in yp: dr.polygon(q(p.exterior.coords),(255,255,255))
for t in trees: a,b=q([(t[0],t[1])])[0]; dr.ellipse((a-1,b-1,a+1,b+1),(0,140,40))
dr.line(q(T),(40,40,40),9); dr.line(q(T[t0:t1]),(255,150,0),4); dr.line(q(RL),(0,255,120),1)
im.save(D+'/map.png')
