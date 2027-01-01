// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {MemoryRouter,useLocation} from 'react-router-dom';
import {findGame} from '@/lib/gameCatalog';
const mock=vi.hoisted(()=>({rpc:vi.fn(),real:true,fail:false,max:32}));
vi.mock('@/lib/delayed/client',()=>({delayedRpc:(...args:unknown[])=>mock.rpc(...args),gameName:(game:string)=>game}));
import {AsyncInvite} from './AsyncInvite';
const games=['ptown-words','run21','tri-towers','quintzee','boxdrop'];
beforeEach(()=>{mock.real=true;mock.fail=false;mock.max=32;mock.rpc.mockReset();mock.rpc.mockImplementation(async(name:string,args:any)=>{
 if(name==='delayed_capabilities')return {enabled:true,fake_money_only:!mock.real,max_children:mock.max,games:games.map(id=>({id,stake:5}))};
 if(name==='delayed_opponent_page')return {items:args.p_sort==='recent'?[{id:'b',name:'Zoe',isHuman:true},{id:'a',name:'Amy',isHuman:true}]:[{id:'a',name:'Amy',isHuman:true},{id:'b',name:'Zoe',isHuman:true}],hasMore:false,next:null};
 if(name==='delayed_create'){if(mock.fail)throw Error('Response lost');return 'match';}
});});
afterEach(cleanup);
function Path(){const location=useLocation();return <output data-testid="path">{location.pathname}</output>;}
async function mount(){render(<MemoryRouter initialEntries={['/delayed/new']}><AsyncInvite/><Path/></MemoryRouter>);await screen.findByRole('button',{name:'Run21'});}
function pick(game='ptown-words'){fireEvent.click(screen.getByRole('button',{name:game==='ptown-words'?'P-Town Words':findGame(game)!.name}));}
function ok(){fireEvent.click(screen.getByRole('button',{name:'OK'}));}
function opponent(){fireEvent.click(screen.getByRole('button',{name:'Choose Opponent'}));fireEvent.change(screen.getByLabelText('Opponent'),{target:{value:'b'}});}
const sends=()=>mock.rpc.mock.calls.filter(c=>c[0]==='delayed_create');
it('starts games first, defaults to real money and sends the exact ordered five-game payload',async()=>{
 await mount();expect((screen.getByRole('switch') as HTMLInputElement).checked).toBe(true);expect(screen.queryByLabelText('Opponent')).toBeNull();
 for(const [i,game] of games.entries()){if(i)fireEvent.click(screen.getByRole('button',{name:'Add Game'}));pick(game);if(game==='ptown-words'){expect(screen.queryByText('Turn timer')).toBeNull();expect(screen.queryByLabelText('Turn duration (seconds)')).toBeNull();}expect((screen.getByLabelText('Stake '+(i+1)) as HTMLInputElement).value).toBe('5');ok();}
 opponent();expect(screen.getByText('$25')).toBeTruthy();expect(sends()).toHaveLength(0);
 fireEvent.click(screen.getByRole('button',{name:'Send Invite'}));await waitFor(()=>expect(sends()).toHaveLength(1));
 expect(sends()[0][1].p_real_money).toBe(true);expect(sends()[0][1].p_lineup).toEqual(games.map(game=>({game,stake:5})));
});
it.each(['front','back'].flatMap(side=>[3,6,9,18].map(rounds=>({side,rounds}))))('sends one sealed Links invitation on $side for $rounds holes',async({side,rounds})=>{
 const prior=mock.rpc.getMockImplementation()!;
 const rules={version:'ptown-golf/1',tee:0,pin:0,rounds:1,course:'frozen'};
 mock.rpc.mockImplementation(async(name:string,args:any)=>name==='delayed_capabilities'?
  {enabled:true,fake_money_only:false,max_children:32,games:[{id:'run21',stake:5},
   {id:'hill-country',stake:5,fixedStake:true,realQualified:false,rules}]}:prior(name,args));
 await mount();
 expect(document.querySelector('a[href*="hill-country"]')).toBeNull();
 pick('hill-country');
 expect((screen.getByRole('button',{name:'OK'}) as HTMLButtonElement).disabled).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Switch match to Fake Money'}));
 expect(screen.queryByLabelText('Stake 1')).toBeNull();
 const button=(name:string|RegExp)=>screen.getByRole('button',{name});
 expect(screen.queryByText('Hill Country')).toBeNull();
 expect(screen.queryByText('Coming Soon')).toBeNull();
 for(const course of [/Donovan.*Historic 2014/,/Madison/,/Kellogg/,/WeaverRidge/]){
  fireEvent.click(button(course));
  expect(button(course.source==='WeaverRidge'?'Gold':'Blue').getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(button(/Change/));
 }
 fireEvent.click(button(/Olmos Basin/));
 expect(button('Blue').getAttribute('aria-pressed')).toBe('true');
 expect(screen.queryByRole('button',{name:'White'})).toBeNull();
 fireEvent.click(button(/Change/));
 fireEvent.click(button(/Coyote Creek/));
 fireEvent.click(button('Black-Blue'));
 expect(button('Black-Blue').getAttribute('aria-pressed')).toBe('true');
 fireEvent.click(button(/Change/));
 expect(screen.getByText('Peoria CC')).toBeTruthy();
 fireEvent.click(button(/Mt. Hawley/));
 fireEvent.click(button(String(rounds)));
 fireEvent.click(button(side==='front'?'Front':'Back'));
 fireEvent.click(button('Gold'));
 ok();fireEvent.click(screen.getByRole('button',{name:'Add Game'}));pick('run21');ok();opponent();
 fireEvent.click(screen.getByRole('button',{name:'Send Invite'}));
 fireEvent.click(screen.getByRole('button',{name:'Send Fake Money Invitation'}));
 await waitFor(()=>expect(sends()).toHaveLength(1));
 const {MOUNT}=await import('@/lib/hillCountry/rounds.mjs');
 expect(sends()[0][1]).toMatchObject({p_real_money:false,p_opponent:'b',
  p_lineup:[{game:'hill-country',stake:5,config:{...rules,course:MOUNT,tee:2,rounds,side}},{game:'run21',stake:5}]});
});
it('uses the Five Alive default and sends the edited ante unchanged',async()=>{
 const original=mock.rpc.getMockImplementation()!;
 mock.rpc.mockImplementation(async(name:string,args:any)=>name==='delayed_capabilities'
  ?{enabled:true,fake_money_only:false,max_children:32,games:[{id:'five-alive',stake:1}]}:original(name,args));
 render(<MemoryRouter><AsyncInvite userId="a"/></MemoryRouter>);
 await screen.findByRole('button',{name:'Five Alive'});pick('five-alive');
 expect((screen.getByLabelText('Stake 1') as HTMLInputElement).value).toBe('1');
 fireEvent.change(screen.getByLabelText('Stake 1'),{target:{value:'7'}});ok();opponent();
 fireEvent.click(screen.getByRole('button',{name:'Send Invite'}));
 await waitFor(()=>expect(sends()).toHaveLength(1));
 expect(sends()[0][1]).toMatchObject({p_real_money:true,p_lineup:[{game:'five-alive',stake:7}]});
});
it('preserves recent/alphabetical opponent ordering and the selection when games reopen',async()=>{
 await mount();pick();ok();opponent();expect(mock.rpc.mock.calls.find(c=>c[0]==='delayed_opponent_page')?.[1].p_sort).toBe('recent');
 fireEvent.click(screen.getByRole('button',{name:'Sort by username'}));await waitFor(()=>expect(mock.rpc.mock.calls.filter(c=>c[0]==='delayed_opponent_page').at(-1)?.[1].p_sort).toBe('username'));
 fireEvent.click(screen.getByRole('button',{name:/Games \(1\)/}));fireEvent.click(screen.getByRole('button',{name:'Choose Opponent'}));
 expect((screen.getByLabelText('Opponent') as HTMLSelectElement).value).toBe('b');
});
it('copies exact entries, separates stakes, removes one copy and keeps original order',async()=>{
 await mount();pick('run21');fireEvent.change(screen.getByLabelText('Stake 1'),{target:{value:'3'}});ok();
 fireEvent.click(screen.getByRole('button',{name:'Copy Run21, $3'}));
 fireEvent.click(screen.getByRole('button',{name:'Add Game'}));pick('run21');ok();
 expect(screen.getByText('2×')).toBeTruthy();expect(screen.getByText('1×')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Remove one Run21, $3'}));expect(screen.getByRole('button',{name:'Remove one Run21, $3'})).toBeTruthy();expect(screen.queryByText('Edit individual games or order')).toBeNull();
 opponent();expect(screen.getByText('1× $3 Run21, 1× $5 Run21')).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Send Invite'}));
 await waitFor(()=>expect(sends()).toHaveLength(1));expect(sends()[0][1].p_lineup).toEqual([{game:'run21',stake:3},{game:'run21',stake:5}]);
});
it('Back leaves an uncommitted game out of the review and respects the child limit',async()=>{
 mock.max=1;await mount();pick('run21');fireEvent.click(screen.getByRole('button',{name:'← Back to games'}));pick('boxdrop');ok();
 expect((screen.getByRole('button',{name:'Add Game'}) as HTMLButtonElement).disabled).toBe(true);
 expect((screen.getByRole('button',{name:'Copy Boxdrop, $5'}) as HTMLButtonElement).disabled).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Remove one Boxdrop, $5'}));expect(screen.queryByRole('button',{name:'Edit Boxdrop, $5'})).toBeNull();expect((screen.getByRole('button',{name:'Choose Opponent'}) as HTMLButtonElement).disabled).toBe(true);expect(sends()).toHaveLength(0);
 fireEvent.click(screen.getByRole('button',{name:'Add Game'}));pick('boxdrop');ok();
 opponent();fireEvent.click(screen.getByRole('button',{name:'Send Invite'}));await waitFor(()=>expect(sends()).toHaveLength(1));expect(sends()[0][1].p_lineup).toEqual([{game:'boxdrop',stake:5}]);
});
it('keeps fake money confirmation, cancellation and established default stake reset',async()=>{
 await mount();pick();fireEvent.change(screen.getByLabelText('Stake 1'),{target:{value:'900'}});fireEvent.click(screen.getByRole('switch'));
 expect((screen.getByLabelText('Stake 1') as HTMLInputElement).value).toBe('5');expect((screen.getByLabelText('Stake 1') as HTMLInputElement).disabled).toBe(true);ok();opponent();
 fireEvent.click(screen.getByRole('button',{name:'Send Invite'}));expect(screen.getByRole('alertdialog')).toBeTruthy();expect(sends()).toHaveLength(0);fireEvent.click(screen.getByRole('button',{name:'Cancel'}));
 expect((screen.getByLabelText('Opponent') as HTMLSelectElement).value).toBe('b');fireEvent.click(screen.getByRole('button',{name:'Send Invite'}));fireEvent.click(screen.getByRole('button',{name:'Send Fake Money Invitation'}));
 await waitFor(()=>expect(sends()).toHaveLength(1));expect(sends()[0][1]).toMatchObject({p_real_money:false,p_lineup:[{game:'ptown-words',stake:5}]});
});
it('keeps fake money usable when real admission is closed',async()=>{
 mock.real=false;await mount();expect((screen.getByRole('switch') as HTMLInputElement).disabled).toBe(true);pick();ok();opponent();fireEvent.click(screen.getByRole('button',{name:'Send Invite'}));fireEvent.click(screen.getByRole('button',{name:'Send Fake Money Invitation'}));await waitFor(()=>expect(sends()).toHaveLength(1));expect(sends()[0][1].p_real_money).toBe(false);
});
it.each(['0','-1','1.5','10000',''])('blocks invalid stake %s before committing a draft',async value=>{
 await mount();pick();expect(screen.queryByText('Enter a whole-number stake from 1 to 9,999.')).toBeNull();expect(screen.queryByRole('alert')).toBeNull();fireEvent.change(screen.getByLabelText('Stake 1'),{target:{value}});expect(screen.getByLabelText('Stake 1').getAttribute('aria-invalid')).toBe('true');expect(screen.getByRole('alert').textContent).toBe('Stake must be a whole number from 1 to 9,999.');expect(screen.getByLabelText('Stake 1').getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id);expect((screen.getByRole('button',{name:'OK'}) as HTMLButtonElement).disabled).toBe(true);expect(sends()).toHaveLength(0);
});
it('retries lost responses with the same request and retains the chosen opponent',async()=>{
 await mount();pick();ok();opponent();mock.fail=true;fireEvent.click(screen.getByRole('button',{name:'Send Invite'}));await screen.findByRole('alert');
 fireEvent.click(screen.getByRole('button',{name:'Send Invite'}));await waitFor(()=>expect(sends()).toHaveLength(2));expect(sends()[0][1]).toEqual(sends()[1][1]);expect((screen.getByLabelText('Opponent') as HTMLSelectElement).value).toBe('b');
});
it('blocks repeated sends synchronously',async()=>{
 await mount();pick();ok();opponent();let reject!:(error:Error)=>void;mock.rpc.mockImplementationOnce(()=>new Promise((_resolve,r)=>{reject=r;}));
 const send=screen.getByRole('button',{name:'Send Invite'});fireEvent.click(send);fireEvent.click(send);expect(sends()).toHaveLength(1);reject(Error('Retry'));await screen.findByRole('alert');expect((screen.getByLabelText('Opponent') as HTMLSelectElement).value).toBe('b');
});
it('ignores saved device preferences and leaves mode selection to the server',async()=>{
 localStorage.setItem('ptown:tri-towers:default-mode:v1','server_enforced');await mount();pick('tri-towers');
 expect(screen.queryByLabelText('Tri-Towers mode')).toBeNull();expect(screen.queryByText(/deck available|inspect|trusted games/i)).toBeNull();ok();opponent();
 fireEvent.click(screen.getByRole('button',{name:'Send Invite'}));await waitFor(()=>expect(sends()).toHaveLength(1));
 expect(sends()[0][1].p_lineup[0]).not.toHaveProperty('triMode');localStorage.clear();
});

it('requires course selection before configuring an Async Frolf invitation',async()=>{
 const prior=mock.rpc.getMockImplementation()!;
 mock.rpc.mockImplementation(async(name:string,args:any)=>name==='delayed_capabilities'?
  {enabled:true,fake_money_only:true,max_children:32,games:[{id:'run21',stake:5},
   {id:'hill-country',stake:5,fixedStake:true,realQualified:false,rules:{version:'ptown-golf/1'}}]}:prior(name,args));
 await mount();
 const button=(name:string|RegExp)=>screen.getByRole('button',{name}) as HTMLButtonElement;
 fireEvent.click(button('P-Town Frolf'));
 expect(button('OK').disabled).toBe(true);
 expect(button(/McNaughten.*Coming Soon/).disabled).toBe(true);
 expect(screen.queryByText('Start on')).toBeNull();
 fireEvent.click(button(/Bradley Park Lower/));
 expect(screen.queryByRole('group',{name:'Difficulty'})).toBeNull();
 fireEvent.click(button('18'));
 fireEvent.click(button('Back'));
 ok();opponent();
 fireEvent.click(button('Send Invite'));
 fireEvent.click(button('Send Fake Money Invitation'));
 await waitFor(()=>expect(sends()).toHaveLength(1));
 expect(sends()[0][1].p_lineup[0].config).not.toHaveProperty('difficulty');
 const {discConfig}=await import('@/lib/frolf/identity.mjs');
 expect(sends()[0][1]).toMatchObject({p_real_money:false,p_lineup:[{game:'hill-country',stake:5,config:discConfig(18,'back')}]});
});

it.each([true,false])('lets the host edit the default Frolf stake and sends the reviewed amount (real=%s)',async cash=>{
 const prior=mock.rpc.getMockImplementation()!;
 mock.rpc.mockImplementation(async(name:string,args:any)=>name==='delayed_capabilities'?
  {enabled:true,fake_money_only:false,max_children:32,games:[{id:'run21',stake:5},
   {id:'hill-country',stake:5,fixedStake:true,realQualified:true,frolfAsync:true,rules:{version:'ptown-golf/1'}}]}:prior(name,args));
 await mount();
 if(!cash)switchMoney();
 fireEvent.click(button('P-Town Frolf'));
 fireEvent.click(button(/Bradley Park Lower/));
 const stake=screen.getByLabelText('Stake 1') as HTMLInputElement;
 expect(stake.disabled).toBe(false);
 expect(stake.value).toBe('5');
 fireEvent.change(stake,{target:{value:'0'}});
 expect(button('OK').disabled).toBe(true);
 fireEvent.change(stake,{target:{value:'13'}});
 fireEvent.click(button('6'));
 fireEvent.click(button('Back'));
 ok();
 fireEvent.click(button(cash?'Edit P-Town Frolf, $13':'Edit P-Town Frolf, 13 chips'));
 expect((screen.getByLabelText('Stake 1') as HTMLInputElement).value).toBe('13');
 ok();opponent();
 fireEvent.click(button('Send Invite'));
 if(!cash)fireEvent.click(button('Send Fake Money Invitation'));
 await waitFor(()=>expect(sends()).toHaveLength(1));
 const {discConfig}=await import('@/lib/frolf/identity.mjs');
 expect(sends()[0][1]).toMatchObject({p_real_money:cash,p_lineup:[{game:'hill-country',stake:13,config:discConfig(6,'back')}]});
});

it('sends the frozen 8-ball rules and stake from the Async picker',async()=>{
 const prior=mock.rpc.getMockImplementation()!;
 const rules={version:'shootin-stick/1',bindingRoutes:true,variant:'8-ball'};
 mock.rpc.mockImplementation(async(name:string,args:any)=>name==='delayed_capabilities'?
  {enabled:true,fake_money_only:false,max_children:32,games:[{id:'run21',stake:5},
   {id:'shootin-stick',stake:5,realQualified:true,realOnly:false,rules}]}:prior(name,args));
 await mount();
 pick('shootin-stick');
 fireEvent.change(screen.getByLabelText('Stake 1'),{target:{value:'12'}});
 ok();opponent();
 fireEvent.click(screen.getByRole('button',{name:'Send Invite'}));
 await waitFor(()=>expect(sends()).toHaveLength(1));
 expect(sends()[0][1]).toMatchObject({p_real_money:true,p_lineup:[{game:'shootin-stick',stake:12,config:rules}]});
});

const stickRules={version:'shootin-stick/1',bindingRoutes:true,variant:'8-ball'};
const switchMoney=()=>fireEvent.click(screen.getByRole('switch'));
const button=(name:string|RegExp)=>screen.getByRole('button',{name}) as HTMLButtonElement;
function moneyGames(){
 const prior=mock.rpc.getMockImplementation()!;
 mock.rpc.mockImplementation(async(name:string,args:any)=>name==='delayed_capabilities'
  ?{enabled:true,fake_money_only:false,max_children:32,games:[
    {id:'run21',stake:3},{id:'five-alive',stake:1,realQualified:false},
    {id:'shootin-stick',stake:5,realQualified:true,realOnly:false,rules:stickRules},
    {id:'hill-country',stake:5,fixedStake:true,realQualified:true,rules:{version:'ptown-golf/1'}},
    {id:'darts',stake:5,realQualified:true,realOnly:true,rules:{version:'darts/2',variant:'501'}},
  ]}:prior(name,args));
}
it('switches a $5 Shootin’ Stick rack to five chips and sends the reviewed fake invitation',async()=>{
 moneyGames();await mount();pick('shootin-stick');ok();
 expect(button('Edit Shootin’ Stick, $5')).toBeTruthy();
 switchMoney();
 expect(button('Edit Shootin’ Stick, 5 chips')).toBeTruthy();
 expect(screen.queryByRole('alert')).toBeNull();
 expect(button('Choose Opponent').disabled).toBe(false);
 opponent();
 expect(screen.getByText('1× 5 chips Shootin’ Stick')).toBeTruthy();
 fireEvent.click(button('Send Invite'));
 fireEvent.click(button('Send Fake Money Invitation'));
 await waitFor(()=>expect(sends()).toHaveLength(1));
 expect(sends()[0][1]).toMatchObject({p_real_money:false,p_lineup:[{game:'shootin-stick',stake:5,config:stickRules}]});
});
it('resets each stake on repeated switches while preserving order, copies, course and rounds',async()=>{
 moneyGames();await mount();pick('run21');
 fireEvent.change(screen.getByLabelText('Stake 1'),{target:{value:'17'}});ok();
 fireEvent.click(button('Add Game'));pick('hill-country');
 fireEvent.click(button(/Mt. Hawley/));fireEvent.click(button('18'));fireEvent.click(button('Back'));fireEvent.click(button('Gold'));ok();
 fireEvent.click(button('Copy Run21, $17'));
 fireEvent.click(button('Add Game'));pick('shootin-stick');
 fireEvent.change(screen.getByLabelText('Stake 4'),{target:{value:'99'}});
 switchMoney();
 const stake=screen.getByLabelText('Stake 4') as HTMLInputElement;
 expect(stake.value).toBe('5');expect(stake.disabled).toBe(true);ok();
 expect(screen.getByText('2×')).toBeTruthy();
 expect(button('Edit Run21, 3 chips')).toBeTruthy();
 expect(button('Edit P-Town Links, 5 chips')).toBeTruthy();
 opponent();
 for(const real of [true,false,true]){
  switchMoney();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(button('Send Invite').disabled).toBe(false);
  expect(screen.getByText(real?'$16':'16')).toBeTruthy();
 }
 fireEvent.click(button('Send Invite'));
 await waitFor(()=>expect(sends()).toHaveLength(1));
 expect(sends()[0][1]).toMatchObject({p_real_money:true,p_opponent:'b',p_lineup:[
  {game:'run21',stake:3},{game:'hill-country',stake:5,config:{rounds:18,tee:2,side:'back'}},
  {game:'run21',stake:3},{game:'shootin-stick',stake:5,config:stickRules},
 ]});
});
it('blocks only incompatible modes, including games that use server-default rules',async()=>{
 moneyGames();await mount();switchMoney();
 expect(button('Shootin’ Stick')).toBeTruthy();
 expect(screen.queryByRole('button',{name:'Bullseye'})).toBeNull();
 pick('five-alive');ok();switchMoney();
 expect(screen.getByRole('alert').textContent).toMatch(/Five Alive.*unavailable for real money/);
 expect(button('Choose Opponent').disabled).toBe(true);
 switchMoney();expect(screen.queryByRole('alert')).toBeNull();opponent();
 switchMoney();expect(button('Send Invite').disabled).toBe(true);
 switchMoney();expect(button('Send Invite').disabled).toBe(false);
 expect(sends()).toHaveLength(0);
});
it('clears an obsolete mode rejection on a valid switch and keeps the opponent',async()=>{
 moneyGames();await mount();pick('run21');ok();opponent();
 mock.rpc.mockRejectedValueOnce(Error('delayed:real_money_closed'));
 fireEvent.click(button('Send Invite'));
 await screen.findByText('delayed:real_money_closed');
 switchMoney();
 expect(screen.queryByRole('alert')).toBeNull();
 expect((screen.getByLabelText('Opponent') as HTMLSelectElement).value).toBe('b');
 expect(button('Send Invite').disabled).toBe(false);
});
it('keeps a real-only game and its format, explains the block and revalidates on return',async()=>{
 moneyGames();await mount();pick('darts');
 fireEvent.change(screen.getByLabelText('Bullseye format'),{target:{value:'Cricket'}});
 fireEvent.change(screen.getByLabelText('Stake 1'),{target:{value:'8'}});ok();switchMoney();
 expect(screen.getByRole('alert').textContent).toMatch(/Bullseye.*requires Real Money/);
 expect(button('Choose Opponent').disabled).toBe(true);
 switchMoney();expect(screen.queryByRole('alert')).toBeNull();opponent();
 fireEvent.click(button('Send Invite'));await waitFor(()=>expect(sends()).toHaveLength(1));
 expect(sends()[0][1]).toMatchObject({p_real_money:true,p_lineup:[{game:'darts',stake:5,config:{variant:'Cricket'}}]});
});

it('admits Bullseye and Links together with frozen format, course, stakes and real-money consent',async()=>{
 const prior=mock.rpc.getMockImplementation()!;
 mock.rpc.mockImplementation(async(name:string,args:any)=>name==='delayed_capabilities'?
  {enabled:true,fake_money_only:false,max_children:32,games:[{id:'run21',stake:5},
   {id:'darts',stake:5,realQualified:true,realOnly:true,rules:{version:'darts/2',variant:'501'}},
   {id:'hill-country',stake:5,fixedStake:true,realQualified:true,rules:{version:'ptown-golf/1'}}]}:prior(name,args));
 await mount();
 expect(screen.queryByText('P-Town Frolf')).toBeNull();
 pick('darts');
 fireEvent.change(screen.getByLabelText('Bullseye format'),{target:{value:'301'}});
 fireEvent.change(screen.getByLabelText('Stake 1'),{target:{value:'7'}});
 ok();fireEvent.click(screen.getByRole('button',{name:'Add Game'}));
 pick('hill-country');
 expect(screen.getByText('$5')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:/Mt. Hawley/}));
 ok();opponent();
 fireEvent.click(screen.getByRole('button',{name:'Send Invite'}));
 await waitFor(()=>expect(sends()).toHaveLength(1));
 expect(sends()[0][1]).toMatchObject({p_real_money:true,p_lineup:[
  {game:'darts',stake:7,config:{version:'darts/2',variant:'301'}},
  {game:'hill-country',stake:5,config:{version:'ptown-golf/1',course:(await import('@/lib/hillCountry/rounds.mjs')).MOUNT}}
 ]});
});
