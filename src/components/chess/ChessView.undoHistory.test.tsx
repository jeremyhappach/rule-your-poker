// @vitest-environment jsdom
import {useState} from 'react';
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {installBrowserMedia} from '@/test/browserMedia';
import type {ChessSnapshot} from '@/lib/chess/client';
import {newChess,playChess,type ChessIntent} from '@/lib/chess/rules';
import type {ShellTabId} from '@/lib/canonicalShell/ShellTabBar';
import {ChessView} from './ChessView';

vi.mock('@/hooks/useIsAdmin',()=>({useIsAdmin:()=>({isAdmin:false,loading:false})}));
vi.mock('@/lib/chess/statusSound',()=>({
 preloadChessStatusSound:vi.fn(),chessStatusSound:vi.fn(()=>vi.fn()),chessHeartbeat:vi.fn(()=>vi.fn()),
}));

const now=10_000;
const start=newChess({
 identity:{sessionId:'match',dealerGameId:'game',roundId:'round'},
 mode:'live',backgroundId:'',
 players:[
  {id:'white',userId:'a',name:'White player',seat:1,isBot:false},
  {id:'black',userId:'b',name:'Black player',seat:2,isBot:false},
 ],
},now);

function Harness({send}:{send:(intent:ChessIntent,revision?:number)=>Promise<boolean>}) {
 const [tab,setTab]=useState<ShellTabId>('cards');
 const [snapshot,setSnapshot]=useState<ChessSnapshot>({
  ...start,id:'game',revision:1,serverAt:now,viewerId:'white',canAct:true,paused:false,pausedAt:null,
  finished:false,settled:false,settlement:null,financial:{},
 });
 return <><button onClick={()=>setTab('history')}>External History request</button>
  <ChessView view={snapshot} now={now} pending={false} connected error="" activeTab={tab} setActiveTab={setTab} panel={null}
   onIntent={async(intent,revision)=>{
    const accepted=await send(intent,revision);
    if(accepted)setSnapshot(current=>({...current,...playChess(current,'white',intent,now+3000),canAct:false,revision:2}));
    return accepted;
   }} onReconnect={()=>{}}/>
 </>;
}

const history=()=>screen.getByRole<HTMLButtonElement>('button',{name:'History'});
const undo=()=>screen.getByRole('button',{name:'Undo pending move'});
const pgnText=()=>(screen.getByRole('textbox',{name:'PGN text'}) as HTMLTextAreaElement).value;
function move() {
 fireEvent.click(screen.getByRole('button',{name:'e2 White Pawn'}));
 fireEvent.click(screen.getByRole('button',{name:'e4'}));
}
function openPgn() {
 expect(history().disabled).toBe(false);
 fireEvent.click(history());
 fireEvent.click(screen.getByRole('button',{name:'Export PGN'}));
}

beforeEach(()=>{installBrowserMedia();vi.useFakeTimers();});
afterEach(()=>{cleanup();vi.useRealTimers();vi.unstubAllGlobals();localStorage.clear();});

it('blocks Live History and outside tab requests while Undo is offered, then opens History after Undo',()=>{
 const send=vi.fn().mockResolvedValue(true);
 render(<Harness send={send}/>);
 move();
 expect(undo()).toBeTruthy();
 expect(history().disabled).toBe(true);
 fireEvent.click(history());
 fireEvent.click(screen.getByRole('button',{name:'External History request'}));
 expect(screen.queryByRole('dialog')).toBeNull();
 expect(undo()).toBeTruthy();
 fireEvent.click(undo());
 act(()=>vi.advanceTimersByTime(3000));
 expect(send).not.toHaveBeenCalled();
 openPgn();
 expect(pgnText()).toMatch(/\n\n\*\n$/);
});

it('reenables Live History on the same expiry that sends the move and exports it only after confirmation',async()=>{
 let confirm:(accepted:boolean)=>void=()=>{};
 const send=vi.fn(()=>new Promise<boolean>(resolve=>{confirm=resolve;}));
 render(<Harness send={send}/>);
 move();
 act(()=>vi.advanceTimersByTime(2999));
 expect(history().disabled).toBe(true);
 expect(send).not.toHaveBeenCalled();
 act(()=>vi.advanceTimersByTime(1));
 expect(send).toHaveBeenCalledExactlyOnceWith({type:'move',from:'e2',to:'e4'},1);
 expect(screen.queryByRole('button',{name:'Undo pending move'})).toBeNull();
 openPgn();
 expect(pgnText()).toMatch(/\n\n\*\n$/);
 await act(async()=>confirm(true));
 expect(pgnText()).toContain('1. e4 *');
 expect(send).toHaveBeenCalledTimes(1);
});
