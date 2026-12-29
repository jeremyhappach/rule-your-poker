"""Generate four immutable surveys from the review lines, digitized cuts and measured terrain."""
import base64, csv, hashlib, json, math, sys
from pathlib import Path
import numpy as np
from PIL import Image

here = Path(__file__).resolve().parent
lib = here.parents[2]/"src/lib/hillCountry"
data = Path(sys.argv[1])
inputs = json.loads((here/'inputs.json').read_text())

def source(name):
    path = data/name
    if hashlib.sha256(path.read_bytes()).hexdigest()!=inputs[name]['sha256']:
        raise ValueError('Unexpected input '+name)
    return np.asarray(Image.open(path),dtype=float)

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
def density(mask,d):
    cs = np.pad(mask.astype(float),d).cumsum(0).cumsum(1)
    return (cs[2*d:,2*d:]-cs[:-2*d,2*d:]-cs[2*d:,:-2*d]+cs[:-2*d,:-2*d])/(2*d)**2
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

def gps(p):
    lon,lat = (origin+p*[1,-1])/6378137
    return round(math.degrees(math.atan(math.sinh(lat))),6),round(math.degrees(lon),6)

def nearest(items,p):
    return min(items,key=lambda a:np.linalg.norm(p-a.mean(0)))

# Search the surveyed pad and green only. Do not scale the property to the card.
def fit(pad,line,green,yards):
    def samples(ring,step):
        x,y = np.meshgrid(*[np.arange(a,b,step) for a,b in zip(ring.min(0),ring.max(0))])
        points = np.c_[x.ravel(),y.ravel()]
        return points[inside(points,ring)]
    tees = samples(pad,.55)
    pins = samples(green,.65)
    # Leave a margin for the cup and favour locally flatter measured ground.
    clearance = np.linalg.norm(pins[:,None]-green,axis=2).min(1)*scale
    pins = pins[clearance>4]
    grades = np.hypot(heights(pins+[4,0])-heights(pins-[4,0]),
                      heights(pins+[0,4])-heights(pins-[0,4]))/(24*scale)
    if len(line)==2:
        distances = np.linalg.norm(tees[:,None]-pins,axis=2)*scale
    else:
        distances = length(line[1:-1])+scale*(
            np.linalg.norm(tees-line[1],axis=1)[:,None]+np.linalg.norm(pins-line[-2],axis=1))
    error = abs(distances-yards)
    cost = (np.maximum(error-.06,0)*35+np.linalg.norm(tees-line[0],axis=1)[:,None]
            +3*np.linalg.norm(pins-line[-1],axis=1)+np.maximum(grades-.03,0)*2500)
    i,j = np.unravel_index(cost.argmin(),cost.shape)
    return np.vstack([tees[i],line[1:-1],pins[j]]).round(3)

def canopy(a,b):
    # Seasonal agreement, with summer shadow as supporting evidence.
    r,g,blue = a.transpose(2,0,1)
    cover = density((r<112)&(g<129)&(g>r+3)&(blue<126),5)
    dark = density((r<95)&(g<108)&(blue<108),6)
    other = density((b[:,:,0]<130)&(b[:,:,1]<144),7)
    score = cover*np.minimum(1,dark*5)*np.minimum(1,other*5)
    y,x = np.where(score[::4,::4]>.19)
    points = np.c_[x,y]*4
    keep = np.ones(len(points),dtype=bool)
    for ring in [*greens,*pads,*sand,*water.values(),*[r for rows in fairways for r in rows]]:
        idx = np.flatnonzero(keep & (points>=ring.min(0)).all(1) & (points<=ring.max(0)).all(1))
        keep[idx] &= ~inside(points[idx],ring)
    if key=='k':
        keep &= (points[:,1]>46)&(points[:,0]>76)&(points[:,0]<1152)
    grove = []
    used = np.zeros(score.shape,dtype=bool)
    for j in np.argsort(-score[y*4,x*4],kind='stable'):
        u,v = points[j]
        if not keep[j] or used[v,u]: continue
        radius = round(2.5+5*cover[v,u],1)
        grove.append([u,v,radius])
        d = math.ceil(radius*1.48/scale)
        used[max(0,v-d):v+d+1,max(0,u-d):u+d+1] = True
    return np.array(grove)

