"""Reproject the 3DEP elevation raster and the course survey into tee-relative yards."""
import base64
import hashlib
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image

work=Path(__file__).resolve().parents[3]/'test-results'/'bradley'
marks=json.loads((work/'marks.json').read_text())
with Image.open(work/'dem.tif') as source:
    assert source.mode=='F' and source.size==(1100,1100)
    assert np.allclose(source.tag_v2[33550][:2],[.00001,.00001],rtol=0,atol=1e-11)
    assert np.allclose(source.tag_v2[33922][3:5],[-89.628,40.714],rtol=0,atol=1e-9)
    dem=np.asarray(source).astype(float)
    assert dem.min()>140 and dem.max()<205
raw=json.loads((work/'park.json').read_text())['elements']
nodes={e['id']:e for e in raw}
# Local tangent plane at Bradley Park, WGS84 metres per degree.
metres=np.array([84513.4,111048.3])
origin=np.array([-89.628,40.714])
pixel=np.array([.011/1300,-.011/1715])
def osm(i):
    points=[nodes[j] for j in nodes[i]['nodes']]
    return np.array([(p['lon'],p['lat']) for p in points])

def sample(x,y):
    u,v=x.astype(int),y.astype(int)
    assert u.min()>=0 and v.min()>=0 and u.max()<1099 and v.max()<1099
    a,b=x-u,y-v
    return (1-b)*(dem[v,u]*(1-a)+dem[v,u+1]*a)+b*(dem[v+1,u]*(1-a)+dem[v+1,u+1]*a)

def hole(h):
    n=h['number']
    # Overview PDF points to orthophoto. Fit from road centre lines, not a
    # guess based on a directory's driving directions or the parking lot.
    u,v=h['overview']
    start=origin+pixel*[274.8+1.6064*(u+.0088*v),1499.4-1.6064*(v-.0088*u)]
    tee=np.array(h['tee'])
    axis=np.array(h['pin'])-tee
    length=h['feet']/3
    scale=length/np.linalg.norm(axis)
    a=math.atan2(*axis)
    def rot(angle):
        c,s=math.cos(angle),math.sin(angle)
        return np.array([[c,s],[-s,c]])
    azimuth=h['angle']+a-.0088
    basis=rot(azimuth)
    def local(pts):return (np.array(pts)-tee)@rot(a)*scale
    def survey(pts):return (pts-start)*metres@basis/.9144
    def rounded(points):return np.round(points,2).tolist()
    # Sample a 1 yd grid. A three-point low pass on each axis removes DEM
    # stair steps. Retain the real vertical offset from the front of the pad.
    y,x=np.mgrid[-35:math.ceil(length)+45,-68:69]
    lon,lat=(np.stack((x,y),axis=-1)@basis.T*.9144/metres+start).transpose(2,0,1)
    px=(lon-origin[0])*1e5-.5
    py=(origin[1]-lat)*1e5-.5
    z=sum(sample(px+i,py+j) for i in [-.55,0,.55] for j in [-.55,0,.55])/9
    z=(z-z[35,68])/.9144
    z*=np.clip(np.maximum(abs(x)-1.2,np.maximum(y-.45,-3.75-y)),0,1)
    assert abs(z).max()<32
    terrain=dict(x=-68,y=-35,width=z.shape[1],height=z.shape[0],
                 yards1024=base64.b64encode(np.rint(z*1024).astype('<i2').tobytes()).decode())
    def trace(path):return rounded(local(path))
    roads=[trace(path) for path in h['road']]
    if n==2:
        # Hole 2's road is drawn without a separate dashed OB polyline.
        bend=survey(np.vstack((osm(835443471)[2::-1],osm(70726497)[1:],osm(1081014227)[5:2:-1])))
        roads=[rounded(bend)]
    water=[trace(path) for path in h['water']] if n>=10 else []
    lines=[]
    for w in raw:
        if w['type']!='way':continue
        tag=w.get('tags',{}).get('highway')
        if tag not in ('service','footway','tertiary'):continue
        pts=survey(osm(w['id']))
        if any(abs(a)<55 and -22<b<length+34 for a,b in pts):
            lines.append([tag,rounded(pts)])
    trees=[]
    for tx,ty,size in h['trees']:
        p=local([tx,ty])
        if abs(p[0])>65 or not -30<=p[1]<=length+40:continue
        # Symbol positions come from the guide. Trunk width, species and
        # canopy height are illustrative. Keep one trunk per marked point.
        radius=.08+size*.005
        trees.append([*rounded(p),round(radius,3),round(4+.35*size,1),1])
    end=start+basis[:,1]*length*.9144/metres
    return dict(number=n,par=h['par'],feet=h['feet'],start=start.round(7).tolist(),
                end=end.round(7).tolist(),rise=round(3*z[35+round(length),68],1),
                roads=roads,water=water,lines=lines,trees=trees,survey=terrain)
holes=[hole(h) for h in marks]
payload=json.dumps(holes,separators=(',',':'))
digest=hashlib.sha256(payload.encode()).hexdigest()
(work/'holes.json').write_text(payload)
print(digest,len(payload),'bytes',sum(len(h['trees']) for h in holes),'trees')
print([h['rise'] for h in holes])
