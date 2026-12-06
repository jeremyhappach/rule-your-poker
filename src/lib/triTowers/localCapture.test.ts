// @vitest-environment jsdom
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {authorizeTriCapture,beginTriAction,cancelTriCaptureInput,bindTriCommand,clearTriCapture,exportTriCapture,startTriCapture,stopTriCapture,triCaptureInput,triCaptureMark,triCaptureMotion,triCaptureState} from './localCapture';
import {authorizeConnectivity,connectivityMark,exportConnectivity,startConnectivity} from '@/lib/connectivity/diagnostics';
const mock=vi.hoisted(()=>({session:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{auth:{getSession:mock.session}}}));
import {delayedRequest} from '@/lib/delayed/client';
const id=(n=1)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
let now=100,serial=0,frames:Map<number,FrameRequestCallback>;
const data=()=>JSON.parse(exportTriCapture());
function frame(ms=16){now+=ms;const pending=[...frames.values()];frames.clear();pending.forEach(fn=>fn(now));}
function begin(n=1){const intent={type:'remove',index:22,rank:'secret-rank',score:987654,playerName:'private-player',matchId:'private-match'};triCaptureInput('card-play','pointer',now);now+=10;triCaptureInput('card-play','click',now);beginTriAction(intent,'card-play');bindTriCommand(intent,id(n));return intent;}
beforeEach(()=>{vi.useFakeTimers();now=100;serial=0;frames=new Map();vi.spyOn(performance,'now').mockImplementation(()=>now);vi.stubGlobal('requestAnimationFrame',(cb:FrameRequestCallback)=>{frames.set(++serial,cb);return serial;});vi.stubGlobal('cancelAnimationFrame',(n:number)=>frames.delete(n));authorizeTriCapture(true);clearTriCapture();});
afterEach(()=>{authorizeTriCapture(false);authorizeConnectivity(false);vi.restoreAllMocks();vi.unstubAllGlobals();vi.useRealTimers();});
it('is off by default, does no recurring work when off, and requires authorization',()=>{
 begin();expect(data().actions).toEqual([]);expect(frames.size).toBe(0);expect(vi.getTimerCount()).toBe(0);
 authorizeTriCapture(false);expect(startTriCapture()).toBe(false);
 authorizeTriCapture(true);startTriCapture();expect(frames.size).toBe(0);expect(vi.getTimerCount()).toBe(1);
});
it('limits to 64 actions, four attempts, 48 animation spans and eight longest gaps',()=>{
 startTriCapture();for(let n=1;n<=70;n++)begin(n);expect(data().actions).toHaveLength(64);
 for(let n=1;n<=8;n++)connectivityMark('start','tri-towers',id(),id(n+100));
 for(let n=0;n<60;n++){triCaptureMotion(id(),'score',true);triCaptureMotion(id(),'score',false);frame(60);}
 expect(data().actions[0].attempts).toHaveLength(4);expect(data().actions[0].animations).toHaveLength(48);
 expect(data().actions[0].frames.longest).toHaveLength(8);expect(data().actions[0].frames.longGaps).toBe(60);
 frame(31000);expect(triCaptureState()).toMatchObject({active:false,status:'limit'});expect(frames.size).toBe(0);expect(vi.getTimerCount()).toBe(0);
});
it.each(['stop','clear','disable','time-limit'])('cleans observers, timers and frames on %s and ignores late marks',reason=>{
 startTriCapture();begin();triCaptureMotion(id(),'transition',true);
 if(reason==='stop')stopTriCapture();else if(reason==='clear')clearTriCapture();else if(reason==='disable')authorizeTriCapture(false);else vi.advanceTimersByTime(20*60*1000);
 const frozen=exportTriCapture();expect(triCaptureState().active).toBe(false);expect(frames.size).toBe(0);expect(vi.getTimerCount()).toBe(0);
 now+=100;connectivityMark('start','tri-towers',id(),id(10));triCaptureMark(id(),'confirmedDOM');document.dispatchEvent(new Event('visibilitychange'));expect(exportTriCapture()).toBe(frozen);
});
it('records two frames as an opportunity, summarizes long gaps, and stops sampling after the animation tail',()=>{
 startTriCapture();begin();triCaptureMark(id(),'accepted');triCaptureMark(id(),'confirmedDOM');triCaptureMotion(id(),'score',true);
 frame(16);expect(data().actions[0].marksMs.paintOpportunity).toBeUndefined();frame(80);expect(data().actions[0].durationsMs.DOMToPaintOpportunity).toBe(96);
 triCaptureMotion(id(),'score',false);frame(251);expect(frames.size).toBe(0);
 expect(data().actions[0].frames.maxGapMs).toBe(251);expect(data().note).toContain('not proof of physical pixels');
});
it('excludes hidden intervals from frame gaps and marks interrupted visibility',()=>{
 startTriCapture();begin();frame();vi.spyOn(document,'hidden','get').mockReturnValue(true);document.dispatchEvent(new Event('visibilitychange'));expect(frames.size).toBe(0);
 now+=5000;vi.spyOn(document,'hidden','get').mockReturnValue(false);document.dispatchEvent(new Event('visibilitychange'));frame();
 expect(data().actions[0].hidden).toBe(true);expect(data().actions[0].frames.maxGapMs).toBeLessThan(100);
});
it('keeps rapid queued actions separate using object identity; exports no intent, card, score, player or match data',()=>{
 startTriCapture();const a=begin(),b={type:'remove',index:23};now+=10;triCaptureInput('card-play','click',now);beginTriAction(b,'card-play');now+=500;bindTriCommand(b,id(2));
 expect(data().actions.map((r:any)=>r.requestId)).toEqual([id(),id(2)]);expect(data().actions[1].durationsMs.clickToRequestAdmission).toBe(500);
 expect(a.index).toBe(22);expect(exportTriCapture()).not.toMatch(/secret-rank|987654|private-player|private-match|"index"|"rank"|"score"\s*:987|"matchId"|"playerName"|"payload"/);
});
it('uses the same request/attempt/server IDs and network marks as Connectivity without another fetch or diagnostic header',async()=>{
 startTriCapture();begin();mock.session.mockImplementation(async()=>{now+=8;return {data:{session:{access_token:'private-token'}}};});
 const fetch=vi.fn(async(_input:unknown,_init?:RequestInit)=>{now+=450;return {ok:true,headers:new Headers({'x-ptown-request-id':id(99)}),json:async()=>{now+=3;return {score:123,card:51};}};});vi.stubGlobal('fetch',fetch);
 const result=await delayedRequest({game:'tri-towers',op:'action',requestId:id(),matchId:'private-match',intent:{type:'remove',index:22}});
 expect(result).toEqual({score:123,card:51});expect(fetch).toHaveBeenCalledTimes(1);const options=fetch.mock.calls[0][1] as any;
 expect(options.headers['x-ptown-diagnostics']).toBeUndefined();const a=data().actions[0].attempts[0];expect(a.attemptId).toBe(options.headers['x-ptown-attempt']);expect(a.serverId).toBe(id(99));expect(a.durationsMs).toEqual({session:8,fetchToHeaders:450,bodyAndJSON:3});expect(exportTriCapture()).not.toMatch(/private-token|private-match|"card"|"score":123/);
 authorizeConnectivity(true);startConnectivity();await delayedRequest({game:'tri-towers',op:'action',requestId:id()});
 const exported=JSON.parse(exportConnectivity()).events,second=data().actions[0].attempts[1];expect(exported.find((e:any)=>e.phase==='headers')).toMatchObject({requestId:id(),attemptId:second.attemptId,serverId:second.serverId});
});
it('captures failures and immutable retries without initiating them or mixing other games',async()=>{
 startTriCapture();begin();mock.session.mockResolvedValue({data:{session:{access_token:'secret'}}});const fetch=vi.fn().mockRejectedValueOnce(Error('private failure')).mockResolvedValue({ok:true,headers:new Headers(),json:async()=>({ok:true})});vi.stubGlobal('fetch',fetch);
 const body={game:'tri-towers',op:'action',requestId:id()};await expect(delayedRequest(body)).rejects.toThrow('private failure');expect(fetch).toHaveBeenCalledTimes(1);
 await delayedRequest(body);connectivityMark('start','run21',id(),id(55));expect(data().actions[0].attempts).toHaveLength(2);expect(data().actions[0].attempts[0].marksMs.failure).toBeDefined();expect(exportTriCapture()).not.toContain('private failure');expect(fetch).toHaveBeenCalledTimes(2);
});

it('cancels an abandoned pointer and resumes bounded frames for a late accepted recovery',()=>{
 startTriCapture();triCaptureInput('card-play','pointer',now);cancelTriCaptureInput();expect(frames.size).toBe(0);
 const intent={};triCaptureInput('card-play','click',now);beginTriAction(intent,'card-play');bindTriCommand(intent,id());expect(data().actions[0].marksMs.pointer).toBeUndefined();
 triCaptureMotion(id(),'transition',true);frame(31000);expect(frames.size).toBe(0);expect(data().actions[0].animations[0].interrupted).toBe(true);
 triCaptureMark(id(),'accepted');triCaptureMark(id(),'confirmedDOM');frame();frame();expect(data().actions[0].marksMs.paintOpportunity).toBeDefined();frame(251);expect(frames.size).toBe(0);
});
