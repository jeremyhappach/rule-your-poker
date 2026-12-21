"""Compile v4 from the original ZIP and the locked NAIP export. With --full,
retain the frozen front nine and append holes 10–18 to a separate v5 file.
Pixel annotations use the 975 x 1120 half-size inspection frame, north up.
"""
from pathlib import Path
import sys, json, io, hashlib, base64
from PIL import Image
import numpy as np
from build import project, extract, COURSE, FT_TO_YD

HERE = Path(__file__).parent
OUT = HERE.parents[2] / 'src/lib/hillCountry/mount-hawley-v4.json'
# Explicit assignments. Never add a hazard solely by proximity.
# tee decks, fairway, green, bunkers, water, paths
HOLES = {
 2: ([65631,65632],65634,65633,[47149,65635,72398],[47148,47153],[4548,4549,12119]),
 3: ([65636,65637],4502,72376,[65638,65639,65640,65641],[77231],[4549,4520]),
 4: ([4503,4504,4505],4506,4507,[],[77231],[4520,4508,32872,4549]),
 5: ([4509,4510],4511,4512,[65642,65643,65644],[],[4508,32872,4514]),
 6: ([4515,4518,4519],4522,4531,[65645,65646,65647],[47148],[4514,4523,4532]),
 7: ([4533,4534,4537],4530,4529,[65648],[],[4523,4524,4525,32873]),
 8: ([4526,4527,4528],4546,4547,[65649,65650,65651,65652],[],[4525,32873,4544,4524]),
 9: ([4542,4541,4543,4540],4538,4539,[65654],[47155],[4545,12129]),
}

