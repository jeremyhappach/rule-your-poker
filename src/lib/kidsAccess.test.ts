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
it('keeps the two explicit allowlists identical',()=>{const sql=readFileSync('supabase/kid-access/core.sql','utf8');expect(KIDS_GAMES).toEqual(['charlies-challenge','river-city-run']);expect(sql).toContain("game IN ('charlies-challenge','river-city-run')");});
it.each(['/game/'+user,'/arcade','/arcade/run21','/kids/../game/'+user,'/kids/run21','/kids/charlies-challenge/admin','/kids/river-city-run/run/'+user])('rejects unauthorized route %s',path=>expect(isKidsPath(path)).toBe(false));
it.each(['/kids','/kids/','/kids/charlies-challenge','/kids/charlies-challenge/run/'+user,'/kids/river-city-run'])('admits exact kid route %s',path=>expect(isKidsPath(path)).toBe(true));
it('denies forged API game, operations and alternate endpoints',()=>{for(const game of ['run21','boxdrop','five-alive','charlies-challenge/../run21',null])expect(kidApiAllowed('/api/arcade',{op:'start',game})).toBe(false);expect(kidApiAllowed('/api/delayed',{op:'start',game:'charlies-challenge'})).toBe(false);expect(kidApiAllowed('/api/arcade',{op:'settings',game:'river-city-run'})).toBe(false);expect(kidApiAllowed('/api/arcade',{op:'action',game:'river-city-run'})).toBe(true);});
it('reads account authority after verified Auth and rejects malformed authority',async()=>{const request=network();expect((await readPageAccount('old-jwt','key',request)).kid).toBe(true);expect(JSON.parse(request.mock.calls[1][1].body)).toEqual({p_actor:user});const broken=vi.fn().mockResolvedValueOnce(Response.json({id:user})).mockResolvedValueOnce(Response.json({userId:user,enabled:true}));await expect(readPageAccount('jwt','key',broken)).rejects.toThrow();});
it('server redirects a signed-in kid direct URL before serving a protected page',async()=>{vi.stubGlobal('fetch',network());const response=await middleware(new Request('https://app.test/game/'+user,{headers:{cookie:'__Host-ptown-page-session=old-jwt'}}));expect(response.status).toBe(307);expect(response.headers.get('location')).toBe('https://app.test/kids');});
it('does not treat a fake file extension as a public asset',async()=>{vi.stubGlobal('fetch',network());const response=await middleware(new Request('https://app.test/game/wallet.json',{headers:{cookie:'__Host-ptown-page-session=jwt'}}));expect(response.status).toBe(307);});
it('server denies unauthorized API before the handler runs',async()=>{vi.stubGlobal('fetch',network());const response=await middleware(new Request('https://app.test/api/delayed',{method:'POST',headers:{authorization:'Bearer jwt'},body:'{}'}));expect(response.status).toBe(403);expect(await response.json()).toMatchObject({redirect:'/kids'});});
it('allows only the approved Arcade operation',async()=>{vi.stubGlobal('fetch',network());const response=await middleware(new Request('https://app.test/api/arcade',{method:'POST',headers:{authorization:'Bearer jwt'},body:JSON.stringify({game:'charlies-challenge',op:'start'})}));expect(response.headers.get('x-middleware-next')).toBe('1');});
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

it.each(['/api/delayed','/api/delayed-run21','/api/delayed-tri-towers'])('%s preserves every account-gate outcome, including forged game hints',async path=>{
 vi.spyOn(console,'warn').mockImplementation(()=>{});
 for(const state of ['missing','expired','kid','disabled','enabled','unavailable']){
  const fetcher=vi.fn();
  if(state==='expired')fetcher.mockResolvedValueOnce(Response.json({error:'expired'},{status:401}));
  else if(state==='unavailable')fetcher.mockRejectedValueOnce(Error('offline'));
  else fetcher.mockResolvedValueOnce(Response.json({id:user})).mockResolvedValueOnce(Response.json({userId:user,enabled:state!=='disabled',kid:state==='kid',revision:2}));
  vi.stubGlobal('fetch',fetcher);
  const response=await middleware(new Request('https://app.test'+path,{method:'POST',headers:state==='missing'?{}:{authorization:'Bearer jwt'},body:JSON.stringify({game:'river-city-run',op:'action',actor:'forged'})}));
  expect(response.status).toBe(state==='missing'||state==='expired'?401:state==='kid'||state==='disabled'?403:state==='unavailable'?503:200);
  expect(response.headers.get('x-middleware-next')).toBe(state==='enabled'?'1':null);
  expect(fetcher).toHaveBeenCalledTimes(state==='missing'?0:state==='expired'||state==='unavailable'?1:2);
  expect(response.headers.get('x-ptown-gate-id')).toBeTruthy();
  if(state!=='enabled')expect(response.headers.get('x-ptown-request-id')).toBe(response.headers.get('x-ptown-gate-id'));
 }
});

it.each(['missing','expired','kid','disabled','enabled'])('preserves normal %s access validation for the bodyless Preview GET',async state=>{
 vi.spyOn(console,'warn').mockImplementation(()=>{});
 const fetcher=vi.fn().mockResolvedValueOnce(state==='expired'?Response.json({error:'expired'},{status:401}):Response.json({id:user}))
  .mockResolvedValueOnce(Response.json({userId:user,enabled:state!=='disabled',kid:state==='kid',revision:2}));vi.stubGlobal('fetch',fetcher);
 const response=await middleware(new Request('https://app.test/api/delayed-tri-towers',{method:'GET',headers:state==='missing'?{}:{authorization:'Bearer jwt'}}));
 expect(response.status).toBe(state==='missing'||state==='expired'?401:state==='enabled'?200:403);
 expect(response.headers.get('x-middleware-next')).toBe(state==='enabled'?'1':null);
 expect(fetcher).toHaveBeenCalledTimes(state==='missing'?0:state==='expired'?1:2);
});
