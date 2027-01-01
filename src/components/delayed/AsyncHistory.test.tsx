// @vitest-environment jsdom
import {act,fireEvent,cleanup,render,screen,waitFor} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {MemoryRouter} from 'react-router-dom';
import {AsyncHistory} from './AsyncHistory';
const rpc=vi.hoisted(()=>vi.fn());
vi.mock('@/lib/delayed/client',()=>({delayedRpc:rpc}));
afterEach(()=>{cleanup();vi.clearAllMocks();vi.unstubAllGlobals();});
it('shows completed lobby game quantities through the existing read projection',async()=>{
 rpc.mockResolvedValue({more:false,rows:[{id:'match',viewer:'Hap',opponent:'Other',completedAt:'2026-10-29T12:00:00Z',count:3,net:5,realMoney:false,lineup:[{game:'run21',ordinal:1},{game:'tri-towers',ordinal:2},{game:'run21',ordinal:3}]}]});
 render(<MemoryRouter><AsyncHistory viewerName="Hap" showGameMix/></MemoryRouter>);
 expect(await screen.findByText('2x Run21, Tri-Towers')).toBeTruthy();
 expect(screen.getByRole('link',{name:'Hap vs Other'}).getAttribute('href')).toBe('/delayed/match');
 expect(document.querySelectorAll('.delayed-history-card a')).toHaveLength(1);
 expect(screen.queryByRole('button',{name:'Chess boards'})).toBeNull();
 expect(screen.queryByText(/^Started /)).toBeNull();
 expect(rpc).toHaveBeenCalledTimes(1);
 expect(rpc.mock.calls[0][0]).toBe('delayed_archive_page');
});
it('counts Frolf separately from Links on the Completed tab, including sealed results',async()=>{
 const lineup=[1,2,3,4].map(ordinal=>({ordinal,game:'hill-country',...(ordinal%2?{displayGame:'frolf'}:{})}));
 rpc.mockResolvedValue({more:false,rows:[{id:'mixed',completedAt:'2027-01-01',viewer:'Me',opponent:'Other',count:4,net:null,lineup}]});
 render(<MemoryRouter><AsyncHistory profileId="me" showGameMix/></MemoryRouter>);
 expect(await screen.findByText('2x P-Town Frolf, 2x P-Town Links')).toBeTruthy();
 expect(screen.getByText('Result sealed')).toBeTruthy();
 expect(rpc).toHaveBeenCalledTimes(1);
});
it('marks real-money archived session names before their text',async()=>{
 rpc.mockResolvedValue([{id:'match',opponent:'Other',completedAt:'2026-10-29T12:00:00Z',startedAt:'2026-10-28T12:00:00Z',count:5,net:5,realMoney:true}]);
 render(<MemoryRouter><AsyncHistory viewerName="Hap"/></MemoryRouter>);
 const marker=await screen.findByLabelText('Real money');expect(marker.parentElement?.textContent).toBe('$Hap vs Other');
 expect(screen.getByText('Balances have been settled')).toBeTruthy();
});
it.each([false,true])('history route is shared and play-money receipt stays informational (balance=%s)',async balance=>{
 rpc.mockResolvedValue([{id:'match',opponent:'Other',completedAt:'2026-10-29T12:00:00Z',startedAt:'2026-10-28T12:00:00Z',count:5,net:5,realMoney:false}]);
 render(<MemoryRouter><AsyncHistory profileId='me' balance={balance} viewerName='Hap'/></MemoryRouter>);
 await waitFor(()=>expect(screen.getByRole('link',{name:'See Results'}).getAttribute('href')).toBe('/delayed/match?history=1'));
 expect(screen.getByText('Hap vs Other')).toBeTruthy();expect(screen.getByText('Async')).toBeTruthy();expect(screen.getByRole('link',{name:'See Results'})).toBeTruthy();expect(screen.queryByText('Balances have been settled')).toBeNull();
 expect(rpc.mock.calls.every(([name])=>name==='delayed_history')).toBe(true);
});

it('loads near the bottom once, retries the exact cursor and deduplicates equal timestamps',async()=>{
 let intersect!:()=>void;
 vi.stubGlobal('IntersectionObserver',class {
  constructor(cb:Function){intersect=()=>cb([{isIntersecting:true}]);}
  observe(){} disconnect(){}
 });
 const row=(id:string)=>({id,viewer:'Me',opponent:id,completedAt:'2026-12-01T00:00:00.123456Z',count:1,net:null,lineup:[{game:'run21',ordinal:1}]});
 rpc.mockResolvedValueOnce({rows:[row('b')],more:true}).mockRejectedValueOnce(Error('offline')).mockResolvedValueOnce({rows:[row('b'),row('a')],more:false});
 render(<MemoryRouter><AsyncHistory profileId="me" showGameMix/></MemoryRouter>);
 await screen.findByText('Result sealed');
 await act(async()=>{intersect();intersect();});
 expect(rpc).toHaveBeenCalledTimes(2);
 fireEvent.click(await screen.findByText('Retry'));
 await screen.findByText('Me vs a');
 expect(screen.getAllByRole('link')).toHaveLength(2);
 expect(rpc.mock.calls.slice(1)).toEqual(Array(2).fill(['delayed_archive_page',{p_profile:'me',p_before:row('b').completedAt,p_before_id:'b'}]));
 expect(screen.queryByText('Load older async matches')).toBeNull();
});
it('does not admit a previous account response after switching profiles',async()=>{
 let release!:(page:unknown)=>void;
 rpc.mockImplementationOnce(()=>new Promise(r=>release=r)).mockResolvedValueOnce({rows:[],more:false});
 const view=render(<MemoryRouter><AsyncHistory profileId="one" showGameMix/></MemoryRouter>);
 view.rerender(<MemoryRouter><AsyncHistory profileId="two" showGameMix/></MemoryRouter>);
 await act(async()=>release({rows:[{id:'private'}],more:true}));
 expect(screen.queryByRole('link')).toBeNull();
});
