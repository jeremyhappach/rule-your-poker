vi.mock('@/lib/delayed/preparedTransition',()=>({prepareAsyncTransition:vi.fn(async()=>({asyncPrepared:{matchId:'match'}}))}));
import {DelayedRequestError} from '@/lib/delayed/client';
// @vitest-environment jsdom
import {useEffect,useState} from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {FiveAliveSession} from './FiveAliveSession';
import {endAnimation} from './animationTestEvent';
import {platformAudio} from '@/lib/audio/platformAudio';
import {prepareAsyncTransition} from '@/lib/delayed/preparedTransition';
import {fiveAliveInvalid} from './fiveAliveAudio';
vi.mock('./FiveAliveInterlude',()=>({FiveAliveIntro:({onDone}:any)=>{intro();useEffect(onDone,[onDone]);return null;},FiveAliveFailure:({answer,onDone}:any)=><button onClick={onDone}>You failed! {answer}</button>}));

const {request,navigate,updates,intro}=vi.hoisted(()=>({request:vi.fn(),navigate:vi.fn(),intro:vi.fn(),updates:[] as (()=>void)[]}));
const preference={userId:'user',enabled:true,saving:false};
vi.mock('@/lib/audio/presentationSound',()=>({presentSound:vi.fn()}));
vi.mock('react-router-dom',()=>({useNavigate:()=>navigate,useLocation:()=>({state:null})}));
vi.mock('@/lib/arcade/client',()=>({arcadeRequest:request}));
vi.mock('@/lib/delayed/client',async original=>({...await original<typeof import('@/lib/delayed/client')>(),delayedRequest:request,delayedRpc:vi.fn()}));
vi.mock('@/lib/audio/platformAudio',()=>({platformAudio:{acquireGameplay:()=>()=>{},request:vi.fn(),
 subscribe:()=>()=>{},getSnapshot:()=>preference,togglePreference:vi.fn(async()=>{})}}));
vi.mock('./FiveAliveAward',()=>({FiveAliveAward:({event,onDone}:{event:{word:string;points:number};onDone:()=>void})=><button data-testid="score-flight" onClick={onDone}>{event.word} +{event.points}</button>}));
vi.mock('./FiveAliveOpponentReview',()=>({FiveAliveOpponentReview:({event,onDone}:any)=>{const [failed,setFailed]=useState(false);return <><div data-testid="opponent-review">{event.id}</div><button onClick={()=>void onDone().catch(()=>setFailed(true))}>{failed?'Retry review':'Finish review'}</button></>;}}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{channel:()=>({on(_event:unknown,_filter:unknown,callback:()=>void){updates.push(callback);return this;},subscribe(){return this;}}),removeChannel:vi.fn()}}));
afterEach(()=>{cleanup();sessionStorage.clear();request.mockReset();vi.clearAllMocks();updates.length=0;});

function finishTiles(container:HTMLElement){for(let i=0;i<5;i++){
 const tile=container.querySelector('[data-reveal="close"]')!;expect(tile).toBeTruthy();
 endAnimation(tile,'five-alive-flip-close');
 endAnimation(tile,'five-alive-flip-open');
}}
const apple={word:'APPLE',feedback:['correct','correct','correct','correct','correct']};
const result={answer:'APPLE',difficulty:1,score:800,solved:true,completed:true,guesses:[apple]};
const solved={id:'run',revision:2,status:'active',score:800,view:{round:2,roundId:'run:2',score:800,completed:false,current:{completed:false,guesses:[],nextBase:1000},revealed:[result]}};

