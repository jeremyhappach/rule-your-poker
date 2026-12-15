// @vitest-environment jsdom
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {DelayedTurn} from './DelayedTurn';
import rules from '@/lib/triTowers/rules-v4.json';
import {fastVisible,predictFastMove,type FastBoard} from '@/lib/triTowers/fastRules';
import {IndexedFastJournal} from '@/lib/triTowers/fastJournal';
import * as crypto from '@/lib/triTowers/fastCrypto';

type Channel={status:(status:string)=>void;change:(row:unknown)=>void};
const mock=vi.hoisted(()=>({channels:[] as Channel[],request:vi.fn()}));
vi.mock('@/lib/delayed/client',async original=>({...await original<typeof import('@/lib/delayed/client')>(),delayedRequest:mock.request}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{
 channel:()=>{
  const callbacks={} as Channel;
  mock.channels.push(callbacks);
  const channel={
   on:(_event:string,_filter:unknown,fn:Channel['change'])=>{callbacks.change=fn;return channel;},
   subscribe:(fn:Channel['status'])=>{callbacks.status=fn;return channel;},
  };
  return channel;
 },
 removeChannel:vi.fn(),
}}));
vi.mock('@/lib/delayed/playingPresence',()=>({usePlayingPresence:()=>false,roundGameplayRunning:()=>false}));
vi.mock('@/lib/delayed/preparedTransition',()=>({prepareAsyncTransition:vi.fn()}));
vi.mock('@/lib/canonicalShell/FullscreenGameShell',()=>({FullscreenGameShell:({children}:any)=><main>{children}</main>}));
vi.mock('@/lib/audio/platformAudio',()=>({platformAudio:{follow:()=>vi.fn(),present:vi.fn()}}));
vi.mock('@/components/PlayingCard',()=>({PlayingCard:()=>null}));

const board:FastBoard={rules:{...rules,version:'tri-towers/5'},deck:Array.from({length:52},(_,i)=>i),removed:[],
 cursor:29,waste:17,score:100,scoreBefore:0,run:0,highRun:0,phase:'playing',deadline:130000,event:{label:'Stock drawn',points:0}};
const snapshot=()=>({id:'child',matchId:'match',game:'tri-towers',config:board.rules,revision:1,segment:1,round:1,
 actor:'me',board:fastVisible(board),totals:{me:0,other:0},terminal:false,held:false,expiresAt:new Date(129600000).toISOString(),
 serverAt:10000,ownResults:[],winner:null,result:null});
const turn=(entryConfirmed=false)=><MemoryRouter><DelayedTurn childId="child" matchId="match" userId="me" entryConfirmed={entryConfirmed}/></MemoryRouter>;
const stock=()=>screen.getByRole('button',{name:/Draw stock/}) as HTMLButtonElement;
const channel=()=>mock.channels.at(-1)!;
const flush=()=>act(async()=>{await Promise.resolve();});
const tick=(ms:number)=>act(async()=>{await vi.advanceTimersByTimeAsync(ms);});
const online=(value:boolean)=>Object.defineProperty(navigator,'onLine',{configurable:true,value});
const visible=(value:boolean)=>Object.defineProperty(document,'hidden',{configurable:true,value:!value});
function deferred(){
 let resolve!:(v:unknown)=>void,reject!:(e:Error)=>void;
 const promise=new Promise((ok,no)=>{resolve=ok;reject=no;});
 return {promise,resolve,reject};
}
beforeEach(()=>{
 vi.useFakeTimers({toFake:['setInterval','clearInterval','setTimeout','clearTimeout','Date','performance']});
 vi.setSystemTime(10000);
 vi.stubGlobal('ResizeObserver',class{observe(){}disconnect(){}unobserve(){}});
 vi.stubGlobal('matchMedia',()=>({matches:false,addEventListener(){},removeEventListener(){}}));
 online(true);visible(true);sessionStorage.clear();mock.channels.length=0;
 mock.request.mockReset().mockImplementation(async()=>snapshot());
});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();vi.useRealTimers();});

it.each(['CHANNEL_ERROR','TIMED_OUT'])('checks authority once in the background on %s and catches up on rejoin',async status=>{
 render(turn());await flush();const original=stock();
 const check=deferred();mock.request.mockClear().mockReturnValueOnce(check.promise);
 act(()=>{channel().status(status);channel().status('TIMED_OUT');channel().status('CHANNEL_ERROR');});
 expect(mock.request).toHaveBeenCalledTimes(1);
 expect(mock.request.mock.calls[0][0].op).toBe('state');
 expect(stock()).toBe(original);expect(stock().disabled).toBe(false);expect(screen.queryByRole('alert')).toBeNull();
 await act(async()=>check.resolve(snapshot()));await tick(5000);
 expect(mock.request).toHaveBeenCalledTimes(1);
 mock.request.mockResolvedValueOnce({...snapshot(),revision:2,held:true});
 await act(async()=>channel().status('SUBSCRIBED'));
 expect(mock.request).toHaveBeenCalledTimes(2);expect(stock().disabled).toBe(true);
});

it('retires late status and row callbacks even when the same child is subscribed again',async()=>{
 const ui=render(turn());await flush();const old=channel();
 const oldRead=deferred();
 mock.request.mockReturnValueOnce(oldRead.promise);
 act(()=>old.change({new:{match_id:'match'}}));
 ui.rerender(turn(true));await flush();expect(channel()).not.toBe(old);
 await act(async()=>channel().status('SUBSCRIBED'));mock.request.mockClear();
 await act(async()=>oldRead.reject(Error('retired read')));
 await act(async()=>{old.status('CHANNEL_ERROR');old.status('SUBSCRIBED');old.change({new:{match_id:'match'}});});
 expect(mock.request).not.toHaveBeenCalled();expect(stock().disabled).toBe(false);
 expect(screen.queryByRole('alert')).toBeNull();
 await act(async()=>channel().change({new:{match_id:'match'}}));expect(mock.request).toHaveBeenCalledTimes(1);
});

