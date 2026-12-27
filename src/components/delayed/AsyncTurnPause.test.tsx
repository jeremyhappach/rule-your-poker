// @vitest-environment jsdom
import {useState} from 'react';
import {MemoryRouter,Route,Routes} from 'react-router-dom';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {CompactGameplayHeader} from '@/lib/canonicalShell/CompactGameplayHeader';
import {PauseDetail} from '@/lib/canonicalShell/GameplayPause';
import {turnDeadline,opponentTurnDeadline} from '@/lib/delayed/notifications';
import {delayedRpc,type Home} from '@/lib/delayed/client';
import {AsyncTurnPause,TimedTurn,hasRoundClock,runningRound} from './AsyncTurnPause';
vi.mock('@/lib/delayed/client',()=>({delayedRpc:vi.fn(),gameName:()=>'Quintzee'}));
vi.mock('@/components/GameplaySoundButton',()=>({GameplaySoundButton:()=>null}));
const rpc=vi.mocked(delayedRpc),expiresAt='2030-01-04T00:00:00Z';
function home(paused:boolean,revision=paused?6:5){
 return {id:'match',revision,serverAt:Date.parse(expiresAt)-3600000,lineup:[{
   id:'child',game:'quintzee',round:1,revision,segment:1,playable:true,expiresAt,flowVersion:'delayed/sealed/1',
   playableDeadline:'2030-01-01T00:02:00Z',opponentPlayableDeadline:'2030-01-01T00:01:00Z',
   turnPause:paused?{revision,segment:1,round:1,expiresAt}:undefined,
 }]} as Home;
}
function Fixture({parked=false,busy=false,timed=true,running=true}:{parked?:boolean;busy?:boolean;timed?:boolean;running?:boolean}){
 const [value,set]=useState(home(parked));
 return <MemoryRouter initialEntries={['/play']}><Routes><Route path="/play" element={
   <AsyncTurnPause child={value.lineup[0]} home={value} onHome={set}>
    <TimedTurn timed={timed} running={running} label="Round 1" busy={busy} revision={value.revision}>
     <PauseDetail detail={{held:[0,3]}}><CompactGameplayHeader title="Quintzee" round="Round 1"/></PauseDetail>
     <button>Roll die</button>
    </TimedTurn>
   </AsyncTurnPause>}/><Route path="/delayed/match" element={<h1>Match lobby</h1>}/></Routes></MemoryRouter>;
}
beforeEach(()=>{
 rpc.mockReset();
 HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 HTMLDialogElement.prototype.close=function(){this.open=false;};
});
afterEach(cleanup);
describe('Async personal pause',()=>{
 it('keeps the same timed slot through unavailable, enabled and busy states',()=>{
  const ui=render(<Fixture running={false}/>);
  const pause=ui.container.querySelector<HTMLButtonElement>('.gameplay-pause button')!;
  expect(pause.disabled).toBe(true);
  expect(pause.getAttribute('aria-hidden')).toBe('true');
  expect(screen.queryByRole('button',{name:'Pause game'})).toBeNull();
  fireEvent.click(pause);
  expect(rpc).not.toHaveBeenCalled();
  ui.rerender(<Fixture/>);
  expect(screen.getByRole('button',{name:'Pause game'})).toBe(pause);
  expect(pause.disabled).toBe(false);
  ui.rerender(<Fixture busy/>);
  expect(screen.getByRole('button',{name:'Pause game'})).toBe(pause);
  expect(pause.disabled).toBe(true);
  ui.rerender(<Fixture running={false}/>);
  expect(pause.getAttribute('aria-hidden')).toBe('true');
  expect(pause.nextElementSibling?.textContent).toBe('Round 1');
 });
 it('reserves no space for untimed play or a header outside Async',()=>{
  const ui=render(<Fixture timed={false} running={false}/>);
  expect(ui.container.querySelector('.gameplay-pause')).toBeNull();
  expect(screen.getByText('Round 1')).toBeTruthy();
  ui.rerender(<CompactGameplayHeader title="Arcade" round="Round 1"/>);
  expect(ui.container.querySelector('.gameplay-pause')).toBeNull();
  expect(screen.getByText('Round 1')).toBeTruthy();
 });
 it('replaces the board immediately, sends the current selection once and reconciles a lost response',async()=>{
  render(<Fixture/>);
  const button=screen.getByRole('button',{name:'Pause game'});
  expect(button.textContent).toBe('');
  expect(button.nextElementSibling?.textContent).toBe('Round 1');
  rpc.mockRejectedValueOnce(Error('lost response')).mockResolvedValueOnce(home(true));
  fireEvent.click(button);
  expect(screen.queryByText('Roll die')).toBeNull();
  await screen.findByRole('button',{name:'Resume'});
  expect(screen.getByRole('dialog').textContent).toContain('Quintzee · Round 1 · Paused');
  expect(rpc).toHaveBeenNthCalledWith(1,'delayed_turn_pause',{p_child:'child',p_request:expect.any(String),p_revision:5,p_pause:true,p_detail:{held:[0,3]}});
  expect(rpc).toHaveBeenCalledTimes(2);
 });
 it('does not mount controls or auto-resume on a fresh visit or on Back to Match',async()=>{
  render(<Fixture parked/>);
  expect(screen.queryByText('Roll die')).toBeNull();
  fireEvent.click(screen.getByRole('link',{name:'Back to Match'}));
  await screen.findByText('Match lobby');
  expect(rpc).not.toHaveBeenCalled();
 });
 it('keeps the screen covered until an explicit resume is verified',async()=>{
  render(<Fixture parked/>);
  rpc.mockResolvedValueOnce({revision:7}).mockRejectedValueOnce(Error('offline'));
  fireEvent.click(screen.getByRole('button',{name:'Resume'}));
  const check=await screen.findByRole('button',{name:'Check turn'});
  expect(screen.queryByText('Roll die')).toBeNull();
  rpc.mockResolvedValueOnce(home(false,7));fireEvent.click(check);
  await screen.findByText('Roll die');
  expect(rpc.mock.calls.filter(([name])=>name==='delayed_turn_pause')).toHaveLength(1);
 });
 it('keeps peer time independent and does not allow a pause to overtake pending moves',()=>{
  const c=home(true).lineup[0];
  expect(turnDeadline(c)).toBe(Date.parse(expiresAt));
  expect(opponentTurnDeadline(c)).toBe(Date.parse(c.opponentPlayableDeadline!));
  render(<Fixture busy/>);
  expect((screen.getByRole('button',{name:'Pause game'}) as HTMLButtonElement).disabled).toBe(true);
 });
 it('limits eligibility to playable timed phases',()=>{
  const playing={phase:'playing',deadline:150};
  for(const game of ['run21','quintzee','tri-towers','boxdrop','357-drop','take-two','mega-card-golf','chucky-showdown','crib-lab'])
   expect(hasRoundClock(game)).toBe(true);
  for(const g of ['quintzee','tri-towers','boxdrop','357-drop','take-two']){
   expect(runningRound(g,playing,100)).toBe(true);
   for(const phase of ['ready','intro','stage_complete','complete'])
    expect(runningRound(g,{...playing,phase},100)).toBe(g==='tri-towers'&&phase==='ready');
   expect(runningRound(g,playing,150)).toBe(false);
  }
  expect(runningRound('run21',{...playing,startedAt:100},100)).toBe(true);
  expect(runningRound('run21',{...playing,startedAt:101},100)).toBe(false);
  expect(runningRound('mega-card-golf',{...playing,status:'active',phase:'opening'},100)).toBe(true);
  expect(runningRound('chucky-showdown',{phase:'fold_stay',due:150},100)).toBe(true);
  expect(runningRound('chucky-showdown',{phase:'showdown',due:150},100)).toBe(false);
  expect(runningRound('crib-lab',{phase:'swap',deadline:150},100)).toBe(true);
  expect(runningRound('crib-lab',{phase:'swap',phaseUntil:130,deadline:150},100)).toBe(false);
  for(const game of ['five-alive','hill-country','backgammon','darts','shootin-stick']){
   expect(hasRoundClock(game)).toBe(false);
   expect(runningRound(game,playing,100)).toBe(false);
  }
 });
});
