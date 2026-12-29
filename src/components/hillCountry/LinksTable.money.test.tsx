// @vitest-environment jsdom
import {act,cleanup,render,screen} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {LinksTable} from './LinksTable';

const state=vi.hoisted(()=>({snapshot:vi.fn(),present:vi.fn(),cursor:'pending',emit:vi.fn(),celebrate:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{}}));
vi.mock('@/lib/canonicalShell/FullscreenGameShell',()=>({FullscreenGameShell:({children}:{children:React.ReactNode})=><div>{children}</div>}));
vi.mock('@/lib/canonicalShell/ChipTransportProvider',()=>({
 useChipTransferPresentationAdmission:vi.fn(),useChipPresentationCursorState:()=>state.cursor,
 usePresentationPlayerChipBalance:(_:string,chips:number)=>chips,
}));
vi.mock('@/lib/canonicalShell/announcements',()=>({useAnnouncements:()=>({emit:state.emit})}));
vi.mock('@/lib/canonicalShell/winnerCelebration',()=>({celebrateCanonicalWinner:state.celebrate}));
vi.mock('@/hooks/GameChatContext',()=>({useGameChatContext:()=>({})}));
vi.mock('@/components/MobileChatPanel',()=>({MobileChatPanel:()=>null}));
vi.mock('../frolf/FrolfSurface',()=>({FrolfSurface:()=>null}));
vi.mock('./GolfArcade',()=>({CourseSurface:({liveBoard}:any)=>{
 state.snapshot.mockImplementation(liveBoard.snapshot);
 state.present.mockImplementation(liveBoard.presented);
 return <div>Hole</div>;
}}));
vi.mock('../stick/Stick',()=>({StickBoard:({onView,onPresented}:any)=>{
 state.snapshot.mockImplementation(({revision,table})=>onView({seq:revision,table}));
 state.present.mockImplementation(onPresented);
 return <div>Pool</div>;
}}));
vi.mock('../darts/DartsMatch',()=>({DartsBoard:({onView,onPresented}:any)=>{
 state.snapshot.mockImplementation(({revision,table})=>onView({seq:revision,table,card:{score:0},rival:{score:2}}));
 state.present.mockImplementation(()=>onPresented({result:'You won'}));
 return <div>Board</div>;
}}));

afterEach(()=>{cleanup();vi.clearAllMocks();state.cursor='pending';});
it.each(['shootin-stick','darts','hill-country'])('retains %s until the board, transfer and server finish, then removes play',async game=>{
 const complete=vi.fn(),active=vi.fn(),darts=game==='darts';
 const stick=game==='shootin-stick';
 const renderTable=(ended=false)=><LinksTable stick={stick} darts={darts} dealerGameId="deal" userId="a" sessionEnded={ended}
  activeTab="cards" setActiveTab={vi.fn()} onTerminalComplete={complete} onTerminalActive={active}/>;
 const ui=render(renderTable());
 if(stick)await screen.findByText('Pool');
 const table={id:'deal',identity:{sessionId:'session',roundId:'round'},stake:9,realMoney:true,finished:false,
   players:[{id:'p',name:'A',userId:'a',chips:9},{id:'q',name:'B',userId:'b',chips:-9}],
   winner:'p',settlement:{p:9,q:-9},financial:{resultId:'result',batch:{
    id:'batch',game_id:'session',dealer_game_id:'deal',cursor:14,
    transfers:[{amount:9,from:{kind:'player',playerId:'q'},to:{kind:'player',playerId:'p'}}]
   }}};
 act(()=>{state.snapshot({revision:8,table});});
 expect(active).toHaveBeenCalledWith(true);
 expect(state.emit).not.toHaveBeenCalled();
 act(()=>{state.present();});
 expect(state.emit).toHaveBeenCalledTimes(stick?0:1);
 act(()=>{state.snapshot({revision:9,table:{...table,finished:true}});});
 expect(complete).not.toHaveBeenCalled();
 expect(screen.getByText(stick?'Pool':darts?'Board':'Hole')).toBeTruthy();
 state.cursor='settled';
 ui.rerender(renderTable());
 expect(complete).toHaveBeenCalledWith(game+'|winseq|session|deal|1|result|round');
 act(()=>{state.snapshot({revision:8,table});});
 expect(complete).toHaveBeenCalledTimes(1);
 expect(state.celebrate).toHaveBeenCalledTimes(stick?0:1);
 ui.rerender(renderTable(true));
 expect(screen.queryByText(stick?'Pool':darts?'Board':'Hole')).toBeNull();
});
