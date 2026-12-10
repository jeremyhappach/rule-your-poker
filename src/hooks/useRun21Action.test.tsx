// @vitest-environment jsdom
import {act,cleanup,renderHook,waitFor} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {useRun21Action} from './useRun21Action';
import {UncertainRun21Action,type PendingRun21Action} from '@/lib/run21/actionPresentation';
import type {ActionJournal} from '@/lib/run21/durableAction';
const command:PendingRun21Action={requestId:'request-1',roundId:'round-1',playerId:'player-1',revision:7,runRevision:9,intent:{type:'place',column:2}};
function fixture(){
 const values=new Map<string,PendingRun21Action>();
 const journal:ActionJournal<PendingRun21Action>={
  read:vi.fn(async k=>structuredClone(values.get(k)??null)),
  save:vi.fn(async(k,c)=>{const old=values.get(k);if(old&&JSON.stringify(old)!==JSON.stringify(c))throw Error('conflict');values.set(k,structuredClone(c));return structuredClone(c);}),
  remove:vi.fn(async(k,id)=>{if(values.get(k)?.requestId===id)values.delete(k);}),
 };return {values,journal};
}
afterEach(()=>{cleanup();sessionStorage.clear();vi.restoreAllMocks();});
it('does not open Run21 storage or block another game before Run21 is admitted',async()=>{
 const {journal}=fixture(),send=vi.fn(),h=renderHook(()=>useRun21Action('other-game',false,send,journal));
 await act(async()=>{});expect(journal.read).not.toHaveBeenCalled();expect(h.result.current.pending).toBe(false);expect(h.result.current.error).toBe('');
});
it.each(['arcade:a','multiplayer:a'])('%s never dispatches or paints before storage commits; failed save is recoverable with the same ID',async scope=>{
 const {journal,values}=fixture();let finish!:(c:PendingRun21Action)=>void;
 vi.mocked(journal.save).mockImplementationOnce(()=>new Promise(r=>{finish=r;}));
 const send=vi.fn().mockRejectedValue(new UncertainRun21Action('lost'));
 const h=renderHook(()=>useRun21Action(scope,true,send,journal));
 await waitFor(()=>expect(h.result.current.pending).toBe(false));
 let pending:Promise<void>|undefined;act(()=>{pending=h.result.current.submit(command);});
 expect(send).not.toHaveBeenCalled();expect(h.result.current.placement).toBeNull();
 await act(async()=>{values.set('run21-pending:v1:'+scope,command);finish(command);await pending;});
 expect(send).toHaveBeenCalledWith(command);
 h.unmount();const retry=vi.fn().mockResolvedValue(undefined),fresh=renderHook(()=>useRun21Action(scope,true,retry,journal));
 await waitFor(()=>expect(fresh.result.current.pending).toBe(false));expect(retry).toHaveBeenCalledWith(command);expect(values.size).toBe(0);
});
it.each(['arcade:a','multiplayer:a'])('%s retains a failed storage intention in memory, keeps the board, and retries persistence before send',async scope=>{
 const {journal}=fixture();vi.mocked(journal.save).mockRejectedValueOnce(Error('quota'));
 const send=vi.fn().mockResolvedValue(undefined),h=renderHook(()=>useRun21Action(scope,true,send,journal));
 await waitFor(()=>expect(h.result.current.pending).toBe(false));
 await act(()=>h.result.current.submit(command));
 expect(send).not.toHaveBeenCalled();expect(h.result.current.placement).toBeNull();expect(h.result.current.error).toContain('could not be saved');
 await act(()=>h.result.current.recover());expect(send).toHaveBeenCalledWith(command);expect(h.result.current.pending).toBe(false);
});
it('blocks play on failed recovery reads and never guesses the saved prefix',async()=>{
 const {journal}=fixture();vi.mocked(journal.read).mockRejectedValue(Error('blocked'));
 const send=vi.fn(),h=renderHook(()=>useRun21Action('arcade:a',true,send,journal));
 await waitFor(()=>expect(h.result.current.error).toContain('could not be saved'));
 await act(()=>h.result.current.submit(command));expect(send).not.toHaveBeenCalled();expect(h.result.current.pending).toBe(true);
});
it('retries a lost response without replacement, and retains the original after a failed acknowledgment write',async()=>{
 const {journal}=fixture();const send=vi.fn().mockRejectedValueOnce(new UncertainRun21Action('lost')).mockResolvedValue(undefined);
 const h=renderHook(()=>useRun21Action('arcade:a',true,send,journal));await waitFor(()=>expect(h.result.current.pending).toBe(false));
 await act(()=>h.result.current.submit(command));
 await act(()=>h.result.current.submit({...command,requestId:'replacement'}));expect(send).toHaveBeenCalledTimes(1);
 vi.mocked(journal.remove).mockRejectedValueOnce(Error('abort'));
 await act(()=>h.result.current.recover());expect(h.result.current.pending).toBe(true);
 await act(()=>h.result.current.recover());expect(h.result.current.pending).toBe(false);
 expect(send.mock.calls.map(c=>c[0])).toEqual([command,command,command]);
});
it('migrates the previous sessionStorage request only after IndexedDB commit',async()=>{
 const {journal,values}=fixture(),key='run21-pending:v1:arcade:a';
 sessionStorage.setItem(key,JSON.stringify(command));vi.mocked(journal.save).mockRejectedValueOnce(Error('abort'));
 vi.spyOn(navigator,'onLine','get').mockReturnValue(false);
 const send=vi.fn(),h=renderHook(()=>useRun21Action('arcade:a',true,send,journal));
 await waitFor(()=>expect(h.result.current.error).toContain('could not be saved'));
 expect(sessionStorage.getItem(key)).toBeTruthy();expect(send).not.toHaveBeenCalled();
 await act(()=>h.result.current.recover());expect(values.get(key)).toEqual(command);expect(sessionStorage.getItem(key)).toBeNull();
});
it('does not allow an old completion to replace the new scope',async()=>{
 const {journal}=fixture();let resolve!:()=>void;
 const send=vi.fn(()=>new Promise<void>(r=>{resolve=r;}));
 const h=renderHook(({scope})=>useRun21Action(scope,true,send,journal),{initialProps:{scope:'a'}});
 await waitFor(()=>expect(h.result.current.pending).toBe(false));
 act(()=>{void h.result.current.submit(command);});await waitFor(()=>expect(send).toHaveBeenCalled());
 h.rerender({scope:'b'});await act(async()=>resolve());await waitFor(()=>expect(h.result.current.pending).toBe(false));expect(h.result.current.placement).toBeNull();
});
