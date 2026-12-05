import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const mock=vi.hoisted(()=>({auth:vi.fn(),rpc:vi.fn(),operation:vi.fn()}));
vi.mock('@supabase/supabase-js',()=>({createClient:()=>({auth:{getUser:mock.auth},rpc:mock.rpc})}));
vi.mock('../../../server/delayed/service.js',()=>({delayedOperation:mock.operation}));
vi.mock('../../../server/chess/operation.js',()=>({chessOperation:mock.operation}));
import delayed from '../../../api/delayed';
import chess from '../../../api/chess';
beforeEach(()=>{vi.useFakeTimers();vi.stubEnv('RUN21_SUPABASE_URL','https://xvhmbuppghwmwpwrkzao.supabase.co');vi.stubEnv('RUN21_SUPABASE_SERVICE_ROLE_KEY','test-only');vi.spyOn(console,'warn').mockImplementation(()=>{});mock.auth.mockResolvedValue({data:{user:{id:'actor'}},error:null});mock.rpc.mockResolvedValue({data:{revision:2},error:null});mock.operation.mockImplementation((rpc)=>rpc('commit',{}));});
afterEach(()=>{vi.useRealTimers();vi.unstubAllEnvs();vi.restoreAllMocks();vi.clearAllMocks();});
function fixture(){return {req:{method:'POST',headers:{authorization:'Bearer test-only',host:'localhost'},body:{op:'action',requestId:'36ed08b3-9d7b-43a0-b910-2cd38561bc27'}},res:{statusCode:200,setHeader:vi.fn(),end:vi.fn()}};}
it.each([['delayed',delayed],['chess',chess]] as const)('%s adds no healthy auth or RPC calls',async(_,handler)=>{
 const {req,res}=fixture();await handler(req as any,res as any);expect(res.statusCode).toBe(200);expect(mock.auth).toHaveBeenCalledTimes(1);expect(mock.rpc).toHaveBeenCalledTimes(1);expect(res.end).toHaveBeenCalledTimes(1);expect(console.warn).not.toHaveBeenCalled();expect(vi.getTimerCount()).toBe(0);
});
it('auth timeout returns at three seconds with no gameplay dispatch and correlated stage events',async()=>{
 mock.auth.mockImplementationOnce(()=>new Promise(()=>{}));const {req,res}=fixture();const p=delayed(req as any,res as any);await vi.advanceTimersByTimeAsync(3000);await p;
 expect(res.statusCode).toBe(504);expect(mock.operation).not.toHaveBeenCalled();expect(console.warn).toHaveBeenCalledWith(expect.objectContaining({requestId:expect.any(String),events:expect.arrayContaining([expect.objectContaining({stage:'authentication',event:'timeout'})])}));
});
it('a lost RPC reply returns at six seconds, without claiming cancellation or accepting a late response',async()=>{
 let finish!:(v:unknown)=>void;mock.rpc.mockImplementationOnce(()=>new Promise(r=>finish=r));const {req,res}=fixture();const p=delayed(req as any,res as any);await vi.advanceTimersByTimeAsync(6000);await p;
 expect(res.statusCode).toBe(504);expect(JSON.parse(res.end.mock.calls[0][0]).error).toBe('delayed:request_timeout');finish({data:{revision:2},error:null});await Promise.resolve();expect(res.end).toHaveBeenCalledTimes(1);
});
it('the total bound prevents later stages when several individual RPCs consume the budget',async()=>{
 mock.rpc.mockImplementation(()=>new Promise(r=>setTimeout(()=>r({data:{revision:2}}),4500)));
 mock.operation.mockImplementation(async rpc=>{await rpc('load',{});await rpc('commit',{});return rpc('after',{});});
 const {req,res}=fixture();const p=delayed(req as any,res as any);await vi.advanceTimersByTimeAsync(8000);await p;expect(res.statusCode).toBe(504);
 await vi.advanceTimersByTimeAsync(10000);expect(mock.rpc).toHaveBeenCalledTimes(2);expect(res.end).toHaveBeenCalledTimes(1);
});