def build(n):
    i = n-1
    info = card['holes'][i]
    yards = info['yards'][tee.lower()]
    raw = pts(spec['routes'][i])
    pad = pads[i] if key=='d' else nearest(pads,raw[0])
    target = nearest(greens,raw[-1])
    assert inside(raw[-1:],target)[0]
    route = fit(pad,raw,target,yards)
    direction = route[-1]-route[0]
    u,v = direction/np.linalg.norm(direction)
    axes = np.array([[-v,u],[u,v]])
    def local(p): return ((p-route[0])@axes.T*scale).round(4)
    line = local(route)
    pin = line[-1]
    tees = [dict(name=tee,yards=yards,at=[0,0])]
    decks = [local(pad)]
    green = local(target)
    grass,*extra = [local(p) for p in fairways[i]]
    # Keep neighbouring traps close to the route and inside its longitudinal limits.
    points = np.vstack([np.linspace(a,b,60) for a,b in zip(route,route[1:])])
    bunkers = [local(p) for p in sand if np.linalg.norm(points-p.mean(0),axis=1).min()*scale<48]
    bunkers = [p for p in bunkers if p[:,1].min()>-25 and p[:,1].max()<pin[1]+39]
    allpts = np.vstack([line,*decks,green,grass,*extra,*bunkers])
    left = math.floor(min(line[:,0].min()-55,allpts[:,0].min()-12))
    right = math.ceil(max(line[:,0].max()+55,allpts[:,0].max()+12))
    lo,hi = -26,math.ceil(line[-1,1]+40)
    edge = [[left,lo],[left,hi],[right,hi],[right,lo]]
    limits = [(0,1,right-1),(0,-1,-left-1),(1,-1,-lo-1),(1,1,hi-1)]
    pools = {}
    for name,p in water.items():
        clipped = clip(local(p),limits)
        if len(clipped)>2:
            area = abs(np.dot(clipped[:,0],np.roll(clipped[:,1],1))-np.dot(clipped[:,1],np.roll(clipped[:,0],1)))
            if area>3: pools[name] = clipped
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
    for poly in polys: keep &= ~inside(trees,poly)
    def visible(lines):
        result = []
        for path in lines:
            a = local(path)
            if nearby(a).any(): result.append(a.round(2).tolist())
        return result
    def heading(delta):
        return round(math.degrees(math.atan2(delta[0],-delta[1]))%360,2)
    bearing = heading(route[1]-route[0])
    scene = dict(deck=decks[0].tolist(),decks=[a.tolist() for a in decks],
        crowns=np.c_[trees[keep],grove[keep,2]].round(2).tolist(),route=line.tolist(),
        routePixels=route.tolist(),compass=bearing,toPixel=np.vstack([axes/scale,route[0]]).round(8).tolist(),
        waterways=[local(water[k]).tolist() for k in pools if not k.startswith('Creek-')]+
            ([local(creek).tolist()] if any(k.startswith('Creek-') for k in pools) else []),roads=visible(roads),road=[],paths=visible(paths),
        surroundings=context,reference=spec['id']+'-naip-'+year,dogleg=bool(len(line)>2 and abs(line[1,0])>7))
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
            for group in np.split(idx,np.where(np.diff(idx)>1)[0]+1):
                if len(group):
                    crossings.append(f'{k} {round(start+group[0])}-{round(start+group[-1])}')
        start += dist
    rise = float(np.diff(heights(route[[0,-1]]))[0])
    samples = sample(pin+np.array([[-5,0],[5,0],[0,-5],[0,5]]))
    gradients = ((samples[1::2]-samples[::2])/30*100).round(2).tolist()
    evidence.append([n,info['par'],info['handicap']['men'],tee,yards,*gps(route[0]),*gps(route[-1]),bearing,
                     heading(direction),round(length(raw),1),round(length(route),1),round(rise,1),
                     *gradients,len(bunkers),len(scene['crowns']),' / '.join(pools),' / '.join(crossings)])
    return dict(number=n,revision=5,par=info['par'],handicap=info['handicap']['men'],tees=tees,
        pins=[pin.tolist()],bounds=edge,fairway=grass.tolist(),fairwayIslands=[a.tolist() for a in extra],
        green=green.tolist(),sand=[a.tolist() for a in bunkers],water=[a.tolist() for a in pools.values()],relief=relief,
        trees=[],rough=[],landmarks=[],slope=[0,0],elevation=np.c_[ys,(sample(np.c_[ys*0,ys])-datum)/3].round(4).tolist(),
        terrain=dict(mounds=[],green=[0,round(float(pin[1])),round(float(pin[1])),0,20],survey=survey,datumFtUS=datum),
        putting='power',shotModel='contact/1',scene=scene)

