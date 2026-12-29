"""Rebuild from the archived, unmodified public exports documented in README.md."""
import sys, json, math, base64
from pathlib import Path
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[3]
data = Path(sys.argv[1])
geo = json.loads((root/'dev/hill-country/coyote/osm.json').read_text())
card = json.loads((root/'src/lib/hillCountry/coyote-card.json').read_text())
# EPSG:3857 export frame, local units in yards. North is negative image Y.
origin = np.array([-9988625,4958167])
scale = math.cos(math.radians(40.6276))/.9144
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

# Sources in EPSG:3857. All image coordinates are in the 1600 x 1500 NAIP frame.
lines = {int(t['ref']):int(w) for w,t,_,_ in geo['ways'] if t.get('golf')=='hole'}
pads = [
 [755361722,835850804,835850805,835850806],[755361721,835850807,835850808,835850809],
 [755361720,896331651,835850811,896331550],[755361719,835850812,835850813,835850814],
 [896331554,896331555,896331556,896331557],[896331558,755361717,835850818,896331559],
 [835850820,755361716,835850821,835850822],[896340133,896340135,896340134,835850825],
 [755361711,896340140,896340139,835850828],[755361710,835850829,835850830,835850831],
 [755361709,835850832],[755361703,755361708,835850833,896340156],
 [755361707,896384031,835850836,835850837],[755361706,835850839,835850840,896331562],
 [755361705,896403419,896403420,896403421],[755361704,835850844,835850845,835850846],
 [755361703,835850847,835850849],[755361702,835850850,835850851,835850852]]
fair = [755362740,755362739,755362723,755362738,755362737,755362736,755362724,896340136,896340141,
        896340146,None,896384027,896331564,755362735,None,None,896331601,896384056]
extra = {3:[896331551],10:[896340147],12:[896384028],14:[896384032],16:[896384041]}
# Small collar on the par 3 and separate summer mowing lines in the central pair.
traces = {
 11:[[268,888],[276,879],[291,875],[312,880],[319,890],[314,899],[300,906],[283,909],[269,901]],
 15:[[438,532],[447,509],[470,495],[502,488],[547,486],[589,475],[619,476],[680,495],[721,499],[768,487],[801,490],[825,503],[812,517],[818,530],[797,523],[772,527],[741,544],[713,548],[679,543],[643,523],[620,518],[598,518],[571,530],[535,553],[493,559],[456,551],[440,545]],
 16:[[425,628],[445,615],[475,608],[514,594],[566,586],[603,585],[636,591],[664,607],[668,618],[657,629],[630,639],[581,637],[553,640],[504,659],[470,663],[444,657],[430,643]]
}
sand_ids = [
 [896331643,896331644,896331645,755358374,755358375],[896331648,896331649],[755359519],[],
 [896340130,896340131],[896340128,896340129],
 [755358377,896391779,896331565,755358375,755358374,896331645],
 [896340137],[755359535,755359536,755359537],[896340149],[755359526,755359527],
 [896384026,755358369,896384029],[755358378],[755358133,755358131,755358132,755358129],
 [755358127,755358128],[],[755359529,755359530,755359531,755359532],[755359533,755359534]]
