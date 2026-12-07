// @vitest-environment jsdom
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {Link,MemoryRouter,Route,Routes,useLocation} from 'react-router-dom';
import {AsyncResultLink} from './AsyncResultLink';
const rpc=vi.hoisted(()=>vi.fn());
vi.mock('@/lib/delayed/client',()=>({delayedRpc:rpc}));
afterEach(()=>{cleanup();rpc.mockReset();vi.unstubAllGlobals();});
function Destination(){const state=useLocation().state.asyncPrepared;return <div>Ready {state.home.id} {state.reviews?.playbackStart?.id}</div>;}
it('retains the outgoing screen until home, saved board and playback admission are all ready',async()=>{
 let home!:(v:unknown)=>void,reviews!:(v:unknown)=>void,begin!:(v:unknown)=>void;
 rpc.mockImplementation((name:string)=>new Promise(resolve=>{if(name==='delayed_home')home=resolve;if(name==='delayed_reviews')reviews=resolve;if(name==='delayed_review_begin')begin=resolve;}));
 render(<MemoryRouter initialEntries={['/']}><Routes><Route path="/" element={<main>Current screen<AsyncResultLink userId="me" to="/delayed/m?review=c">View results</AsyncResultLink></main>}/><Route path="/delayed/m" element={<Destination/>}/></Routes></MemoryRouter>);
 fireEvent.click(screen.getByText('View results'));expect(screen.getByText('Current screen')).toBeTruthy();
 await act(async()=>home({id:'m',lineup:[{id:'c'}]}));expect(screen.queryByText(/Loading/)).toBeNull();
 await act(async()=>reviews({events:[{id:'e',kind:'attempt',round:1,seen:false}],turnReviewId:'e'}));expect(screen.getByText('Current screen')).toBeTruthy();
 await act(async()=>begin({elapsed:0}));expect(screen.getByText('Ready m e')).toBeTruthy();expect(rpc.mock.calls.some(([name])=>name.includes('ack'))).toBe(false);
});
it('retains the outgoing screen until the finale artwork loads',async()=>{
 let imageReady!:()=>void;vi.stubGlobal('Image',class{onload:any;set src(_s:string){imageReady=()=>this.onload();}});
 rpc.mockResolvedValue({id:'finale',net:0,lineup:[],receipt:{},reviewsComplete:true});
 render(<MemoryRouter><Routes><Route path="/" element={<main>Final game<AsyncResultLink userId="me" to="/delayed/finale?finale=1">Match result</AsyncResultLink></main>}/><Route path="/delayed/finale" element={<Destination/>}/></Routes></MemoryRouter>);
 await act(async()=>fireEvent.click(screen.getByText('Match result')));expect(screen.getByText('Final game')).toBeTruthy();
 await act(async()=>imageReady());expect(screen.getByText('Ready finale')).toBeTruthy();expect(rpc).toHaveBeenCalledExactlyOnceWith('delayed_history_detail',{p_match:'finale'});
});

it('does not pull the user back after they leave during preparation',async()=>{
 let release!:(v:unknown)=>void;rpc.mockImplementation(()=>new Promise(resolve=>release=resolve));
 render(<MemoryRouter><Routes><Route path="/" element={<main><AsyncResultLink userId="me" to="/delayed/m">Open match</AsyncResultLink><Link to="/elsewhere">Leave</Link></main>}/><Route path="/elsewhere" element={<h1>Other page</h1>}/><Route path="/delayed/m" element={<Destination/>}/></Routes></MemoryRouter>);
 fireEvent.click(screen.getByText('Open match'));fireEvent.click(screen.getByText('Leave'));
 await act(async()=>release({id:'m',lineup:[]}));expect(screen.getByText('Other page')).toBeTruthy();
});

it.each(['tri-towers','run21'].flatMap(game=>[1,2].map(count=>({game,count}))))('$game keeps the outgoing round until it can return directly to the lobby ($count games)',async({game,count})=>{
 let releaseHome!:(v:unknown)=>void,releaseReviews!:(v:unknown)=>void,releaseLobby!:(v:unknown)=>void;
 rpc.mockImplementation((name:string)=>new Promise(resolve=>{if(name==='delayed_home')releaseHome=resolve;if(name==='delayed_reviews')releaseReviews=resolve;if(name==='delayed_lobby')releaseLobby=resolve;}));
 const home={id:'m',lineup:[{id:'c',game,terminal:false,playable:false,completedRounds:{me:1,other:0}}]};if(count===2)home.lineup.push({...home.lineup[0],id:'sibling'});
 function MatchRoute(){const location=useLocation();return <div>{location.search?'Wrong result route':'Match lobby'}</div>;}
 render(<MemoryRouter><Routes><Route path='/' element={<main>Own completed round<AsyncResultLink userId='me' to='/delayed/m?review=c&postRound=1'>Finish round</AsyncResultLink></main>}/><Route path='/delayed' element={<h1>Async lobby</h1>}/><Route path='/delayed/m' element={<MatchRoute/>}/></Routes></MemoryRouter>);
 fireEvent.click(screen.getByText('Finish round'));expect(screen.getByText('Own completed round')).toBeTruthy();
 await act(async()=>releaseHome(home));expect(screen.getByText('Own completed round')).toBeTruthy();
 await act(async()=>releaseReviews({orderedReviews:true,events:[],terminal:false}));
 if(count===1){expect(screen.getByText('Own completed round')).toBeTruthy();await act(async()=>releaseLobby({matches:[home],serverAt:Date.now(),badge:{basis:'actionable-matches/1',count:0,version:1}}));}
 expect(screen.getByText(count===1?'Async lobby':'Match lobby')).toBeTruthy();expect(screen.queryByText('Wrong result route')).toBeNull();
 expect(rpc.mock.calls.some(([name])=>name==='delayed_review_begin'||name==='delayed_review_ack')).toBe(false);
});

it.each(['opponent review','final tie','next playable round','optional bonus'])('preserves the results route for %s',async kind=>{
 const child={id:'c',game:'tri-towers',terminal:kind==='final tie',playable:kind==='next playable round',bonusAvailable:kind==='optional bonus',completedRounds:{me:1,other:1},result:kind==='final tie'?{winner:null}:null};
 const events=kind==='opponent review'?[{id:'opponent',kind:'attempt',round:1,seen:false}]:[];
 rpc.mockImplementation(async(name:string)=>name==='delayed_home'?{id:'m',lineup:[child]}:name==='delayed_reviews'?{orderedReviews:true,events,terminal:child.terminal}:name==='delayed_review_begin'?{elapsed:0}:{});
 render(<MemoryRouter><Routes><Route path='/' element={<AsyncResultLink userId='me' to='/delayed/m?review=c&postRound=1'>Finish round</AsyncResultLink>}/><Route path='/delayed/m' element={<Destination/>}/><Route path='/delayed' element={<h1>Wrong lobby</h1>}/></Routes></MemoryRouter>);
 await act(async()=>fireEvent.click(screen.getByText('Finish round')));expect(screen.getByText(kind==='opponent review'?'Ready m opponent':'Ready m')).toBeTruthy();expect(screen.queryByText('Wrong lobby')).toBeNull();
 expect(rpc.mock.calls.some(([name])=>name==='delayed_review_ack')).toBe(false);
});