it('blocks on an actual failed check and requires an admitted snapshot to restore play',async()=>{
 render(turn());await flush();
 mock.request.mockRejectedValueOnce(Error('Unable to verify turn'));
 await act(async()=>channel().status('CHANNEL_ERROR'));
 expect(screen.getByRole('alert').textContent).toContain('Unable to verify turn');expect(stock().disabled).toBe(true);
 mock.request.mockResolvedValueOnce({...snapshot(),revision:0});
 await act(async()=>channel().status('SUBSCRIBED'));expect(stock().disabled).toBe(true);
 await tick(1000);expect(stock().disabled).toBe(false);expect(screen.queryByRole('alert')).toBeNull();
});

it('waits for foreground and restores confirmed offline play only after a successful read',async()=>{
 render(turn());await flush();mock.request.mockClear();
 visible(false);act(()=>{document.dispatchEvent(new Event('visibilitychange'));channel().status('CHANNEL_ERROR');});
 await tick(3000);expect(mock.request).not.toHaveBeenCalled();
 online(false);act(()=>window.dispatchEvent(new Event('offline')));
 visible(true);act(()=>document.dispatchEvent(new Event('visibilitychange')));
 expect(stock().disabled).toBe(true);expect(mock.request).not.toHaveBeenCalled();
 const check=deferred();mock.request.mockReturnValueOnce(check.promise);
 online(true);act(()=>window.dispatchEvent(new Event('online')));
 expect(stock().disabled).toBe(true);await act(async()=>check.resolve(snapshot()));
 expect(stock().disabled).toBe(false);expect(mock.request).toHaveBeenCalledTimes(1);
});

it('does not retire, repeat or replace a pending server-enforced draw when the channel fails',async()=>{
 render(turn());await flush();const draw=deferred();mock.request.mockClear().mockReturnValueOnce(draw.promise);
 fireEvent.click(stock());await flush();
 await act(async()=>{channel().status('TIMED_OUT');channel().status('SUBSCRIBED');});
 expect(mock.request).toHaveBeenCalledTimes(1);
 const command=mock.request.mock.calls[0][0];expect(command.intent).toEqual({type:'draw'});
 await act(async()=>draw.reject(Error('reply lost')));
 expect(stock().disabled).toBe(true);
 mock.request.mockResolvedValueOnce({...snapshot(),revision:2,board:fastVisible(predictFastMove(board,{type:'draw'},10000))});
 await tick(1000);
 expect(mock.request.mock.calls.map(([body])=>body)).toEqual([command,command]);
 expect(screen.getByLabelText(/Draw stock, 22/)).toBeTruthy();expect(stock().disabled).toBe(false);
});

async function mountFast(){
 const fast={roundId:'round',segment:1,ack:0};
 const actions=[{type:'draw' as const}];
 vi.spyOn(crypto,'openFastEnvelope').mockImplementation(async envelope=>({board,actions:actions.slice(0,envelope.ack)}));
 vi.spyOn(IndexedFastJournal.prototype,'merge').mockImplementation(async(id,accepted)=>({id,actions:accepted}));
 vi.spyOn(IndexedFastJournal.prototype,'append').mockImplementation(async(id,before,move)=>({id,actions:[...before,move]}));
 mock.request.mockResolvedValueOnce({...snapshot(),triMode:'friendly_fast',fast});
 render(turn());await flush();expect(stock().disabled).toBe(false);
 mock.request.mockClear();
 return {ack:1,snapshot:{...snapshot(),triMode:'friendly_fast',fast:{...fast,ack:1},
  revision:2,board:fastVisible(predictFastMove(board,actions[0],11000))}};
}

it('keeps an in-flight Fast draw playable through a channel interruption and accepts its one reply',async()=>{
 const result=await mountFast(),save=deferred();
 mock.request.mockReturnValueOnce(save.promise);
 fireEvent.click(stock());await flush();await tick(1000);
 expect(mock.request.mock.calls[0][0]).toMatchObject({op:'fast_checkpoint',roundId:'round',actions:[{type:'draw'}]});
 act(()=>channel().status('CHANNEL_ERROR'));await tick(1500);
 expect(stock().disabled).toBe(false);expect(screen.queryByRole('alert')).toBeNull();
 await act(async()=>save.resolve(result));await tick(2000);
 expect(mock.request).toHaveBeenCalledTimes(1);expect(stock().disabled).toBe(false);
 expect(screen.getByLabelText(/Draw stock, 22/)).toBeTruthy();
});

it.each(['before','after'])('a failed background read arriving %s an accepted Fast save cannot strand the board',async order=>{
 const result=await mountFast();
 const check=deferred(),save=deferred();
 mock.request.mockReturnValueOnce(check.promise).mockReturnValueOnce(save.promise);
 act(()=>channel().status('CHANNEL_ERROR'));
 fireEvent.click(stock());await flush();await tick(1000);
 expect(mock.request.mock.calls.map(([body])=>body.op)).toEqual(['state','fast_checkpoint']);
 const failRead=()=>act(async()=>check.reject(Error('read failed')));
 if(order==='before'){await failRead();expect(stock().disabled).toBe(true);}
 await act(async()=>save.resolve(result));
 if(order==='after')await failRead();
 expect(stock().disabled).toBe(false);expect(screen.queryByRole('alert')).toBeNull();
 expect(screen.getByLabelText(/Draw stock, 22/)).toBeTruthy();
 expect(mock.request).toHaveBeenCalledTimes(2);
});
