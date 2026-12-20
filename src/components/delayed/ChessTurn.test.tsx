vi.mock('@/lib/delayed/preparedTransition',async original=>({...await original<typeof import('@/lib/delayed/preparedTransition')>(),prepareAsyncTransition:vi.fn(async()=>({}))}));
// @vitest-environment jsdom
import {act,render,screen,waitFor,cleanup,fireEvent} from '@testing-library/react';
import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {MemoryRouter,Routes,Route} from 'react-router-dom';
import {newChess,playChess} from '@/lib/chess/rules';
import {ChessTurn} from './ChessTurn';
const mock=vi.hoisted(()=>({load:vi.fn(),game:vi.fn(),command:vi.fn(),paint:vi.fn()}));
vi.mock('@/hooks/useChess',()=>({useChess:(...args:unknown[])=>mock.game(...args)}));
vi.mock('@/lib/chess/client',async()=>({...await vi.importActual('@/lib/chess/client'),chessTransport:()=>({load:vi.fn()}),inspectAsyncChess:mock.load}));
vi.mock('@/components/chess/ChessView',()=>({ChessView:(p:any)=>{mock.paint(p.view);return <><span>Board</span>{p.readOnly&&<span>View Only</span>}{p.allowForfeit&&<button onClick={()=>p.onIntent({type:'resign'},p.view.revision)}>Confirmed forfeit</button>}{p.onContinue&&p.reviewReady&&<button onClick={p.onContinue}>Continue</button>}{p.returningToLobby&&<span role="status">Returning to lobby</span>}{p.onMovePresentationComplete&&<button onClick={p.onMovePresentationComplete}>Finish animation</button>}<button onClick={()=>p.onIntent({type:'move',from:'e2',to:'e4'})}>Move</button></>;}}));
let initial:any,current:any;
beforeEach(()=>{vi.clearAllMocks();initial={...newChess({identity:{sessionId:'m',dealerGameId:'c',roundId:'r'},players:[{id:'me',userId:'me',name:'Me',seat:0,isBot:false},{id:'other',userId:'other',name:'Other',seat:1,isBot:false}],mode:'async',backgroundId:'photo'},1000),id:'c',revision:1,viewerId:'me',serverAt:1000,canAct:true,opened:true};current={snapshot:initial,connected:true,pending:false,now:1000,act:mock.command,reconnect:vi.fn()};mock.load.mockResolvedValue(initial);mock.game.mockImplementation(()=>current);mock.command.mockResolvedValue(false);});
afterEach(()=>{cleanup();vi.useRealTimers();});
function app(){return <MemoryRouter initialEntries={['/delayed/m/play/c']}><Routes><Route path='/delayed/m/play/c' element={<ChessTurn childId='c' matchId='m' userId='me'/>}/><Route path='/delayed/m' element={<span>Match lobby</span>}/></Routes></MemoryRouter>;}
it('inspects an opponent turn without mounting recovery or submitting any command',async()=>{mock.load.mockResolvedValue({...initial,turnIndex:1,canAct:false});render(app());await screen.findByText('View Only');expect(mock.load).toHaveBeenCalledWith('c');expect(mock.game).not.toHaveBeenCalled();fireEvent.click(screen.getByText('Move'));expect(mock.command).not.toHaveBeenCalled();expect(screen.queryByText('Match lobby')).toBeNull();});
it('returns home on authoritative move acknowledgement without painting the next turn',async()=>{const ui=render(app());await screen.findByText('Board');current={...current,snapshot:{...initial,turn:2,turnIndex:1,canAct:false}};ui.rerender(app());await screen.findByText('Match lobby');expect(mock.paint.mock.calls.every(([v])=>!v||v.turn===1)).toBe(true);});
it('does not reopen a later own turn received after reconnect',async()=>{const ui=render(app());await screen.findByText('Board');mock.command.mockClear();current={...current,snapshot:{...initial,turn:3,revision:4,opened:false}};ui.rerender(app());await screen.findByText('Match lobby');expect(mock.command).not.toHaveBeenCalled();});
it('retains the visit after rejection and bank updates, with the original clock',async()=>{const ui=render(app());await screen.findByText('Board');await act(async()=>fireEvent.click(screen.getByText('Move')));expect(screen.getByText('Board')).toBeTruthy();current={...current,snapshot:{...initial,revision:2,banks:{me:[0],other:[]},deadline:initial.deadline+180000}};ui.rerender(app());expect(screen.getByText('Board')).toBeTruthy();});
it('opens only the admitted turn and automatically completes the timeout presentation',async()=>{initial.opened=false;const ui=render(app());await screen.findByText('Board');expect(mock.command).not.toHaveBeenCalled();fireEvent.click(screen.getByText('Finish animation'));await waitFor(()=>expect(mock.command).toHaveBeenCalledWith({type:'open'}));vi.useFakeTimers();current={...current,snapshot:{...initial,phase:'complete',reason:'timeout',finished:true,canAct:false}};ui.rerender(app());expect(screen.queryByText('Match lobby')).toBeNull();expect(mock.paint.mock.calls.at(-1)![0].reason).toBe('timeout');expect(screen.queryByText('Continue')).toBeNull();await act(async()=>vi.advanceTimersByTime(5200));expect(screen.getByText('Match lobby')).toBeTruthy();});

