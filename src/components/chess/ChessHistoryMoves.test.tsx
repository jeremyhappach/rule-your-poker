// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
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
const e5=playChess(e4,'black',{type:'move',from:'e7',to:'e5'},200);
const view={...playChess(e5,'white',{type:'move',from:'g1',to:'f3'},300),viewerId:'white',revision:8};
const choose=(i:number)=>fireEvent.click(screen.getAllByText('Restore to this move')[i]);
const confirm=()=>fireEvent.click(screen.getByRole('button',{name:'Restore Game'}));

beforeEach(()=>{client.admin=true;client.rpc.mockReset();});
afterEach(cleanup);

it('retains read-only moves and PGN for non-admins',()=>{
 client.admin=false;
 render(<ChessReplay view={view}/>);
 fireEvent.click(screen.getByText('Moves'));
 expect(screen.getByText('e2 → e4')).toBeTruthy();
 expect(screen.queryByText(/Restore/)).toBeNull();
 expect(screen.getByText('Export PGN')).toBeTruthy();
 expect(client.rpc).not.toHaveBeenCalled();
});

it('offers only earlier positions, confirms black notation and cancels without writing',()=>{
 render(<ChessReplay view={view}/>);
 fireEvent.click(screen.getByText('Moves'));
 expect(screen.getAllByText('Restore to this move')).toHaveLength(2);
 choose(1);
 expect(screen.getByText('Restore this chess game to the position after 1... e5? All subsequent moves will be permanently deleted.')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Cancel'}));
 expect(screen.queryByRole('alertdialog')).toBeNull();
 expect(client.rpc).not.toHaveBeenCalled();
});

it.each(['live','async'] as const)('binds %s retries to one selected ply, revision and request',async mode=>{
 client.rpc.mockResolvedValue({error:{message:'Connection lost'}});
 render(<ChessReplay view={{...view,mode}}/>);
 choose(0);
 expect(screen.getByText(/position after 1\. e4\?/)).toBeTruthy();
 confirm();
 await screen.findByRole('alert');
 const first=client.rpc.mock.calls[0];
 expect(first).toEqual(['admin_restore_chess',{p_request:expect.any(String),p_mode:mode,p_id:game,p_revision:8,p_ply:1}]);
 confirm();
 await waitFor(()=>expect(client.rpc).toHaveBeenCalledTimes(2));
 expect(client.rpc.mock.calls[1]).toEqual(first);
});

it('blocks a confirmation when a new revision arrives',()=>{
 const ui=render(<ChessReplay view={view}/>);
 choose(0);
 ui.rerender(<ChessReplay view={{...view,revision:9}}/>);
 expect(screen.getByRole('alert').textContent).toMatch(/game changed/);
 confirm();
 expect(client.rpc).not.toHaveBeenCalled();
});

it('offers the start and last played position when a forfeit ended play',async()=>{
 client.rpc.mockResolvedValue({error:{message:'board_undo:participant_left'}});
 render(<ChessReplay view={{...view,phase:'complete',reason:'resignation',winnerIds:['white']}}/>);
 expect(screen.getAllByText('Restore to this move')).toHaveLength(3);
 fireEvent.click(screen.getByText('Restore to starting position'));
 expect(screen.getByText(/to the starting position\?/)).toBeTruthy();
 confirm();
 expect((await screen.findByRole('alert')).textContent).toContain('player has left');
 expect(client.rpc.mock.calls[0][1].p_ply).toBe(0);
});
