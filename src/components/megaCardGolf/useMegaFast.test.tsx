// @vitest-environment jsdom
import {act,cleanup,renderHook} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {INITIAL_COURSES,MEGA_ANYTIME_STAND_PAT_RULESET} from '@/lib/megaCardGolf/config';
import {createRun,projectRun,applyIntent} from '@/lib/megaCardGolf/engine';
import {useMegaFast} from './useMegaFast';

vi.mock('@/lib/megaCardGolf/fast',async original=>({...await original<typeof import('@/lib/megaCardGolf/fast')>(),
 openHole:async()=>Array.from({length:52},(_,i)=>i)}));
afterEach(()=>{cleanup();sessionStorage.clear();});
const deck=Array.from({length:52},(_,i)=>i);
const run=createRun('game','me',{...INITIAL_COURSES[0],holes:1},[deck],0,MEGA_ANYTIME_STAND_PAT_RULESET);
const envelope={roundId:'mega/1:me:game:1',segment:1,ack:0,iv:'',key:'key-value',ciphertext:'cipher-value'};
const base=projectRun(run,100);
it('can draw and replace before any reply, with one send in flight and no terminal authority',async()=>{
 const send=vi.fn();
 const ui=renderHook(({v,pending})=>useMegaFast(v,envelope,'me',120,pending,true,send),{initialProps:{v:base,pending:false}});
 await act(async()=>{});
 act(()=>{expect(ui.result.current.act({type:'open',indices:[0]})).toBe(true);expect(ui.result.current.act({type:'open',indices:[0]})).toBe(false);});
 ui.rerender({v:base,pending:true});
 act(()=>{ui.result.current.act({type:'open',indices:[1]});});
 act(()=>{ui.result.current.act({type:'draw'});});
 expect(ui.result.current.view?.pending).toBe(6);
 act(()=>{ui.result.current.act({type:'replace',index:4});});
 expect(ui.result.current.view?.cards[4]).toBe(6);
 act(()=>{ui.result.current.act({type:'stand-pat'});});
 expect(ui.result.current.blocked).toBe(true);expect(ui.result.current.view?.results).toEqual([]);
 expect(send).toHaveBeenCalledTimes(1);
 expect(JSON.stringify(sessionStorage)).not.toMatch(/cipher-value|key-value|deck|cards/);
 ui.rerender({v:projectRun(applyIntent(run,{type:'open',indices:[0]},120),121),pending:false});
 expect(send).toHaveBeenCalledTimes(2);
 expect(send.mock.calls[1][0]).toMatchObject({from:1,actions:[{type:'open',indices:[1]},{type:'draw'},{type:'replace',index:4},{type:'stand-pat'}]});
});
it('reloads only compatible intents and yields to a conflicting device',async()=>{
 const send=vi.fn(),mount=()=>renderHook(v=>useMegaFast(v,envelope,'me',120,false,true,send),{initialProps:base});
 const ui=mount();await act(async()=>{});act(()=>{ui.result.current.act({type:'open',indices:[0]});});ui.unmount();
 const next=mount();await act(async()=>{});expect(next.result.current.view?.cards[0]).toBe(0);
 next.rerender(projectRun(applyIntent(run,{type:'open',indices:[2]},120),121));
 expect(next.result.current.view?.cards).toEqual([null,null,2,null,null,null]);
 expect(next.result.current.buffered).toBe(false);
});
