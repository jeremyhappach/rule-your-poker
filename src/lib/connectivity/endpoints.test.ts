import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
const mock=vi.hoisted(()=>({auth:vi.fn(),rpc:vi.fn(),operation:vi.fn()}));
vi.mock('@supabase/supabase-js',()=>({createClient:()=>({auth:{getUser:mock.auth},rpc:mock.rpc})}));
vi.mock('../../../server/delayed/service.js',()=>({delayedOperation:mock.operation}));
vi.mock('../../../server/chess/operation.js',()=>({chessOperation:mock.operation}));
import delayed from '../../../api/delayed';
import delayedRun21 from '../../../api/delayed-run21';
import delayedTri from '../../../api/delayed-tri-towers';
import chess from '../../../api/chess';
const delayedRoutes=[['/api/delayed',delayed],['/api/delayed-run21',delayedRun21],['/api/delayed-tri-towers',delayedTri]] as const;
beforeEach(()=>{vi.useFakeTimers();vi.stubEnv('RUN21_SUPABASE_URL','https://xvhmbuppghwmwpwrkzao.supabase.co');vi.stubEnv('RUN21_SUPABASE_SERVICE_ROLE_KEY','test-only');vi.spyOn(console,'warn').mockImplementation(()=>{});mock.auth.mockResolvedValue({data:{user:{id:'actor'}},error:null});mock.rpc.mockResolvedValue({data:{revision:2},error:null});mock.operation.mockImplementation((rpc)=>rpc('commit',{}));});
afterEach(()=>{vi.useRealTimers();vi.unstubAllEnvs();vi.restoreAllMocks();vi.clearAllMocks();});
function fixture(){return {req:{method:'POST',headers:{authorization:'Bearer test-only',host:'localhost'},body:{op:'action',requestId:'36ed08b3-9d7b-43a0-b910-2cd38561bc27'}},res:{statusCode:200,setHeader:vi.fn(),end:vi.fn()}};}
it.each([...delayedRoutes,['chess',chess]] as const)('%s adds no healthy auth or RPC calls',async(_,handler)=>{
 const {req,res}=fixture();await handler(req as any,res as any);expect(res.statusCode).toBe(200);expect(mock.auth).toHaveBeenCalledTimes(1);expect(mock.rpc).toHaveBeenCalledTimes(1);expect(res.end).toHaveBeenCalledTimes(1);expect(console.warn).not.toHaveBeenCalled();expect(vi.getTimerCount()).toBe(0);
});
it.each(delayedRoutes)('%s auth timeout returns at three seconds with no gameplay dispatch and correlated stage events',async(_,handler)=>{
 mock.auth.mockImplementationOnce(()=>new Promise(()=>{}));const {req,res}=fixture();const p=handler(req as any,res as any);await vi.advanceTimersByTimeAsync(3000);await p;
 expect(res.statusCode).toBe(504);expect(mock.operation).not.toHaveBeenCalled();expect(console.warn).toHaveBeenCalledWith(expect.objectContaining({requestId:expect.any(String),events:expect.arrayContaining([expect.objectContaining({stage:'authentication',event:'timeout'})])}));
});
it.each(delayedRoutes)('%s lost RPC reply returns at six seconds, without claiming cancellation or accepting a late response',async(_,handler)=>{
 let finish!:(v:unknown)=>void;mock.rpc.mockImplementationOnce(()=>new Promise(r=>finish=r));const {req,res}=fixture();const p=handler(req as any,res as any);await vi.advanceTimersByTimeAsync(6000);await p;
 expect(res.statusCode).toBe(504);expect(JSON.parse(res.end.mock.calls[0][0]).error).toBe('delayed:request_timeout');finish({data:{revision:2},error:null});await Promise.resolve();expect(res.end).toHaveBeenCalledTimes(1);
});
it.each(delayedRoutes)('%s total bound prevents later stages when several individual RPCs consume the budget',async(_,handler)=>{
 mock.rpc.mockImplementation(()=>new Promise(r=>setTimeout(()=>r({data:{revision:2}}),4500)));
 mock.operation.mockImplementation(async rpc=>{await rpc('load',{});await rpc('commit',{});return rpc('after',{});});
 const {req,res}=fixture();const p=handler(req as any,res as any);await vi.advanceTimersByTimeAsync(8000);await p;expect(res.statusCode).toBe(504);
 await vi.advanceTimersByTimeAsync(10000);expect(mock.rpc).toHaveBeenCalledTimes(2);expect(res.end).toHaveBeenCalledTimes(1);
});

