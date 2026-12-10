import {beforeEach,describe,expect,it,vi} from 'vitest';
import {Readable} from 'node:stream';
const mocks=vi.hoisted(()=>({getUser:vi.fn(),operation:vi.fn(),createClient:vi.fn(),shortcut:vi.fn(),takeTwoShortcut:vi.fn(),tripFlipShortcut:vi.fn(),from:vi.fn(),rpc:vi.fn()}));
vi.mock('@supabase/supabase-js',()=>({createClient:mocks.createClient}));
vi.mock('../../../server/arcade/service.js',()=>({arcadeOperation:mocks.operation,boxdropShortcut:(b:any)=>b.game==="boxdrop",quintzeeShortcut:(b:any)=>b.game==="quintzee",triShortcut:mocks.shortcut,takeTwoShortcut:mocks.takeTwoShortcut,tripFlipShortcut:mocks.tripFlipShortcut}));
import handler from '../../../api/arcade';
async function request(headers:Record<string,string>={},body:unknown={op:'state'},method='POST'){
 const req=Object.assign(Readable.from([]),{method,headers:{host:'holm357.com',...headers},body});
 const res={statusCode:200,setHeader:vi.fn(),end:vi.fn()};
 await handler(req as any,res as any);return {status:res.statusCode,body:JSON.parse(res.end.mock.calls[0][0])};
}
beforeEach(()=>{
 vi.clearAllMocks();
 vi.stubEnv('RUN21_SUPABASE_URL','https://xvhmbuppghwmwpwrkzao.supabase.co');
 vi.stubEnv('RUN21_SUPABASE_SERVICE_ROLE_KEY','test-only');
 mocks.getUser.mockResolvedValue({data:{user:{id:'verified-user'}},error:null});
 const chain={select:()=>chain,eq:()=>chain,single:async()=>({data:{username:'Verified'}})};
 mocks.shortcut.mockReturnValue(false);mocks.takeTwoShortcut.mockReturnValue(false);mocks.tripFlipShortcut.mockReturnValue(false);mocks.from.mockReturnValue(chain);mocks.createClient.mockReturnValue({auth:{getUser:mocks.getUser},from:mocks.from,rpc:mocks.rpc});
 mocks.operation.mockResolvedValue({verified:true});
});
describe('Arcade HTTP authentication boundary',()=>{
 it('skips only redundant Take 2 display-name reads after fresh bearer verification',async()=>{
  mocks.takeTwoShortcut.mockReturnValue(true);const body={op:'action',game:'take-two',userId:'forged'};
  expect((await request({authorization:'Bearer valid'},body)).status).toBe(200);expect(mocks.getUser).toHaveBeenCalledWith('valid');expect(mocks.from).not.toHaveBeenCalled();expect(mocks.operation).toHaveBeenCalledWith(expect.any(Function),'verified-user','You',body);
 });
 it.each(['boxdrop','quintzee','mega-card-golf'])('skips the unused %s profile read while authenticating the request',async game=>{
  expect((await request({authorization:'Bearer valid'},{game,op:'action'})).status).toBe(200);
  expect(mocks.getUser).toHaveBeenCalledWith('valid');expect(mocks.from).not.toHaveBeenCalled();
 });
 it('overlaps the Run21 display-name lookup with authority while retaining the same resolved name',async()=>{
  let resolve!:(v:any)=>void;const chain={select:()=>chain,eq:()=>chain,single:()=>new Promise(r=>{resolve=r;})};mocks.from.mockReturnValue(chain);
  const response=request({authorization:'Bearer valid'},{op:'action',game:'run21'});
  await vi.waitFor(()=>expect(mocks.operation).toHaveBeenCalledTimes(1));
  const name=mocks.operation.mock.calls[0][2];expect(name).toBeInstanceOf(Promise);
  resolve({data:{username:'Verified'}});await expect(name).resolves.toBe('Verified');expect((await response).status).toBe(200);
 });
 it('skips only the display-name query on the qualified shortcut while retaining fresh authentication',async()=>{
  mocks.shortcut.mockReturnValue(true);const body={op:'action',game:'tri-towers',userId:'forged'};
  expect((await request({authorization:'Bearer valid'},body)).status).toBe(200);expect(mocks.getUser).toHaveBeenCalledWith('valid');expect(mocks.from).not.toHaveBeenCalled();expect(mocks.operation).toHaveBeenCalledWith(expect.any(Function),'verified-user','You',body);
 });
 it('marks a lost database response uncertain while preserving known SQL rejection messages',async()=>{
  mocks.shortcut.mockReturnValue(true);mocks.operation.mockImplementation((rpc:any)=>rpc('arcade_tri_step',{}));mocks.rpc.mockResolvedValue({error:{code:'',message:'Failed to fetch'},status:0});
  expect((await request({authorization:'Bearer valid'},{game:'tri-towers'})).status).toBe(503);
  mocks.rpc.mockResolvedValue({error:{code:'42501',message:'arcade:forbidden'},status:403});const rejected=await request({authorization:'Bearer valid'},{game:'tri-towers'});expect(rejected.status).toBe(409);expect(rejected.body.error).toBe('arcade:forbidden');
 });
 it('rejects anonymous requests before creating a privileged client',async()=>{
  expect((await request()).status).toBe(401);expect(mocks.createClient).not.toHaveBeenCalled();
 });
 it('rejects a foreign origin before authentication',async()=>{
  expect((await request({origin:'https://elsewhere.example',authorization:'Bearer valid'})).body.error).toBe('arcade:origin');expect(mocks.getUser).not.toHaveBeenCalled();
 });
 it('checks the supplied bearer with fresh auth and rejects revoked credentials',async()=>{
  mocks.getUser.mockResolvedValue({data:{user:null},error:Error('revoked')});
  expect((await request({authorization:'Bearer revoked'})).status).toBe(401);
  expect(mocks.getUser).toHaveBeenCalledWith('revoked');expect(mocks.operation).not.toHaveBeenCalled();
 });
 it('uses verified identity even if the browser submits another owner or score',async()=>{
  const body={op:'action',userId:'forged',score:999999};
  expect((await request({authorization:'Bearer valid',origin:'https://holm357.com'},body)).body).toEqual({verified:true});
  expect(mocks.operation).toHaveBeenCalledWith(expect.any(Function),'verified-user','Verified',body);
 });
 it('rejects oversized requests and unavailable authority without leaking secrets',async()=>{
  expect((await request({authorization:'Bearer valid'},'x'.repeat(4097))).body.error).toBe('arcade:request_size');
  vi.stubEnv('RUN21_SUPABASE_URL','https://wrong.example');
  expect((await request({authorization:'Bearer valid'})).status).toBe(503);expect(mocks.operation).not.toHaveBeenCalled();
 });
 it('admits a bounded Run21 batch after fresh Auth without widening other game request limits',async()=>{
  const actions=Array.from({length:40},()=>({requestId:'x'.repeat(36),intent:{type:'place',column:0},roundId:'r'.repeat(36)}));
  expect((await request({authorization:'Bearer valid'},{game:'run21',op:'fast_actions',actions})).status).toBe(200);
  expect(mocks.getUser).toHaveBeenCalledWith('valid');
  expect((await request({authorization:'Bearer valid'},{game:'tri-towers',op:'fast_actions',actions})).body.error).toBe('arcade:request_size');
  expect((await request({authorization:'Bearer valid'},{game:'run21',op:'fast_actions',padding:'x'.repeat(65536)})).body.error).toBe('arcade:request_size');
 });
});
