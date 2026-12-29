// @vitest-environment jsdom
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {MemoryRouter,Route,Routes} from 'react-router-dom';
import {rack,version} from '@/lib/stick/engine.mjs';
import Stick from './Stick';
import {celebrateCanonicalWinner} from '@/lib/canonicalShell/winnerCelebration';
import {platformAudio} from '@/lib/audio/platformAudio';

const request=vi.hoisted(()=>vi.fn());
const draw=vi.hoisted(()=>vi.fn());
const frame=()=>draw.mock.lastCall?.[1];
vi.mock('@/lib/arcade/client',()=>({arcadeRequest:request}));
vi.mock('@/lib/audio/platformAudio',()=>({platformAudio:{present:vi.fn()}}));
vi.mock('@/lib/canonicalShell/winnerCelebration',()=>({celebrateCanonicalWinner:vi.fn()}));
vi.mock('@/lib/delayed/preparedTransition',()=>({prepareAsyncTransition:async()=>({asyncPrepared:{
 home:{lineup:[{id:'rack',game:'shootin-stick',terminal:true,revision:11}]}
}})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{}}));
vi.mock('./table.mjs',()=>({colors:[],draw,edge:92}));
vi.mock('@/lib/canonicalShell/FullscreenGameShell',()=>({
 FullscreenGameShell:({children}:{children:React.ReactNode})=><div>{children}<div data-canonical-felt-interaction-layer/></div>,
}));

const board={...rack('00112233'),groups:['SOLIDS','STRIPES'],breaking:false,hand:null};
const turn={version,id:'rack',matchId:'match',side:0,turn:0,visit:3,seq:8,board,stake:5,
 replay:[{actor:'other',label:'Wrong pocket or route'}],watched:1,shots:0};
const closed={...turn,seq:9,submit:true,shots:2,latest:{actor:'me',key:'miss',before:board,board,input:{action:'accept'},label:'Call missed'}};
const sent={...turn,seq:10,visit:4,turn:1,waiting:true,replay:[],watched:0};
const button=(name:string)=>screen.getByRole('button',{name}) as HTMLButtonElement;
const tap=(name:string)=>fireEvent.click(button(name));
const tick=async(ms=0)=>act(async()=>{await vi.advanceTimersByTimeAsync(ms)});
const ops=()=>request.mock.calls.map(([body])=>body.op);
async function mount(lobbyPath?:string,onReviewed?:()=>void){
 render(<MemoryRouter initialEntries={['/play']}><Routes>
  <Route path="/play" element={<Stick childId="rack" matchId="match" userId="me" {...{lobbyPath,onReviewed}}/>}/>
  <Route path="/delayed" element={<p>Async lobby</p>}/>
  <Route path="/delayed/match" element={<p>Match lineup</p>}/>
 </Routes></MemoryRouter>);
 await tick();
}
beforeEach(()=>{vi.useFakeTimers();vi.clearAllMocks();request.mockReset();sessionStorage.clear()});
afterEach(()=>{cleanup();vi.useRealTimers()});

it('keeps a visible aim through camera changes and clears it on an earned shot',async()=>{
 request.mockResolvedValue(turn);await mount();
 expect(frame().aim).toBe(false);
 tap('Shoot');tap('Fine aim right');
 const {angle}=frame();
 expect(frame().aim).toBe(true);
 tap('Explore');tap('Zoom in');tap('Return');
 expect(frame()).toMatchObject({aim:true,angle,call:null});
 expect(screen.queryByRole('button',{name:'Pull down for power'})).toBeNull();
 fireEvent.focus(window);await tick();
 expect(frame()).toMatchObject({aim:true,angle});
 request.mockResolvedValue({...turn,seq:turn.seq+1,shots:1});
 fireEvent.focus(window);await tick();
 expect(frame().aim).toBe(false);
 expect(ops()).toEqual(['state','state','state']);
});

it('does not invent an aim while placing the cue ball',async()=>{
 request.mockResolvedValue({...turn,board:{...board,hand:'any'}});await mount();
 tap('Shoot');tap('Place cue ball');
 expect(frame()).toMatchObject({place:true,aim:false});
 tap('Explore');
 expect(frame()).toMatchObject({place:false,aim:false});
 tap('Shoot');
 expect(frame()).toMatchObject({place:true,aim:false});
});

