"""Build Olmos Basin v1 from the reviewed NAIP traces and USGS elevations."""
import base64, csv, hashlib, json, math, sys
from pathlib import Path
import numpy as np
from PIL import Image
import traces as t

here = Path(__file__).resolve().parent
lib = here.parents[2]/"src/lib/hillCountry"
data = Path(sys.argv[1])
card = json.loads((lib/"olmos-card.json").read_text())
for name,meta in json.loads((here/"inputs.json").read_text()).items():
    if hashlib.sha256((data/name).read_bytes()).hexdigest()!=meta["sha256"]:
        raise ValueError("Check changed source before rebuilding: "+name)
scale = math.cos(math.radians(29.495))/.9144

def pts(s):
    return np.fromstring(s,sep=" ").reshape((-1,2))

def inside(points,poly):
    x,y = points.T
    hit = np.zeros(len(points),dtype=bool)
    for (a,b),(u,v) in zip(poly,np.roll(poly,1,axis=0)):
        if b!=v: hit ^= ((y>b)!=(y>v)) & (x<(u-a)*(y-b)/(v-b)+a)
    return hit

# Round the traced corners inside their neighboring control points. The same
# polygon is used by the renderer and the server's lie and contact tests.
def smooth(p):
    for _ in range(2):
        p = np.stack([.8*p+.2*np.roll(p,1,axis=0),.8*p+.2*np.roll(p,-1,axis=0)],axis=1).reshape(-1,2)
    return p

def channel(width,line):
    path = pts(line)
    tangent = np.gradient(path,axis=0)
    offsets = tangent[:,::-1]*[1,-1]*width/2/np.linalg.norm(tangent,axis=1)[:,None]
    return np.vstack([path+offsets,(path-offsets)[::-1]])

water = {name:channel(*spec) for name,spec in t.channels.items()}
water.update({name:smooth(pts(s)) for name,s in t.ponds.items()})
greens = [center+smooth(pts(outline)) for _,_,center,outline in t.holes]
fairways = [smooth(pts(s)) for s in t.fairways]
sand = [[smooth(pts(r)) for r in rings] for rings in t.sand]
islands = {n:smooth(pts(s)) for n,s in t.islands.items()}

# Use shadows and green canopy in the aerials, excluding mown areas, buildings,
# highway pavement and water. Preserve gaps in the central fairways.
def aerial(a,b):
    return np.concatenate([np.asarray(Image.open(data/f),dtype=float) for f in (a,b)])
def density(mask,d):
    cs = np.pad(mask.astype(float),d).cumsum(0).cumsum(1)
    return (cs[2*d:,2*d:]-cs[:-2*d,2*d:]-cs[2*d:,:-2*d]+cs[:-2*d,:-2*d])/(2*d)**2

def canopies():
    r,g,b = aerial('north.jpg','south.jpg').transpose(2,0,1)
    red,green,blue = aerial('n22.jpg','s22.jpg').transpose(2,0,1)
    # The June frame has short shadows. October's low sun casts long ones
    # across the tees, so require June canopy at each candidate trunk.
    leaf = (red<110)&(green<117)&(blue<103)&(green>red+1)
    cover = density(leaf,5)
    dark = density((red<90)&(green<99)&(blue<94),6)
    autumn = density((r<112)&(g<119)&(b<114),9)
    score = cover*np.minimum(1,dark*4)*np.minimum(1,autumn*6)
    y,x = np.where(score[::3,::3]>.16)
    positions = np.c_[x,y]*3
    ok = inside(positions,pts("58 1016 304 904 454 882 599 880 621 679 409 657 350 423 409 304 895 573 851 819 791 1100 908 1202 870 1537 785 1659 586 1843 430 1876 77 1838"))
    # Keep dark banks from becoming rows of trees.
    banks = [channel(w+9,s) for w,s in t.channels.values()]
    for poly in [*greens,*fairways,*islands.values(),*water.values(),*banks,
                 *[p for rows in sand for p in rows],*[pts(pad) for pad,*_ in t.holes],
                 pts("393 881 592 828 602 899 489 937 421 918")]:
        ok &= ~inside(positions,poly)
    grove = []
    for j in np.argsort(-score[y*3,x*3],kind='stable'):
        if not ok[j]: continue
        p = positions[j]
        radius = round(2.6+5.9*cover[y[j]*3,x[j]*3],1)
        grove.append([*p,radius])
        ok &= np.linalg.norm(positions-p,axis=1)*scale>radius*1.55
    return np.array(grove)
grove = canopies()

