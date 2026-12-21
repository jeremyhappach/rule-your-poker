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

# Crown groups at image pixels, with estimated footprint radii in yards.
# Right-side scenery only. The northeast canopy polygon is off the line of play.
CROWNS = [[950,445,5],[842,435,5],[885,398,9],[857,410,6],[724,379,7],[652,399,9],[649,349,7],[559,374,3],[538,331,7],[466,336,10],[397,321,11],[367,330,7],[332,303,8],[290,286,7],[255,348,6]]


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

    # Transform the actual adjusted Web Mercator extent, not the request bbox.
    aerial = Image.open(io.BytesIO(photo.read('naip-aerial.tif')))
    assert 3857 in aerial.tag_v2[34735]
    embedded = re.search(rb'data:image/png;base64,([A-Za-z0-9+/=]+)', photo.read('hole-1-aerial-reference.html'))
    original = base64.b64decode(embedded.group(1), validate=True)
    assert np.array_equal(np.asarray(aerial), np.asarray(Image.open(io.BytesIO(original))))
    Path(__file__).with_name('NAIP-2019.png').write_bytes(original)
    top = aerial.tag_v2[33922][3:5]
    spacing = np.array(aerial.tag_v2[33550][:2])*[1, -1]
    groups = np.array(CROWNS)
    lon, my = ((top + groups[:,:2]*spacing) / 6378137).T
    at = local(project(np.rad2deg(np.array([lon, np.arctan(np.sinh(my))]).T)))
    assert (at[:,0] > groups[:,2]).all()
    ll = np.deg2rad(line['coordinates']).T
    pixels = (6378137*np.stack([ll[0], np.arcsinh(np.tan(ll[1]))], axis=1)-top)/spacing
    card = json.loads(course.read('data/scorecard.json'))['holes'][0]
    pin = [6, 326]
    tees = [dict(name=c.title(), yards=d, at=[-.5, round(float(pin[1]-np.sqrt(d*d-6.5**2)),5)])
            for c,d in card['yards'].items()]
    scene = dict(route=local(route).round(4).tolist(), deck=polygon(879451336),
                 routePixels=pixels.round(3).tolist(), crowns=np.c_[at,groups[:,2]].round(2).tolist())
    profile = np.c_[yy, values.reshape(len(yy), -1)[:,58]/1024].round(4).tolist()
    hole = dict(number=1, revision=4, par=card['par'], handicap=card['handicap']['men'],
                tees=tees, pins=[pin], bounds=[[-55,-19],[-55,355],[55,355],[55,-19]],
                fairway=polygon(879451337), green=polygon(879451339), sand=[polygon(879451338)],
                rough=[], water=[], relief=[], landmarks=[], trees=[], slope=[0,0],
                elevation=profile, terrain=dict(mounds=[], green=[0,320,320,0,20], survey=grid),
                putting='power', shotModel='contact/1', scene=scene)
    return dict(id='mount-hawley', name='Mount Hawley', version=2, schema=1, theme='Illinois parkland',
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