const initial={id:'run',revision:1,status:'active',score:0,view:{round:1,roundId:'run:1',score:0,completed:false,current:{completed:false,guesses:[],nextBase:1000},revealed:[]}};
it('restores the playable board and keeps the timer absent',async()=>{
 request.mockResolvedValue(initial);
 render(<FiveAliveSession mode="arcade" id="run" userId="user"/>);
 expect(await screen.findByLabelText('Guess board')).toBeTruthy();
 expect(screen.getByLabelText('Keyboard')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Mute sounds'}));
 expect(platformAudio.togglePreference).toHaveBeenCalledWith('user');
 expect(screen.queryByText(/time remaining/i)).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Rules and information'}));
 expect((screen.getByRole('button',{name:'A',hidden:true}) as HTMLButtonElement).disabled).toBe(true);
});

it('shows a completed run and returns to its leaderboard receipt',async()=>{
 request.mockResolvedValue({...initial,revision:4,status:'completed',score:800,view:{...initial.view,round:3,score:800,completed:true,current:null,revealed:[{answer:'APPLE',difficulty:1,score:800,solved:true,guesses:[{word:'APPLE',feedback:['correct','correct','correct','correct','correct']}]}]}});
 render(<FiveAliveSession mode="arcade" id="run" userId="user"/>);
 expect(await screen.findByText('Game Over')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'View Words'}));
 expect(screen.getAllByText((_text,el)=>el?.matches('.five-alive-score-line')===true&&el.textContent==='You: 1 guess = 1,000 × 0.8 very easy = 800 points')[0]).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Close'}));
 fireEvent.click(screen.getByRole('button',{name:'View Leaderboard'}));
 expect(navigate).toHaveBeenCalledWith('/arcade/five-alive?result=run');
});

it('returns an already submitted private word to the match lobby without opponent review',async()=>{
 request.mockResolvedValue({...initial,segment:2,wordReviews:[{id:'prior',round:1,seen:true}],view:{...initial.view,round:2,ownScore:800,opponentScore:800,current:{completed:true,waiting:true},ownResult:{answer:'APPLE',difficulty:1,score:800,solved:true,guesses:[apple]},revealed:[{own:{answer:'BREAD',score:800},opponent:{answer:'BREAD',score:800}}]}});
 render(<FiveAliveSession mode="async" id="run" userId="user" matchId="match"/>);
 await waitFor(()=>expect(navigate).toHaveBeenCalledWith('/delayed/match',{replace:true,state:expect.objectContaining({asyncPrepared:{matchId:'match'}})}));
 expect(screen.queryByTestId('opponent-review')).toBeNull();
 expect(screen.queryByLabelText('Keyboard')).toBeNull();
});

it('offers reconnect inside the board after a lost connection',async()=>{
 request.mockResolvedValueOnce(initial).mockRejectedValueOnce(new Error('offline')).mockResolvedValue(initial);
 render(<FiveAliveSession mode="arcade" id="run" userId="user"/>);
 await screen.findByLabelText('Keyboard');
 fireEvent(window,new Event('online'));
 fireEvent.click(await screen.findByRole('button',{name:'Reconnect'}));
 expect(await screen.findByLabelText('Guess board')).toBeTruthy();
});

it('reveals a correct row completely before its score flight or server-advanced next word',async()=>{
 request.mockResolvedValueOnce(initial).mockResolvedValue(solved);
 const {container}=render(<FiveAliveSession mode="arcade" id="run" userId="user"/>);
 await screen.findByLabelText('Keyboard');
 for(const letter of 'APPLE')fireEvent.keyDown(window,{key:letter});
 fireEvent.keyDown(window,{key:'Enter'});
 await waitFor(()=>expect(container.querySelector('[data-reveal="close"]')).toBeTruthy());
 expect(screen.queryByTestId('score-flight')).toBeNull();expect(screen.getByText('Word 1 of 3')).toBeTruthy();
 finishTiles(container);
 expect(screen.getByTestId('score-flight').textContent).toBe('APPLE +800');
 expect(container.querySelector('.five-alive-grid')?.textContent).toBe('APPLE');
 await act(async()=>updates[0]());
 fireEvent(window,new Event('online'));
 await waitFor(()=>expect(request).toHaveBeenCalledTimes(4));
 expect(screen.getByTestId('score-flight').textContent).toBe('APPLE +800');
 expect(screen.getByText('Word 1 of 3')).toBeTruthy();
 expect(screen.getByLabelText('You score 0')).toBeTruthy();
 fireEvent.click(screen.getByTestId('score-flight'));
 expect(screen.getByText('Word 2 of 3')).toBeTruthy();expect(screen.getByLabelText('Guess board').textContent).toBe('+1000');
});