it('keeps the seven on Add route, confirms without playing and clears the call only on a new revision',async()=>{
 request.mockResolvedValue(turn);
 await mount();
 expect(button('Explore').getAttribute('aria-pressed')).toBe('true');
 tap('Shoot');
 expect(screen.getByRole('status').textContent).toContain('Opponent · Wrong pocket or route');
 for(const name of ['Call shot','Ball 7','bottom right','Add route','top rail'])tap(name);
 const label='Call 7 · top rail → bottom right';
 expect(screen.getByRole('status').textContent).toBe(label);
 expect(button('Confirm call').disabled).toBe(false);
 tap('Confirm call');
 expect(screen.queryByRole('dialog')).toBeNull();
 expect(button('Pull down for power').disabled).toBe(false);
 expect(ops()).toEqual(['state']);
 fireEvent.focus(window);await tick();
 expect(button(label)).toBeTruthy();
 request.mockResolvedValue({...turn,seq:9,shots:1,latest:{actor:'me',label:'Made 7 · shoot again'}});
 fireEvent.focus(window);await tick(5500);
 expect(button('Explore').getAttribute('aria-pressed')).toBe('true');
 tap('Shoot');
 expect(button('Call shot')).toBeTruthy();
 expect(button('Pull down for power').disabled).toBe(true);
 expect(ops()).toEqual(['state','state','state']);
});

it('hides a partial call while exploring and preserves it across Return and an equal revision',async()=>{
 request.mockResolvedValue(turn);await mount();
 expect(screen.queryByRole('button',{name:'English'})).toBeNull();
 expect(screen.queryByRole('button',{name:'Call shot'})).toBeNull();
 for(const name of ['Shoot','Call shot','Ball 7','bottom right','Add route','top rail','Explore','Zoom in','Return'])tap(name);
 expect(screen.queryByRole('dialog')).toBeNull();
 expect(button('Explore').getAttribute('aria-pressed')).toBe('true');
 fireEvent.focus(window);await tick();
 tap('Shoot');
 expect(button('Confirm call').disabled).toBe(false);
 tap('Confirm call');
 expect(button('Call 7 · top rail → bottom right')).toBeTruthy();
 expect(ops()).toEqual(['state','state']);
});

it('keeps incomplete kicks, pending deflections and wrong-group calls out of play',async()=>{
 request.mockResolvedValue(turn);await mount();tap('Shoot');
 for(const name of ['Call shot','Ball 11','bottom right'])tap(name);
 expect(button('Confirm call').disabled).toBe(true);
 for(const name of ['Ball 7','Add route','Start at cue','top rail'])tap(name);
 expect(button('Confirm call').disabled).toBe(true);
 tap('Ball 7');expect(button('Confirm call').disabled).toBe(false);
 tap('Off');expect(button('Confirm call').disabled).toBe(true);
 tap('Undo');expect(button('Confirm call').disabled).toBe(false);
 tap('Clear call');
 expect(button('Pull down for power').disabled).toBe(true);
 expect(ops()).toEqual(['state']);
});

it('submits a restored closed visit once and starts the five seconds only after acknowledgement',async()=>{
 let acknowledge!:(v:unknown)=>void;
 request.mockResolvedValueOnce(closed).mockImplementationOnce(()=>new Promise(resolve=>{acknowledge=resolve}));
 await mount();
 fireEvent.focus(window);await tick(6000);
 expect(ops()).toEqual(['state','submit']);
 expect(request.mock.calls[1][0]).toMatchObject({id:'rack',seq:9,mode:'async'});
 expect(screen.queryByText(/Submit turn|Back to Lobby/)).toBeNull();
 acknowledge(sent);await tick();
 expect(screen.getByRole('status').textContent).toContain('Call missed');
 fireEvent.focus(window);await tick(4999);
 expect(button('Back to Lobby')).toBeTruthy();
 await tick(1);
 expect(screen.getByText('Async lobby')).toBeTruthy();
 expect(ops()).toEqual(['state','submit']);
});

