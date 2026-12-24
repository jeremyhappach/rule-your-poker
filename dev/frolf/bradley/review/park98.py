"""Package only measured surfaces, inferred stems, open map lines and player estimates.
Run from repository root after the local survey. No aerial or diagram pixels.
"""
import sys
import json
import base64
from pathlib import Path
import numpy as np
from classic import inventory, layout, resolution
from survey import BOX, OUT, laspy, ground, project, ll

REV = 'park/1998-1'
DEST = Path('src/lib/hillCountry/bradley-1998.json')
ORIGIN = np.array([2446410,1470880])
SHAPE = (930,980)

def world(p):
    return project(ll([BOX[0],BOX[3]]+np.asarray(p)*[resolution,-resolution]))

def inputs():
    rows = []
    for tile in ('24461470','24461472','24481470','24481472'):
        las = laspy.read(OUT/(tile+'.laz'))
        x,y = np.asarray(las.x),np.asarray(las.y)
        keep = ((x>=ORIGIN[0]) & (x<ORIGIN[0]+SHAPE[1]*2) &
                (y>=ORIGIN[1]) & (y<ORIGIN[1]+SHAPE[0]*2) &
                ~np.asarray(las.withheld,dtype=bool) & np.isin(las.classification,[1,3,4,5]))
        p = np.column_stack((x[keep],y[keep]))
        rows.append(np.column_stack((p,np.asarray(las.z)[keep]-ground(p),las.classification[keep])))
        del las
    return np.vstack(rows)

def ways(path):
    elements = json.loads(path.read_text(encoding='utf8'))['elements']
    nodes = {v['id']:[v['lon'],v['lat']] for v in elements if v['type']=='node'}
    for v in elements:
        if v['type']!='way': continue
        tags = v.get('tags',{})
        kind = tags.get('highway') or tags.get('waterway')
        if kind not in ('footway','service','tertiary','stream'): continue
        pts = project(np.array([nodes[n] for n in v['nodes']]))
        for a,b in zip(pts,pts[1:]):
            if np.linalg.norm(b-a)>.1:
                yield kind,a,b

def stems(roads):
    # One set of candidates across tile seams, before clipping any holes.
    items = inventory(inputs(),origin=ORIGIN,shape=SHAPE)
    line = np.array([[a,b] for kind,a,b in roads if kind in ('service','tertiary')])
    a = line[:,0]
    d = line[:,1]-a
    pads = world([p for route in layout['holes'] for p in (route[0],route[-1])])
    for item in items:
        p = item['stem']
        t = np.clip(((p-a)*d).sum(axis=1)/(d*d).sum(axis=1),0,1)
        if np.linalg.norm(a+d*t[:,None]-p,axis=1).min()<9: continue
        # A trunk centered on an estimated pad or pin is a conflicting
        # observation. Suppress once for the entire park, never move it.
        if np.linalg.norm(pads-p,axis=1).min()<3: continue
        yield item

def extent(ends,feet):
    # Same 2.1 ft samples and tenths of a foot as the approved pilot,
    # extended past the imagery edges to cover the chase camera.
    a,b = ends
    u=(b-a)*3/feet
    v=np.array([-u[1],u[0]])
    corners=np.array([a+u*y+v*x for x in (-80,80) for y in (-52,feet/3+68)])
    lo=np.floor(corners.min(axis=0)/4).astype(int)-1
    hi=np.ceil(corners.max(axis=0)/4).astype(int)+1
    return lo,hi

def relief(holes):
    bounds=np.array([extent(np.array(h['ends']),h['feet']) for h in holes])
    lo,hi=bounds[:,0].min(axis=0),bounds[:,1].max(axis=0)
    x,y=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1))
    z=ground(world(np.column_stack((x.ravel(),y.ravel()))*4))
    return dict(x=int(lo[0]),y=int(lo[1]),width=x.shape[1],height=x.shape[0],
                feet10=base64.b64encode(np.rint(10*z).astype('<i2').tobytes()).decode())

def hole(number,route,items,roads):
    ends=np.array([route[0],route[-1]])
    a,b=world(ends)
    length=np.linalg.norm(b-a)
    feet=round(length,3)
    f=(b-a)/length
    axes=np.column_stack(([f[1],-f[0]],f))
    def local(p): return (p-a)@axes
    forest=[]
    for t in items:
        x,y=local(t['stem'])
        if abs(x)>184 or not -108<y<length+145: continue
        forest.append(dict(t,stem=np.round([x,y],2).tolist(),center=local(t['center']).round(2).tolist()))
    lines=[]
    for kind,p,q in roads:
        pair=local(np.array([p,q]))
        if (pair.max(axis=0)<[-230,-150]).any() or (pair.min(axis=0)>[230,length+195]).any(): continue
        lines.append([kind,(pair/3).round(3).tolist()])
    return dict(revision=REV,number=number,par=3,feet=feet,ends=ends.tolist(),
                route=route,lines=lines,trees=forest)

if __name__=='__main__':
    roads=list(ways(Path(sys.argv[1]) if len(sys.argv)>1 else OUT.parent/'park.json'))
    items=list(stems(roads))
    assert len(items)==len({t['id'] for t in items})
    holes=[hole(i,r,items,roads) for i,r in enumerate(layout['holes'],1)]
    print('Stems',len(items),'per view',[len(h['trees']) for h in holes])
    print('Lengths',[h['feet'] for h in holes])
    payload=dict(attribution='USGS 3DEP 2022. Roads, paths and streams © OpenStreetMap contributors, ODbL 1.0 https://www.openstreetmap.org/copyright',
                 holes=holes,relief=relief(holes),
                 previous=dict(tee=layout['previous']['tee'],pin=holes[1]['ends'][1],
                               length=round(np.linalg.norm(world([layout['previous']['tee'],holes[1]['ends'][1]])[1]-world([layout['previous']['tee']])[0]),3)))
    DEST.write_text(json.dumps(payload,separators=(',',':'),allow_nan=False))
