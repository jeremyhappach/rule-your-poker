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
