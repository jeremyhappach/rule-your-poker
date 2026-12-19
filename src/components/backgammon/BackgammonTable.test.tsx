// @vitest-environment jsdom
import {afterEach,it,expect,vi} from 'vitest';
import {cleanup,render} from '@testing-library/react';
import {BackgammonTable} from './BackgammonTable';

const f=vi.hoisted(()=>({
  view:null as Record<string,unknown>|null,cursor:'pending',emit:vi.fn(),celebrate:vi.fn()
}));
vi.mock('./useBackgammon',()=>({useBackgammon:()=>({view:f.view})}));
vi.mock('@/hooks/GameChatContext',()=>({useGameChatContext:()=>({})}));
vi.mock('@/components/MobileChatPanel',()=>({MobileChatPanel:()=>null}));
vi.mock('./BackgammonView',()=>({BackgammonView:()=>null,MoveHistory:()=>null}));
vi.mock('@/lib/canonicalShell/announcements',()=>({useAnnouncements:()=>({emit:f.emit})}));
vi.mock('@/lib/canonicalShell/winnerCelebration',()=>({celebrateCanonicalWinner:f.celebrate}));
vi.mock('@/lib/canonicalShell/ChipTransportProvider',()=>({
  useChipPresentationCursorState:()=>f.cursor,useChipTransferPresentationAdmission:()=>{},
  usePresentationPlayerChipBalance:()=>0
}));

afterEach(()=>{cleanup();vi.clearAllMocks();f.cursor='pending';});
const live={id:'d',identity:{sessionId:'s',roundId:'r'},viewerId:'a',players:[{id:'a',name:'A'},{id:'b',name:'B'}]};
const result={...live,serverAt:1000,terminal:{resultId:'result',deadline:4000},reason:'gammon',
  winnerIds:['a'],settlement:{a:10,b:-10},balances:{a:40,b:20},
  batch:{id:'receipt',cursor:7,dealer_game_id:'d',game_id:'s',transfers:[{from:{kind:'player',playerId:'b'},to:{kind:'player',playerId:'a'},amount:10}],
    opening_balances:{'player:a':30,'player:b':30},closing_balances:{'player:a':40,'player:b':20}}};
function props(){
  return {dealerGameId:'d',userId:'u',activeTab:'cards' as const,setActiveTab:vi.fn(),sessionEnded:false,
    onTerminalActive:vi.fn(),onTerminalComplete:vi.fn()};
}
it('retains the hand until both the server and canonical transfer finish, then releases once',()=>{
  f.view=live;
  const p=props(),ui=render(<BackgammonTable {...p}/>);
  f.view=result;ui.rerender(<BackgammonTable {...p}/>);
  expect(p.onTerminalActive).toHaveBeenCalledWith(true);
  expect(f.emit).toHaveBeenCalledOnce();expect(f.celebrate).toHaveBeenCalledOnce();
  f.view={...result,finished:true};ui.rerender(<BackgammonTable {...p}/>);
  expect(p.onTerminalComplete).not.toHaveBeenCalled();
  f.cursor='settled';ui.rerender(<BackgammonTable {...p}/>);
  ui.rerender(<BackgammonTable {...p}/>);
  expect(p.onTerminalComplete).toHaveBeenCalledExactlyOnceWith('backgammon|winseq|s|d|1|result|r');
  expect(p.onTerminalActive).toHaveBeenLastCalledWith(false);
});
it('does not celebrate a late terminal load or accept an unrelated transfer',()=>{
  const p=props();f.cursor='reconciled';
  f.view={...result,finished:true,batch:{...result.batch,dealer_game_id:'other'}};
  const ui=render(<BackgammonTable {...p}/>);
  expect(p.onTerminalComplete).not.toHaveBeenCalled();
  f.view={...result,finished:true};ui.rerender(<BackgammonTable {...p}/>);
  expect(p.onTerminalComplete).toHaveBeenCalledOnce();
  expect(f.emit).not.toHaveBeenCalled();expect(f.celebrate).not.toHaveBeenCalled();
});