# Use the current open-water margins for the large lakes. Smaller covered banks
# remain mapped estimates. Do not extrapolate to the advertised acreage.
shores = dict(zip([755359524,755359525,896331569,896331570],[[[1378,363],[1396,364],[1412,373],[1419,394],[1417,428],[1407,471],[1407,525],[1416,571],[1417,595],[1410,625],[1408,661],[1422,728],[1421,767],[1412,793],[1394,815],[1373,815],[1383,772],[1381,747],[1359,706],[1340,673],[1321,654],[1317,624],[1321,593],[1338,549],[1343,512],[1351,472],[1355,431],[1369,403]],[[898,489],[905,478],[930,470],[947,455],[965,430],[987,421],[1000,422],[1015,434],[1034,461],[1051,501],[1060,508],[1096,509],[1114,522],[1119,554],[1115,579],[1110,610],[1111,635],[1100,651],[1085,650],[1073,642],[1060,614],[1046,602],[1027,605],[1006,618],[991,619],[966,604],[943,595],[918,591],[906,579],[902,552]],[[875,783],[887,784],[921,802],[963,820],[987,820],[997,828],[993,853],[984,863],[915,865],[873,874]],[[892,1045],[922,1049],[966,1050],[995,1038],[1021,1032],[1050,1031],[1094,1021],[1101,1025],[1116,1086],[1116,1101],[1091,1107],[1040,1115],[1028,1123],[1026,1178],[1010,1202],[986,1219],[961,1226],[937,1206],[903,1155],[896,1135]]]))
hazards = [[896331570],[755359524],[896331560],[896331560,896331553],[],[],[755359525,755359524],[896331569],
           [896331569,896331570],[896331570],[896340153],[755359525,896331569],[755359525],[755359525],[755359525],
           [896384043,755359525],[896340154],[896331570]]
# Deliberate centerline bends only. Several raw routes run through successive
# tees, or end before the target. Use a single common aim on each green.
bends = {1:[[1126,938]],2:[[1346,333]],3:[[993,137]],7:[[1220,496]],8:[[746,817]],9:[[861,950]],
         10:[[519,1078]],12:[[677,717],[954,720]],14:[[490,396],[365,375],[312,400]],
         15:[[607,493]],16:[[559,610]],18:[[965,1280]]}
def water_ring(w):
    return np.array(shores[w])*.8 if w in shores else ring(w)

# Canopy evidence from the two in-register public summer color frames. Require
# dark green foliage adjacent to shadow. Omit pavement and all mown surfaces.
north,south = [np.asarray(Image.open(data/f)) for f in ('naip1.jpg','naip0.jpg')]
rgb = np.concatenate((north[:1250],south[1250:]),axis=0).astype(float)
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
ok = inside(positions,ring(835852664))
for w in group('tee')+group('green')+group('fairway')+group('bunker'):
    ok &= ~inside(positions,ring(w))
for t in traces.values(): ok &= ~inside(positions,np.array(t)*.8)
for w in group("water_hazard"): ok &= ~inside(positions,water_ring(w))
grove = []
for j in np.argsort(-score[y*4,x*4],kind='stable'):
    if not ok[j]: continue
    p = positions[j]
    radius = round(3+5*cover[y[j]*4,x[j]*4],1)
    grove.append([*p,radius])
    ok &= np.linalg.norm(positions-p,axis=1)*scale>radius*1.5
# Small, isolated crowns with visible cast shadows in both summer surveys.
for px,py in [(1187,800),(1183,813),(1173,829),(1163,853),(1152,887),
              (1117,944),(1064,970),(1056,949),(1056,930),(1066,901),
              (845,762),(824,763),(756,760),(724,753),(664,757),(624,788),
              (907,569),(887,526),(867,521),(852,555),(733,574),(704,574),
              (1266,269),(1249,293),(1151,477),(1141,457),(1132,429)]:
    p = np.array([px,py])*.8
    if min(np.linalg.norm(p-t[:2])*scale for t in grove)>5: grove.append([*p,3.6])
grove = np.array(grove)

dem = np.asarray(Image.open(data/'usgs.tif'),dtype=float)/.3048
def heights(p):
    u,v = (p*[dem.shape[1]/1280,dem.shape[0]/1200]-.5).T
    x = np.clip(u,0,dem.shape[1]-1.001)
    y = np.clip(v,0,dem.shape[0]-1.001)
    i,j = x.astype(int),y.astype(int)
    return ((1-x+i)*dem[j,i]+(x-i)*dem[j,i+1])*(1-y+j)+((1-x+i)*dem[j+1,i]+(x-i)*dem[j+1,i+1])*(y-j)

def mesh(poly,step):
    x,y = np.meshgrid(*[np.arange(a,b,step) for a,b in zip(poly.min(0),poly.max(0))])
    ps = np.c_[x.ravel(),y.ravel()]
    return ps[inside(ps,poly)]

