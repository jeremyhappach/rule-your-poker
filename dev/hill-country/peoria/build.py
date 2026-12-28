"""Rebuild from the archived, unmodified public exports documented in README.md."""
import sys, json, math, base64
from pathlib import Path
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[3]
data = Path(sys.argv[1])
geo = json.loads((root/'dev/hill-country/peoria/osm.json').read_text())
card = json.loads((root/'src/lib/hillCountry/peoria-card.json').read_text())
# EPSG:3857 export frame, local units in yards. North is negative image Y.
origin = np.array([-9970568.40,4974639.88])
scale = math.cos(math.radians(40.73933))/.9144
def project(points):
    x,y = np.deg2rad(np.array(points)).T
    return (np.c_[x,np.arcsinh(np.tan(y))]*6378137-origin)*[1,-1]

ways = {int(w):project(p) for w,t,p,_ in geo['ways']}
tags = {int(w):t.get('golf',t.get('leisure')) for w,t,p,_ in geo['ways']}
def ring(w): return ways[w][:-1]
def group(kind): return [w for w,t in tags.items() if t==kind]
def inside(points,poly):
    x,y = points.T
    hit = np.zeros(len(points),dtype=bool)
    for (a,b),(u,v) in zip(poly,np.roll(poly,1,axis=0)):
        if b!=v: hit ^= ((y>b)!=(y>v)) & (x<(u-a)*(y-b)/(v-b)+a)
    return hit

# Number by the supplied Gold card. OSM uses the alternate seven-hole loops.
order = [1,2,12,13,14,15,16,17,18,10,11,3,4,5,6,7,8,9]
lines = {int(t['ref']):int(w) for w,t,_,_ in geo['ways'] if t.get('golf')=='hole'}
pads = [[465,409],[417,416],[420,442],[418],[433,434],[436,435],[437],[414,415],[447,448],
        [413],[438,441],[422,423,424],[425,426,427],[428,429],[432,431,430],[445,444,443],[419,421],[438,439,440]]
fair = [654,640,653,0,648,649,0,651,643,641,645,0,0,465,647,646,644,642]
# Image-space corrections from public NAIP, using the 1200 x 1344 frame.
# 4 and 12 only have short approach aprons. 9's main tee is tagged fairway.
traces = {
 4:[[839,770],[846,767],[854,767],[861,770],[864,779],[859,786],[842,785],[837,779]],
 7:[[897,718],[887,690],[886,652],[879,623],[866,596],[849,574],[845,563],[851,557],[868,563],[888,581],[905,612],[913,662],[911,694],[907,714]],
 12:[[302,677],[309,673],[319,677],[328,690],[328,702],[314,705],[305,694]],
 13:[[509,835],[528,827],[561,846],[614,889],[643,914],[688,927],[712,952],[730,1006],[755,1051],[793,1108],[799,1141],[821,1179],[820,1203],[835,1214],[822,1220],[799,1181],[780,1151],[754,1100],[726,1056],[697,997],[667,955],[639,940],[588,919],[546,887],[513,857]]
}
# Sand assigned by approach, not by total counts within a circular search.
sand_ids = [[352,935,936],[938],[939,940,941],[4101,4102,4103],[4104,4105,4106],[],
 [4107,4108,4109,4110,4111],[4112,4113],[4114,4115],[4099],[4100,323],[942,943,944],
 [945,946,947,948,949],[950,365,366,367],[368,369,370,371],[372,373,374,375],[376,377],[378,379,4097,4098]]
def sand_id(i):
    if i in (323,352): return 881117000+i
    return (1020957000 if 900<=i<=950 else 1020960000)+i
def deck_id(i): return 879853465 if i==465 else 881103000+i

# Canopy evidence from the two in-register public summer color frames. Require
# dark green foliage adjacent to shadow. Omit pavement and all mown surfaces.
west,east = [np.asarray(Image.open(data/f)) for f in ('naip-2025.jpg','naip-east.jpg')]
rgb = np.concatenate((west[:,:500],east[:,500:]),axis=1).astype(float)
red,green,blue = rgb.transpose(2,0,1)
foliage = (green-red>6)&(green>blue+3)&(green<129)&(green>52)&(blue<100)
shade = (red<65)&(green<75)&(blue<93)
def density(mask,d):
    cs = np.pad(mask.astype(float),d).cumsum(0).cumsum(1)
    return (cs[2*d:,2*d:]-cs[:-2*d,2*d:]-cs[2*d:,:-2*d]+cs[:-2*d,:-2*d])/(2*d)**2
