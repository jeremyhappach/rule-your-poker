"""Rebuild the private Bradley reference from the original USGS files.

Horizontal and vertical survey feet (EPSG 6457 and 6360) until export.
A common inventory for the pilot area, before projection to any hole's local yards.
"""
import base64
import json
import math
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from fetch import BOX, OUT

sys.path.insert(0, str(OUT/'python'))
import laspy
sys.path.insert(0, 'dev/hill-country/mount-hawley')
from build import project, FT_TO_YD

HOLES = json.loads(Path('dev/frolf/bradley/ledgestone-2025.json').read_text())
GUIDES = json.loads((OUT.parent/'marks.json').read_text())
ORIGIN = np.array([2446000, 1474000])
# 2024 concrete front edge and rear midpoint in the 1000 x 1000 county
# reference centered at (-89.62316,40.70697), resolution .158 Mercator metres.
PAD = np.array([[392, 690], [386, 715]])
MID = np.array([-9976804.534484087, 4969215.412982115])


def ll(mercator):
    x, y = np.asarray(mercator).T / 6378137
    return np.rad2deg(np.stack([x, np.arctan(np.sinh(y))], axis=-1))


def merc(lonlat):
    x, y = np.deg2rad(lonlat).T
    return 6378137*np.stack([x, np.arcsinh(np.tan(y))], axis=-1)


def pixel(lonlat):
    return (merc(lonlat) - [BOX[0], BOX[3]]) * [1, -1] * 4096/(BOX[2]-BOX[0])


def elevation():
    def read(tile):
        with Image.open(OUT/(tile+'.tif')) as im:
            keys = im.tag_v2[34735]
            assert 6457 in keys and 6360 in keys and im.tag_v2[33550][:2] == (2, 2)
            assert im.tag_v2[33922][3:5] == (int(tile[:4])*1000, int(tile[4:])*1000+2000)
            return np.asarray(im).astype(float)
    return np.block([[read('24461472'), read('24481472')], [read('24461470'), read('24481470')]])


DEM = elevation()


def ground(p):
    xy = (np.asarray(p)-ORIGIN)/[2, -2]-.5
    u, v = np.moveaxis(np.floor(xy).astype(int), -1, 0)
    assert min(u.min(), v.min()) >= 0 and max(u.max(), v.max()) < len(DEM)-1
    x, y = xy[..., 0]-u, xy[..., 1]-v
    return ((1-y)*(DEM[v,u]*(1-x)+DEM[v,u+1]*x) +
            y*(DEM[v+1,u]*(1-x)+DEM[v+1,u+1]*x))


def frame(h):
    ends = [h['start'],h['end']]
    start,end = project(ends)
    p,q = pixel(ends)
    return dict(number=h['number'], tee=p.tolist(), pin=q.tolist(),
                bearing=round(math.degrees(math.atan2(*(q-p)*[1,-1])) % 360, 2),
                length=round(np.linalg.norm(end-start)*FT_TO_YD*3,2),
                rise=round(ground(end)-ground(start),2),
                profile=[round(ground(pt)-ground(start),2) for pt in np.linspace(start,end,101)],
                marks=[GUIDES[h['number']-1][k] for k in ('tee','pin')])


def cloud():
    # A buffer around the review area covers both sides of the tile seam.
    rows = []
    for tile in ['24461470','24461472']:
        las = laspy.read(OUT/(tile+'.laz'))
        x,y = np.asarray(las.x),np.asarray(las.y)
        keep = ((abs(x-2447260)<400) & (abs(y-1471880)<440) &
                ~np.asarray(las.withheld,dtype=bool) & np.isin(las.classification,[1,2,3,4,5]))
        p = np.column_stack((x[keep], y[keep]))
        h = np.asarray(las.z)[keep] - ground(p)
        rows.append(np.column_stack((p, h, las.classification[keep], las.intensity[keep])))
    return np.vstack(rows)


def smooth(grid, radius):
    k = np.arange(-radius, radius+1)
    w = np.exp(-.5*(k/(radius*.48))**2)
    def convolve(v):
        return np.convolve(v, w/w.sum(), mode='same')
    return np.apply_along_axis(convolve,1,np.apply_along_axis(convolve,0,grid))