it.each([[false,false],[true,false],[true,true]])('async own word completion enters the post-round decision after its award (opponent finished=%s, terminal=%s)',async(paired,terminal)=>{
 const after=paired?{...solved,orderedReviews:true,wordReviews:[{id:'review-1',round:1,seen:false}],view:{...solved.view,revealed:[{own:result,opponent:result}]}}
  :{...initial,revision:2,orderedReviews:true,wordReviews:[],view:{...initial.view,ownResult:result,current:{completed:true,waiting:true}}};
 const start=terminal?{...initial,view:{...initial.view,round:3}}:initial;
 if(terminal)Object.assign(after,{terminal:true,view:{...after.view,round:3,completed:true,current:null,revealed:Array.from({length:3},()=>({own:result,opponent:result}))}});
 request.mockResolvedValueOnce(start).mockResolvedValue(after);
 const {container}=render(<FiveAliveSession mode="async" id="run" userId="user" matchId="match"/>);
 await screen.findByLabelText('Keyboard');for(const letter of 'APPLE')fireEvent.keyDown(window,{key:letter});fireEvent.keyDown(window,{key:'Enter'});
 await waitFor(()=>expect(container.querySelector('[data-reveal="close"]')).toBeTruthy());finishTiles(container);
 expect(navigate).not.toHaveBeenCalled();expect(screen.queryByTestId('opponent-review')).toBeNull();
 fireEvent.click(screen.getByTestId('score-flight'));
 await waitFor(()=>expect(navigate).toHaveBeenCalledWith('/delayed/match?review=run&postRound='+(terminal?3:1),{replace:true,state:expect.objectContaining({asyncPrepared:{matchId:'match'}})}));
 expect(screen.queryByTestId('opponent-review')).toBeNull();expect(screen.queryByText('Word 2 of 3')).toBeNull();
});
it('refreshing a submitted word URL returns home without reviewing the newly completed pair',async()=>{
 request.mockResolvedValue({...solved,orderedReviews:true,wordReviews:[{id:'review-1',round:1,seen:false}],view:{...solved.view,revealed:[{own:result,opponent:result}]}});
 render(<FiveAliveSession mode="async" id="run" userId="user" matchId="match" expectedRound={1}/>);
 await waitFor(()=>expect(navigate).toHaveBeenCalledWith('/delayed/match',{replace:true,state:expect.objectContaining({asyncPrepared:{matchId:'match'}})}));
 expect(screen.queryByTestId('opponent-review')).toBeNull();expect(screen.queryByLabelText('Keyboard')).toBeNull();
});
it('holds realtime advancement during submission and discards an interrupted reveal on reconnect',async()=>{
 let resolveAction!:(value:unknown)=>void;
 request.mockResolvedValueOnce(initial).mockImplementationOnce(()=>new Promise(resolve=>{resolveAction=resolve;})).mockResolvedValue(solved);
 const {container}=render(<FiveAliveSession mode="arcade" id="run" userId="user"/>);
 await screen.findByLabelText('Keyboard');for(const letter of 'APPLE')fireEvent.keyDown(window,{key:letter});fireEvent.keyDown(window,{key:'Enter'});
 await act(async()=>updates[0]());
 expect(screen.getByText('Word 1 of 3')).toBeTruthy();expect(screen.queryByTestId('score-flight')).toBeNull();
 expect([...container.querySelectorAll('.five-alive-tile')].every(tile=>tile.getAttribute('data-color')==='')).toBe(true);
 await act(async()=>resolveAction(solved));
 expect(container.querySelector('[data-reveal="close"]')).toBeTruthy();
 fireEvent(window,new Event('online'));
 await waitFor(()=>expect(screen.getByText('Word 2 of 3')).toBeTruthy());
 expect(container.querySelector('[data-reveal]')).toBeNull();expect(screen.queryByTestId('score-flight')).toBeNull();
});

it('restores multiple own guesses after refresh without replaying animations',async()=>{
 const guesses=[{word:'STONE',feedback:['absent','absent','present','absent','correct']},{word:'AMPLE',feedback:['correct','absent','correct','correct','correct']}];
 request.mockResolvedValue({...initial,revision:3,view:{...initial.view,current:{completed:false,nextBase:490,guesses}}});
 const {container}=render(<FiveAliveSession mode="arcade" id="run" userId="user"/>);
 await screen.findByText('+490');
 expect(screen.getByLabelText('Guess board').textContent).toBe('STONEAMPLE+490');
 fireEvent(window,new Event('online'));
 await waitFor(()=>expect(request).toHaveBeenCalledTimes(2));
 expect(screen.getByLabelText('Guess board').textContent).toBe('STONEAMPLE+490');expect(container.querySelector('[data-reveal]')).toBeNull();
});

