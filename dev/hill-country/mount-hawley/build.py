"""Build a private Hole 1 Practice card from the two supplied ZIPs. No imagery is baked into the turf."""
import argparse
import base64
import hashlib
import io
import json
from pathlib import Path
import re
from zipfile import ZipFile

import numpy as np
from PIL import Image

FT_TO_YD = 1200 / 3937 / .9144
COURSE = '6eb8d0d827f5402c4c60939d2982bcf4f8ed01548c0da459011c60b0d3b161ad'
AERIAL = '8cff1eb5908413ae095ab4bf179534f5d3704e8884230866993b8f417d83cd3d'

# NAIP image coordinates of foliage (the dark shapes northeast of the
# foliage are shadows). The third value is estimated crown radius in yards.
CROWNS = [
    # Short left, then the intermittent groups along the south edge.
    [1048,570,6], [1011,578,4], [913,556,9], [896,565,7], [879,558,6],
    [840,548,6], [825,558,7], [762,583,5], [739,599,7],
    [700,554,9], [678,545,7], [655,542,8], [630,527,8], [614,552,5],
    [550,553,6], [527,537,8], [501,525,9], [476,527,6], [450,508,5],
    [393,493,5], [340,479,5],
    # North edge. Keep the breaks between groves and open space behind the flag.
    [868,419,8], [844,439,4], [710,393,6], [693,404,4],
    [643,411,6], [628,418,5], [637,364,7], [546,385,3],
    [527,348,7], [499,363,6], [458,352,9], [422,352,6],
    [378,338,8], [364,326,6], [318,313,8], [287,302,7], [263,283,5],
    # Visible beyond the road and around the far bend of the path.
    [416,626,8], [242,556,9], [209,562,8], [154,563,7],
    [148,432,5], [133,414,4], [168,448,4], [81,270,9], [40,315,7],
    [18,307,5], [37,236,9], [62,212,7], [21,196,8], [39,168,7],
    [141,158,7], [172,169,9], [202,191,5],
]

# Center of the broad pale drive, separate from the narrower mapped cart paths.
ROAD = [[1180,799],[1088,796],[984,790],[904,785],[856,775],[800,751],
        [721,710],[641,672],[549,626],[465,584],
        [403,554],[351,525],[313,498],[276,470],[226,432],[169,387],
        [120,349],[80,317],[49,296],[21,282],[0,273]]


def project(ll):
    """Longitude/latitude -> Illinois West ftUS, GRS80 TM, no epoch shift."""
    lon, lat = np.deg2rad(np.array(ll).T)
    a = 6378137.
    f = 1 / 298.257222101
    e = f * (2 - f)
    ep = e / (1 - e)
    k = .999941177

    def arc(phi):
        return a * ((1-e/4-3*e**2/64-5*e**3/256)*phi
                    - (3*e/8+3*e**2/32+45*e**3/1024)*np.sin(2*phi)
                    + (15*e**2/256+45*e**3/1024)*np.sin(4*phi)
                    - (35*e**3/3072)*np.sin(6*phi))

    n = a / np.sqrt(1 - e*np.sin(lat)**2)
    t = np.tan(lat)**2
    c = ep*np.cos(lat)**2
    v = (lon - np.deg2rad(-90-1/6))*np.cos(lat)
    x = 699999.99998984 + k*n*(v + (1-t+c)*v**3/6 + (5-18*t+t*t+72*c-58*ep)*v**5/120)
    y = k*(arc(lat)-arc(np.deg2rad(36+2/3)) + n*np.tan(lat) *
           (v*v/2 + (5-t+9*c+4*c*c)*v**4/24 + (61-58*t+t*t+600*c-330*ep)*v**6/720))
    return np.array([x, y]).T * 3937 / 1200


def extract(path, digest):
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f'Unreviewed source archive {path}')
    return ZipFile(path)