const terminal={...sent,seq:11,turn:0,waiting:false,result:'You won'};
it('accepts both terminal revisions, then opens the exact stake review on OK',async()=>{
 request.mockResolvedValueOnce(closed).mockResolvedValueOnce(terminal);
 await mount('/delayed/match');
 expect(screen.getByText('YOU WIN!')).toBeTruthy();
 expect(screen.queryByText('Reconnect')).toBeNull();
 expect(celebrateCanonicalWinner).toHaveBeenCalledOnce();
 expect(platformAudio.present).toHaveBeenCalledOnce();
 tap('OK');await tick(5100);
 expect(screen.getByText('Match lineup')).toBeTruthy();
 expect(ops()).toEqual(['state','submit']);
});

it('waits for five visible seconds before completing a lost rack, even after a refresh',async()=>{
 const reviewed=vi.fn();
 request.mockResolvedValue({...terminal,result:'Opponent won'});
 await mount(undefined,reviewed);
 expect(screen.getByText('YOU LOST')).toBeTruthy();
 expect(celebrateCanonicalWinner).not.toHaveBeenCalled();
 expect(platformAudio.present).toHaveBeenCalledOnce();
 fireEvent.focus(window);await tick(4999);
 expect(reviewed).not.toHaveBeenCalled();
 await tick(1);
 expect(reviewed).toHaveBeenCalledOnce();
 expect(screen.queryByText('Back to Lobby')).toBeNull();
 expect(ops()).toEqual(['state','state']);
});

it.each([true,false])('reconciles a lost submission response without replaying a shot (committed %s)',async committed=>{
 request.mockResolvedValueOnce(closed).mockRejectedValueOnce(Error('Offline'))
  .mockResolvedValueOnce(committed?sent:closed).mockResolvedValueOnce(sent);
 await mount();await tick();
 expect(button('Back to Lobby')).toBeTruthy();
 expect(ops()).toEqual(committed?['state','submit','state']:['state','submit','state','submit']);
 if(!committed)expect(request.mock.calls[3][0]).toEqual(request.mock.calls[1][0]);
});

it('does not submit a paused visit or navigate away from a later turn',async()=>{
 request.mockResolvedValueOnce({...closed,paused:true}).mockResolvedValueOnce(closed)
  .mockRejectedValueOnce(Error('Offline')).mockResolvedValueOnce({...turn,visit:5,seq:13});
 await mount();await tick(5500);
 expect(ops()).toEqual(['state']);
 fireEvent.focus(window);await tick();
 await tick(5500);
 expect(button('Explore').getAttribute('aria-pressed')).toBe('true');
 tap('Shoot');
 expect(button('Call shot')).toBeTruthy();
 expect(ops()).toEqual(['state','state','submit','state']);
});

it('recovers a committed finish when the submission reply is lost without paying or sending again',async()=>{
 request.mockResolvedValueOnce(closed).mockRejectedValueOnce(Error('Lost')).mockResolvedValue(terminal);
 await mount();await tick();
 expect(screen.getByText('YOU WIN!')).toBeTruthy();
 expect(ops()).toEqual(['state','submit','state']);
});

it('keeps the replay position on a failed save and skips through the original cursor in order',async()=>{
 const shots=[1,2,3].map(n=>({...closed.latest,key:'key'+n,actor:'other',label:'Shot '+n}));
 const v={...terminal,board:{...board,balls:Array(16).fill(null)},replay:shots,watched:0};
 request.mockResolvedValueOnce(v).mockRejectedValueOnce(Error('Lost')).mockResolvedValueOnce(v).mockRejectedValueOnce(Error('Lost'));
 const reviewed=vi.fn();
 await mount(undefined,reviewed);await tick(1100);
 expect(screen.queryByText('YOU WIN!')).toBeNull();
 expect(frame().balls).toEqual(board.balls);
 request.mockResolvedValueOnce(v).mockResolvedValueOnce({...v,watched:1})
  .mockResolvedValueOnce({...v,watched:2}).mockResolvedValueOnce({...v,watched:3});
 tap('Reconnect');await tick();
 tap('Pause');await tick(4000);
 expect(reviewed).not.toHaveBeenCalled();
 tap('Skip replay');await tick(100);
 expect(request.mock.calls.map(([b])=>b.input?.watched).filter(Boolean)).toEqual([1,1,1,2,3]);
 expect(screen.getByText('YOU WIN!')).toBeTruthy();
 expect(reviewed).not.toHaveBeenCalled();
 tap('OK');await tick(5500);
 expect(reviewed).toHaveBeenCalledOnce();
});
