// @vitest-environment jsdom
import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
vi.mock('@/integrations/supabase/client',()=>import('../../../dev/lobby-catalog/mockSupabase'));
vi.mock('@/lib/debugHarness/useGlobalDebugMode',()=>({useHarnessesMode:()=>({enabled:false,loading:false,toggle:vi.fn()})}));
vi.mock('@/lib/debugHarness/runtimeCache',()=>({setHarnessCacheValue:vi.fn()}));
vi.mock('@/lib/arcade/client',()=>({arcadeRequest:vi.fn(async({game})=>({currentRuleset:game==='tri-towers'?'tri-towers/5':'royal-flash/3'}))}));
import defaultsFixture from '../../../dev/lobby-catalog/production-fixture.json';
import {GameDefaultsConfig} from '../GameDefaultsConfig';
import {RulesContent} from '../rules/RulesContent';
import {reset,writes} from '../../../dev/lobby-catalog/mockSupabase';
beforeEach(()=>{reset();vi.stubGlobal("ResizeObserver",class {observe(){} unobserve(){} disconnect(){}});});afterEach(cleanup);
function category(name:string){fireEvent.mouseDown(screen.getByRole('tab',{name}),{button:0,ctrlKey:false});}
describe('defaults persistence and rules versions',()=>{
 it.each([['tri-towers','Tri-Towers'],['357-drop','357 Drop']])('shows the %s play default within that game’s Defaults page',async(game,title)=>{
  render(<GameDefaultsConfig open onOpenChange={()=>{}}/>);
  await screen.findByRole('combobox',{name:'Game'});
  category('Other');
  fireEvent.change(screen.getByRole('combobox',{name:'Game'}),{target:{value:game}});
  expect(await screen.findByRole('combobox',{name:title+' play default'})).toBeTruthy();
 });
 it('persists the global Frolf difficulty without changing stakes',async()=>{
  reset([{...defaultsFixture.defaults[0],game_type:'frolf',frolf_difficulty:'medium'} as typeof defaultsFixture.defaults[number]]);
  render(<GameDefaultsConfig open onOpenChange={()=>{}}/>);
  await screen.findByRole('combobox',{name:'Game'});
  category('Other');
  fireEvent.change(screen.getByRole('combobox',{name:'Game'}),{target:{value:'frolf'}});
  const select=screen.getByLabelText('Difficulty');
  expect(select).toHaveProperty('value','medium');
  fireEvent.change(select,{target:{value:'hard'}});
  fireEvent.click(screen.getByRole('button',{name:'Save Defaults'}));
  await waitFor(()=>expect(writes).toHaveLength(1));
  expect(writes[0]).toMatchObject({key:'frolf',patch:{frolf_difficulty:'hard'}});
  expect(writes[0]).not.toHaveProperty('patch.ante_amount');
 });
 it('keeps Bullseye meter speed on its own admin row and validates whole percentages',async()=>{
  reset([{...defaultsFixture.defaults[0],game_type:'darts',ante_amount:5} as typeof defaultsFixture.defaults[number]]);
  async function open(){
   const view=render(<GameDefaultsConfig open onOpenChange={()=>{}}/>);
   await screen.findByRole('combobox',{name:'Game'});
   category('Other');
   fireEvent.change(screen.getByRole('combobox',{name:'Game'}),{target:{value:'darts'}});
   return view;
  }
  const first=await open();
  const input=screen.getByLabelText('Meter Speed (%)');
  expect(input).toHaveProperty('value','100');
  for(const speed of ['49','200.5','201','']){
   fireEvent.change(input,{target:{value:speed}});
   fireEvent.click(screen.getByRole('button',{name:'Save Defaults'}));
   expect(writes).toHaveLength(0);
  }
  fireEvent.change(input,{target:{value:'125'}});
  fireEvent.click(screen.getByRole('button',{name:'Save Defaults'}));
  await waitFor(()=>expect(writes).toHaveLength(1));
  expect(writes[0]).toMatchObject({key:'darts',patch:{ante_amount:5,darts_meter_speed:125}});
  first.unmount();
  await open();
  expect(screen.getByLabelText('Meter Speed (%)')).toHaveProperty('value','125');
 });
 it('saves only the Backgammon stake and bot difficulty and restores them on reopen',async()=>{
  reset([{...defaultsFixture.defaults[0],game_type:'backgammon',ante_amount:5} as typeof defaultsFixture.defaults[number]]);
  async function open(){
    const view=render(<GameDefaultsConfig open onOpenChange={()=>{}}/>);
    await screen.findByRole('combobox',{name:'Game'});
    category('Other');
    fireEvent.change(screen.getByRole('combobox',{name:'Game'}),{target:{value:'backgammon'}});
    return view;
  }
  const first=await open();
  const select=screen.getByLabelText('Bot difficulty') as HTMLSelectElement;
  expect(select.value).toBe('medium');
  expect(Array.from(select.options,o=>o.value)).toEqual(['easy','medium','expert']);
  fireEvent.change(select,{target:{value:'expert'}});
  fireEvent.click(screen.getByRole('button',{name:'Save Defaults'}));
  await waitFor(()=>expect(writes).toHaveLength(1));
  expect(writes[0]).toMatchObject({key:'backgammon',patch:{ante_amount:5,backgammon_bot_difficulty:'expert'}});
  first.unmount();
  await open();
  expect((screen.getByLabelText('Bot difficulty') as HTMLSelectElement).value).toBe('expert');
 });
 it('defaults Chess timer off, validates duration and persists the toggle with bot difficulty',async()=>{
  reset([{...defaultsFixture.defaults[0],game_type:'chess',chess_bot_difficulty:'medium'} as typeof defaultsFixture.defaults[number]]);
  render(<GameDefaultsConfig open onOpenChange={()=>{}}/>);await screen.findByRole('combobox',{name:'Game'});category('Other');
  fireEvent.change(screen.getByRole('combobox',{name:'Game'}),{target:{value:'chess'}});
  expect(screen.getByLabelText('Real-money turn timer').getAttribute('aria-checked')).toBe('false');
  expect(screen.queryByLabelText('Turn duration (seconds)')).toBeNull();
  fireEvent.click(screen.getByLabelText('Real-money turn timer'));
  fireEvent.change(screen.getByLabelText('Turn duration (seconds)'),{target:{value:'29'}});
  fireEvent.click(screen.getByRole('button',{name:'Save Defaults'}));expect(writes).toHaveLength(0);
  fireEvent.change(screen.getByLabelText('Turn duration (seconds)'),{target:{value:'120'}});
  fireEvent.click(screen.getByLabelText('Real-money turn timer'));
  fireEvent.click(screen.getByRole('button',{name:'Save Defaults'}));
  await waitFor(()=>expect(writes).toContainEqual(expect.objectContaining({key:'chess',patch:expect.objectContaining({chess_timer_enabled:false,chess_turn_seconds:120,chess_bot_difficulty:'medium'})})));
 });
 it('saves independent Charlie defaults without writing other games and restores them on reopen',async()=>{
  reset([{...defaultsFixture.defaults[0],game_type:'charlies-challenge',charlie_math_difficulty:'standard',charlie_gameplay_difficulty:'standard'} as typeof defaultsFixture.defaults[number]]);
  const first=render(<GameDefaultsConfig open onOpenChange={()=>{}}/>);await screen.findByRole('combobox',{name:'Game'});category('Other');fireEvent.change(screen.getByRole('combobox',{name:'Game'}),{target:{value:'charlies-challenge'}});
  expect(screen.getByLabelText('Math Difficulty')).toHaveProperty('value','standard');fireEvent.change(screen.getByLabelText('Math Difficulty'),{target:{value:'challenge'}});fireEvent.change(screen.getByLabelText('Gameplay Difficulty'),{target:{value:'simple'}});fireEvent.click(screen.getByRole('button',{name:'Save Defaults'}));
  await waitFor(()=>expect(writes).toEqual([{table:'game_defaults',key:'charlies-challenge',patch:{charlie_math_difficulty:'challenge',charlie_gameplay_difficulty:'simple'}}]));first.unmount();
  render(<GameDefaultsConfig open onOpenChange={()=>{}}/>);await screen.findByRole('combobox',{name:'Game'});category('Other');fireEvent.change(screen.getByRole('combobox',{name:'Game'}),{target:{value:'charlies-challenge'}});expect(screen.getByLabelText('Math Difficulty')).toHaveProperty('value','challenge');expect(screen.getByLabelText('Gameplay Difficulty')).toHaveProperty('value','simple');
 });
 it('saves Live Words timer defaults and preserves the duration while off',async()=>{
  reset([{...defaultsFixture.defaults[0],game_type:'ptown-words',words_timer_enabled:true,words_turn_seconds:300} as typeof defaultsFixture.defaults[number]]);
  render(<GameDefaultsConfig open onOpenChange={()=>{}}/>);await screen.findByRole('combobox',{name:'Game'});category('Other');
  fireEvent.change(screen.getByRole('combobox',{name:'Game'}),{target:{value:'ptown-words'}});
  fireEvent.change(screen.getByLabelText('Turn duration (seconds)'),{target:{value:'120'}});
  fireEvent.click(screen.getByLabelText('Live turn timer'));expect(screen.queryByLabelText('Turn duration (seconds)')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Save Defaults'}));
  await waitFor(()=>expect(writes).toContainEqual(expect.objectContaining({key:'ptown-words',patch:expect.objectContaining({words_timer_enabled:false,words_turn_seconds:120})})));
 });
 it('exposes and persists the Five Alive Async ante while keeping it out of Live admission',async()=>{
  reset([{...defaultsFixture.defaults[0],game_type:'five-alive',ante_amount:1} as typeof defaultsFixture.defaults[number]]);
  render(<GameDefaultsConfig open onOpenChange={()=>{}}/>);
  await screen.findByRole('combobox',{name:'Game'});category('Other');
  fireEvent.change(screen.getByRole('combobox',{name:'Game'}),{target:{value:'five-alive'}});
  const stake=screen.getByLabelText('Default stake / ante ($)');
  expect((stake as HTMLInputElement).value).toBe('1');
  fireEvent.change(stake,{target:{value:'7'}});
  fireEvent.click(screen.getByRole('button',{name:'Save Defaults'}));
  await waitFor(()=>expect(writes).toContainEqual(expect.objectContaining({key:'five-alive',patch:expect.objectContaining({ante_amount:7})})));
  expect(screen.queryByText('Session Dealer Draw Smoke Fixture')).toBeNull();
 });
 it('saves Chucky timing, limits and the shared multiplayer stake without unrelated defaults',async()=>{
   reset([...defaultsFixture.defaults,{...defaultsFixture.defaults[0],game_type:'chucky-showdown',decision_timer_seconds:30}]);
   render(<GameDefaultsConfig open onOpenChange={()=>{}}/>);
   await screen.findByRole('combobox',{name:'Game'});category('Other');
   expect(screen.getByRole('option',{name:'Chucky Showdown'})).toHaveProperty('value','chucky-showdown');
   fireEvent.change(screen.getByRole('combobox',{name:'Game'}),{target:{value:'chucky-showdown'}});
   const field=await screen.findByLabelText('Fold / Stay timer (seconds)');
   expect((field as HTMLInputElement).value).toBe('30');
   const stake=screen.getByLabelText('Default stake / ante ($)');
   fireEvent.change(stake,{target:{value:'17'}});
   fireEvent.change(field,{target:{value:'3'}});
   fireEvent.click(screen.getByRole('button',{name:'Save Defaults'}));expect(writes).toHaveLength(0);
   fireEvent.change(field,{target:{value:'45'}});
   const cracks=screen.getByLabelText('Cracks per round');
   fireEvent.change(cracks,{target:{value:'0'}});fireEvent.click(screen.getByRole('button',{name:'Save Defaults'}));expect(writes).toHaveLength(0);
   fireEvent.change(cracks,{target:{value:'4'}});
   fireEvent.change(screen.getByLabelText('Folds per round'),{target:{value:'2'}});
   fireEvent.change(screen.getByLabelText('Chucky selection timer (seconds)'),{target:{value:'15'}});
   fireEvent.click(screen.getByRole('button',{name:'Save Defaults'}));
   await waitFor(()=>expect(writes).toHaveLength(1));
   expect(writes).toEqual([{table:'game_defaults',key:'chucky-showdown',patch:{ante_amount:17,decision_timer_seconds:45,chucky_selection_seconds:15,chucky_max_cracks:4,chucky_max_folds:2}}]);
 });
 it('saves Crib Lab duration and shared multiplayer stake and rejects fractional seconds',async()=>{
  reset([{...defaultsFixture.defaults[0],game_type:'crib-lab',crib_lab_round_seconds:240} as typeof defaultsFixture.defaults[number]]);
  const close=vi.fn();render(<GameDefaultsConfig open onOpenChange={close}/>);
  await screen.findByRole('combobox',{name:'Game'});category('Other');
  expect(screen.getByRole('option',{name:'Crib Lab'})).toHaveProperty('value','crib-lab');
  fireEvent.change(screen.getByRole('combobox',{name:'Game'}),{target:{value:'crib-lab'}});
  const field=await screen.findByLabelText('Round duration (seconds)');
  expect((field as HTMLInputElement).value).toBe('240');
  fireEvent.change(screen.getByLabelText('Default stake / ante ($)'),{target:{value:'19'}});
  fireEvent.change(field,{target:{value:'60.5'}});fireEvent.click(screen.getByRole('button',{name:'Save Defaults'}));
  expect(writes).toHaveLength(0);
  fireEvent.change(field,{target:{value:'300'}});fireEvent.click(screen.getByRole('button',{name:'Save Defaults'}));
  await waitFor(()=>expect(close).toHaveBeenCalledWith(false));
  expect(writes).toEqual([{table:'game_defaults',key:'crib-lab',patch:{ante_amount:19,crib_lab_round_seconds:300}}]);
 });
 it.each(['chucky-showdown','crib-lab'])('%s rejects invalid stakes before writing any defaults',async(game)=>{
  reset([{...defaultsFixture.defaults[0],game_type:game,decision_timer_seconds:30,crib_lab_round_seconds:240} as typeof defaultsFixture.defaults[number]]);
  render(<GameDefaultsConfig open onOpenChange={()=>{}}/>);await screen.findByRole('combobox',{name:'Game'});category('Other');
  fireEvent.change(screen.getByRole('combobox',{name:'Game'}),{target:{value:game}});
  const stake=screen.getByLabelText('Default stake / ante ($)');
  for(const value of ['0','-1','','Infinity']){
    fireEvent.change(stake,{target:{value}});fireEvent.click(screen.getByRole('button',{name:'Save Defaults'}));expect(writes).toHaveLength(0);
  }
 });
 it.each(['classic','modern'])('saves Quintzee round duration independently of decision timing (%s)',async(theme)=>{
 reset([{...defaultsFixture.defaults[0],game_type:'quintzee',quintzee_theme:theme,quintzee_round_seconds:240,decision_timer_seconds:10} as typeof defaultsFixture.defaults[number]]);
 const close=vi.fn();render(<GameDefaultsConfig open onOpenChange={close}/>);await screen.findByRole('combobox',{name:'Game'});category('Other');fireEvent.change(screen.getByRole('combobox',{name:'Game'}),{target:{value:'quintzee'}});
 const field=await screen.findByLabelText('Round duration (seconds)');expect((field as HTMLInputElement).value).toBe('240');
 fireEvent.change(field,{target:{value:'300'}});category('Cards');category('Other');fireEvent.change(screen.getByRole('combobox',{name:'Game'}),{target:{value:'quintzee'}});expect((screen.getByLabelText('Round duration (seconds)') as HTMLInputElement).value).toBe('300');
 fireEvent.click(screen.getByRole('button',{name:'Save Defaults'}));await waitFor(()=>expect(close).toHaveBeenCalledWith(false));
 expect(writes).toContainEqual(expect.objectContaining({table:'game_defaults',key:'quintzee',patch:expect.objectContaining({quintzee_round_seconds:300,decision_timer_seconds:10,quintzee_theme:theme})}));
 });
 it.each(['59','601','240.5',''])('does not save invalid Quintzee duration %s',async(value)=>{
 reset([{...defaultsFixture.defaults[0],game_type:'quintzee',quintzee_round_seconds:240} as typeof defaultsFixture.defaults[number]]);
 render(<GameDefaultsConfig open onOpenChange={()=>{}}/>);await screen.findByRole('combobox',{name:'Game'});category('Other');fireEvent.change(screen.getByRole('combobox',{name:'Game'}),{target:{value:'quintzee'}});
 fireEvent.change(await screen.findByLabelText('Round duration (seconds)'),{target:{value}});fireEvent.click(screen.getByRole('button',{name:'Save Defaults'}));expect(writes).toHaveLength(0);
 });
 it('saves Battle31 turn duration through canonical defaults without match writes',async()=>{
 reset([{...defaultsFixture.defaults[0],game_type:'battle-31',decision_timer_seconds:15} as typeof defaultsFixture.defaults[number]]);
 const close=vi.fn();render(<GameDefaultsConfig open onOpenChange={close}/>);await screen.findByRole('combobox',{name:'Game'});category('Cards');fireEvent.change(screen.getByRole('combobox',{name:'Game'}),{target:{value:'battle-31'}});
 fireEvent.change(await screen.findByLabelText('Turn duration (seconds)'),{target:{value:'30'}});fireEvent.click(screen.getByRole('button',{name:'Save Defaults'}));await waitFor(()=>expect(close).toHaveBeenCalledWith(false));
 expect(writes).toContainEqual(expect.objectContaining({key:'battle-31',patch:expect.objectContaining({decision_timer_seconds:30})}));writes.forEach(w=>expect(w).toMatchObject({table:'game_defaults'}));
 });
 it('saves Canasta mode and Expert timer through the existing defaults owner',async()=>{
 reset([{...defaultsFixture.defaults[0],game_type:'canasta',decision_timer_seconds:120,canasta_mode:'beginner'} as typeof defaultsFixture.defaults[number]]);
 const close=vi.fn();render(<GameDefaultsConfig open onOpenChange={close}/>);await screen.findByRole('combobox',{name:'Game'});category('Cards');fireEvent.change(screen.getByRole('combobox',{name:'Game'}),{target:{value:'canasta'}});
 fireEvent.change(await screen.findByLabelText('Match pacing'),{target:{value:'expert'}});fireEvent.change(screen.getByLabelText('Expert turn timer (seconds)'),{target:{value:'150'}});fireEvent.click(screen.getByRole('button',{name:'Save Defaults'}));await waitFor(()=>expect(close).toHaveBeenCalledWith(false));
 expect(writes).toContainEqual(expect.objectContaining({key:'canasta',patch:expect.objectContaining({canasta_mode:'expert',decision_timer_seconds:150})}));
 });
 it('retains legacy and new stake drafts across categories and saves the existing collection',async()=>{
 const close=vi.fn();render(<GameDefaultsConfig open onOpenChange={close}/>);
 const ante=await screen.findByLabelText('Default stake / ante ($)');fireEvent.change(ante,{target:{value:'17'}});
 category('Other');fireEvent.change(screen.getByRole('combobox',{name:'Game'}),{target:{value:'boxdrop'}});
 fireEvent.change(screen.getByLabelText('Default stake / ante ($)'),{target:{value:'23'}});
 category('Cards');expect((screen.getByLabelText('Default stake / ante ($)') as HTMLInputElement).value).toBe('17');
 fireEvent.click(screen.getByRole('button',{name:'Save Defaults'}));await waitFor(()=>expect(close).toHaveBeenCalledWith(false));
 expect(writes).toContainEqual(expect.objectContaining({key:'holm',patch:expect.objectContaining({ante_amount:17})}));
 expect(writes).toContainEqual(expect.objectContaining({key:'boxdrop',patch:expect.objectContaining({ante_amount:23})}));
 expect(writes.length).toBe(15);
 });
 it('retains Farkle drafts across game switches and uses only its separate save path',async()=>{
 render(<GameDefaultsConfig open onOpenChange={()=>{}}/>);await screen.findByRole('combobox',{name:'Game'});category('Dice');fireEvent.change(screen.getByRole('combobox',{name:'Game'}),{target:{value:'farkle'}});
 fireEvent.change(await screen.findByLabelText('Default stake'),{target:{value:'19'}});category('Cards');category('Dice');fireEvent.change(screen.getByRole('combobox',{name:'Game'}),{target:{value:'farkle'}});
 expect((screen.getByLabelText('Default stake') as HTMLInputElement).value).toBe('19');fireEvent.click(screen.getByRole('button',{name:'Save Farkle Defaults'}));await screen.findByText('Farkle defaults saved for future games.');
 expect(writes).toHaveLength(1);expect(writes[0]).toMatchObject({key:'farkle',patch:{ante_amount:19}});
 category('Cards');fireEvent.click(screen.getByRole('button',{name:'Save Defaults'}));await waitFor(()=>expect(writes).toHaveLength(16));expect(writes.filter((w:any)=>w.key==='farkle').at(-1)).toMatchObject({patch:{ante_amount:19}});
 });
 it('cancel does not persist and reopening reloads stored values',async()=>{
 const ui=render(<GameDefaultsConfig open onOpenChange={()=>{}}/>);fireEvent.change(await screen.findByLabelText('Default stake / ante ($)'),{target:{value:'99'}});fireEvent.click(screen.getByRole('button',{name:'Cancel'}));expect(writes).toHaveLength(0);
 ui.rerender(<GameDefaultsConfig open={false} onOpenChange={()=>{}}/>);ui.rerender(<GameDefaultsConfig open onOpenChange={()=>{}}/>);await waitFor(()=>expect((screen.getByLabelText('Default stake / ante ($)') as HTMLInputElement).value).toBe('3'));
 });
 it('resolves current TriTowers help rather than the old /2 fallback',async()=>{render(<RulesContent game="tri-towers" mode="arcade"/>);await screen.findByText(new RegExp('tri-towers/5'));});
 it('passes the selected legacy Royal Flash version to its renderer',async()=>{render(<RulesContent game="royal-flash" version="royal-flash/1" mode="arcade"/>);await screen.findByText(/Place the next card anywhere/);expect(screen.queryByText(/Filling all 25 squares/)).toBeNull();});
});
