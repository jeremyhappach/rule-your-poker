// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {newChess,playChess} from '@/lib/chess/rules';
import {ChessReplay} from './ChessReplay';

const client=vi.hoisted(()=>({admin:true,rpc:vi.fn()}));
vi.mock('@/hooks/useIsAdmin',()=>({useIsAdmin:(userId?:string)=>({isAdmin:!!userId&&client.admin,loading:false})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc:client.rpc}}));

const game=crypto.randomUUID();
const players=['white','black'].map((id,i)=>({id,userId:id,name:id,isBot:false,seat:i+1}));
const start=newChess({identity:{sessionId:'match',dealerGameId:game,roundId:'round'},players,backgroundId:'',mode:'live'},0);
const e4=playChess(start,'white',{type:'move',from:'e2',to:'e4'},100);
const a6=playChess(e4,'black',{type:'move',from:'a7',to:'a6'},200);
const e5=playChess(a6,'white',{type:'move',from:'e4',to:'e5'},300);
const d5=playChess(e5,'black',{type:'move',from:'d7',to:'d5'},400);
const capture=playChess(d5,'white',{type:'move',from:'e5',to:'d6'},500);
const view={...playChess(capture,'black',{type:'move',from:'c7',to:'d6'},600),viewerId:'white',revision:8};

const revert='Revert to this state';
const button=(name:string)=>screen.getByRole<HTMLButtonElement>('button',{name});
const click=(name:string)=>fireEvent.click(button(name));
const previous=()=>click('Previous');
const confirm=()=>click('Revert Game');
const square=(name:string)=>screen.getByRole('img').querySelector(`[data-history-square="${name}"]`)?.getAttribute('aria-label');

beforeEach(()=>{
 client.admin=true;
 client.rpc.mockReset().mockResolvedValue({error:{message:'Connection lost'}});
});
afterEach(cleanup);

it('keeps replay, moves and PGN available to non-admins without a restore action',()=>{
 client.admin=false;
 render(<ChessReplay view={view}/>);
 previous();
 fireEvent.click(screen.getByText('Moves'));
 expect(screen.getByText('e2 → e4')).toBeTruthy();
 expect(screen.queryByText(/Restore|Revert/)).toBeNull();
 expect(button('Export PGN')).toBeTruthy();
 expect(client.rpc).not.toHaveBeenCalled();
});

it('has just one revert control on the board, confirms without notation and cancels without writing',()=>{
 render(<ChessReplay view={view}/>);
 fireEvent.click(screen.getByText('Moves'));
 expect(screen.getByText('Moves').closest('details')?.querySelector('button')).toBeNull();
 expect(within(screen.getByRole('group',{name:'Replay controls'})).getByText(revert)).toBe(button(revert));
 expect(button(revert).disabled).toBe(true);
 previous();
 click(revert);
 expect(screen.getByText('Revert this game to the board position currently displayed? All moves after this position will be permanently deleted.')).toBeTruthy();
 click('Cancel');
 expect(screen.queryByRole('alertdialog')).toBeNull();
 expect(client.rpc).not.toHaveBeenCalled();
});

it.each(['live','async'] as const)('reverts %s to exactly the board shown after three steps back, including retries',async mode=>{
 render(<ChessReplay view={{...view,mode}}/>);
 expect(square('d6')).toBe('d6 Black Pawn');
 previous();previous();previous();
 expect(square('e5')).toBe('e5 White Pawn');
 expect(square('d7')).toBe('d7 Black Pawn');
 expect(square('d6')).toBe('d6');
 click(revert);
 confirm();
 await screen.findByRole('alert');
 const first=client.rpc.mock.calls[0];
 expect(first).toEqual(['admin_restore_chess',{p_request:expect.any(String),p_mode:mode,p_id:game,p_revision:8,p_ply:3}]);
 expect(view.moves[first[1].p_ply-1].fen).toBe(e5.fen);
 expect(e5.turnIndex).toBe(1);
 confirm();
 await waitFor(()=>expect(client.rpc).toHaveBeenCalledTimes(2));
 expect(client.rpc.mock.calls[1]).toEqual(first);
});

it('updates the target on Next and selects the starting position at zero',async()=>{
 render(<ChessReplay view={{...view,...a6}}/>);
 previous();previous();
 expect(square('e2')).toBe('e2 White Pawn');
 expect(button('Previous').disabled).toBe(true);
 click(revert);
 confirm();
 await screen.findByRole('alert');
 expect(client.rpc.mock.calls[0][1].p_ply).toBe(0);
 click('Cancel');
 click('Next');
 expect(square('e4')).toBe('e4 White Pawn');
 click(revert);
 confirm();
 await screen.findByRole('alert');
 expect(client.rpc.mock.calls[1][1].p_ply).toBe(1);
});

it('blocks confirmation when a new revision arrives',()=>{
 const ui=render(<ChessReplay view={view}/>);
 previous();
 click(revert);
 ui.rerender(<ChessReplay view={{...view,revision:9}}/>);
 expect(screen.getByRole('alert').textContent).toMatch(/game changed/);
 confirm();
 expect(client.rpc).not.toHaveBeenCalled();
});

it.each(['resignation','timeout'])('can reopen the last displayed position following %s',async reason=>{
 client.rpc.mockResolvedValue({error:{message:'board_undo:participant_left'}});
 render(<ChessReplay view={{...view,phase:'complete',reason,winnerIds:['white']}}/>);
 click(revert);
 confirm();
 expect((await screen.findByRole('alert')).textContent).toContain('player has left');
 expect(client.rpc.mock.calls[0][1].p_ply).toBe(6);
});

it('disables revert when a saved final board differs from its move record or cannot be displayed',()=>{
 const final={...view,phase:'complete' as const,reason:'timeout',winnerIds:['white']};
 const ui=render(<ChessReplay view={{...final,fen:e5.fen}}/>);
 expect(button(revert).disabled).toBe(true);
 ui.rerender(<ChessReplay view={{...final,fen:'invalid'}}/>);
 expect(screen.getByText('This position is unavailable.')).toBeTruthy();
 expect(button(revert).disabled).toBe(true);
 expect(client.rpc).not.toHaveBeenCalled();
});
