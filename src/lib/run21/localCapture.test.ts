// @vitest-environment jsdom
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {authorizeRun21Capture,beginRun21Placement,clearRun21Capture,exportRun21Capture,finishRun21Capture,observeRun21CaptureRound,run21CaptureAttempt,run21CaptureInput,run21CaptureMark,run21CaptureScope,run21CaptureState,startRun21Capture} from './localCapture';
const mock=vi.hoisted(()=>({session:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{auth:{getSession:mock.session}}}));
import {delayedRequest} from '@/lib/delayed/client';
const id='00000000-0000-4000-8000-000000000001',scope=run21CaptureScope('private-child',3);
let now=100;
const data=()=>JSON.parse(exportRun21Capture());
beforeEach(()=>{now=100;vi.spyOn(performance,'now').mockImplementation(()=>now);authorizeRun21Capture(true);clearRun21Capture();});
afterEach(()=>{authorizeRun21Capture(false);vi.restoreAllMocks();vi.unstubAllGlobals();});
function begin(){startRun21Capture();now+=10;run21CaptureInput(scope,now,'pointer');now+=20;run21CaptureInput(scope,now,'click');beginRun21Placement(scope,id);now+=5;run21CaptureMark(id,'clientPending');}
describe('bounded local capture',()=>{
 it('requires authorization and explicit opt-in; retains no identity or payload fields',()=>{
  beginRun21Placement(scope,id);expect(data().placements).toEqual([]);
  authorizeRun21Capture(false);expect(startRun21Capture()).toBe(false);
  authorizeRun21Capture(true);begin();
  const attempt=run21CaptureAttempt(id)!;attempt.mark('headers','secret token user@example.com');attempt.mark('bodyJson');
  expect(data().placements[0].attempts[0].serverRequestId).toBeNull();
  expect(exportRun21Capture()).not.toMatch(/private-child|userId|token|opponent|cards|deck|localStorage|sessionStorage/);
 });
 it('stops at the captured round only and clears on access loss',()=>{
  begin();finishRun21Capture('other-round');expect(run21CaptureState().active).toBe(true);
  finishRun21Capture(scope);expect(run21CaptureState().status).toBe('complete');
  beginRun21Placement(scope,'00000000-0000-4000-8000-000000000002');expect(data().placements).toHaveLength(1);
  run21CaptureMark(id,'confirmedDOM');expect(data().placements[0].marksMs.confirmedDOM).toBeDefined();
  authorizeRun21Capture(false);expect(data().placements).toEqual([]);
 });
 it('also stops a round with no placements',()=>{startRun21Capture();observeRun21CaptureRound(scope);finishRun21Capture(scope);expect(run21CaptureState()).toMatchObject({status:'complete',placements:0,active:false});});
 it('bounds placements and retry attempts without changing requests',()=>{
  begin();for(let n=0;n<10;n++)run21CaptureAttempt(id);expect(data().placements[0].attempts).toHaveLength(4);
  for(let n=2;n<=70;n++)beginRun21Placement(scope,`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`);
  expect(data().placements).toHaveLength(64);expect(run21CaptureState().status).toBe('limited');
 });
 it('stops an abandoned capture after twenty minutes',()=>{
  vi.useFakeTimers();startRun21Capture();vi.advanceTimersByTime(20*60*1000);expect(run21CaptureState().status).toBe('limited');vi.useRealTimers();
 });
 it('locates controlled stalls in each admission/render boundary',()=>{
  begin();const a=run21CaptureAttempt(id)!;now+=1;a.mark('sessionEnd');now+=2400;a.mark('dispatch');now+=1;a.mark('headers');now+=1;a.mark('bodyJson');
  now+=2000;run21CaptureMark(id,'admissionStart');now+=2100;run21CaptureMark(id,'admitted');now+=2200;run21CaptureMark(id,'confirmedDOM');now+=2300;run21CaptureMark(id,'paintOpportunity');
  expect(data().placements[0].durationsMs).toMatchObject({tapToClick:20,clickToPending:5,responseToAdmission:2000,admission:2100,admissionToDOM:2200,DOMToPaintOpportunity:2300});
  expect(data().placements[0].attempts[0].durationsMs.sessionToDispatch).toBe(2400);
 });
 it.each(['session','headers','body'] as const)('measures an actual client %s stall without an extra send',async phase=>{
  begin();mock.session.mockImplementation(async()=>{now+=phase==='session'?2000:10;return {data:{session:{access_token:'secret'}}};});
  const fetch=vi.fn(async()=>{now+=phase==='headers'?2100:20;return {ok:true,headers:new Headers({'x-vercel-id':'cle1::abcd-1234'}),json:async()=>{now+=phase==='body'?2200:30;return {revision:2};}};});vi.stubGlobal('fetch',fetch);
  expect(await delayedRequest({game:'run21',op:'action',requestId:id})).toEqual({revision:2});expect(fetch).toHaveBeenCalledTimes(1);
  const timings=data().placements[0].attempts[0];expect(timings.durationsMs).toMatchObject({session:phase==='session'?2000:10,fetchToHeaders:phase==='headers'?2100:20,bodyAndJSON:phase==='body'?2200:30});
  expect(timings.serverRequestId).toBe('cle1::abcd-1234');expect(exportRun21Capture()).not.toContain('secret');
 });
 it('records recovery as another attempt on the same command, without retrying itself',async()=>{
  begin();mock.session.mockResolvedValue({data:{session:{access_token:'secret'}}});let reads=0;
  const fetch=vi.fn(async()=>({ok:true,headers:new Headers(),json:async()=>{if(++reads===1)throw Error('private body');return {revision:2};}}));vi.stubGlobal('fetch',fetch);
  const command={game:'run21',op:'action',requestId:id};await expect(delayedRequest(command)).rejects.toThrow('private body');expect(fetch).toHaveBeenCalledTimes(1);
  await delayedRequest(command);expect(data().placements[0].attempts.map((a:any)=>a.outcome)).toEqual(['failed','response']);expect(exportRun21Capture()).not.toContain('private body');
 });
});