def markers(line,green,decks,info,n):
    # Prefer an observed pad over any artificial distance adjustment. Retain
    # measured length separately. Never move a cup to the opposite green lobe.
    goals = mesh(green,.65)
    for d in ([2,0],[-2,0],[0,2],[0,-2]): goals=goals[inside(goals+d,green)]
    goals = goals[np.linalg.norm(goals-line[-1],axis=1)<13]
    # Black 10 is the second pad. Blue and White share the wider next one.
    available = decks[1:] if n==10 else decks
    candidates = np.vstack([mesh(p,.42) for p in available])
    loss = np.linalg.norm(goals-line[-1],axis=1)**2*.035
    shots = []
    for label,yd in info['yards'].items():
        if label=='black-blue': continue
        if len(line)>2:
            rest = np.linalg.norm(goals-line[-2],axis=1)+np.linalg.norm(np.diff(line[1:-1],axis=0),axis=1).sum()
            anchor = np.broadcast_to(line[1],goals.shape)
        else:
            rest = np.zeros(len(goals))
            anchor = goals
        length = np.linalg.norm(candidates[None,:,:]-anchor[:,None,:],axis=2)
        error = (length-(yd-rest)[:,None])**2+(.015*candidates[:,0])**2
        best = error.argmin(axis=1)
        loss += error[np.arange(len(goals)),best]
        shots.append((label,yd,candidates[best]))
    j = loss.argmin()
    tees = []
    for label,yd,pts in shots:
        at = pts[j].round(4)
        tees.append(dict(name=label.title(),yards=yd,at=at.tolist()))
    combo=info['yards']['black-blue']
    tees.append(dict(next(t for t in tees[:2] if t['yards']==combo),name='Black-Blue'))
    return goals[j].round(4),tees

