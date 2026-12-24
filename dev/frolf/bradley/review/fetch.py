"""Local reference inputs, never public assets. Run from the repository root."""
from pathlib import Path
import hashlib
import subprocess
import struct
import json
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlencode

OUT = Path('test-results/bradley/new')
PROJECT = 'IL_MidNorth_D22/IL_MidNorth_2_D22/'
LPC = 'https://rockyweb.usgs.gov/vdelivery/Datasets/Staged/Elevation/LPC/Projects/' + PROJECT + 'LAZ/'
DEM = 'https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/OPR/Projects/' + PROJECT + 'TIFF/'
ORTHO = 'https://gis.peoriacounty.gov/arcgis/rest/services/RL/Orthos2024/MapServer/export'
PDF = 'https://s4.ledgestoneopen.com/img/2025-07/ec10bd04-Bradley-Park-Layout.pdf'
# Square in Web Mercator. The local comparison consumes the actual returned raster extent.
BOX = [-9977245, 4968860, -9976375, 4969730]


def get(url, *args):
    return subprocess.check_output(['curl.exe', '-fsSL', '--retry', '2', '--max-time', '200', *args, url])


def cache(name, url, sha=None, size=None):
    path = OUT / name
    if path.exists():
        raw = path.read_bytes()
    elif size:
        step = (size + 5) // 6

        def segment(i):
            end = min(i + step, size)
            block = OUT / f'{name}.{i}.part'
            if not block.exists() or block.stat().st_size != end - i:
                data = get(url, '--range', f'{i}-{end-1}')
                assert len(data) == end-i
                block.write_bytes(data)
            return block

        with ThreadPoolExecutor(max_workers=3) as pool:
            blocks = list(pool.map(segment, range(0, size, step)))
        raw = b''.join(b.read_bytes() for b in blocks)
    else:
        raw = get(url)
    digest = hashlib.sha256(raw).hexdigest()
    if sha and digest != sha:
        raise ValueError(f'{name} digest changed. Review source before rebuilding.')
    if not path.exists():
        path.write_bytes(raw)
        if size:
            for b in blocks:
                b.unlink()
    print(name, len(raw), digest, flush=True)
    return raw


def points():
    tile = '24461470'
    data = cache(tile+'.laz', LPC+'USGS_LPC_IL_MidNorth_D22_'+tile+'.laz',
                 '3eb1fc74da1ec298a3fe0398730df3a58e0695f4767633adf8fd231254071f9b', 28496520)
    assert data[:4] == b'LASF' and struct.unpack_from('<Q', data, 247)[0] == 2227709
    cache('24461472.laz', LPC+'USGS_LPC_IL_MidNorth_D22_24461472.laz',
          '1431b0e5cd7389d96c1f84aa09462b68d5ed4a0c3e2255c18eab84e4b3802cb9', 30502373)


def eastern_points():
    for tile,size,digest in [
        ('24481470',69999793,'3d6b9e523a8d5485a03d9e0e2a6f99b5c71e05bcd95847b8c75075663c01fa42'),
        ('24481472',64197727,'d19f9519a7e33281c25108d47b453564502d6eb59ecc94c5321931700b414e8e')]:
        cache(tile+'.laz',LPC+'USGS_LPC_IL_MidNorth_D22_'+tile+'.laz',digest,size)


def terrain():
    tiles = {
        '24461470': '5a82ba4204f47c3bf4cfcef3410f11be82b4d6f9749e0268948fb094e9a201f4',
        '24461472': '157944defc8a616c521e3582c8da945aa252380f55980ee5da626003fa8e6378',
        '24481470': 'f6653a33ab0d092a9070358fe18bc27f52418a374df88aef9618c5bc24cb3c0b',
        '24481472': '4f8602a2556c65a9674b92028a34769d629845065430b74c2f561fbd402b5ecb'
    }
    for tile, digest in tiles.items():
        cache(tile+'.tif', DEM+'USGS_OPR_IL_MidNorth_D22_'+tile+'.tif', digest)


def aerial():
    params = dict(bbox=','.join(map(str, BOX)), bboxSR=3857, imageSR=3857,
                  size='4096,4096', format='jpg', f='json')
    if not (OUT/'aerial.jpg').exists():
        info = json.loads(get(ORTHO+'?'+urlencode(params)))
        box = [info['extent'][k] for k in ['xmin','ymin','xmax','ymax']]
        assert max(abs(a-b) for a,b in zip(box,BOX)) < 1e-5 and info['width'] == info['height'] == 4096
        cache('aerial.jpg', info['href'])
    history = ORTHO.replace('Orthos2024','Orthos1997')
    cache('1997.jpg', history+'?'+urlencode(dict(params,size='1450,1450',f='image')))
    pdf = cache('layout.pdf', PDF, 'de02364f5051d583cc3f6a56f664b88435ba34a1c2fdc970564fdd176fff2149')
    layout = OUT.parent/'layout.pdf'
    if layout.exists() and layout.read_bytes() != pdf:
        raise ValueError('Unexpected course guide')
    if not layout.exists():
        layout.write_bytes(pdf)
    subprocess.run(['node', 'dev/frolf/bradley/measure.mjs'], check=True)
    subprocess.run(['pdftoppm', '-f', '2', '-l', '19', '-scale-to', '1152', '-jpeg',
                    str(layout), str(OUT/'guide')], check=True)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=3) as tasks:
        list(tasks.map(lambda f: f(), [points, eastern_points, terrain, aerial]))