it('restores a committed guess after a lost response without replaying its reveal',async()=>{
 const guess={word:'STARE',feedback:['absent','absent','present','absent','correct']};
 request.mockResolvedValueOnce(initial).mockRejectedValueOnce(new Error('response lost'))
  .mockResolvedValue({...initial,revision:2,view:{...initial.view,current:{completed:false,nextBase:700,guesses:[guess]}}});
 const {container}=render(<FiveAliveSession mode="arcade" id="run" userId="user"/>);
 await screen.findByLabelText('Keyboard');for(const letter of 'STARE')fireEvent.keyDown(window,{key:letter});fireEvent.keyDown(window,{key:'Enter'});
 await screen.findByText('response lost');expect(screen.getByLabelText('Guess board').textContent).toBe('STARE+700');
 expect(container.querySelector('[data-reveal]')).toBeNull();expect(screen.queryByTestId('score-flight')).toBeNull();
});

it('does not animate an equal-revision conflicting response rejected by snapshot admission',async()=>{
 request.mockResolvedValueOnce(initial).mockResolvedValue({...initial,view:{...initial.view,current:{completed:false,nextBase:700,guesses:[apple]}}});
 const {container}=render(<FiveAliveSession mode="arcade" id="run" userId="user"/>);
 await screen.findByLabelText('Keyboard');for(const letter of 'APPLE')fireEvent.keyDown(window,{key:letter});fireEvent.keyDown(window,{key:'Enter'});
 await screen.findByText(/State changed unexpectedly/);expect(container.querySelector('[data-reveal]')).toBeNull();
 expect([...container.querySelectorAll('.five-alive-tile')].every(tile=>tile.getAttribute('data-color')==='')).toBe(true);
});

it('keeps the sixth miss visible through all five flips before changing words',async()=>{
 const miss={word:'STONE',feedback:['absent','absent','present','absent','correct']};
 request.mockResolvedValueOnce({...initial,view:{...initial.view,current:{completed:false,nextBase:168,guesses:Array(5).fill(miss)}}})
  .mockResolvedValue({...solved,score:0,view:{...solved.view,score:0,revealed:[{...result,solved:false,score:0,guesses:Array(6).fill(miss)}]}});
 const {container}=render(<FiveAliveSession mode="arcade" id="run" userId="user"/>);
 await screen.findByText('+168');for(const letter of 'STONE')fireEvent.keyDown(window,{key:letter});fireEvent.keyDown(window,{key:'Enter'});
 await waitFor(()=>expect(container.querySelector('[data-reveal]')).toBeTruthy());
 expect([...container.querySelectorAll('.five-alive-tile')].map(tile=>tile.textContent).join('')).toBe('STONE'.repeat(6));expect(screen.getByText('+168')).toBeTruthy();expect(screen.getByText('Word 1 of 3')).toBeTruthy();
 finishTiles(container);expect(screen.getByText('Word 1 of 3')).toBeTruthy();endAnimation(container.querySelector('[data-helper=burst]')!,'five-alive-helper-burst');expect(screen.getByText('Word 2 of 3')).toBeTruthy();expect(screen.queryByTestId('score-flight')).toBeNull();
});

it('restores only own completed guesses while the opponent is sealed, then admits shared history',async()=>{
 const waiting={...initial,revision:2,segment:1,view:{...initial.view,current:{completed:true,waiting:true},ownResult:result,ownScore:0,opponentScore:0}};
 request.mockResolvedValue(waiting);
 const {container}=render(<FiveAliveSession mode="async" id="run" userId="user" matchId="match" reviewOnly/>);
 await screen.findByText(/Waiting on opponent./);
 expect(screen.getByLabelText('Guess board').textContent).toBe('APPLE');expect(container.querySelector('[data-reveal]')).toBeNull();
 expect(screen.queryByText(/Opponent: (Solved|Failed)/)).toBeNull();expect(screen.getByRole('button',{name:'View Words'})).toBeTruthy();
 request.mockResolvedValue({...solved,revision:3,segment:2,wordReviews:[{id:'prior',round:1,seen:true}],view:{...solved.view,ownScore:800,opponentScore:0,revealed:[{own:result,opponent:{...result,solved:false,score:0,guesses:[{word:'STONE',feedback:['absent','absent','present','absent','correct']}]}}]}});
 await act(async()=>updates[0]());
 fireEvent.click(await screen.findByRole('button',{name:'View Words'}));
 expect(screen.getByText((_text,el)=>el?.matches('.five-alive-score-line')===true&&el.textContent==='Opponent: Failed = 0')).toBeTruthy();expect(screen.queryByText(/STONE/)).toBeNull();
});

