import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {KIDS_GAMES,isKidsPath} from './kidsAccess';
import {kidApiAllowed,readPageAccount} from '../../server/kidAccess';
import middleware from '../../middleware';
import {readFileSync} from 'node:fs';
vi.mock('@vercel/functions',()=>({next:()=>new Response(null,{headers:{'x-middleware-next':'1'}})}));
beforeEach(()=>{vi.restoreAllMocks();process.env.RUN21_SUPABASE_URL='https://xvhmbuppghwmwpwrkzao.supabase.co';process.env.RUN21_SUPABASE_SERVICE_ROLE_KEY='server-test-key';});
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});
const user='11111111-1111-4111-8111-111111111111';
function network(kid=true){return vi.fn().mockResolvedValueOnce(Response.json({id:user})).mockResolvedValueOnce(Response.json({userId:user,enabled:true,kid,revision:2}));}
it('keeps the product and database allowlists identical',()=>{
 const sql=readFileSync('supabase/migrations/20261231163049_kids_solo_sports.sql','utf8');
 expect(KIDS_GAMES).toEqual(['charlies-challenge','river-city-run','hill-country','frolf','bowling','darts']);
 expect(sql).toContain("game in ('"+KIDS_GAMES.join("','")+"')");
});
it.each(['/game/'+user,'/arcade','/arcade/run21','/kids/../game/'+user,'/kids/run21','/kids/charlies-challenge/admin','/kids/river-city-run/run/'+user])('rejects unauthorized route %s',path=>expect(isKidsPath(path)).toBe(false));
it.each(['/kids','/kids/','/kids/charlies-challenge','/kids/charlies-challenge/run/'+user,'/kids/river-city-run','/kids/hill-country'])('admits exact kid route %s',path=>expect(isKidsPath(path)).toBe(true));
it.each(['/kids/hill-country/practice','/kids/frolf/live','/arcade/hill-country'])('rejects non-Kids Links routes %s',path=>expect(isKidsPath(path)).toBe(false));
it.each(['frolf','bowling','darts'])('only allows solo %s paths and commands',game=>{
 const root='/kids/'+game;
 expect(isKidsPath(root)).toBe(true);
 expect(isKidsPath(root+'/run/'+user)).toBe(true);
 for(const suffix of ['/run/invalid','/run/'+user+'/edit','/practice','/async'])expect(isKidsPath(root+suffix)).toBe(false);
 const disc=game==='frolf';
 const allowed=(op:string,extra={})=>kidApiAllowed('/api/arcade',{...(disc?{game:'hill-country',frolf:true}:{game}),op,...extra});
 const actions=disc?['lobby','read','begin','finish','stroke','abandon']:['start','leaderboard','state','throw','abandon'];
 for(const op of actions){
  expect(allowed(op)).toBe(true);
  for(const flag of [{mode:'live'},{mode:'async'},{practice:true},{multiplayer:true},{stake:1},{realMoney:true}])expect(allowed(op,flag)).toBe(false);
 }
 expect(allowed('height')).toBe(game==='darts');
 expect(allowed('stroke')).toBe(disc);
 for(const op of ['action','review','defaults','commit','create','settings'])expect(allowed(op)).toBe(false);
});
it('admits Frolf via the course service only',()=>{
 expect(kidApiAllowed('/api/arcade',{game:'hill-country',frolf:true,op:'create',mode:'arcade'})).toBe(true);
 expect(kidApiAllowed('/api/arcade',{game:'frolf',op:'start'})).toBe(false);
 expect(kidApiAllowed('/api/arcade',{game:'hill-country',frolf:'true',op:'begin'})).toBe(false);
});
const links=(body:Record<string,unknown>)=>middleware(new Request('https://app.test/api/arcade',{
 method:'POST',headers:{authorization:'Bearer jwt'},body:JSON.stringify({game:'hill-country',...body})
}));
it.each(['access','lobby','create','read','begin','finish','stroke','abandon'])('allows solo Links %s through the kid API gate',async op=>{
 vi.stubGlobal('fetch',network());
 const response=await links({op,mode:op==='create'?'arcade':undefined});
 expect(response.headers.get('x-middleware-next')).toBe('1');
});
it('accepts an atomic solo Frolf stroke through the kid API gate',async()=>{
 vi.stubGlobal('fetch',network());
 expect((await links({op:'stroke',frolf:true})).headers.get('x-middleware-next')).toBe('1');
});
it.each([
 {op:'lobby',multiplayer:true},{op:'read',practice:true},{op:'access',frolf:true},
 {op:'stroke',multiplayer:true},{op:'stroke',practice:true},{op:'stroke',frolf:true,stake:5},
 {op:'stroke',mode:'live'},{op:'stroke',mode:'async'},
 {op:'create',mode:'live'},{op:'create',mode:'async'},{op:'create',mode:'arcade',frolf:true,multiplayer:true},
 {op:'create'},{op:'preview'},{op:'defaults'},{op:'action'},{op:'commit'},{op:['access']},
])('rejects unapproved Links request %j',async body=>{
 vi.stubGlobal('fetch',network());
 expect((await links(body)).status).toBe(403);
});
it.each(['read','stroke'])('checks account state again before Links %s',async op=>{
 vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(Response.json({id:user})).mockResolvedValueOnce(Response.json({userId:user,enabled:false,kid:true,revision:3})));
 expect((await links({op,id:user})).status).toBe(403);
});
it('denies forged API game, operations and alternate endpoints',()=>{for(const game of ['run21','boxdrop','five-alive','charlies-challenge/../run21',null])expect(kidApiAllowed('/api/arcade',{op:'start',game})).toBe(false);expect(kidApiAllowed('/api/delayed',{op:'start',game:'charlies-challenge'})).toBe(false);expect(kidApiAllowed('/api/arcade',{op:'settings',game:'river-city-run'})).toBe(false);expect(kidApiAllowed('/api/arcade',{op:'action',game:'river-city-run'})).toBe(true);});
it('reads account authority after verified Auth and rejects malformed authority',async()=>{const request=network();expect((await readPageAccount('old-jwt','key',request)).kid).toBe(true);expect(JSON.parse(request.mock.calls[1][1].body)).toEqual({p_actor:user});const broken=vi.fn().mockResolvedValueOnce(Response.json({id:user})).mockResolvedValueOnce(Response.json({userId:user,enabled:true}));await expect(readPageAccount('jwt','key',broken)).rejects.toThrow();});
it('server redirects a signed-in kid direct URL before serving a protected page',async()=>{vi.stubGlobal('fetch',network());const response=await middleware(new Request('https://app.test/game/'+user,{headers:{cookie:'__Host-ptown-page-session=old-jwt'}}));expect(response.status).toBe(307);expect(response.headers.get('location')).toBe('https://app.test/kids');});
it('does not treat a fake file extension as a public asset',async()=>{vi.stubGlobal('fetch',network());const response=await middleware(new Request('https://app.test/game/wallet.json',{headers:{cookie:'__Host-ptown-page-session=jwt'}}));expect(response.status).toBe(307);});
it('server denies unauthorized API before the handler runs',async()=>{vi.stubGlobal('fetch',network());const response=await middleware(new Request('https://app.test/api/delayed',{method:'POST',headers:{authorization:'Bearer jwt'},body:'{}'}));expect(response.status).toBe(403);expect(await response.json()).toMatchObject({redirect:'/kids'});});
it('allows only the approved Arcade operation',async()=>{vi.stubGlobal('fetch',network());const response=await middleware(new Request('https://app.test/api/arcade',{method:'POST',headers:{authorization:'Bearer jwt'},body:JSON.stringify({game:'charlies-challenge',op:'start'})}));expect(response.headers.get('x-middleware-next')).toBe('1');});
it('allows a kid to read Charlie difficulty defaults through the API gate',async()=>{
 vi.stubGlobal('fetch',network());
 const response=await middleware(new Request('https://app.test/api/arcade',{method:'POST',headers:{authorization:'Bearer jwt'},body:JSON.stringify({game:'charlies-challenge',op:'defaults'})}));
 expect(response.headers.get('x-middleware-next')).toBe('1');
});
it.each([
 ['/api/arcade','river-city-run','defaults'],
 ['/api/arcade','mega-card-golf','defaults'],
 ['/api/arcade','charlies-challenge','settings'],
 ['/api/arcade','charlies-challenge','save-defaults'],
 ['/api/delayed','charlies-challenge','defaults'],
])('keeps unapproved settings operations closed: %s %s %s',async(path,game,op)=>{
 vi.stubGlobal('fetch',network());
 const response=await middleware(new Request('https://app.test'+path,{method:'POST',headers:{authorization:'Bearer jwt'},body:JSON.stringify({game,op})}));
 expect(response.status).toBe(403);
 expect(await response.json()).toMatchObject({error:'account:kids_only'});
});
it('keeps Charlie defaults unavailable to a disabled kid account',async()=>{
 vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(Response.json({id:user})).mockResolvedValueOnce(Response.json({userId:user,enabled:false,kid:true,revision:2})));
 const response=await middleware(new Request('https://app.test/api/arcade',{method:'POST',headers:{authorization:'Bearer jwt'},body:JSON.stringify({game:'charlies-challenge',op:'defaults'})}));
 expect(response.status).toBe(403);
});
it('rechecks the same token after admin changes and restores regular access',async()=>{vi.stubGlobal('fetch',network(false));const response=await middleware(new Request('https://app.test/game/'+user,{headers:{cookie:'__Host-ptown-page-session=old-jwt'}}));expect(response.headers.get('x-middleware-next')).toBe('1');});
it('fails closed on unavailable account authority',async()=>{vi.stubGlobal('fetch',vi.fn().mockRejectedValue(Error('offline')));expect((await middleware(new Request('https://app.test/api/arcade',{method:'POST',headers:{authorization:'Bearer jwt'},body:'{}'}))).status).toBe(503);});
it('bounds outer Auth including a stalled body, then rejects its late response before any account RPC',async()=>{
 vi.useFakeTimers();let finish!:(value:unknown)=>void;const fetcher=vi.fn().mockResolvedValue({ok:true,json:()=>new Promise(r=>finish=r)});vi.stubGlobal('fetch',fetcher);const logs=vi.spyOn(console,'warn').mockImplementation(()=>{});
 const pending=middleware(new Request('https://app.test/api/delayed',{method:'POST',headers:{authorization:'Bearer jwt','x-ptown-attempt':user},body:'{}'}));
 await vi.advanceTimersByTimeAsync(3000);const response=await pending;expect(response.status).toBe(503);expect(response.headers.get('x-ptown-request-id')).toBeTruthy();expect(logs).toHaveBeenCalledWith(expect.objectContaining({attemptId:user,events:expect.arrayContaining([expect.objectContaining({stage:'gate_authentication',event:'timeout'})])}));
 finish({id:user});await Promise.resolve();expect(fetcher).toHaveBeenCalledTimes(1);
});
it('bounds the outer account RPC independently and keeps its authorization failure closed',async()=>{
 vi.useFakeTimers();vi.spyOn(console,'warn').mockImplementation(()=>{});const fetcher=network(false).mockReset().mockResolvedValueOnce(Response.json({id:user})).mockImplementationOnce(()=>new Promise(()=>{}));vi.stubGlobal('fetch',fetcher);
 const pending=middleware(new Request('https://app.test/api/chess',{method:'POST',headers:{authorization:'Bearer jwt'},body:'{}'}));await vi.advanceTimersByTimeAsync(6000);
 expect((await pending).status).toBe(503);expect(fetcher).toHaveBeenCalledTimes(2);
});
it('keeps the healthy outer gate at the existing two requests with no routine trace output',async()=>{
 const fetcher=network(false);vi.stubGlobal('fetch',fetcher);const logs=vi.spyOn(console,'warn').mockImplementation(()=>{});
 const response=await middleware(new Request('https://app.test/api/delayed',{method:'POST',headers:{authorization:'Bearer jwt'},body:'{}'}));expect(response.headers.get('x-middleware-next')).toBe('1');expect(response.headers.get('x-ptown-gate-id')).toBeTruthy();expect(fetcher).toHaveBeenCalledTimes(2);expect(logs).not.toHaveBeenCalled();
});
it('serves the exact Links media without opening the game or other paths',async()=>{
 const media=[
  '/arcade/approved-v1/ptown-links-480.webp','/arcade/approved-v1/ptown-links-960.webp',
  '/game-branding/async-v1/hill-country-logo.webp','/game-branding/async-v1/hill-country-motif.webp',
  '/ptown-links/announcer.wav','/ptown-links/ball-in-cup.wav','/ptown-links/duff.wav',
  ...['impact-clean','impact-duff','impact-putt','birdie','par','bogey','double-bogey'].map(name=>'/ptown-links/'+name+'.flac')
 ]
 for(const path of media){
  expect(readFileSync('public'+path).length).toBeGreaterThan(0)
  const response=await middleware(new Request('https://app.test'+path))
  expect(response.headers.get('x-middleware-next'),path).toBe('1')
 }
 for(const path of ['/arcade/hill-country','/ptown-links/private.flac','/game-branding/async-v1/private.webp']){
  const response=await middleware(new Request('https://app.test'+path))
  expect(response.status,path).toBe(307)
 }
})