def build(n):
    i = n-1
    info = card['holes'][i]
    raw = ways[lines[n]]
    green_id = min(group('green'),key=lambda w:np.linalg.norm(ring(w).mean(0)-raw[-1]))
    target = ring(green_id).mean(0) if n==12 else raw[-1]
    route = np.array([raw[0],*[np.array(p)*.8 for p in bends.get(n,[])],target])
    direction = route[-1]-route[0]
    u,v = direction/np.linalg.norm(direction)
    axes = np.array([[-v,u],[u,v]])
    def local(p): return ((p-route[0])@axes.T*scale).round(4)
    def point(w): return local(ring(w))
    line = local(route)
    deck_ids = pads[i]
    decks = [point(w) for w in deck_ids]
    green = point(green_id)
    fair_id = fair[i]
    grass = point(fair_id) if fair_id else local(np.array(traces[n])*.8)
    islands = [point(w) for w in extra.get(n,[])]
    sands = sand_ids[i]
    bunkers = [point(w) for w in sands]
    if n==7:
        # NAIP 2023 shows three turf islands in the western waste bunker.
        # Split at each island so its interior remains rough.
        bunkers[0] = local(np.array([
            [1140,572],[1139,554],[1147,541],[1143,530],[1148,519],[1163,506],[1178,492],
            [1188,491],[1188,500],[1174,516],[1168,516],[1162,519],[1160,526],[1164,532],
            [1170,532],[1174,527],[1173,518],[1180,512],[1190,516],[1191,522],[1184,526],
            [1174,537],[1159,542],[1157,538],[1152,536],[1147,540],[1148,546],[1153,551],
            [1158,549],[1160,544],[1170,541],[1168,548],[1172,553],[1170,561],[1165,566],
            [1159,581],[1153,589],[1144,589],[1140,584],[1146,580],[1151,582],[1155,578],
            [1155,572],[1151,570],[1147,572],[1146,578],[1140,581]])*.8)
    hazard = hazards[i]
    # Clip distant margins of neighboring lakes to the playable survey.
    def shoreline(w):
        poly = local(water_ring(w))
        for axis,sign,limit in [(0,1,111),(0,-1,111),(1,-1,55),(1,1,line[-1,1]+66)]:
            result = []
            for a,b in zip(np.roll(poly,1,axis=0),poly):
                da,db = sign*a[axis]-limit,sign*b[axis]-limit
                if (da>0)!=(db>0): result.append(a+(b-a)*da/(da-db))
                if db<=0: result.append(b)
            poly = np.array(result)
        return poly.round(4)
    water = [shoreline(w) for w in hazard]
    pin,tees = markers(line,green,decks,info,n)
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
    paths = [w for w in group('cartpath')+group('path') if nearby(local(ways[w])).any()]
    start = route[1]-route[0]
    bearing = math.degrees(math.atan2(start[0],-start[1]))%360
    scene = dict(deck=decks[0].tolist(),decks=[a.tolist() for a in decks],
        crowns=np.c_[trees[keep],grove[keep,2]].round(2).tolist(),route=line.tolist(),
        routePixels=(route/.8).round(3).tolist(),compass=round(bearing,2),
        toPixel=(np.vstack([axes/scale,route[0]])/.8).round(8).tolist(),
        roads=[],road=[],paths=[local(ways[w]).tolist() for w in paths],
        surroundings=context,reference='naip-2025',dogleg=bool(len(line)>2 and abs(line[1,0])>7),
        ways=dict(decks=deck_ids,fairway=fair_id,islands=extra.get(n,[]),green=green_id,sand=sands,water=hazard,paths=paths))
    ys = np.arange(lo,hi+1,5)
    relief = [p.tolist() for p in grass[::2] if np.linalg.norm(p-pin)>32 and not any(inside(p[None,:],a)[0] for a in bunkers+water+[green])] if water else []
    # Carries over water need relief on the near side even on a short par 3.
    if water: relief.extend(t['at'] for t in tees[:4])
    print(n,'routed minus card',[round(float(np.linalg.norm(np.diff(np.vstack([t['at'],line[1:-1],pin]),axis=0),axis=1).sum()-t['yards']),1) for t in tees[:4]],'trees',len(scene['crowns']))
    return dict(number=n,revision=5,par=info['par'],handicap=info['handicap']['men'],tees=tees,
        pins=[pin.tolist()],bounds=edge,fairway=grass.tolist(),fairwayIslands=[a.tolist() for a in islands],
        green=green.tolist(),sand=[a.tolist() for a in bunkers],water=[a.tolist() for a in water],relief=relief,
        trees=[],rough=[],landmarks=[],slope=[0,0],elevation=np.c_[ys,(sample(np.c_[ys*0,ys])-datum)/3].round(4).tolist(),
        terrain=dict(mounds=[],green=[0,round(float(pin[1])),round(float(pin[1])),0,20],survey=survey,datumFtUS=datum),
        putting='power',shotModel='contact/1',scene=scene)

course = dict(id='coyote-creek',name='Coyote Creek Golf Club',version=1,schema=1,
    theme='Illinois parkland',rules='ptown-golf/1',units='yd',meterMs=1200,wind=[4.24264,4.24264],
    sources=dict(geometry='OpenStreetMap contributors / ODbL 1.0',elevation='USGS 3DEP, IL MidNorth 2022 coverage',
                 imagery='USDA NAIP 4008919 SW and 4008927 NW, 2025-07-01',scorecard=card),
    holes=[build(n) for n in range(1,19)])
(root/'src/lib/hillCountry/coyote-v1.json').write_text(json.dumps(course,separators=(',',':'))+'\n',encoding='ascii',newline='\n')

geometry = dict(notice='Geometry (c) OpenStreetMap contributors, ODbL 1.0. Corrections from USDA NAIP 2025.',
    license='https://opendatacommons.org/licenses/odbl/1-0/',source='https://www.openstreetmap.org/way/835852664',
    units='Local yards, right and forward. toPixel maps to the documented 2025 NAIP frame.',
    holes=[{**{k:h[k] for k in ('number','fairway','fairwayIslands','sand','green','water','bounds')},
            **{k:h['scene'][k] for k in ('decks','route','paths','crowns','ways','toPixel')}} for h in course['holes']])
(root/'src/lib/hillCountry/coyote-geometry.json').write_text(json.dumps(geometry,separators=(',',':'))+'\n',encoding='ascii',newline='\n')