it.each(['arcade','async'] as const)('shakes a rejected %s word, plays its original cue and retains the editable draft',async mode=>{
 request.mockResolvedValueOnce(initial).mockRejectedValueOnce(mode==='arcade'?new Error('That word is not in the guess dictionary.'):new DelayedRequestError('delayed:invalid_guess',409)).mockResolvedValue(initial);
 const {container}=render(<FiveAliveSession mode={mode} id="run" userId="user"/>);
 await screen.findByLabelText('Keyboard');for(const key of 'ZZZZZ')fireEvent.keyDown(window,{key});fireEvent.keyDown(window,{key:'Enter'});
 await screen.findByText('Not in the word list. Try another word.');
 expect(container.querySelector('.five-alive-row:first-child.five-alive-invalid')).toBeTruthy();
 expect([...container.querySelectorAll('.five-alive-row:first-child .five-alive-tile')].map(tile=>tile.textContent).join('')).toBe('ZZZZZ');
 expect(screen.getByText('+1000')).toBeTruthy();expect(container.querySelector('[data-reveal]')).toBeNull();
 expect(vi.mocked(platformAudio.request).mock.calls.filter(([r])=>r.cue===fiveAliveInvalid)).toHaveLength(1);expect(platformAudio.request).toHaveBeenCalledWith(expect.objectContaining({userId:'user',cue:fiveAliveInvalid}));
 fireEvent.keyDown(window,{key:'Backspace'});fireEvent.keyDown(window,{key:'A'});
 expect([...container.querySelectorAll('.five-alive-row:first-child .five-alive-tile')].map(tile=>tile.textContent).join('')).toBe('ZZZZA');
});

it('queues a delivered opponent review while Word Results is open, then releases it on confirmed close and restores it on reload',async()=>{
 const waiting={...initial,revision:2,segment:1,view:{...initial.view,current:{completed:true,waiting:true},ownResult:result,ownScore:0,opponentScore:0}};
 const shared={...solved,revision:3,segment:2,reviewRevision:3,wordReviews:[{id:'saved-word-review',round:1,seen:false}],view:{...solved.view,ownScore:800,opponentScore:392,revealed:[{own:result,opponent:{...result,score:392,guesses:[{word:'',feedback:[]},{word:'',feedback:[]},apple]}}]}};
 request.mockResolvedValue(waiting);
 const mounted=render(<FiveAliveSession mode="async" id="run" userId="user" matchId="match" reviewOnly/>);
 await screen.findByText(/Waiting on opponent./);
 fireEvent.click(screen.getByRole('button',{name:/^View Words$/}));
 expect(screen.getByText((_text,el)=>el?.matches('.five-alive-score-line')===true&&el.textContent==='Opponent: Pending')).toBeTruthy();
 request.mockResolvedValue(shared);await act(async()=>updates[0]());
 expect(screen.queryByText((_text,el)=>el?.matches('.five-alive-score-line')===true&&!!el.textContent?.startsWith('Opponent: 3 guesses'))).toBeNull();
 expect(screen.getByText((_text,el)=>el?.matches('.five-alive-score-line')===true&&el.textContent==='Opponent: Pending')).toBeTruthy();
 expect(screen.queryByTestId('opponent-review')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:/^Close$/}));
 expect((await screen.findByTestId('opponent-review')).textContent).toBe('saved-word-review');
 mounted.unmount();
 render(<FiveAliveSession mode="async" id="run" userId="user" matchId="match" reviewOnly/>);
 expect((await screen.findByTestId('opponent-review')).textContent).toBe('saved-word-review');
});

