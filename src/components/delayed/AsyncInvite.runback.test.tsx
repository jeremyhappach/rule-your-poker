// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {MemoryRouter,useLocation} from 'react-router-dom';
import {AsyncInvite} from './AsyncInvite';
import {runbackUrl} from '@/lib/delayed/runback';
import {SEALED_POLICY} from '@/lib/delayed/sealedRounds';
import {competitionConfig} from '@/lib/megaCardGolf/competition';
import {INITIAL_COURSES} from '@/lib/megaCardGolf/config';
import {RUN21_RULES} from '@/lib/run21/rulesets';
import chess from '@/lib/chess/configuration.json';
import {discConfig} from '@/lib/frolf/identity.mjs';
import {configuration,OLMOS} from '@/lib/hillCountry/rounds.mjs';
const mock=vi.hoisted(()=>({rpc:vi.fn(),timer:vi.fn(),home:null as any,closed:false,fail:false}));
vi.mock('@/lib/delayed/client',()=>({delayedRpc:(...args:unknown[])=>mock.rpc(...args),gameName:(game:string)=>game,realChessTimer:()=>mock.timer()}));
const games=['run21','ptown-words','boxdrop'],rules=games.map(id=>({version:id+'/1',rounds:3}));
const id='158e7d85-94ec-4f7a-8738-d421d1d4cacd';
beforeEach(()=>{
 sessionStorage.clear();mock.timer.mockReset().mockResolvedValue({version:'ptown-chess/2',timerEnabled:false,turnMs:300000});mock.closed=false;mock.fail=false;
 mock.home={id:'original',status:'settled',receipt:{},organizer:'me',opponent:'other',realMoney:true,opponentEligible:true,policyVersion:'delayed/1',players:[{id:'me',name:'Hap'},{id:'other',name:'Other'}],lineup:games.map((game,i)=>({id:'child'+i,ordinal:i+1,game,stake:[7,9,11][i],config:rules[i]}))};
 mock.rpc.mockReset();mock.rpc.mockImplementation(async(name:string)=>{
  if(name==='delayed_history_detail')return structuredClone(mock.home);
  if(name==='delayed_capabilities')return {enabled:true,fake_money_only:mock.closed,max_children:32,games:games.map((id,i)=>({id,stake:5,rules:rules[i]}))};
  if(name==='delayed_opponent_page')return {items:[{id:'replacement',name:'Replacement',isHuman:true}],hasMore:false,next:null};
  if(name==='delayed_create'){if(mock.fail)throw Error('Response lost');return 'new-match';}
 });
});
afterEach(cleanup);
function Path(){const l=useLocation();return <output data-testid="path">{l.pathname+l.search}</output>;}
async function mount(){const view=render(<MemoryRouter initialEntries={[runbackUrl('original','/?sessions=completed',id)]}><AsyncInvite userId="me"/><Path/></MemoryRouter>);await screen.findByText('Copied from',{exact:false});return view;}
function editGames(){fireEvent.click(screen.getByRole('button',{name:/^Edit games/}));}
function done(){fireEvent.click(screen.getByRole('button',{name:'Done editing'}));}
function send(){fireEvent.click(screen.getByRole('button',{name:'Send Invite'}));}
function edit(label='Edit Run21, $7'){fireEvent.click(screen.getByRole('button',{name:label}));}
const sends=()=>mock.rpc.mock.calls.filter(c=>c[0]==='delayed_create');
const chessTimer={version:'ptown-chess/2',timerEnabled:false,turnMs:300000};
const catalog=[
 {id:'run21',rules:RUN21_RULES},
 {id:'ptown-words',rules:{version:'ptown-words/4',turnMs:300000,dictionaryId:'enable2k/1'}},
 {id:'boxdrop',rules:{version:'boxdrop/1',targets:[32,21]}},
 {id:'tri-towers',rules:{version:'tri-towers/5',stageMs:120000,manualStuck:true}},
 {id:'quintzee',rules:{version:'quintzee/3',rounds:2,maxRounds:3}},
 {id:'five-alive',rules:{version:'five-alive/1',poolVersion:'esdb-five-alive/3',guesses:6}},
 {id:'take-two',rules:{version:'take-two/2',drawResetsMeter:true}},
 {id:'357-drop',rules:{version:'357-drop/7',carryCounts:[0,1,2]}},
 {id:'chucky-showdown',rules:{ruleset:'chucky-showdown/3',gameplay:{version:'chucky-showdown/3',winBonuses:[100,250]}}},
 {id:'crib-lab',rules:{ruleset:'crib-lab/2',sharedDeck:true,gameplay:{version:'crib-lab/2',durationMs:240000}},saved:{ruleset:'crib-lab/2',sharedDeck:false,gameplay:{version:'crib-lab/2',durationMs:240000}}},
 {id:'mega-card-golf',rules:competitionConfig(INITIAL_COURSES[0],9),courses:INITIAL_COURSES,saved:competitionConfig(INITIAL_COURSES[1],6)},
 {id:'chess',rules:chess,saved:{...chess,...chessTimer}},
];
function sealedLineup(ids:string[]){
 const prior=mock.rpc.getMockImplementation()!;
 mock.rpc.mockImplementation(async(name,args)=>name==='delayed_capabilities'
  ?{enabled:true,fake_money_only:false,max_children:32,games:catalog}:prior(name,args));
 mock.home.policyVersion=SEALED_POLICY;
 mock.home.lineup=ids.map((game,i)=>{
  const g=catalog.find(c=>c.id===game)!;
  return {game,ordinal:i+1,id:'game-'+i,stake:i+2,config:structuredClone(g.saved??g.rules)};
 });
 return mock.home.lineup.map(({game,stake,config})=>({game,stake,config:structuredClone(config)}));
}
const sendControl=()=>screen.getByRole('button',{name:'Send Invite'}) as HTMLButtonElement;
it.each(catalog.map(g=>g.id))('opens a sealed %s rematch ready for one tap with the original settings',async game=>{
 const expected=sealedLineup([game]);
 await mount();
 await waitFor(()=>expect(sendControl().disabled).toBe(false));
 expect((screen.getByLabelText('Opponent') as HTMLSelectElement).value).toBe('other');
 expect(screen.queryByRole('alert')).toBeNull();
 expect(sends()).toHaveLength(0);
 send();
 await waitFor(()=>expect(sends()).toHaveLength(1));
 expect(sends()[0][1]).toEqual({p_opponent:'other',p_request:id,p_real_money:true,p_lineup:expected});
});
it('keeps interleaved Frolf and Links distinct at the same stake and resends every saved round in order',async()=>{
 const links=configuration(0,9,'front',OLMOS),disc=discConfig(9,'front');
 const expected=[disc,links,disc,links].map(config=>({game:'hill-country',stake:5,config}));
 const prior=mock.rpc.getMockImplementation()!;
 mock.rpc.mockImplementation(async(name,args)=>name==='delayed_capabilities'
  ?{enabled:true,fake_money_only:false,max_children:32,games:[{id:'hill-country',rules:links,stake:5,fixedStake:true,realQualified:true,frolfAsync:true}]}
  :prior(name,args));
 mock.home.policyVersion=SEALED_POLICY;
 mock.home.lineup=expected.map((entry,i)=>({...structuredClone(entry),id:'game-'+i,ordinal:i+1})).reverse();
 await mount();
 expect(screen.getByRole('button',{name:/^Edit games/}).textContent).toContain('2× $5 P-Town Frolf, 2× $5 P-Town Links');
 editGames();
 expect(screen.getByRole('button',{name:'Edit P-Town Frolf, $5'})).toBeTruthy();
 expect(screen.getByRole('button',{name:'Edit P-Town Links, $5'})).toBeTruthy();
 done();send();
 await waitFor(()=>expect(sends()).toHaveLength(1));
 expect(sends()[0][1].p_lineup).toEqual(expected);
});
it('submits current exact server labels for equivalent rules, preserving duplicate games and ordinal order',async()=>{
 const expected=sealedLineup([...catalog.map(g=>g.id),'run21','crib-lab']);
 const lineup=mock.home.lineup;
 lineup[0].config.preset='run21/2';
 lineup[1].config.version='ptown-words/2';
 lineup[8].config.ruleset=lineup[8].config.gameplay.version='chucky-showdown/4';
 lineup[9].config.ruleset=lineup[9].config.gameplay.version='crib-lab/3';
 lineup[10].config.course.revision=0;
 lineup[11].config.turnMs=60000;
 lineup.reverse();
 mock.home.organizer='other';mock.home.opponent='me';
 await mount();
 await waitFor(()=>expect(sendControl().disabled).toBe(false));
 expect(screen.queryByRole('alert')).toBeNull();
 send();
 await waitFor(()=>expect(sends()).toHaveLength(1));
 expect(sends()[0][1]).toMatchObject({p_opponent:'other',p_lineup:expected});
 expect(lineup.at(-1).config.preset).toBe('run21/2');
});
it('requires consent only for changed entries, preserves custom settings and accepts an opponent change',async()=>{
 const expected=sealedLineup(['run21','ptown-words','mega-card-golf','five-alive']);
 mock.home.lineup[0].config.preset='run21/2';
 mock.home.lineup[1].config.turnMs=180000;
 mock.home.lineup[2].config.course.stockAllowance=11;
 mock.home.lineup[3].config.poolVersion='esdb-five-alive/2';
 await mount();
 expect(screen.getByText(/turn time \(3 min → 5 min\)/)).toBeTruthy();
 expect(screen.queryByText(/Use current rules for game 1/)).toBeNull();
 for(const i of [2,3,4]){
  expect(sendControl().disabled).toBe(true);
  fireEvent.click(screen.getByRole('button',{name:'Use current rules for game '+i}));
 }
 fireEvent.change(screen.getByLabelText('Opponent'),{target:{value:'replacement'}});
 send();
 await waitFor(()=>expect(sends()).toHaveLength(1));
 expect(sends()[0][1]).toMatchObject({p_opponent:'replacement',p_lineup:expected});
});
it('distinguishes a real Chess timer change from the capabilities base version',async()=>{
 const expected=sealedLineup(['chess']);mock.home.lineup[0].config=chess;
 await mount();await screen.findByText(/turn timer \(on → off\)/);
 expect(sendControl().disabled).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Use current rules for game 1'}));send();
 await waitFor(()=>expect(sends()[0][1].p_lineup).toEqual(expected));
});
it('leaves fake-money Chess untimed and requires no extra tap',async()=>{
 sealedLineup(['chess']);mock.home.realMoney=false;mock.home.lineup[0].config=chess;
 await mount();send();
 await waitFor(()=>expect(sends()[0][1].p_lineup[0].config).toEqual(chess));
 expect(mock.timer).not.toHaveBeenCalled();
});
it('keeps Chess locked until the current timer is verified, then accepts equivalent timed rules',async()=>{
 sealedLineup(['chess']);mock.home.lineup[0].config=chess;
 mock.timer.mockRejectedValueOnce(Error('offline')).mockResolvedValueOnce({...chessTimer,timerEnabled:true});
 await mount();await screen.findByText(/Unable to check the Chess timer/);
 expect(sendControl().disabled).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Retry'}));
 await waitFor(()=>expect(sendControl().disabled).toBe(false));
 send();await waitFor(()=>expect(sends()[0][1].p_lineup[0].config).toEqual({...chess,...chessTimer,timerEnabled:true}));
});
it('does not re-interpret a locked rematch when timer defaults change after sending',async()=>{
 sealedLineup(['chess','run21']);mock.fail=true;
 const view=await mount();await waitFor(()=>expect(sendControl().disabled).toBe(false));
 send();await screen.findByText('Response lost');
 const first=structuredClone(sends()[0][1]);view.unmount();mock.fail=false;
 mock.timer.mockResolvedValue({...chessTimer,timerEnabled:true});
 await mount();send();
 await waitFor(()=>expect(sends()[1][1]).toEqual(first));
 expect(mock.timer).toHaveBeenCalledTimes(1);
});
it('does not restore a removed or mismatched source as a new invitation',async()=>{
 mock.home.id='another-match';
 render(<MemoryRouter initialEntries={[runbackUrl('original','/delayed',id)]}><AsyncInvite userId="me"/></MemoryRouter>);
 await screen.findByText(/completed match is unavailable/);
 expect(screen.queryByLabelText('Opponent')).toBeNull();
 expect(sends()).toHaveLength(0);
});
it('retains review for unknown policies and version-defined legal actions',async()=>{
 sealedLineup(['mega-card-golf']);mock.home.policyVersion='unknown';
 mock.home.lineup[0].config.version='mega-card-golf/3';
 await mount();expect(sendControl().disabled).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Use the current match terms'}));
 expect(sendControl().disabled).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Use current rules for game 1'}));
 expect(sendControl().disabled).toBe(false);
 expect(sends()).toHaveLength(0);
});
it.each([false,true])('restores ordered frozen settings, opponent and stakes (%s) without writes',async money=>{
 mock.home.realMoney=money;await mount();expect((screen.getByRole('switch') as HTMLInputElement).checked).toBe(money);expect(sends()).toHaveLength(0);expect((screen.getByLabelText('Opponent') as HTMLSelectElement).value).toBe('other');expect(screen.queryByText(/Use the current match terms/)).toBeNull();send();expect(screen.queryByRole('alertdialog')).toBeNull();
 await waitFor(()=>expect(sends()).toHaveLength(1));expect(sends()[0][1]).toEqual({p_request:id,p_opponent:'other',p_real_money:money,p_lineup:games.map((game,i)=>({game,stake:[7,9,11][i],config:rules[i]}))});
});
it('edits and moves entries after a mode change without mutating the archive',async()=>{
 const original=structuredClone(mock.home);await mount();editGames();fireEvent.click(screen.getByRole('switch'));edit('Edit Boxdrop, 5 chips');fireEvent.click(screen.getByRole('button',{name:'Move game 3 up'}));fireEvent.change(screen.getByLabelText('Stake 2'),{target:{value:'13'}});fireEvent.click(screen.getByRole('button',{name:'OK'}));edit('Edit Run21, 5 chips');fireEvent.click(screen.getByRole('button',{name:'Remove game 1'}));
 expect(mock.home).toEqual(original);done();send();fireEvent.click(screen.getByRole('button',{name:'Send Fake Money Invitation'}));await waitFor(()=>expect(sends()).toHaveLength(1));expect(sends()[0][1].p_lineup[0]).toEqual({game:'boxdrop',stake:13,config:rules[2]});
});
it.each([true,false])('reconciles a restored draft and its active edit, persisting only the new defaults (from real=%s)',async real=>{
 mock.home.realMoney=real;
 const first=await mount();
 const read=()=>JSON.parse(sessionStorage.getItem('async-runback:v1:me:'+id)!);
 const original=read();
 first.unmount();
 const restored=await mount();editGames();edit(real?'Edit Run21, $7':'Edit Run21, 7 chips');
 fireEvent.change(screen.getByLabelText('Stake 1'),{target:{value:'47'}});
 fireEvent.click(screen.getByRole('switch'));
 expect((screen.getByLabelText('Stake 1') as HTMLInputElement).value).toBe('5');
 fireEvent.click(screen.getByRole('button',{name:'OK'}));done();
 expect(read()).toEqual({...original,realMoney:!real,lineup:original.lineup.map((entry:object)=>({...entry,stake:'5'}))});
 restored.unmount();await mount();
 expect((screen.getByRole('switch') as HTMLInputElement).checked).toBe(!real);
 expect(sendControl().disabled).toBe(false);send();
 if(real)fireEvent.click(screen.getByRole('button',{name:'Send Fake Money Invitation'}));
 await waitFor(()=>expect(sends()).toHaveLength(1));
 expect(sends()[0][1]).toEqual({p_request:id,p_opponent:'other',p_real_money:!real,p_lineup:games.map((game,i)=>({game,stake:5,config:rules[i]}))});
});
it('preserves genuine saved-rule errors across toggles',async()=>{
 mock.home.lineup[0].config={...rules[0],rounds:99};
 await mount();
 for(const real of [false,true,false]){
  fireEvent.click(screen.getByRole('switch'));
  expect((screen.getByRole('switch') as HTMLInputElement).checked).toBe(real);
  expect(screen.getByText(/rounds \(99 → 3\)/)).toBeTruthy();
  expect(sendControl().disabled).toBe(true);
 }
 expect(sends()).toHaveLength(0);
});
it('blocks incompatible config until explicitly resolved while retaining the saved stake',async()=>{
 mock.home.lineup[0].config={version:'run21/removed',rounds:99};await mount();expect(sendControl().disabled).toBe(true);expect(screen.getByText(/rounds \(99 → 3\)/)).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Use current rules for game 1'}));send();await waitFor(()=>expect(sends()).toHaveLength(1));expect(sends()[0][1].p_lineup[0]).toEqual({game:'run21',stake:7,config:rules[0]});
});
it('retains an ineligible opponent until a valid replacement is chosen',async()=>{
 mock.home.opponentEligible=false;await mount();expect(screen.getByText(/Other is no longer eligible/)).toBeTruthy();expect((screen.getByRole('button',{name:'Send Invite'}) as HTMLButtonElement).disabled).toBe(true);fireEvent.change(screen.getByLabelText('Opponent'),{target:{value:'replacement'}});send();await waitFor(()=>expect(sends()).toHaveLength(1));expect(sends()[0][1].p_opponent).toBe('replacement');
});
it('retains real mode when closed, allows explicit fake selection and cancellation without sending',async()=>{
 mock.closed=true;await mount();expect((screen.getByRole('switch') as HTMLInputElement).checked).toBe(true);expect((screen.getByRole('button',{name:'Send Invite'}) as HTMLButtonElement).disabled).toBe(true);fireEvent.click(screen.getByRole('switch'));expect((screen.getByRole('button',{name:'Send Invite'}) as HTMLButtonElement).disabled).toBe(false);fireEvent.click(screen.getByRole('link',{name:'← Cancel Run It Back'}));expect(screen.getByTestId('path').textContent).toBe('/?sessions=completed');expect(sends()).toHaveLength(0);
});
it('recovers an ambiguous send across remount with its original locked payload',async()=>{
 mock.fail=true;const first=await mount();send();await screen.findByRole('alert');expect(sends()).toHaveLength(1);const payload=structuredClone(sends()[0][1]);first.unmount();await mount();expect((screen.getByLabelText('Opponent').closest('fieldset') as HTMLFieldSetElement).disabled).toBe(true);mock.fail=false;send();await waitFor(()=>expect(sends()).toHaveLength(2));expect(sends()[1][1]).toEqual(payload);await waitFor(()=>expect(screen.getByTestId('path').textContent).toBe('/delayed'));
});
it('new intentional archive entries receive distinct draft/request identities',()=>expect(runbackUrl('original','/delayed')).not.toBe(runbackUrl('original','/delayed')));
it('restores an intentionally empty draft after the last group is removed and blocks sending until a game is added',async()=>{
 const first=await mount();editGames();for(const button of screen.getAllByRole('button',{name:/^Remove one /}))fireEvent.click(button);
 expect((screen.getByRole('button',{name:'Done editing'}) as HTMLButtonElement).disabled).toBe(true);expect(sends()).toHaveLength(0);first.unmount();await mount();
 expect(screen.queryByRole('button',{name:/^Edit /})).toBeNull();expect((screen.getByRole('button',{name:'Done editing'}) as HTMLButtonElement).disabled).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Add Game'}));fireEvent.click(screen.getByRole('button',{name:'Run21'}));fireEvent.click(screen.getByRole('button',{name:'OK'}));done();send();
 await waitFor(()=>expect(sends()).toHaveLength(1));expect(sends()[0][1]).toMatchObject({p_request:id,p_opponent:'other',p_lineup:[{game:'run21',stake:5,config:rules[0]}]});
});
it('unlocks a definite validation rejection without changing the draft request ID',async()=>{
 await mount();const prior=mock.rpc.getMockImplementation()!;mock.rpc.mockImplementation(async(name,args)=>{if(name==='delayed_create')throw Error('delayed:unsupported_configuration');return prior(name,args);});send();await screen.findByRole('alert');expect((screen.getByLabelText('Opponent').closest('fieldset') as HTMLFieldSetElement).disabled).toBe(false);editGames();edit();fireEvent.change(screen.getByLabelText('Stake 1'),{target:{value:'15'}});fireEvent.click(screen.getByRole('button',{name:'OK'}));done();mock.rpc.mockImplementation(prior);send();await waitFor(()=>expect(sends()).toHaveLength(2));expect(sends()[1][1].p_request).toBe(id);expect(sends()[1][1].p_lineup[0].stake).toBe(15);
});
it('cannot silently replace damaged historical settings with defaults',async()=>{
 sessionStorage.setItem('async-runback:v1:me:'+id,JSON.stringify({source:'original',realMoney:true,policyVersion:'delayed/1',opponent:{id:'other',name:'Other',isHuman:true},lineup:[{key:'one',game:'run21',stake:'7'}]}));render(<MemoryRouter initialEntries={[runbackUrl('original','/delayed',id)]}><AsyncInvite userId="me"/></MemoryRouter>);await screen.findByRole('alert');expect(screen.queryByRole('button',{name:'Send Invite'})).toBeNull();expect(sends()).toHaveLength(0);
});