def build(course, photo):
    def indexed(collection):
        return {f['properties']['osm_id']: f['geometry'] for f in collection['features']}

    features = indexed(json.loads(course.read('data/osm-golf-features.geojson')))
    context = indexed(json.loads(photo.read('context-features.geojson')))
    line = indexed(json.loads(photo.read('hole-1-route.geojson')))['way/879447158']
    assert line == features['way/879447158']
    route = project(line['coordinates'])
    origin = route[0]
    forward = (route[-1]-origin) / np.linalg.norm(route[-1]-origin)
    axes = np.array([[forward[1], -forward[0]], forward])

    def local(p):
        return (p-origin) @ axes.T * FT_TO_YD

    def polygon(key):
        way = 'way/' + str(key)
        assert features[way] == context[way]
        ring, = features[way]['coordinates']
        assert ring[0] == ring[-1]
        return local(project(ring[:-1])).round(4).tolist()

    def path(key):
        way = 'way/' + str(key)
        assert features[way] == context[way] and features[way]['type'] == 'LineString'
        return local(project(features[way]['coordinates'])).round(3).tolist()

    raster = Image.open(io.BytesIO(course.read('data/elevation.tif')))
    assert raster.tag_v2[33550][:2] == (2, 2)
    assert 6457 in raster.tag_v2[34735] and 6360 in raster.tag_v2[34735]
    heights = np.asarray(raster)
    assert np.isfinite(heights).all() and heights.min() > -999999
    corner = raster.tag_v2[33922][3:5]

    def sample(p):
        xy = origin + p @ axes / FT_TO_YD
        x, y = ((xy-corner) / [2, -2] - .5).T
        u, v = np.floor(x).astype(int), np.floor(y).astype(int)
        assert u.min() >= 0 and v.min() >= 0 and u.max()+1 < raster.width and v.max()+1 < raster.height
        dx, dy = x-u, y-v
        return ((1-dy)*((1-dx)*heights[v,u]+dx*heights[v,u+1])
                + dy*((1-dx)*heights[v+1,u]+dx*heights[v+1,u+1]))

    # One-yard grid plus a three-yard skirt for interpolation. Filter cell noise
    # before computing slopes, keeping actual terrain amplitudes in yards.
    xx, yy = np.arange(-58, 59), np.arange(-22, 359)
    coords = np.stack(np.meshgrid(xx, yy), axis=-1).reshape(-1, 2)
    z = np.mean([sample(coords+[i,j]) for i in (-.75, 0, .75) for j in (-.75, 0, .75)], axis=0)
    values = np.rint((z - 780) * FT_TO_YD * 1024)
    assert abs(values).max() < 32768
    grid = dict(x=int(xx[0]), y=int(yy[0]), width=len(xx), height=len(yy),
                yards1024=base64.b64encode(values.astype('<i2').tobytes()).decode())

    # Coarser visual surroundings. Keep the playable grid and its interpolation
    # exactly as before, including the original three-yard margin.
    bx, by = np.arange(-125, 126, 5), np.arange(-100, 466, 5)
    frame = np.stack(np.meshgrid(bx, by), axis=-1).reshape(-1, 2)
    backdrop = np.rint((sample(frame) - 780) * FT_TO_YD * 256)
    assert abs(backdrop).max() < 32768
    surroundings = dict(x=int(bx[0]), y=int(by[0]), step=5, width=len(bx), height=len(by),
                        yards256=base64.b64encode(backdrop.astype('<i2').tobytes()).decode())

    # Transform the actual adjusted Web Mercator extent, not the request bbox.
    aerial = Image.open(io.BytesIO(photo.read('naip-aerial.tif')))
    assert 3857 in aerial.tag_v2[34735]
    embedded = re.search(rb'data:image/png;base64,([A-Za-z0-9+/=]+)', photo.read('hole-1-aerial-reference.html'))
    original = base64.b64decode(embedded.group(1), validate=True)
    assert np.array_equal(np.asarray(aerial), np.asarray(Image.open(io.BytesIO(original))))
    Path(__file__).with_name('NAIP-2019.png').write_bytes(original)
    top = aerial.tag_v2[33922][3:5]
    spacing = np.array(aerial.tag_v2[33550][:2])*[1, -1]
    def from_pixels(points):
        lon, my = ((top + np.asarray(points)*spacing) / 6378137).T
        return local(project(np.rad2deg(np.array([lon, np.arctan(np.sinh(my))]).T)))

    groups = np.array(CROWNS)
    at = from_pixels(groups[:,:2])
    # Fit both image axes independently. Web Mercator and Illinois West have
    # slightly different scale along the two axes at this latitude.
    anchors = np.array([[0,0],[aerial.width,0],[0,aerial.height],[aerial.width,aerial.height]])
    transform = np.linalg.lstsq(np.c_[from_pixels(anchors),np.ones(4)], anchors, rcond=None)[0]
    for points in (groups[:,:2], ROAD):
        assert np.max(np.abs(np.c_[from_pixels(points), np.ones(len(points))] @ transform-points)) < .05
    ll = np.deg2rad(line['coordinates']).T
    pixels = (6378137*np.stack([ll[0], np.arcsinh(np.tan(ll[1]))], axis=1)-top)/spacing
    # Compass angle of the first segment, corrected for scale on the ellipsoid.
    lon, lat = ll
    east = (lon[1]-lon[0])*np.cos(lat[0])
    north = (lat[1]-lat[0])*(1-.00669438)/(1-.00669438*np.sin(lat[0])**2)
    compass = round(float(np.rad2deg(np.arctan2(east, north)) % 360), 2)
    card = json.loads(course.read('data/scorecard.json'))['holes'][0]
    pin = [6, 326]
    tees = [dict(name=c.title(), yards=d, at=[-.5, round(float(pin[1]-np.sqrt(d*d-6.5**2)),5)])
            for c,d in card['yards'].items()]
    scene = dict(route=local(route).round(4).tolist(), deck=polygon(879451336),
                 routePixels=pixels.round(3).tolist(), compass=compass, toPixel=transform.round(8).tolist(),
                 crowns=np.c_[at,groups[:,2]].round(2).tolist(), surroundings=surroundings,
                 road=from_pixels(ROAD).round(3).tolist(),
                 paths=[path(879512129), path(879504548)])
    profile = np.c_[yy, values.reshape(len(yy), -1)[:,58]/1024].round(4).tolist()
    hole = dict(number=1, revision=5, par=card['par'], handicap=card['handicap']['men'],
                tees=tees, pins=[pin], bounds=[[-55,-19],[-55,355],[55,355],[55,-19]],
                fairway=polygon(879451337), green=polygon(879451339), sand=[polygon(879451338)],
                rough=[], water=[], relief=[], landmarks=[], trees=[], slope=[0,0],
                elevation=profile, terrain=dict(mounds=[], green=[0,320,320,0,20], survey=grid),
                putting='power', shotModel='contact/1', scene=scene)
    return dict(id='mount-hawley', name='Mount Hawley', version=3, schema=1, theme='Illinois parkland',
                rules='ptown-golf/1', units='yd', meterMs=1200, wind=[4.24264,4.24264], holes=[hole],
                sources=dict(geometry='© OpenStreetMap contributors, ODbL 1.0 https://www.openstreetmap.org/copyright',
                             elevation='USGS / Merrick-Surdex Joint Venture, Mid-North IL 2022, NAVD88 US survey feet',
                             imagery='USGS / USDA NAIP 2019, The National Map. Reference only.',
                             card=card, archives=[COURSE,AERIAL]))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('course', type=Path)
    parser.add_argument('aerial', type=Path)
    args = parser.parse_args()
    with extract(args.course, COURSE) as course, extract(args.aerial, AERIAL) as photo:
        payload = json.dumps(build(course, photo), separators=(',', ':'))
        assert len(payload) <= 160000
        Path(__file__).with_name('hole-1.json').write_text(payload+'\n', encoding='ascii', newline='\n')