it('re-exports the identical handler and scopes cle1 to the two regional aliases',()=>{
 expect(delayedTri).toBe(delayed);expect(delayedRun21).toBe(delayed);
 const config=JSON.parse(readFileSync('vercel.json','utf8'));
 expect(Object.entries(config.functions).filter(([,value]:any)=>value.regions).map(([key,value]:any)=>[key,value.regions])).toEqual([
  ['api/delayed-run21.ts',['cle1']],['api/delayed-tri-towers.ts',['cle1']],
 ]);
 expect(config.regions).toBeUndefined();expect(config.functions['api/delayed.ts']).toBeUndefined();
});

it('rejects the Preview GET check before handler authentication, body parsing or gameplay and preserves correlation',async()=>{
 const {req,res}=fixture(),attemptId='00000000-0000-4000-8000-000000000001';
 await delayedTri({...req,method:'GET',body:'not-json',headers:{...req.headers,'x-ptown-attempt':attemptId,'x-ptown-diagnostics':'1'}} as any,res as any);
 expect(res.statusCode).toBe(405);expect(res.end).toHaveBeenCalledExactlyOnceWith(JSON.stringify({error:'delayed:method'}));
 expect(mock.auth).not.toHaveBeenCalled();expect(mock.operation).not.toHaveBeenCalled();expect(mock.rpc).not.toHaveBeenCalled();
 const serverId=res.setHeader.mock.calls.find(([name])=>name==='x-ptown-request-id')![1];
 expect(console.warn).toHaveBeenCalledWith(expect.objectContaining({event:'ptown_connectivity',requestId:serverId,attemptId}));
 expect(vi.getTimerCount()).toBe(0);
});

describe.each(delayedRoutes)('%s handler parity',(url,handler)=>{
 it.each(['method','origin','missing-token','expired-token'])('preserves %s rejection before gameplay',async reason=>{
  const {req,res}=fixture();
  if(reason==='method')req.method='GET';
  if(reason==='origin')Object.assign(req.headers,{origin:'https://other.test'});
  if(reason==='missing-token')req.headers.authorization='';
  if(reason==='expired-token')mock.auth.mockResolvedValueOnce({data:{user:null},error:{message:'expired'}});
  await handler({...req,url} as any,res as any);
  expect(res.statusCode).toBe(reason==='method'?405:reason==='origin'?403:401);
  expect(JSON.parse(res.end.mock.calls[0][0])).toEqual({error:reason==='method'?'delayed:method':reason==='origin'?'delayed:origin':'delayed:authentication_required'});
  expect(mock.operation).not.toHaveBeenCalled();expect(mock.rpc).not.toHaveBeenCalled();
 });
 it.each(['start','remove','draw','take_score','bonus_play','bonus_skip'])('passes %s and its authoritative response unchanged',async type=>{
  const {req,res}=fixture(),body={...req.body,game:'tri-towers',flowVersion:'delayed/sealed/1',childId:'child',revision:7,segment:2,intent:{type,...(type==='remove'?{index:18}:{})},actor:'forged'};
  const response={revision:8,segment:3,board:{phase:'stage_complete'},terminal:false};mock.rpc.mockResolvedValueOnce({data:response,error:null});
  await handler({...req,url,body} as any,res as any);
  expect(mock.operation).toHaveBeenCalledExactlyOnceWith(expect.any(Function),'actor',body);
  expect(res.statusCode).toBe(200);expect(res.end).toHaveBeenCalledExactlyOnceWith(JSON.stringify(response));
  expect(res.setHeader).toHaveBeenCalledWith('Cache-Control','no-store');expect(res.setHeader).toHaveBeenCalledWith('Content-Type','application/json');
 });
 it.each(['delayed:not_authorized','delayed:held','delayed:stale_action','delayed:request_conflict'])('preserves authority rejection %s',async error=>{
  mock.rpc.mockResolvedValueOnce({data:null,error:{message:error},status:400});const {req,res}=fixture();
  await handler({...req,url} as any,res as any);expect(res.statusCode).toBe(409);expect(res.end).toHaveBeenCalledExactlyOnceWith(JSON.stringify({error}));
 });
 it('correlates opt-in command, attempt and response/server IDs without exporting payloads',async()=>{
  const {req,res}=fixture(),attemptId='00000000-0000-4000-8000-000000000001';
  await handler({...req,url,headers:{...req.headers,'x-ptown-attempt':attemptId,'x-ptown-diagnostics':'1'}} as any,res as any);
  const serverId=res.setHeader.mock.calls.find(([name])=>name==='x-ptown-request-id')![1];
  expect(console.warn).toHaveBeenCalledWith(expect.objectContaining({event:'ptown_connectivity',requestId:serverId,attemptId,commandId:req.body.requestId,events:expect.arrayContaining([expect.objectContaining({stage:'authentication',event:'complete'}),expect.objectContaining({stage:'rpc:commit',event:'complete'})])}));
  expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain('test-only');
 });
});
