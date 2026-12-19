// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {BackgammonView} from './BackgammonView';
import {project,validSnapshot,matchesBatch,type Position} from './projection';
import {backgammonOutcome,asyncExposure} from './result';
import {findGame,eligibility,isDiscovered} from '@/lib/gameCatalog';
import {rulesModes} from '@/lib/gameCatalog/rulesModes';

vi.mock('@/components/GameplaySoundButton',()=>({GameplaySoundButton:()=>null}));
vi.mock('@/lib/canonicalShell/CinematicPresentation',()=>({usePresentationSurfaceReady:()=>{}}));
vi.mock('@/lib/canonicalShell/ShellHudChrome',()=>({ShellAnnouncementRail:()=>null}));
vi.stubGlobal('ResizeObserver',class {
  constructor(private callback:ResizeObserverCallback){}
  observe(){this.callback([{contentRect:{width:390,height:484}} as ResizeObserverEntry],this as unknown as ResizeObserver);}
  disconnect(){}
  unobserve(){}
});
const start:Position={
  id:'id',identity:{sessionId:'session',roundId:'round',dealerGameId:'id'},mode:'async',
  players:[{id:'me',name:'Jeremy',userId:'u',seat:1},{id:'other',name:'Casey',userId:'o',seat:2}],
  rules:{version:'backgammon/1',liveCubeCap:4},viewerId:'me',actor:'me',
  turn:3,turnIndex:0,phase:'rolled',board:[-2,0,0,0,-1,5,0,3,0,0,0,-4,5,0,0,0,-3,0,-5,0,0,0,0,2,0,0],
  plays:[[[8,5,3],[13,11,2]],[[13,11,2],[8,5,3]]],dice:[3,2],opening:[6,1],
  owner:null,cube:1,revision:3,paused:false,canAct:true,finished:false,serverAt:1000,expiresAt:2000,
  history:[],stake:5,settlement:null,balances:null,batch:null
};
const draw=(override:Partial<Position>={},connected=true)=>{
  const act=vi.fn();
  render(<BackgammonView view={{...start,...override}} {...{act,connected}} pending={false} error=""
    activeTab="cards" setActiveTab={vi.fn()} reconnect={vi.fn()} panel={null}/>);
  return act;
};
const press=(name:string)=>fireEvent.click(screen.getByRole('button',{name}));
afterEach(cleanup);
describe('Backgammon contract',()=>{
  it('is gated and requires an explicit play-money mode for a bot seat',()=>{
    const game=findGame('backgammon')!;
    expect(isDiscovered(game,{})).toBe(false);
    expect(eligibility(game,{players:2,humans:1},{backgammon:true})).toBe('Bots require fake money');
    expect(rulesModes(game)).toEqual(['multiplayer','async']);
  });
  it('offers only server-approved point sequences and submits once at the last usable die',()=>{
    const act=draw();
    expect(document.querySelector('[data-compact-gameplay-header]')).toBeTruthy();
    expect(document.querySelector('[data-canonical-felt-interaction-layer] [data-action="point-8"]')).toBeTruthy();
    expect(screen.queryByRole('button',{name:'Point 5'})).toBeNull();
    press('Point 8');press('Point 5');expect(act).not.toHaveBeenCalled();
    press('Undo');press('Point 13');press('Point 11');press('Point 8');press('Point 5');
    expect(act).toHaveBeenCalledExactlyOnceWith({type:'play',steps:[[13,11,2],[8,5,3]]});
  });
  it('projects hits, rotation, bar entry, doubles and a draft bear off',()=>{
    expect(project(start,[[8,5,3]],null)).toMatchObject({bar:0,hit:1,used:[true,false]});
    const flipped=project({...start,viewerId:'other'},[],null);
    expect(flipped.pos[20]).toBe(1);expect(flipped.pos[1]).toBe(-2);
    const board=[...start.board];board[24]=1;board[23]=1;
    expect(project({...start,board,plays:[[[25,22,3]]]},[],null).selected).toBe(25);
    expect(project({...start,dice:[6,6]},[[6,0,6]],null)).toMatchObject({ownOff:1,used:[true,false,false,false]});
  });
  it('never offers doubling or a timer during an Async roll',()=>{
    draw({phase:'roll',plays:[],dice:[]});
    expect(screen.queryByText(/double/i)).toBeNull();expect(screen.queryByRole('timer')).toBeNull();
    expect(screen.getByText('$5 · $15 max')).toBeTruthy();
  });
  it('shows the accepted stake at risk for a live drop',()=>{
    const act=draw({mode:'live',phase:'offer',plays:[],dice:[],cube:2,turnIndex:1});
    press('Drop −$10');expect(act).toHaveBeenCalledWith({type:'drop'});
  });
  it('locks changes on connection loss, pause and observer entry',()=>{
    draw({},false);expect(screen.getByText('Reconnect')).toBeTruthy();expect(document.querySelector('.zone')).toBeNull();cleanup();
    draw({paused:true});expect(document.querySelector('.zone')).toBeNull();cleanup();
    draw({canAct:false,actor:'other'});expect(document.querySelector('.zone')).toBeNull();
  });
  it('accepts identical refreshes only for this seat, round and revision',()=>{
    const valid=(patch:Partial<Position>)=>validSnapshot(start,{...start,...patch},'id','u','async','session');
    expect(valid({serverAt:2000})).toBe(true);
    for(const patch of [{viewerId:'other'},{revision:2},{actor:'other'},{cube:2,revision:4},{identity:{...start.identity,roundId:'another'}}])
      expect(valid(patch)).toBe(false);
  });
  it('reports mixed exposure and the final signed receipt without confusing the stake for winnings',()=>{
    expect(asyncExposure([{game:'backgammon',stake:'5'},{game:'run21',stake:'7'}])).toBe(22);
    expect(backgammonOutcome(5,-15)).toBe('Backgammon · $15');
    expect(backgammonOutcome(5,10)).toBe('Gammon · $10');
    expect(backgammonOutcome(5,-5,'timeout_forfeit')).toBe('Timeout · $5');
    draw({phase:'complete',canAct:false,winnerIds:['other'],reason:'gammon',settlement:{me:-10,other:10}});
    expect(screen.getByText('Gammon · Casey won · −$10')).toBeTruthy();
  });
  it('binds a terminal presentation to the exact balance and transfer',()=>{
    const batch={cursor:1,reason:'win',id:'receipt',dealer_game_id:'id',game_id:'session',transfers:[{id:'t',from:{kind:'player',playerId:'other'},to:{kind:'player',playerId:'me'},amount:10}],
      opening_balances:{'player:me':30,'player:other':20},closing_balances:{'player:me':40,'player:other':10}} as Position['batch'];
    const view={...start,batch,settlement:{me:10,other:-10},balances:{me:40,other:10},winnerIds:['me']};
    expect(matchesBatch(view,batch)).toBe(true);
    expect(matchesBatch(view,{...batch,id:'old'})).toBe(false);
    expect(matchesBatch({...view,balances:{me:30,other:20}},batch)).toBe(false);
  });
});
