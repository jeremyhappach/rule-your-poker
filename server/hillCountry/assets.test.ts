// @vitest-environment node
import {afterEach,expect,it,vi} from 'vitest';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import handler from '../../api/arcade';
import middleware from '../../middleware';
import {linksAssets,linksAssetURL,loadMount} from '../../src/lib/hillCountry/assets.mjs';
import {mount,peoria,coyote,areaSurveys} from './import.mjs';

async function request(method:string,url:string){
  const headers:Record<string,string>={};
  const res={
    statusCode:200,body:Buffer.alloc(0),
    setHeader(name:string,value:string){headers[name]=value;},
    end(bytes:Buffer|string){this.body=Buffer.from(bytes);}
  };
  await handler({url,method,headers:{}} as any,res as any);
  return {...res,headers};
}
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});

it.each(Object.entries(linksAssets))('serves only the checked-in %s revision',async (name,asset)=>{
  vi.stubEnv('DEV',false);
  const url=linksAssetURL(name);
  expect(url).toBe('/api/arcade?linksAsset='+asset.key);
  const gate=await middleware(new Request('https://app.test'+url));
  expect(gate.headers.get('x-middleware-next')).toBe('1');
  const res=await request('GET',url);
  expect(res.statusCode).toBe(200);
  expect(res.headers['Content-Type']).toBe(asset.type);
  expect(res.headers['Cache-Control']).toContain('immutable');
  expect(res.body.equals(readFileSync(asset.path))).toBe(true);
  const bradleyCourse=name==='bradley'||name==='classic'||name==='lower'||name==='lower910';
  // ODbL extracts are served under the revision of the matching survey.
  const survey=name==='coyoteGeometry'?coyote:name==='peoriaGeometry'?peoria:null;
  if(survey){
    const geometry=JSON.parse(res.body.toString());
    expect(geometry.holes.map((h:any)=>h.green)).toEqual(survey.holes.map((h:any)=>h.green));
  }
  const digest=survey?survey.hash:name==='map'?mount.hash:bradleyCourse||areaSurveys.some(({id})=>id===name)||name==='olmos'||name==='peoria'||name==='coyote'
    ?createHash('sha256').update(JSON.stringify(JSON.parse(res.body.toString()))).digest('hex')
    :createHash('sha256').update(res.body).digest('hex').slice(0,12);
  expect(asset.key.endsWith('-'+digest)).toBe(true);
});

it('leaves unknown files and unauthenticated game commands closed',async ()=>{
  const url='https://app.test/api/arcade?linksAsset='+linksAssets.sky.key;
  for(const request of [new Request(url,{method:'POST'}),new Request(url+'&op=play'),new Request(url+'-other')]){
    expect((await middleware(request)).status).toBe(401);
  }
  const geometry=await middleware(new Request('https://app.test/ptown-links/mount-hawley-geometry.json'));
  expect(geometry.headers.get('x-middleware-next')).toBe('1');
  for(const key of ['','../package.json','constructor','__proto__','NAIP-2019.png']){
    const res=await request('GET','/api/arcade?linksAsset='+key);
    expect(res.statusCode).toBe(409);
    expect(res.headers['Cache-Control']).toBe('no-store');
  }
  const res=await request('POST','/api/arcade?linksAsset='+linksAssets.sky.key);
  expect(res.statusCode).toBe(401);
  expect(res.headers['Cache-Control']).toBe('no-store');
});

it('retries a failed survey and shares one successful download across replays',async ()=>{
  const download=vi.fn().mockResolvedValueOnce(new Response(null,{status:503}))
    .mockResolvedValueOnce(new Response(readFileSync(linksAssets.map.path)));
  vi.stubGlobal('fetch',download);
  await expect(loadMount()).rejects.toThrow('Course download failed');
  const [a,b]=await Promise.all([loadMount(),loadMount()]);
  expect(a).toBe(b);
  expect(a.hash).toBe(mount.hash);
  expect(a.holes.length).toBe(18);
  expect(download).toHaveBeenCalledTimes(2);
});