it('finishes only the frozen submitted move, even if a fast opponent replies',async()=>{const ui=render(app());await screen.findByText('Board');const mine={...initial,...playChess(initial,'me',{type:'move',from:'e2',to:'e4'},2000),canAct:false};current={...current,snapshot:mine};ui.rerender(app());expect(screen.getByText('Finish animation')).toBeTruthy();current={...current,snapshot:{...mine,turn:3,opened:false,turnIndex:0,canAct:true,revision:4}};ui.rerender(app());expect(mock.paint.mock.calls.at(-1)![0].turn).toBe(2);expect(mock.command).not.toHaveBeenCalled();vi.useFakeTimers();fireEvent.click(screen.getByText('Finish animation'));expect(screen.getByText('Returning to lobby')).toBeTruthy();act(()=>vi.advanceTimersByTime(2000));fireEvent.click(screen.getByText('Finish animation'));current={...current,snapshot:{...mine,turn:4,revision:5}};ui.rerender(app());expect(mock.paint.mock.calls.at(-1)![0].turn).toBe(2);act(()=>vi.advanceTimersByTime(2999));expect(screen.queryByText('Match lobby')).toBeNull();await act(async()=>vi.advanceTimersByTime(1));expect(screen.getByText('Match lobby')).toBeTruthy();});

it('keeps pending recovery mounted while an old receipt arrives before the inspected revision',async()=>{initial.revision=6;initial.turn=3;current={...current,snapshot:{...initial,revision:4,turn:2,turnIndex:1,canAct:false}};const ui=render(app());await screen.findByText('Board');expect(mock.paint.mock.calls.at(-1)![0]).toBe(initial);expect(mock.command).not.toHaveBeenCalled();current={...current,snapshot:initial};ui.rerender(app());expect(mock.paint.mock.calls.at(-1)![0].revision).toBe(6);expect(screen.queryByText('Match lobby')).toBeNull();});

it('rejects an inspection for a different viewer and retries explicitly',async()=>{mock.load.mockResolvedValueOnce({...initial,viewerId:'other'});render(app());await screen.findByText('Match identity mismatch.');expect(mock.game).not.toHaveBeenCalled();fireEvent.click(screen.getByText('Retry'));await screen.findByText('Board');expect(mock.game).toHaveBeenCalled();});

it('mounts the durable forfeit owner only after confirmation during inspection, without opening a turn',async()=>{
 initial={...initial,turnIndex:1,canAct:false,opened:false};mock.load.mockResolvedValue(initial);current={...current,snapshot:initial};
 render(app());await screen.findByText('View Only');expect(mock.game).not.toHaveBeenCalled();
 fireEvent.click(screen.getByText('Confirmed forfeit'));await waitFor(()=>expect(mock.command).toHaveBeenCalledExactlyOnceWith({type:'resign'},1));
 expect(mock.command.mock.calls.every(([intent])=>intent.type!=='open')).toBe(true);
});
it('does not forfeit automatically if the game changed after confirmation',async()=>{
 mock.load.mockResolvedValue({...initial,turnIndex:1,canAct:false});current={...current,snapshot:{...initial,revision:2,turnIndex:1,canAct:false}};
 render(app());await screen.findByText('View Only');fireEvent.click(screen.getByText('Confirmed forfeit'));
 await waitFor(()=>expect(mock.game).toHaveBeenCalled());expect(mock.command).not.toHaveBeenCalled();
});
it('readmits the restored side on the same visit without treating a rewind as a submitted move',async()=>{
 initial.turn=5;initial.revision=8;
 const ui=render(app());await screen.findByText('Board');
 current={...current,snapshot:{...initial,adminUndoId:'restore',restorePly:0,turn:1,revision:9}};
 ui.rerender(app());
 await waitFor(()=>expect(mock.paint.mock.calls.at(-1)?.[0]?.adminUndoId).toBe('restore'));
 expect(screen.queryByText('Match lobby')).toBeNull();
 expect(mock.command).not.toHaveBeenCalled();
});
it('refreshes a passive viewer whose turn was restored without sending a stale command',async()=>{
 const passive={...initial,turnIndex:1,canAct:false,turn:4,revision:5};
 mock.load.mockResolvedValueOnce(passive);
 const renderAt=(revision:number)=><MemoryRouter><ChessTurn matchId="m" childId="c" userId="me" childRevision={revision}/></MemoryRouter>;
 const ui=render(renderAt(5));await screen.findByText('View Only');
 const restored={...initial,revision:6,adminUndoId:'restore',restorePly:0};
 current={...current,snapshot:restored};mock.load.mockResolvedValue(restored);
 ui.rerender(renderAt(6));
 await waitFor(()=>expect(screen.queryByText('View Only')).toBeNull());
 expect(mock.paint.mock.calls.at(-1)?.[0]?.adminUndoId).toBe('restore');
 expect(mock.command).not.toHaveBeenCalled();
});