function completedAsyncWord(round=3){
 const word={own:result,opponent:result};
 return {...initial,revision:30,segment:round+1,terminal:round===3,orderedReviews:true,reviewRevision:100,
  wordReviews:Array.from({length:round},(_,i)=>({id:'review-'+(i+1),round:i+1,seen:i+1<round})),
  view:{...initial.view,round:Math.min(3,round+1),ownScore:round*800,opponentScore:(round-1)*800,
   completed:round===3,current:round===3?null:initial.view.current,revealed:Array.from({length:round},()=>word)}};
}
it.each([1,2,3])('explicit review admits an ACK-only disclosed score for word %s',async round=>{
 const before=completedAsyncWord(round);request.mockResolvedValue(before);
 const onReviewsComplete=vi.fn();
 render(<FiveAliveSession mode="async" id="run" userId="user" matchId="match" reviewOnly onReviewsComplete={onReviewsComplete}/>);
 await screen.findByTestId('opponent-review');
 const after={...before,reviewRevision:101,wordReviews:before.wordReviews.map(r=>({...r,seen:true})),view:{...before.view,opponentScore:round*800}};
 request.mockResolvedValue(after);fireEvent.click(screen.getByRole('button',{name:'Finish review'}));
 await waitFor(()=>expect(onReviewsComplete).toHaveBeenCalled());
 expect(screen.queryByText(/State changed unexpectedly/)).toBeNull();
 expect(onReviewsComplete).toHaveBeenCalled();expect(navigate).not.toHaveBeenCalled();
});
it.each(['same review revision','older gameplay','older review','changed own score','wrong disclosed total','forgotten ACK'])('rejects %s while retaining the final review for retry',async problem=>{
 const before=completedAsyncWord();request.mockResolvedValue(before);
 render(<FiveAliveSession mode="async" id="run" userId="user" matchId="match" reviewOnly/>);await screen.findByTestId('opponent-review');
 const after={...before,reviewRevision:101,wordReviews:before.wordReviews.map(r=>({...r,seen:true})),view:{...before.view,opponentScore:2400}};
 if(problem==='same review revision')after.reviewRevision=100;
 if(problem==='older gameplay')after.revision=29;
 if(problem==='older review')after.reviewRevision=99;
 if(problem==='changed own score')after.view.ownScore++;
 if(problem==='wrong disclosed total')after.view.opponentScore++;
 if(problem==='forgotten ACK'){after.wordReviews[0].seen=false;after.view.opponentScore=1600;}
 request.mockResolvedValue(after);fireEvent.click(screen.getByRole('button',{name:'Finish review'}));
 await screen.findByRole('button',{name:'Retry review'});expect(navigate).not.toHaveBeenCalled();
 expect(screen.getByTestId('opponent-review').textContent).toContain('review-3');
});
it('retries a lost post-ACK refresh and then advances to final results',async()=>{
 const before=completedAsyncWord();request.mockResolvedValue(before);
 const onReviewsComplete=vi.fn();
 render(<FiveAliveSession mode="async" id="run" userId="user" matchId="match" reviewOnly onReviewsComplete={onReviewsComplete}/>);await screen.findByTestId('opponent-review');
 request.mockRejectedValueOnce(Error('offline'));fireEvent.click(screen.getByRole('button',{name:'Finish review'}));
 await screen.findByRole('button',{name:'Retry review'});expect(navigate).not.toHaveBeenCalled();
 request.mockResolvedValue({...before,reviewRevision:101,wordReviews:before.wordReviews.map(r=>({...r,seen:true})),view:{...before.view,opponentScore:2400}});
 fireEvent.click(screen.getByRole('button',{name:'Retry review'}));await waitFor(()=>expect(onReviewsComplete).toHaveBeenCalled());expect(navigate).not.toHaveBeenCalled();
});
it.each([1,3])('play entry reviews earlier words but a completed final word returns to the lobby (word=%s)',async round=>{
 request.mockResolvedValue(completedAsyncWord(round));
 render(<FiveAliveSession mode="async" id="run" userId="user" matchId="match"/>);
 await waitFor(()=>expect(request).toHaveBeenCalled());
 if(round===3)await waitFor(()=>expect(navigate).toHaveBeenCalledWith('/delayed/match',{replace:true,state:expect.objectContaining({asyncPrepared:{matchId:'match'}})}));
 else {
  expect(await screen.findByTestId('opponent-review')).toBeTruthy();
  expect(request.mock.calls.some(([body])=>body.op==='action')).toBe(false);
 }
});