# Centers on lit foliage. Each radius is an estimate in yards. Tree symbols
# are visual only. The same world point projects on both sides of a shared gap.
GROVES = [
[(148,148,7),(153,126,7),(170,134,5),(189,128,6),(214,130,5),(243,130,5),(280,129,5),(311,132,7),(343,133,7),(367,135,5),(401,136,6),(430,134,7)],
[(155,187,6),(166,212,7),(176,232,4),(167,267,9),(172,289,5),(174,308,6),(181,329,8),(158,392,5),(153,413,5),(146,455,5),(147,475,6),(146,502,6),(149,524,5),(147,549,5),(144,581,6),(147,596,6),(147,617,6),(146,650,7),(150,682,7),(146,719,5)],
[(220,199,7),(230,186,5),(221,252,9),(226,260,6),(231,292,5),(229,325,7),(226,360,8),(232,365,8),(234,397,6),(240,403,5),(237,421,4),(232,466,5)],
[(273,170,5),(283,188,8),(288,211,4),(277,241,4),(278,258,6),(279,286,6),(277,305,8),(279,323,6),(282,354,6),(285,385,5),(284,403,7),(279,419,5)],
[(316,132,5),(317,193,5),(367,197,6),(357,232,7),(348,253,5),(341,292,5),(326,303,5),(330,319,7),(324,346,5),(319,369,6),(326,380,5),(375,395,5),(372,428,7)],
[(191,395,5),(199,418,5),(200,458,6),(208,481,6),(211,497,6),(214,512,5),(211,531,5),(215,557,6),(229,575,5),(253,588,8),(260,594,10),(253,608,7),(280,628,6),(311,644,8),(263,708,8),(233,691,5),(213,661,6),(202,629,5),(190,616,4),(174,571,5),(187,592,6)],
[(288,411,5),(303,474,5),(330,491,6),(334,525,6),(339,551,9),(349,557,8),(334,588,4),(351,609,6),(386,640,7),(393,661,8),(406,682,5),(421,693,5),(446,694,6),(455,721,8),(468,749,7),(440,772,6),(425,781,8),(419,787,7),(400,803,5),(360,783,7),(364,788,4),(327,766,6),(313,740,9),(323,742,8),(327,730,7),(293,726,9),(281,731,8),(342,693,5),(335,681,3)],
[(151,745,5),(169,736,6),(193,725,7),(207,737,7),(224,732,6),(248,745,6),(272,758,7),(309,780,6),(322,786,8),(331,792,7),(351,807,6),(378,818,6),(394,824,5),(415,834,5),(430,838,6),(460,857,6),(471,859,6),(427,883,7),(410,887,7),(400,873,6),(370,872,5),(357,875,6),(312,884,6),(293,875,7),(260,857,7),(235,863,6),(220,869,6),(189,859,6),(146,855,6),(148,889,6)],
[(165,910,9),(182,920,8),(194,927,9),(212,920,7),(232,900,8),(251,910,8),(267,917,9),(279,924,6),(291,927,8),(304,936,8),(317,943,7),(308,968,7),(339,980,8),(374,989,6),(393,976,8),(404,981,8),(433,990,9),(446,994,7),(464,997,7),(488,1001,9),(514,1011,8),(536,1021,6),(573,1029,6),(602,1019,6),(650,996,8),(681,1019,7),(702,1029,6),(715,1008,5),(732,1034,5),(772,1027,5),(796,1017,5),(802,1019,6),(837,1017,5)],
[(483,922,7),(501,923,7),(512,916,8),(557,887,5),(578,894,5),(587,902,7),(600,901,6),(610,913,5),(626,909,4),(645,915,7),(657,920,5),(678,924,8),(687,928,7),(705,943,5),(726,930,7),(749,931,6),(768,932,8),(785,942,5),(801,943,5),(821,935,4),(843,936,5),(860,937,6),(891,923,7),(907,925,7),(926,920,6),(950,918,7)]
]
ROADS = [
 [(129,0),(129,279),(128,542),(128,733),(129,940),(130,1120)],
 [(142,123),(255,127),(406,128),(517,132),(564,136)],
 [(145,744),(182,746),(242,758),(300,776),(352,797),(420,823),(455,853),(508,891),(563,923),(637,958),(710,994),(757,1001),(852,1007),(945,1011)],
 [(146,968),(271,1001),(358,1014),(469,1025),(645,1030),(820,1042),(974,1043)]
]
BACK = {
 10: ([12090,12097],12098,12100,[65655,65656,65657,65658,65659,65660],[],[12089,12091,12093]),
 11: ([12101,12102],12104,12105,[],[47154],[12091,12093,12094]),
 12: ([12106,12107],12109,72384,[65661,65662],[47154],[12093,12094,12110]),
 13: ([72383],72382,72381,[65663],[],[12110]),
 14: ([72380,12111,12112],12114,12115,[65664],[],[12110,12113]),
 15: ([47150,12117,12118],12120,72379,[65665,65666,65667,65668,65669],[],[12113,4521,12110]),
 16: ([72374,72375,72378],72373,77230,[65670],[77231],[4521,12119,12121,12122]),
 17: ([72397,72395,72396],72387,72386,[72385],[47153],[12119,12121,12122]),
 18: ([12123,12124],12136,12134,[72388,72389,72390,72391,72392],[],[12119,4548,12135,12131,12132,12089]),
}
# The eastern half of the same locked NAIP frame, in the same pixel grid.
EAST = [
 [(407,145,6),(400,165,8),(401,194,7),(403,215,7),(395,266,8),(395,291,7),(392,312,8),(389,354,8),(386,378,7),(386,402,6),(382,427,5),(379,464,6),(385,487,6),(396,503,6)],
 [(447,194,6),(449,208,6),(450,222,8),(446,248,6),(449,265,5),(447,286,6),(450,310,6),(447,328,5),(444,349,6),(444,375,7),(445,399,7),(440,420,7),(445,446,5),(448,466,5),(444,481,5),(447,505,6),(455,549,6),(460,576,5),(464,598,5)],
 [(496,154,7),(495,175,6),(495,203,5),(496,223,7),(492,254,6),(498,280,8),(499,299,7),(497,322,6),(490,357,6),(496,381,7),(497,414,5),(500,441,5),(496,493,5),(502,526,6),(503,547,5),(504,570,5),(509,594,6),(519,648,7),(520,663,7)],
 [(468,140,6),(505,139,7),(527,146,8),(548,149,9),(558,166,10),(552,202,10),(559,222,8),(551,255,9),(554,282,10),(557,320,7),(551,348,9),(554,383,6),(554,413,8),(559,449,5),(559,477,5),(560,502,6),(568,529,7),(560,544,7),(559,569,8),(561,600,9),(565,623,9),(566,649,8),(541,690,7),(533,710,5),(547,731,8),(552,750,8)],
 [(587,291,8),(620,353,11),(590,439,9),(613,468,8),(593,512,8),(601,542,9),(603,578,9),(624,566,8),(636,596,9),(636,634,9),(634,648,8),(637,666,11),(629,692,7),(639,706,5),(611,745,7),(593,764,10),(612,783,8),(566,748,7)],
 [(659,582,7),(683,594,7),(705,584,10),(728,591,9),(738,613,11),(744,636,12),(747,661,10),(736,680,9),(718,691,9),(714,714,7),(734,726,8),(758,741,8),(779,751,9),(808,754,10),(826,775,9),(849,797,11),(862,803,11),(888,813,8),(911,819,11),(932,827,11)],
 [(469,709,7),(477,744,9),(474,758,8),(493,785,9),(506,806,7),(542,857,6),(581,793,7),(629,789,7),(643,797,8),(672,810,5),(691,814,6),(710,767,4),(739,786,7),(756,830,5),(770,832,6),(801,798,8),(824,829,5),(843,838,7),(832,864,5),(784,889,6),(747,865,7),(713,860,6),(670,863,7),(632,857,6),(579,855,5),(472,842,7),(443,803,8)],
]

