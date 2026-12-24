"""Private hole 2 inventory. No PDF tree symbols, modern tees or game woods."""
import json
from pathlib import Path
import numpy as np
from survey import BOX, OUT, cloud, trees, ll, project

layout = json.loads(Path(__file__).with_name('route-98.json').read_text())
assert list(BOX) == layout['box']
resolution = (BOX[2]-BOX[0])/4096


def inventory(points, **extent):
    # Group overlapping peaks before cropping to the hole. Prefer a cluster
    # spanning several height bands to the highest branch of a broad crown.
    low = points[(points[:,3]!=2)&(points[:,2]>2)&(points[:,2]<32)]
    candidates = []
    low = low[low[:,0].argsort()]
    for crown in trees(points, **extent):
        p = crown['center']
        lo,hi = np.searchsorted(low[:,0],p[0]+np.array([-20,20]))
        nearby = low[lo:hi]
        xy = nearby[np.sum((nearby[:,:2]-p)**2,axis=1)<20**2]
        location = crown['stem']
        source = 'low' if crown['low'] else 'crown'
        if not crown['low']:
            best = 0
            for seed in xy[xy[:,2]<16,:2]:
                cluster = xy[np.sum((xy[:,:2]-seed)**2,axis=1)<4**2]
                bands = len(np.unique(cluster[:,2]//5))
                score = bands*4+min(len(cluster),10)-np.linalg.norm(seed-p)*.3
                if bands>=3 and np.ptp(cluster[:,2])>10 and score>best:
                    location = np.median(cluster[:,:2],axis=0)
                    source,best = 'cluster',score
        candidates.append((source,location,crown))
    kept = []
    for source,location,crown in sorted(candidates,key=lambda v:(
            ['low','cluster','crown'].index(v[0]),-v[2]['height'])):
        # A second unsupported peak inside a mature crown is poor evidence
        # for another trunk. Never relocate it to a fairway edge.
        margin = max(24,crown['radius']*1.65) if source=='crown' else 13
        if any(np.linalg.norm(location-other)<margin for other,_ in kept):
            continue
        record = dict(id=crown['id'],support=source,center=crown['center'],stem=location,
                      height=round(crown['height'],1),radius=round(crown['radius'],1))
        kept.append((location,record))
    return [t for _,t in kept]


def frame(items,version,tee):
    ends = np.array([tee,layout['holes'][1][-1]])
    a,b = project(ll([BOX[0],BOX[3]]+ends*[resolution,-resolution]))
    length = np.linalg.norm(b-a)
    forward = (b-a)/length
    axes = np.column_stack(([forward[1],-forward[0]],forward))
    local = []
    for item in items:
        stem = ((item['stem']-a)@axes).round(2).tolist()
        if abs(stem[0])<184 and -108<stem[1]<length+145:
            center = ((item['center']-a)@axes).round(2).tolist()
            local.append(dict(item,stem=stem,center=center))
    return dict(version=version,ends=ends.tolist(),feet=round(length,3),trees=local)


if __name__=='__main__':
    items = inventory(cloud())
    data = frame(items,layout['version'],layout['holes'][1][0])
    data['previous'] = frame(items,**layout['previous'])
    (OUT/'classic.json').write_text(json.dumps(data,separators=(',',':'),allow_nan=False))
    print(len(data['trees']),'modern tree estimates in the historical review area')