# 2017 bare earth supports broad grades only. Low-pass the old construction
# details (including obsolete bunkers) before sampling. Do not add mounds.
raw = np.asarray(Image.open(data/'usgs.tif'),dtype=float)
assert raw.shape==(1920,1200) and 200<raw.min()<raw.max()<260
kernel = np.exp(-.5*(np.arange(-18,19)/6)**2)
kernel /= kernel.sum()
dem = raw/.3048
for axis in (0,1):
    dem = np.apply_along_axis(lambda a: np.convolve(np.pad(a,18,mode="edge"),kernel,mode="valid"),axis,dem)

def heights(p):
    u,v = (p-.5).T
    x = np.clip(u,0,dem.shape[1]-1.001)
    y = np.clip(v,0,dem.shape[0]-1.001)
    i,j = x.astype(int),y.astype(int)
    return ((1-x+i)*dem[j,i]+(x-i)*dem[j,i+1])*(1-y+j)+((1-x+i)*dem[j+1,i]+(x-i)*dem[j+1,i+1])*(y-j)

def clip(poly,limits):
    for axis,sign,limit in limits:
        if not len(poly): break
        result = []
        for a,b in zip(np.roll(poly,1,axis=0),poly):
            da,db = sign*a[axis]-limit,sign*b[axis]-limit
            if (da>0)!=(db>0): result.append(a+(b-a)*da/(da-db))
            if db<=0: result.append(b)
        poly = np.array(result)
    return poly.round(4)

def length(p):
    return np.linalg.norm(np.diff(p,axis=0),axis=1).sum()*scale

def marker(pad,rest,yards):
    # Restrict fitting to the observed pad and center of the traced green.
    # Fit the routing distance, never stretch or rotate the property.
    center = pad.mean(0)
    axis = center-rest[0]
    axis /= np.linalg.norm(axis)
    candidates = center+np.arange(-16,16,.02)[:,None]*axis
    candidates = candidates[inside(candidates,pad)]
    error = np.abs(np.linalg.norm(candidates-rest[0],axis=1)*scale+length(rest)-yards)
    return candidates[np.argmin(error)].round(3)

def gps(p):
    lon,lat = ([-10964100,3439800]+p*[1,-1])/6378137
    return round(math.degrees(math.atan(math.sinh(lat))),6),round(math.degrees(lon),6)