cover = density(foliage,7)
score = cover * np.minimum(1,density(shade,15)*6)
y,x = np.where(score[::4,::4]>.28)
pixels = np.c_[x,y]*4
positions = pixels*.8
ok = inside(positions,ring(39875542))
for w in group('tee')+group('green')+group('fairway')+group('bunker'):
    ok &= ~inside(positions,ring(w))
for t in traces.values(): ok &= ~inside(positions,np.array(t))
grove = []
for j in np.argsort(-score[y*4,x*4],kind='stable'):
    if not ok[j]: continue
    p = positions[j]
    radius = round(3+5*cover[y[j]*4,x[j]*4],1)
    grove.append([*p,radius])
    ok &= np.linalg.norm(positions-p,axis=1)*scale>radius*1.5
grove = np.array(grove)

dem = np.asarray(Image.open(data/'usgs-3dep.tif'),dtype=float)/.3048
def heights(p):
    u,v = (p*[dem.shape[1]/1200,dem.shape[0]/1344]-.5).T
    x = np.clip(u,0,dem.shape[1]-1.001)
    y = np.clip(v,0,dem.shape[0]-1.001)
    i,j = x.astype(int),y.astype(int)
    return ((1-x+i)*dem[j,i]+(x-i)*dem[j,i+1])*(1-y+j)+((1-x+i)*dem[j+1,i]+(x-i)*dem[j+1,i+1])*(y-j)

def mesh(poly,step):
    x,y = np.meshgrid(*[np.arange(a,b,step) for a,b in zip(poly.min(0),poly.max(0))])
    ps = np.c_[x.ravel(),y.ravel()]
    return ps[inside(ps,poly)]

def markers(line,green,decks,info):
    # One cup for all tees, strictly within the actual green. Fit distances
    # along the route, with a penalty for leaving the observed pads.
    goals = mesh(green,.65)
    for d in ([2,0],[-2,0],[0,2],[0,-2]): goals=goals[inside(goals+d,green)]
    candidates = np.vstack([mesh(p,.45) for p in decks])
    loss = np.linalg.norm(goals-line[-1],axis=1)**2*.06
    shots = []
    for label,yd in info['yards'].items():
        rest = np.zeros(len(goals))
        anchor = goals
        if len(line)>2:
            rest = np.linalg.norm(goals-line[1],axis=1)
            anchor = np.broadcast_to(line[1],goals.shape)
        delta = candidates[None,:,:]-anchor[:,None,:]
        length = np.linalg.norm(delta,axis=2)
        error = (length-(yd-rest)[:,None])**2+(.025*candidates[:,0])**2
        row = np.arange(len(goals))
        best = error.argmin(axis=1)
        at = anchor+delta[row,best]*((yd-rest)/length[row,best])[:,None]
        loss += error[row,best]+4*~np.logical_or.reduce([inside(at,p) for p in decks])
        shots.append((label,yd,at))
    j = loss.argmin()
    tees = []
    for label,yd,pts in shots:
        at = pts[j].round(4)
        off = 0 if any(inside(at[None,:],p)[0] for p in decks) else np.linalg.norm(candidates-at,axis=1).min()
        tees.append(dict(name=label.title(),yards=yd,at=at.tolist(),deckOffset=round(float(off),1)))
    return goals[j].round(4),tees

