// @vitest-environment jsdom
import {act,cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,expect,it,vi} from 'vitest';
import {discConfig,LOWER_855,LOWER_910,CLASSIC_WOODS,OPEN_FAIRWAYS} from '@/lib/frolf/identity.mjs';
import type {ChildSummary,Home} from '@/lib/delayed/client';
import {MatchScorecard,AsyncScorecard} from './AsyncScorecard';

const read=vi.hoisted(()=>vi.fn());
vi.mock('@/lib/delayed/client',()=>({delayedRequest:read}));
afterEach(()=>{cleanup();read.mockReset();});
const home={id:'match',players:[{id:'them',name:'Alex'},{id:'me',name:'Sam'}]} as Home;
const child={id:'child',config:discConfig(18,'back'),revision:12,reviewCount:1} as ChildSummary;
const score=(actor:string,hole:number,score:number)=>({actor,hole,score});
const snapshot={...child,game:'hill-country',matchId:'match',round:3,
 holeResults:[score('me',1,4),score('them',1,3),score('me',2,4)],pendingResults:{me:0,them:1}};
const card=(c=child)=><MemoryRouter><AsyncScorecard home={home} child={c} userId="me"/></MemoryRouter>;

it.each([[LOWER_855,'355','374'],[LOWER_910,'270','289']])('uses the saved tee distances for %s',async(woods,six,eleven)=>{
 const config={...child.config,woods};
 read.mockResolvedValue({...snapshot,config});
 render(card({...child,config}));
 await screen.findByText('Bradley Park Lower · 1998');
 expect(screen.getByText('443')).toBeTruthy();
 expect(screen.getByText(six)).toBeTruthy();
 expect(screen.getByText(eleven)).toBeTruthy();
 expect(screen.getByText('18 holes · Par 54')).toBeTruthy();
});

it.each([CLASSIC_WOODS,OPEN_FAIRWAYS])('shows the 1998 scorecard for %s',async woods=>{
 const config={...child.config,woods};
 read.mockResolvedValue({...snapshot,config});
 render(card({...child,config}));
 await screen.findByText('Bradley Park · 1998');
 expect(screen.getByText('18 holes · Par 54')).toBeTruthy();
});

it('opens a read-only card from Match Home and reveals only acknowledged scores at equal gameplay revision',async()=>{
 read.mockResolvedValueOnce(snapshot).mockResolvedValueOnce({...snapshot,reviewRevision:2,
  holeResults:[...snapshot.holeResults,score('them',2,2)],pendingResults:{me:0,them:0}});
 const mount=(c:ChildSummary)=><MemoryRouter><MatchScorecard child={c} home={home} userId="me"/></MemoryRouter>;
 const ui=render(mount(child));
 expect(read).not.toHaveBeenCalled();
 fireEvent.click(screen.getByText('Scorecard'));
 const first=await screen.findByRole('table',{name:'Holes 10 to 18'});
 expect(read).toHaveBeenCalledExactlyOnceWith({childId:'child',game:'hill-country',op:'state',flowVersion:'delayed/sealed/1',scorecard:true});
 expect(screen.getByRole('link',{name:'Watch hole 11 replay'}).getAttribute('href')).toBe('/delayed/match?review=child&postRound=2');
 expect(within(first).getByLabelText('Score sealed')).toBeTruthy();
 expect(screen.getByText('3 strokes · 1 shown')).toBeTruthy();
 expect(screen.getByText('On hole 12 · 2 of 18 complete')).toBeTruthy();
 ui.rerender(mount({...child,reviewCount:0}));
 await screen.findByText('5 strokes');
 expect(screen.queryByLabelText('Score sealed')).toBeNull();
 expect(screen.getByText('-1',{exact:false})).toBeTruthy();
 expect(screen.queryByRole('link')).toBeNull();
});
it('does not offer an unpaired result and wraps 18 to 1 without mixing in partial throws',async()=>{
 const results=Array.from({length:9},(_,i)=>[score('me',i+1,3),score('them',i+1,3)]).flat();
 read.mockResolvedValue({...snapshot,round:10,holeResults:results,partial:2});
 render(card());
 await screen.findByText('Waiting for you on hole 1 · 10 of 18 complete');
 expect(screen.getAllByText('27 strokes',{exact:false})).toHaveLength(2);
 expect(screen.getByLabelText('Throws so far').textContent).toBe('2');
 expect(screen.queryByRole('link')).toBeNull();
 const table=screen.getByRole('table',{name:'Holes 1 to 9'});
 expect(within(table).getByRole('columnheader',{name:'1'}).getAttribute('aria-current')).toBe('step');
});
it('drops responses belonging to an earlier match revision and shows the finished card',async()=>{
 let late!:(v:unknown)=>void;
 read.mockImplementationOnce(()=>new Promise(resolve=>late=resolve)).mockResolvedValueOnce({...snapshot,
  config:discConfig(3,'front'),revision:13,round:4,terminal:true,pendingResults:{me:0,them:0},
  holeResults:[1,2,3].flatMap(n=>[score('me',n,3),score('them',n,4)])});
 const ui=render(card());
 ui.rerender(card({...child,config:discConfig(3,'front'),revision:13}));
 await screen.findByText('Finished · 3 of 3 complete');
 await act(async()=>late(snapshot));
 expect(screen.getByText('12 strokes')).toBeTruthy();
 expect(screen.queryByRole('link')).toBeNull();
});