def trees(points, origin=None, shape=(440,400)):
    # 2 ft canopy-height cells. Never mix in ground, wires, high noise or buildings.
    if origin is None:
        origin = np.array([2446860,1471440])
    tops = np.zeros(shape)
    pts = points[(points[:,3] == 5)&(points[:,2] > 20)&(points[:,2] < 130)]
    x,y = ((pts[:,:2]-origin)/2).astype(int).T
    np.maximum.at(tops,(y,x),pts[:,2])
    supported = smooth((tops>0).astype(float),5)
    canopy = smooth(tops,5)/np.maximum(supported,.23)
    # Suppress isolated high points, leave neighboring crown peaks distinct.
    peak = (supported>.22)&(canopy>26)
    for j in range(-4,5):
        for i in range(-4,5):
            if 0 < i*i+j*j <= 16:
                peak &= canopy >= np.roll(canopy,(j,i),(0,1))
    candidates = np.argwhere(peak)
    lower = points[(points[:,2] > 2)&(points[:,2] < 18)&(points[:,3] != 2)]
    lower = lower[lower[:,0].argsort()]
    stems = []
    for j,i in sorted(candidates, key=lambda p:-canopy[tuple(p)]):
        center = origin + np.array([i,j])*2 + 1
        # Favor a vertical run of low returns near the crown. A canopy peak
        # alone is a weaker estimate, never evidence of a measured trunk.
        lo,hi = np.searchsorted(lower[:,0],center[0]+np.array([-12,12]))
        nearby = lower[lo:hi]
        low = nearby[np.sum((nearby[:,:2]-center)**2,axis=1)<12**2]
        best,stem = 0,center
        for seed in low[low[:,2]<8,:2]:
            cluster = low[np.sum((low[:,:2]-seed)**2,axis=1)<3**2]
            band = np.unique((cluster[:,2]//4).astype(int))
            score = len(band)*3 + min(6,len(cluster)) - np.linalg.norm(seed-center)*.25
            if len(band)>=3 and np.ptp(cluster[:,2])>=7 and score>best:
                best,stem = score,np.median(cluster[:,:2],axis=0)
        if any(np.linalg.norm(p-stem)<9 for p,_,_ in stems):
            continue
        stems.append((stem,center,bool(best)))
    centers = np.array([p for _,p,_ in stems])
    pixels = np.argwhere(tops>0)
    xy = origin+pixels[:,::-1]*2+1
    nearest = np.concatenate([np.argmin(((block[:,None,:]-centers)**2).sum(axis=2), axis=1)
                              for block in np.array_split(xy,max(64,len(xy)//512))])
    inventory = []
    for index,(stem,center,low) in enumerate(stems):
        here = (nearest==index)&(np.sum((xy-center)**2,axis=1)<26**2)
        cells = pixels[here]
        if len(cells)<18:
            continue
        high = np.percentile(tops[cells[:,0],cells[:,1]],97)
        radius = np.percentile(np.linalg.norm(xy[here]-center,axis=1),82)
        inventory.append(dict(id=f'IL-{round(stem[0]*10)}-{round(stem[1]*10)}',
                              stem=stem,center=center,height=high,radius=radius,low=low))
    return inventory


def relief():
    # Sample across the entire orthophoto, including both sides of the road.
    # Four reference pixels are approximately 2.1 ft at Bradley. Use tenths
    # of a survey foot for storage and leave the native elevation datum intact.
    step = 4
    side = 4096//step+1
    axis = np.linspace(0,BOX[2]-BOX[0],side)
    z = np.empty((side,side),dtype='<i2')
    for j in range(0,side,32):
        grid = np.stack(np.meshgrid(BOX[0]+axis,BOX[3]-axis[j:j+32]),axis=-1)
        rows = ground(project(ll(grid.reshape(-1,2)))).reshape(-1,side)
        assert np.all((rows>400)&(rows<750))
        z[j:j+len(rows)] = np.rint(10*rows)
    return dict(step=step,side=side,feet10=base64.b64encode(z.tobytes()).decode())


def comparison():
    refs = [frame(h) for h in HOLES]
    pad = ll(MID + (PAD-500)*[.158,-.158])
    front = project(pad[0])
    original = HOLES[1]
    current = project(original['start'])
    test = frame(dict(original,start=pad[0].tolist()))
    direction = pixel(pad[0])-pixel(pad[1])
    test.update(pad=pixel(pad).tolist(),
                padBearing=round(math.degrees(math.atan2(*(direction*[1,-1])))%360,1),
                shift=round(np.linalg.norm(current-front)*FT_TO_YD*3,1))
    points = cloud()
    inventory = trees(points)

    # Only compare LiDAR inside the buffered pilot area. Do not relabel
    # a 2022 high point as a tree from the late 1990s.
    anchor = np.array(original['start'])
    mapping = np.linalg.solve(project(anchor+np.eye(2)*.0001)-current,
                              pixel(anchor+np.eye(2)*.0001)-pixel(anchor))

    def pixels(p):
        return ((p-current)@mapping+pixel(anchor)).round(2).tolist()

    def near(p):
        return np.linalg.norm(p-(current+project(original['end']))/2,axis=-1)<235

    crowns = [dict(id=v['id'],p=pixels(v['stem']),center=pixels(v['center']),
                   high=round(v['height'],1),radius=round(v['radius'],1),low=v['low'])
              for v in inventory if near(v['center'])]
    assert len(set(t['id'] for t in crowns)) == len(crowns)
    sub = points[near(points[:,:2]) & (points[:,2]>2) & (points[:,2]<16) & (points[:,3]!=2)]
    return dict(box=BOX, holes=refs, pilot=test, crowns=crowns, relief=relief(),
                lower=pixels(sub[:,:2]), center=pixels((current+project(original['end']))/2),
                radius=235)


if __name__ == '__main__':
    data = comparison()
    (OUT/'survey.json').write_text(json.dumps(data, separators=(',',':'), allow_nan=False))
    print(len(data['holes']), 'guide registrations,',len(data['crowns']), 'canopy estimates,',
          len(data['lower']), 'low returns. Pad axis', data['pilot']['padBearing'],
          'degrees. Provisional span', data['pilot']['length'], 'ft.')