evidence = []
catalog = json.loads((here/'survey.json').read_text())
for key,spec in catalog.items():
    name,tee,scale,card = (spec[k] for k in ('name','tee','scale','card'))
    origin = np.array(spec['box'])[[0,3]]
    fairways = [[smooth(pts(s)) for s in row.split('|')] for row in spec['fairways']]
    year = '2014' if key=='d' else '2025'
    if key=='d':
        pads = [pts(s) for s in spec['teePads']]
        greens = [smooth(pts(s)) for s in spec['green']]
        sand = [smooth(pts(s)) for s in spec['bunker']]
        water = {str(i):smooth(pts(s)) for i,s in enumerate(spec['water'],1)}
        paths = [pts(s) for s in spec['paths']]
        a,b = source('d0air.jpg'),source('d4008912_s_2012.jpg')
    else:
        def rings(tag): return [np.array(p) for _,k,_,p in spec['ways'] if k==tag]
        greens,pads,sand,paths = map(rings,['green','tee','bunker','cartpath'])
        water = {i:np.array(p) for i,k,_,p in spec['ways'] if k.endswith('water_hazard')}
        if key=='w':
            # The winding creek enters a single corridor more than once. Split
            # across opposing banks before clipping to keep each polygon simple.
            creek = water.pop('749325739')
            cuts = [(0,146),(7,139),(15,133),(22,128),(25,124),(31,117),
                    (35,113),(39,106),(42,104),(46,102),(50,97),(54,91),
                    (58,88),(65,83),(70,80)]
            reaches = [np.vstack([creek[:1],creek[146:]])]
            for (a0,b0),(a1,b1) in zip(cuts,cuts[1:]):
                reaches.append(np.vstack([creek[a0:a1+1],creek[b1:b0+1]]))
            reaches.append(creek[70:81])
            water.update({f'Creek-{j}':r for j,r in enumerate(reaches)})
        if key=='k':
            # Open reaches on the two blue lines of the District map. The
            # ditch widths and banks under the canopy are approximate.
            water.update({f'Run-{j}':pts(s) for j,s in enumerate([
                '347 65 363 115 364 161 356 161 356 115 343 65',
                '355 166 356 201 321 238 290 270 255 338 249 335 284 267 318 232 350 199 350 166',
                '288 368 375 435 442 483 523 538 589 584 582 590 516 542 437 488 372 440 284 375',
                '635 627 700 678 774 705 814 758 911 801 988 832 985 839 906 806 809 764 770 710 694 683 630 633',
                '313 1243 428 1250 527 1242 614 1244 700 1250 751 1263 810 1307 805 1312 747 1269 699 1257 614 1250 527 1248 428 1256 312 1250',
                '699 1250 761 1247 859 1230 949 1223 1026 1236 1022 1241 948 1229 860 1236 762 1254 699 1257'
            ])})
        if key=='w':
            a = np.concatenate([source('wnorth.jpg'),source('wsouth.jpg')])
            b = np.concatenate([source('w4008911_s_2023.jpg')[:600],source('w4008919_n_2023.jpg')])
        else:
            a = source(key+'0air.jpg')
            b = source('m4008919_s_2023.jpg' if key=='m' else 'k4008911_s_2023.jpg')
    roads = [pts(s) for s in dict(
        d=['67 70 609 86','67 70 52 1107','622 81 756 80 844 121 954 195 1035 298 1108 423 1142 540 1137 1117','721 713 1133 720'],
        m=['1118 71 1113 663','244 1127 481 985 760 854 1086 671 1597 419'],
        k=['82 32 77 1547','73 1555 1147 1554','83 697 212 700 313 686 348 672'],
        w=['750 1327 793 1243 801 1179 767 1096 757 953 800 842','936 1317 887 1448 865 1524','1527 96 1549 788']
    )[key]]
    grove = canopy(a,b)
    dem = source(key+'dem.tif')/(1 if key=='d' else .3048)
    assert dem.shape==a.shape[:2]==b.shape[:2] and 400<dem.min()<dem.max()<850
    # Limit raster noise without adding synthetic putting mounds.
    radius = 5 if key=='d' else 3
    kernel = np.exp(-.5*(np.arange(-3*radius,3*radius+1)/radius)**2)
    kernel /= kernel.sum()
    for axis in (0,1):
        dem = np.apply_along_axis(lambda r:np.convolve(np.pad(r,3*radius,mode='edge'),kernel,mode='valid'),axis,dem)
    evidence.clear()
    course = dict(id=spec['id'],name=name,version=1,schema=1,theme=spec['theme'],rules='ptown-golf/1',
        units='yd',meterMs=1200,wind=[4.24264,4.24264],
        sources=dict(geometry='Historical reconstruction' if key=='d' else 'OpenStreetMap contributors, ODbL 1.0 and aerial review',
                     elevation='Peoria County 2012 DTM' if key=='d' else 'USGS 3DEP',
                     imagery='USDA NAIP '+year,scorecard=card),
        holes=[build(n) for n in range(1,19)])
    asset = lib/(spec['id']+'-v1.json')
    asset.write_text(json.dumps(course,separators=(',',':'))+'\n',encoding='ascii',newline='\n')
    print(name,asset.stat().st_size,[(r[0],r[4],r[12]) for r in evidence if abs(r[4]-r[12])>.2],flush=True)
    with (here/(spec['id']+'.csv')).open('w',newline='') as f:
        writer = csv.writer(f,lineterminator='\n')
        writer.writerow('Hole,Par,MensIndex,Tee,Yards,TeeLat,TeeLon,GreenLat,GreenLon,InitialDeg,DirectDeg,ReviewYd,RouteYd,RiseFt,RightRisePct,ForwardRisePct,Sand,Crowns,NearbyWater,RouteCrossingYards'.split(','))
        writer.writerows(evidence)