def build(n):
    i = n-1
    info = card['holes'][i]
    route = ways[lines[order[i]]]
    direction = route[-1]-route[0]
    u,v = direction/np.linalg.norm(direction)
    axes = np.array([[-v,u],[u,v]])
    def local(p): return ((p-route[0])@axes.T*scale).round(4)
    def point(w): return local(ring(w))
    line = local(route)
    deck_ids = [deck_id(k) for k in pads[i]]
    decks = [point(w) for w in deck_ids]
    green_id = min(group('green'),key=lambda w:np.linalg.norm(ring(w).mean(0)-route[-1]))
    green = point(green_id)
    fair_id = (881121000 if n==14 else 881130000)+fair[i] if fair[i] else None
    grass = point(fair_id) if fair_id else local(np.array(traces[n]))
    islands = [point(881103449)] if n==10 else []
    sands = [sand_id(k) for k in sand_ids[i]]
    bunkers = [point(w) for w in sands]
    hazard = [881132027] if n==13 else []
    water = [point(w) for w in hazard]
    pin,tees = markers(line,green,decks,info)
    polys = [*decks,green,grass,*islands,*bunkers,*water]
    allpts = np.vstack([*polys,line,[t['at'] for t in tees]])
    left = math.floor(min(line[:,0].min()-43,allpts[:,0].min()-5))
    right = math.ceil(max(line[:,0].max()+43,allpts[:,0].max()+5))
    lo = math.floor(min(-19,allpts[:,1].min()-6))
    hi = math.ceil(max(line[-1,1]+32,allpts[:,1].max()+5))
    edge = [[left,lo],[left,hi],[right,hi],[right,lo]]
    def sample(p): return heights(route[0]+p@axes/scale)
    xx,yy = np.meshgrid(np.arange(left-3,right+4),np.arange(lo-3,hi+4))
    dense = np.c_[xx.ravel(),yy.ravel()]
    z = sum(sample(dense+[a,b]) for a in [-.75,0,.75] for b in [-.75,0,.75])/9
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
    for poly in polys: keep &= ~inside(trees,poly)
    paths = [w for w in group('cartpath') if nearby(local(ways[w])).any()]
    start = route[1]-route[0]
    bearing = math.degrees(math.atan2(start[0],-start[1]))%360
    scene = dict(deck=decks[0].tolist(),decks=[a.tolist() for a in decks],
        crowns=np.c_[trees[keep],grove[keep,2]].round(2).tolist(),route=line.tolist(),
        routePixels=(route/.8).round(3).tolist(),compass=round(bearing,2),
        toPixel=(np.vstack([axes/scale,route[0]])/.8).round(8).tolist(),
        roads=[],road=[],paths=[local(ways[w]).tolist() for w in paths],
        surroundings=context,hazardSurface='wooded' if water else None,reference='naip-2025',dogleg=bool(len(line)>2 and abs(line[1,0])>7),
        ways=dict(decks=deck_ids,fairway=fair_id,green=green_id,sand=sands,water=hazard,paths=paths))
    ys = np.arange(lo,hi+1,5)
    relief = [p.tolist() for p in grass[::2] if np.linalg.norm(p-pin)>32 and not any(inside(p[None,:],a)[0] for a in bunkers+water)] if water else []
    print(n,'offsets',[t['deckOffset'] for t in tees],'trees',len(scene['crowns']))
    return dict(number=n,revision=5,par=info['par'],handicap=info['handicap']['men'],tees=tees,
        pins=[pin.tolist()],bounds=edge,fairway=grass.tolist(),fairwayIslands=[a.tolist() for a in islands],
        green=green.tolist(),sand=[a.tolist() for a in bunkers],water=[a.tolist() for a in water],relief=relief,
        trees=[],rough=[],landmarks=[],slope=[0,0],elevation=np.c_[ys,(sample(np.c_[ys*0,ys])-datum)/3].round(4).tolist(),
        terrain=dict(mounds=[],green=[0,round(float(pin[1])),round(float(pin[1])),0,20],survey=survey,datumFtUS=datum),
        putting='power',shotModel='contact/1',scene=scene)

course = dict(id='country-club-of-peoria',name='Country Club of Peoria',version=1,schema=1,
    theme='Illinois parkland',rules='ptown-golf/1',units='yd',meterMs=1200,wind=[4.24264,4.24264],
    sources=dict(geometry='OpenStreetMap contributors / ODbL 1.0',elevation='USGS 3DEP, IL MidNorth 2022 coverage',
                 imagery='USDA NAIP 4008920 NW and NE, 2025-08-14',scorecard=card),
    holes=[build(n) for n in range(1,19)])
(root/'src/lib/hillCountry/peoria-v1.json').write_text(json.dumps(course,separators=(',',':'))+'\n',encoding='ascii',newline='\n')