it('automatically replays an uncertain Async guess using the persisted UUID and exact payload',async()=>{
 vi.useFakeTimers();request.mockResolvedValue(initial);
 render(<FiveAliveSession mode="async" id="run" userId="user" matchId="match"/>);
 await act(async()=>{await Promise.resolve();await Promise.resolve();});
 request.mockRejectedValueOnce(Error('lost after commit')).mockResolvedValue(solved);
 for(const letter of 'APPLE')fireEvent.keyDown(window,{key:letter});fireEvent.keyDown(window,{key:'Enter'});
 await act(async()=>{await Promise.resolve();await Promise.resolve();});
 const first=request.mock.calls.find(([b])=>b.op==='action')![0];expect(JSON.parse(sessionStorage.getItem('ptown:five-alive:pending:async:run:user')!)).toMatchObject({requestId:first.requestId,intent:first.intent});
 await act(async()=>vi.advanceTimersByTimeAsync(1000));
 const actions=request.mock.calls.filter(([b])=>b.op==='action');expect(actions).toHaveLength(2);expect(actions[1][0]).toEqual(first);expect(sessionStorage.getItem('ptown:five-alive:pending:async:run:user')).toBeNull();vi.useRealTimers();
});

it('recovery follows an old receipt with current authority before retiring the immutable guess',async()=>{
 const command={op:'action',requestId:crypto.randomUUID(),revision:1,intent:{type:'guess',word:'STARE'}};
 sessionStorage.setItem('ptown:five-alive:pending:async:run:user',JSON.stringify(command));
 const old={...initial,revision:2},latest={...initial,revision:3,view:{...initial.view,current:{...initial.view.current,guesses:[{word:'STARE',feedback:['absent','absent','present','absent','correct']}]}}};
 request.mockImplementation(async body=>body.op==='action'?old:latest);
 render(<FiveAliveSession mode="async" id="run" userId="user" matchId="match"/>);
 await waitFor(()=>expect(sessionStorage.getItem('ptown:five-alive:pending:async:run:user')).toBeNull());
 expect(request.mock.calls[0][0]).toMatchObject(command);expect(request.mock.calls[1][0].op).toBe('state');expect(screen.getByLabelText('Guess board').textContent).toContain('STARE');
});

it('direct Async entry never mounts the separate Your Turn confirmation',async()=>{
 request.mockResolvedValue({...initial,orderedReviews:true,wordReviews:[]});
 render(<FiveAliveSession mode="async" id="run" userId="user" matchId="match"/>);
 await screen.findByLabelText('Keyboard');expect(intro).not.toHaveBeenCalled();
});
it('retains the banked score while destination preparation is delayed',async()=>{
 let release!:(value:any)=>void;vi.mocked(prepareAsyncTransition).mockImplementationOnce(()=>new Promise(resolve=>{release=resolve;}));
 request.mockResolvedValueOnce(initial).mockResolvedValue({...solved,orderedReviews:true,wordReviews:[],view:{...solved.view,revealed:[{own:result,opponent:result}]}});
 const {container}=render(<FiveAliveSession mode="async" id="run" userId="user" matchId="match"/>);
 await screen.findByLabelText('Keyboard');for(const letter of 'APPLE')fireEvent.keyDown(window,{key:letter});fireEvent.keyDown(window,{key:'Enter'});
 await waitFor(()=>expect(container.querySelector('[data-reveal="close"]')).toBeTruthy());finishTiles(container);
 fireEvent.click(screen.getByTestId('score-flight'));await act(async()=>{});
 expect(screen.getByLabelText('You score 800')).toBeTruthy();expect(navigate).not.toHaveBeenCalled();
 await act(async()=>release({asyncPrepared:{matchId:'match'}}));expect(navigate).toHaveBeenCalledTimes(1);
});
it('retains the reviewed board until the post-review destination has finished loading',async()=>{
 const before=completedAsyncWord(1);
 request.mockResolvedValueOnce(before).mockResolvedValue({...before,reviewRevision:101,wordReviews:before.wordReviews.map(r=>({...r,seen:true})),view:{...before.view,opponentScore:800}});
 let release!:()=>void;const done=vi.fn(()=>new Promise<void>(resolve=>{release=resolve;}));
 render(<FiveAliveSession mode="async" id="run" userId="user" matchId="match" reviewOnly onReviewsComplete={done}/>);
 await screen.findByTestId('opponent-review');fireEvent.click(screen.getByRole('button',{name:'Finish review'}));await waitFor(()=>expect(done).toHaveBeenCalledTimes(1));
 expect(screen.getByTestId('opponent-review')).toBeTruthy();expect(intro).not.toHaveBeenCalled();expect(screen.queryByLabelText('Keyboard')).toBeNull();
 await act(async()=>release());
});
