// @vitest-environment jsdom
import {act,cleanup,renderHook} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {finalWordsFixture,viewer,opponent} from '@/lib/delayed/wordsFinalReview.fixture';
import {reviewSchedule} from '@/lib/delayed/reviewPresentation';
import {visibleBoard} from '@/lib/ptownWords/presentation';
import {useWordsHandoff} from './useWordsHandoff';
const rpc=vi.hoisted(()=>vi.fn());
vi.mock('@/lib/delayed/client',()=>({delayedRpc:rpc}));
const fixture=()=>{const f=finalWordsFixture(),event={...f.events[2],beforeScore:376,afterScore:384};return {event,entry:{...f.snapshot,finished:false,phase:'playing' as const,terminal:undefined,preAdjustmentScores:undefined,movePresentation:undefined,activePlayerId:viewer,canAct:true,playDeadline:null,board:f.snapshot.board.map((t,i)=>i===113?null:t),scores:{[viewer]:246,[opponent]:376}}};};
beforeEach(()=>{vi.useFakeTimers();Object.defineProperty(document,'hidden',{value:false,configurable:true});Object.defineProperty(navigator,'onLine',{value:true,configurable:true});rpc.mockReset();});
afterEach(()=>{cleanup();vi.useRealTimers();});
const advance=async(ms:number)=>act(async()=>{await vi.advanceTimersByTimeAsync(ms);});
it('holds one real board through notice, reveal, score, zoom-out and Your Turn; ACK precedes command admission',async()=>{
 const {entry,event}=fixture();rpc.mockImplementation(async(name:string)=>name==='delayed_reviews'?{events:[event],turnReviewId:event.id,revealedThrough:3}:{});
 const {result}=renderHook(()=>useWordsHandoff(entry,true));await advance(0);
 expect(result.current.board.identity).toBe(entry.identity);expect(result.current.board.rack).toBe(entry.rack);
 expect(result.current.camera).toBe('full');expect(result.current.announcement).toBe("Opponent's Turn");expect(visibleBoard(result.current.board,result.current.now)[113]).toBeNull();
 await advance(2999);expect(result.current.camera).toBe('full');expect(result.current.acknowledged).toBe(false);
 await advance(901);expect(result.current.camera).toBe('focus');expect(result.current.ready).toBe(false);
 await advance(reviewSchedule(event,true).presentationEnd);expect(result.current.camera).toBe('full');expect(result.current.acknowledged).toBe(true);expect(result.current.ready).toBe(false);
 await advance(900);expect(result.current.announcement).toBe('Your Turn');
 await advance(2999);expect(result.current.ready).toBe(false);await advance(101);expect(result.current.ready).toBe(true);
 expect(rpc.mock.calls.filter(([name])=>name==='delayed_review_ack')).toHaveLength(1);
});
it('retains the inspected board during a slow review read and never admits play after a failed ACK',async()=>{
 const {entry,event}=fixture();let release!:(value:unknown)=>void;
 rpc.mockImplementation((name:string)=>name==='delayed_reviews'?new Promise(resolve=>release=resolve):name==='delayed_review_ack'?Promise.reject(Error('Offline')):Promise.resolve({}));
 const {result}=renderHook(()=>useWordsHandoff(entry,true));await advance(5000);expect(result.current.board).toBe(entry);expect(result.current.ready).toBe(false);
 await act(async()=>release({events:[event],turnReviewId:event.id}));await advance(20000);
 expect(result.current.error).toContain('Unable to confirm');expect(result.current.ready).toBe(false);expect(result.current.acknowledged).toBe(false);
 rpc.mockResolvedValue({});await act(async()=>result.current.retry());await advance(0);expect(result.current.ready).toBe(true);
});
it('pauses the handoff off the board tab without acknowledgment or timer admission',async()=>{
 const {entry,event}=fixture();rpc.mockResolvedValue({events:[event],turnReviewId:event.id});
 const ui=renderHook(({active})=>useWordsHandoff(entry,active),{initialProps:{active:true}});await advance(2000);
 ui.rerender({active:false});await advance(30000);expect(ui.result.current.ready).toBe(false);expect(rpc.mock.calls.some(([name])=>name==='delayed_review_ack')).toBe(false);
 ui.rerender({active:true});await advance(20000);expect(ui.result.current.ready).toBe(true);
});

it('accepts the same in-flight ACK when the viewer leaves and returns to the board',async()=>{
 const {entry,event}=fixture();let release!:(value:unknown)=>void;
 rpc.mockImplementation((name:string)=>name==='delayed_reviews'?Promise.resolve({events:[event],turnReviewId:event.id}):name==='delayed_review_ack'?new Promise(resolve=>release=resolve):Promise.resolve({}));
 const ui=renderHook(({active})=>useWordsHandoff(entry,active),{initialProps:{active:true}});await advance(0);await advance(20000);
 expect(release).toBeTypeOf('function');ui.rerender({active:false});ui.rerender({active:true});
 await act(async()=>release({}));await advance(0);expect(ui.result.current.ready).toBe(true);
 expect(rpc.mock.calls.filter(([name])=>name==='delayed_review_ack')).toHaveLength(1);
});

it('skips a pass with no count-up immediately and admits the turn only after ACK',async()=>{
 const {entry,event}=fixture();const pass={...event,receipt:{...event.receipt,move:{action:'pass'}}};
 let release!:()=>void;
 rpc.mockImplementation(async name=>name==='delayed_reviews'?{events:[pass],turnReviewId:event.id}:name==='delayed_review_ack'?new Promise<void>(r=>release=r):{});
 const {result}=renderHook(()=>useWordsHandoff(entry,true));await advance(0);
 act(()=>{result.current.skip!();result.current.skip!();});
 expect(result.current.ready).toBe(false);expect(result.current.board.movePresentation).toBeUndefined();
 await act(async()=>release());expect(result.current.ready).toBe(true);
 await advance(12000);expect(rpc.mock.calls.filter(c=>c[0]==='delayed_review_ack')).toHaveLength(1);
});