evidence = []
def build(n):
    i = n-1
    info = card['holes'][i]
    yards = info['yards']['blue']
    pad,bends,center,_ = t.holes[i]
    pad = pts(pad)
    rest = np.vstack([pts(bends),center])
    route = np.vstack([marker(pad,rest,yards),rest])
    direction = route[-1]-route[0]
    u,v = direction/np.linalg.norm(direction)
    axes = np.array([[-v,u],[u,v]])
    def local(p): return ((p-route[0])@axes.T*scale).round(4)
    line = local(route)
    pin = line[-1]
    tees = [dict(name='Blue',yards=yards,at=[0,0])]
    decks = [local(pad)]
    green = local(greens[i])
    grass = local(fairways[i])
    extra = [local(islands[n])] if n in islands else []
    bunkers = [local(p) for p in sand[i]]
    allpts = np.vstack([line,*decks,green,grass,*extra,*bunkers])
    left = math.floor(min(line[:,0].min()-55,allpts[:,0].min()-12))
    right = math.ceil(max(line[:,0].max()+55,allpts[:,0].max()+12))
    lo,hi = -26,math.ceil(line[-1,1]+40)
    edge = [[left,lo],[left,hi],[right,hi],[right,lo]]
    limits = [(0,1,right-1),(0,-1,-left-1),(1,-1,-lo-1),(1,1,hi-1)]
    pools = {name:clip(local(water[name]),limits) for name in t.water[i]}
    pools = {k:p for k,p in pools.items() if len(p)>2}
    polys = [*decks,green,grass,*extra,*bunkers,*pools.values()]
    def sample(p): return heights(route[0]+p@axes/scale)
    xx,yy = np.meshgrid(np.arange(left-3,right+4),np.arange(lo-3,hi+4))
    dense = np.c_[xx.ravel(),yy.ravel()]
    z = sample(dense)
    datum = round(float((z.min()+z.max())/2))
    def encode(grid,x,y,step,units):
        values = np.rint((grid-datum)/3*units)
        assert abs(values).max()<32768,(n,grid.min(),grid.max())
        return dict(x=x,y=y,width=grid.shape[1],height=grid.shape[0],step=step,
                    **{'yards'+str(units):base64.b64encode(values.astype('<i2').tobytes()).decode()})
    survey = encode(z.reshape(xx.shape),left-3,lo-3,1,1024)
    ax,ay = min(-125,left-50),max(125,right+50)
    xx,yy = np.meshgrid(np.arange(ax,ay+6,5),np.arange(-100,hi+156,5))
    context = encode(sample(np.c_[xx.ravel(),yy.ravel()]).reshape(xx.shape),ax,-100,5,256)
    def nearby(p): return (p[:,0]>=ax+3)&(p[:,0]<=ay-3)&(p[:,1]>=-92)&(p[:,1]<=hi+137)
    trees = local(grove[:,:2])
    keep = nearby(trees)
    # Exclude shadows on the open tee gaps checked in both frames.
    if n in (3,5,9,13,16):
        keep &= ~((np.abs(trees[:,0])<8)&(trees[:,1]>-5)&(trees[:,1]<29))
    for poly in polys: keep &= ~inside(trees,poly)
    def visible(lines):
        # A long road may run alongside the entire hole between vertices.
        result = []
        for s in lines:
            a = local(pts(s))
            if any(nearby(np.linspace(p,q,25)).any() for p,q in zip(a,a[1:])):
                result.append(a.tolist())
        return result
    def heading(delta):
        return round(math.degrees(math.atan2(delta[0],-delta[1]))%360,2)
    bearing = heading(route[1]-route[0])
    # Carry channels to their junctions off the edge of play. Within bounds
    # only the water polygons used for surface decisions are painted.
    drawn = list(pools)
    if 'North' in drawn:
        drawn.extend(k for k in ('East','Outfall') if k not in drawn)
    scene = dict(deck=decks[0].tolist(),decks=[a.tolist() for a in decks],
        crowns=np.c_[trees[keep],grove[keep,2]].round(2).tolist(),route=line.tolist(),
        routePixels=route.tolist(),compass=bearing,toPixel=np.vstack([axes/scale,route[0]]).round(8).tolist(),
        roughTint='#7c8c46',waterways=[local(water[k]).tolist() for k in drawn],
        roads=visible(t.roads),road=[],paths=visible(t.paths),railways=visible([t.rail]),
        surroundings=context,reference='olmos-naip-2024',dogleg=bool(len(line)>2 and abs(line[1,0])>7))
    ys = np.arange(lo,hi+1,5)
    relief = [p.tolist() for a in [grass,*extra] for p in a[::2] if np.linalg.norm(p-pin)>32 and
              not any(inside(p[None,:],b)[0] for b in [*bunkers,*pools.values(),green])] if pools else []
    if pools: relief.append([0,0])
    crossings = []
    start = 0
    for a,b in zip(line,line[1:]):
        dist = np.linalg.norm(b-a)
        for k,p in pools.items():
            samples = np.linspace(a,b,math.ceil(dist)+1)
            idx = np.flatnonzero(inside(samples,p))
            if len(idx): crossings.append(f'{k} {round(start+idx[0])}-{round(start+idx[-1])}')
        start += dist
    evidence.append([n,info['par'],info['handicap']['men'],yards,*gps(route[0]),*gps(route[-1]),bearing,
                     heading(direction),round(length(route),1),round(float(np.diff(heights(route[[0,-1]]))[0]),1),
                     len(bunkers),len(scene['crowns']),' / '.join(pools),' / '.join(crossings)])
    return dict(number=n,revision=5,par=info['par'],handicap=info['handicap']['men'],tees=tees,
        pins=[pin.tolist()],bounds=edge,fairway=grass.tolist(),fairwayIslands=[a.tolist() for a in extra],
        green=green.tolist(),sand=[a.tolist() for a in bunkers],water=[a.tolist() for a in pools.values()],relief=relief,
        trees=[],rough=[],landmarks=[],slope=[0,0],elevation=np.c_[ys,(sample(np.c_[ys*0,ys])-datum)/3].round(4).tolist(),
        terrain=dict(mounds=[],green=[0,round(float(pin[1])),round(float(pin[1])),0,20],survey=survey,datumFtUS=datum),
        putting='power',shotModel='contact/1',scene=scene)

course = dict(id='olmos-basin',name='Olmos Basin Golf Course',version=1,schema=1,
    theme='San Antonio creek basin',rules='ptown-golf/1',units='yd',meterMs=1200,wind=[4.24264,4.24264],
    sources=dict(geometry='Alamo City Golf Trail routing and USDA NAIP traces',
                 elevation='USGS 3DEP TX Central B2 2017, smoothed regional grades',
                 imagery='USDA NAIP 2909829 SW and 2909837 NW, 2022-06-07 and 2024-10-08',scorecard=card),
    holes=[build(n) for n in range(1,19)])
(lib/'olmos-v1.json').write_text(json.dumps(course,separators=(',',':'))+'\n',encoding='ascii',newline='\n')
with (here/'evidence.csv').open('w',newline='') as f:
    writer = csv.writer(f,lineterminator='\n')
    writer.writerow('Hole,Par,MensIndex,BlueYards,TeeLat,TeeLon,GreenLat,GreenLon,InitialDeg,DirectDeg,RouteYards,RiseFt,Sand,Crowns,NearbyWater,RouteCrossingYards'.split(','))
    writer.writerows(evidence)
