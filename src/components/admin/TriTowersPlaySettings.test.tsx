// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {TriTowersPlaySettings} from './TriTowersPlaySettings';
const mock=vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:mock}));
afterEach(()=>{cleanup();vi.clearAllMocks();});
it.each(['tri-towers','run21'] as const)('%s loads the server setting and saves with its revision',async game=>{
 mock.rpc.mockResolvedValueOnce({data:{mode:'server_enforced',revision:4},error:null}).mockResolvedValueOnce({data:{mode:'friendly_fast',revision:5},error:null});
 render(<TriTowersPlaySettings game={game}/>);
 const select=await screen.findByRole('combobox');await waitFor(()=>expect((select as HTMLSelectElement).value).toBe('server_enforced'));
 fireEvent.change(select,{target:{value:'friendly_fast'}});
 await waitFor(()=>expect(mock.rpc).toHaveBeenLastCalledWith(game==='run21'?'run21_play_default':'tri_towers_play_default',{p_mode:'friendly_fast',p_revision:4}));
 expect(screen.getByText(/already started keep/)).toBeTruthy();
 if(game==='run21')expect(screen.getByText(/choose whether to draw or stop/)).toBeTruthy();
});
it('shows a rejected setting write and restores the authoritative value',async()=>{
 mock.rpc.mockResolvedValueOnce({data:{mode:'server_enforced',revision:4},error:null}).mockResolvedValueOnce({error:{message:'tri_towers:settings_changed'}}).mockResolvedValueOnce({data:{mode:'server_enforced',revision:5},error:null});
 render(<TriTowersPlaySettings/>);const select=await screen.findByRole('combobox');await waitFor(()=>expect((select as HTMLSelectElement).disabled).toBe(false));
 fireEvent.change(select,{target:{value:'friendly_fast'}});
 expect((await screen.findByRole('alert')).textContent).toBe('tri_towers:settings_changed');
 await waitFor(()=>expect((select as HTMLSelectElement).value).toBe('server_enforced'));
});