def emit(source, photo, full=False):
    assert hashlib.sha256(photo.read_bytes()).hexdigest()=='1d8fe53c8284d6fc092e3f7b32d720d0cc75708c411d4e4cd9ecc472ded2b695'
    im=Image.open(photo)
    assert 3857 in im.tag_v2[34735]
    rgb=np.asarray(Image.open(HERE/'NAIP-front.png'))[400:2640,400:2350,:3]
    assert np.max(np.abs(np.asarray(im)[:,:,:3].astype(float)-rgb))<=1
    origin=im.tag_v2[33922][3:5]
    size=np.array(im.tag_v2[33550][:2])*[1,-1]
    def image_xy(px):
        lon,my=((origin+np.asarray(px)*size)/6378137).T
        return project(np.rad2deg(np.array([lon,np.arctan(np.sinh(my))]).T))
    data=json.loads(source.read('data/osm-golf-features.geojson'))['features']
    features={int(f['properties']['osm_id'].split('/')[1])%100000:f['geometry'] for f in data}
    route={f['properties']['hole_number']:f['geometry']['coordinates'] for f in data if f['properties']['golf']=='hole'}
    card=json.loads(source.read('data/scorecard.json'))
    dem=Image.open(io.BytesIO(source.read('data/elevation.tif')))
    assert 6457 in dem.tag_v2[34735] and 6360 in dem.tag_v2[34735]
    corner=dem.tag_v2[33922][3:5]
    raw=np.asarray(dem)
    output=json.loads((HERE/'hole-1.json').read_text())
    output['version']=4
    output['sources']['scorecard']=card
    output['sources']['reference']='NAIP m_4008912_sw_16_060_20190801 / 55817'
    if full:
        output=json.loads(OUT.read_text())
        output['version']=5
    for n,(decks,fair,green,sands,ponds,paths) in (BACK if full else HOLES).items():
        rr=project(route[n])
        unit=rr[-1]-rr[0]
        unit/=np.linalg.norm(unit)
        axes=np.array([[unit[1],-unit[0]],unit])
        def local(xy):return ((xy-rr[0])@axes.T*FT_TO_YD).round(4)
        line=local(rr)
        def points(key):
            geom=features[key]
            coords=geom['coordinates']
            if geom['type']=='MultiPolygon':coords=coords[0]
            if geom['type']!='LineString':coords=coords[0][:-1]
            return local(project(coords))
        info=card['holes'][n-1]
        cups=points(green)
        decksXY=[points(k) for k in decks]
        def inside(p,a):
            x,y=p[...,0],p[...,1]
            flag=np.zeros_like(x,dtype=bool)
            for (u,v),(s,t) in zip(a,np.roll(a,1,axis=0)):
                if v!=t:flag^=((y>v)!=(y>t))&(x<(s-u)*(y-v)/(t-v)+u)
            return flag
        def grid(a,step):
            lo=a.min(axis=0)
            hi=a.max(axis=0)
            mesh=np.stack(np.meshgrid(*[np.arange(u,v,step) for u,v in zip(lo,hi)]),axis=-1).reshape(-1,2)
            return mesh[inside(mesh,a)]
        # Keep a buffer to the green edge and find one shared cup that fits
        # all four distances while minimizing displacement from mapped tees.
        goal=grid(cups,.5)
        for delta in ([2,0],[-2,0],[0,2],[0,-2]):
            goal=goal[inside(goal+delta,cups)]
        cost=np.linalg.norm(goal-line[-1],axis=1)**2*.1
        candidates=np.vstack([grid(a,.45) for a in decksXY])
        targets=line[1:-1] if n in (6,8,10,12,15,18) else []
        def solve(d):
            if len(targets):
                rest=np.linalg.norm(np.diff(targets,axis=0),axis=1).sum()+np.linalg.norm(goal-targets[-1],axis=1)
                anchor=np.broadcast_to(targets[0],goal.shape)
            else:
                rest=0
                anchor=goal
            delta=candidates[None,:,:]-anchor[:,None,:]
            length=np.linalg.norm(delta,axis=2)
            want=np.broadcast_to(d-rest,(len(goal),))
            error=(length-want[:,None])**2+(.018*candidates[:,0])**2
            best=error.argmin(axis=1)
            row=np.arange(len(goal))
            result=anchor+delta[row,best]*((want/length[row,best])[:,None])
            if n>=9:
                near=np.argpartition(error,48,axis=1)[:,:48]
                dirs=delta[row[:,None],near]
                options=anchor[:,None,:]+dirs*(want[:,None]/length[row[:,None],near])[:,:,None]
                ok=np.logical_or.reduce([inside(options,a) for a in decksXY])
                skip=np.argmin(np.where(ok,error[row[:,None],near],np.inf),axis=1)
                result[ok.any(axis=1)]=options[row,skip][ok.any(axis=1)]
            return result,error[row,best]
        choices=[]
        for name,d in info['yards'].items():
            at,loss=solve(d)
            choices.append((name.title(),d,at))
            cost+=loss
            cost+=np.logical_not(np.logical_or.reduce([inside(at,a) for a in decksXY]))*100
        choose=cost.argmin()
        cup=goal[choose].round(4)
        tees=[]
        for name,d,at in choices:
            spot=at[choose].round(4)
            offset=0 if any(inside(spot,a) for a in decksXY) else np.linalg.norm(candidates-spot,axis=1).min()
            tees.append(dict(name=name,yards=d,at=spot.tolist(),deckOffset=round(float(offset),1)))
        print(n,'cup',cup,'markers',[(t['at'],t['deckOffset']) for t in tees])
        fairway=points(fair)
        greens=points(green)
        sand=[points(k) for k in sands]
        water=[points(k) for k in ponds]
        # The usable rectangle includes the assigned hazards and all bends.
        extras=[points(77229)] if n==16 else []
        group=np.vstack([line,fairway,greens,*decksXY,*sand,*water,*extras])
        left=int(min(line[:,0].min()-43,group[:,0].min()-5))
        right=int(max(line[:,0].max()+43,group[:,0].max()+5))
        lo=int(min(-19,group[:,1].min()-6))
        hi=int(max(line[-1,1]+32,group[:,1].max()+5))
        def sample(p):
            xy=rr[0]+p@axes/FT_TO_YD
            x,y=((xy-corner)/[2,-2]-.5).T
            x=np.clip(x,0,dem.width-1.001)
            y=np.clip(y,0,dem.height-1.001)
            i=x.astype(int);j=y.astype(int)
            v=raw[j,i]*(1-x+i)+raw[j,i+1]*(x-i)
            w=raw[j+1,i]*(1-x+i)+raw[j+1,i+1]*(x-i)
            # Eastern ravine drops to 619 ft. Center those signed grids at
            # 714 ft to cover the entire DEM without clipping its relief.
            return (v*(1-y+j)+w*(y-j)-(714 if full else 780))*FT_TO_YD
        def surface(xa,ya,step):
            xx,yy=np.meshgrid(xa,ya)
            p=np.c_[xx.ravel(),yy.ravel()]
            z=sample(p) if step>1 else np.mean([sample(p+[a,b]) for a in (-.75,0,.75) for b in (-.75,0,.75)],axis=0)
            scale=256 if step>1 else 1024
            values=np.rint(z*scale)
            assert np.max(np.abs(values))<32768
            return dict(x=int(xa[0]),y=int(ya[0]),width=len(xa),height=len(ya),step=step,
                        **{'yards'+str(scale):base64.b64encode(values.astype('<i2').tobytes()).decode()})
        def check(xy):
            test=(rr[0]+xy@axes/FT_TO_YD-corner)/[2,-2]
            return (test>=1).all(axis=1)&(test<np.array(dem.size)-1).all(axis=1)
        assert check(np.vstack([group,cup])).all()
        # Clip the provisional lateral boundary to the real DEM footprint.
        edge=np.array([[left,lo],[left,hi],[right,hi],[right,lo]],float)
        for k in (0,1):
            for sign,offset in [(1,2),(-1,dem.size[k]-2)]:
                ring=[]
                def margin(pt):return sign*((rr[0]+pt@axes/FT_TO_YD-corner)[k]/[2,-2][k]-offset)
                for a,b in zip(np.roll(edge,1,axis=0),edge):
                    u,v=margin(a),margin(b)
                    if (u<0)!=(v<0):ring.append(a+(b-a)*u/(u-v))
                    if v>=0:ring.append(b)
                edge=np.array(ring)
        survey=surface(np.arange(left-3,right+4),np.arange(lo-3,hi+4),1)
        ax=min(-125,left-50);ay=max(125,right+50)
        context=surface(np.arange(ax,ay+6,5),np.arange(-100,hi+156,5),5)
        relief=[]
        for pond in water:
            for p in line:
                if p[1]>=pond[:,1].max():continue
                if not any(inside(p,a) for a in water+sand+[greens]):relief.append(p.tolist())
            for p in fairway[::3]:
                if np.linalg.norm(p-cup)>32 and not any(inside(p,a) for a in water+sand+[greens]):relief.append(p.tolist())
        anchors=np.array([[0,0],[1950,0],[0,2240],[1950,2240]])
        matrix=np.linalg.lstsq(np.c_[local(image_xy(anchors)),np.ones(4)],anchors,rcond=None)[0]
        def from_screen(screen):return local(image_xy(np.asarray(screen)*2))
        def nearby(p):return (p[:,0]>=ax+3)&(p[:,0]<=ay-3)&(p[:,1]>=-92)&(p[:,1]<=hi+137)
        groves=np.array([p for row in (GROVES+EAST if full else GROVES) for p in row])
        crowns=from_screen(groves[:,:2])
        include=nearby(crowns)
        for ring in [fairway,greens,*sand,*water,*decksXY]:include&=~inside(crowns,ring)
        rows=[from_screen(r) for r in ROADS+([[(566,123),(577,228),(579,318),(609,360),(652,387),(709,395),(806,391),(843,375),(866,349),(871,274)],
            [(846,906),(866,877),(879,874),(902,900),(922,927),(936,958),(925,994)]] if full else [])]
        roads=[r.tolist() for r in rows if np.any(nearby(r)) or any(nearby((a+(b-a)*np.arange(0,1,.1)[:,None])).any() for a,b in zip(r,r[1:]))]
        lat=np.deg2rad(route[n][0][1])
        dlon,dlat=np.subtract(route[n][1],route[n][0])
        compass=np.rad2deg(np.arctan2(dlon*np.cos(lat),dlat*(1-.00669438)/(1-.00669438*np.sin(lat)**2)))%360
        scene=dict(deck=decksXY[0].tolist(),decks=[a.tolist() for a in decksXY],
                   crowns=np.c_[crowns[include],groves[include,2]].round(2).tolist(),route=line.tolist(),
                   routePixels=(np.c_[line,np.ones(len(line))]@matrix).round(3).tolist(),compass=round(float(compass),2),
                   toPixel=matrix.round(8).tolist(),roads=roads,road=roads[0] if roads else [],paths=[points(k).tolist() for k in paths],
                   surroundings=context,reference='front',dogleg=bool(len(targets)),
                   ways=dict(decks=decks,fairway=fair,green=green,sand=sands,water=ponds,paths=paths))
        ys=np.arange(lo,hi+1,5)
        output['holes'].append(dict(number=n,revision=5,par=info['par'],handicap=info['handicap']['men'],
            tees=tees,pins=[cup.tolist()],bounds=edge.round(4).tolist(),fairway=fairway.tolist(),green=greens.tolist(),
            sand=[a.tolist() for a in sand],water=[a.tolist() for a in water],relief=relief,trees=[],rough=[],landmarks=[],
            slope=[0,0],elevation=np.c_[ys,sample(np.c_[ys*0,ys])].round(4).tolist(),
            terrain=dict(mounds=[],green=[0,round(float(cup[1])),round(float(cup[1])),0,20],survey=survey),
            putting='power',shotModel='contact/1',scene=scene))
        if full:output['holes'][-1]['terrain']['datumFtUS']=714
        if extras:output['holes'][-1]['fairwayIslands']=[a.tolist() for a in extras]
    target=OUT.with_name('mount-hawley-v5.json') if full else OUT
    target.write_text(json.dumps(output,separators=(',',':'))+'\n',encoding='ascii',newline='\n')


if __name__=='__main__':
    with extract(Path(sys.argv[1]),COURSE) as source:
        emit(source,Path(sys.argv[2]),'--full' in sys.argv)
