// @vitest-environment jsdom
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {TriTowersConnectionCheck} from './TriTowersConnectionCheck';
import {exportTriCapture} from '@/lib/triTowers/localCapture';
const mock=vi.hoisted(()=>({session:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{auth:{getSession:mock.session}}}));
const attempt='11111111-1111-4111-8111-111111111111',server='22222222-2222-4222-8222-222222222222';
const reply=(status=405,error='delayed:method')=>({status,headers:new Headers({'x-ptown-request-id':server,'x-ptown-gate-id':attempt}),json:async()=>({error})});
beforeEach(()=>{mock.session.mockReset().mockResolvedValue({data:{session:{access_token:'private-test-token'}},error:null});vi.spyOn(crypto,'randomUUID').mockReturnValue(attempt);});
afterEach(()=>{cleanup();vi.useRealTimers();vi.restoreAllMocks();vi.unstubAllGlobals();sessionStorage.clear();});
it('is inert until tapped, sends one authenticated bodyless GET, and leaves gameplay recovery/capture untouched',async()=>{
 const fetcher=vi.fn().mockResolvedValue(reply());vi.stubGlobal('fetch',fetcher);
 const recovery=JSON.stringify({requestId:'immutable-command',intent:{type:'draw'}});sessionStorage.setItem('delayed-command:test',recovery);const capture=exportTriCapture();
 render(<TriTowersConnectionCheck/>);expect(mock.session).not.toHaveBeenCalled();expect(fetcher).not.toHaveBeenCalled();
 const button=screen.getByText('Check Tri-Towers connection');fireEvent.click(button);fireEvent.click(button);
 await waitFor(()=>expect(screen.getByRole('status').textContent).toContain('Check reached the handler'));
 expect(mock.session).toHaveBeenCalledTimes(1);expect(fetcher).toHaveBeenCalledExactlyOnceWith('/api/delayed-tri-towers',{
  method:'GET',cache:'no-store',signal:expect.any(AbortSignal),headers:{Authorization:'Bearer private-test-token','x-ptown-diagnostics':'1','x-ptown-attempt':attempt},
 });
 expect(screen.getByLabelText('Connection check receipt').textContent).toContain(server);
 expect(document.body.textContent).not.toMatch(/private-test-token|immutable-command|cle1/);
 expect(sessionStorage.getItem('delayed-command:test')).toBe(recovery);expect(exportTriCapture()).toBe(capture);
});
it('sends nothing without a signed-in session',async()=>{
 mock.session.mockResolvedValueOnce({data:{session:null},error:null});const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);render(<TriTowersConnectionCheck/>);fireEvent.click(screen.getByText('Check Tri-Towers connection'));
 await waitFor(()=>expect(screen.getByRole('status').textContent).toContain('Sign in again'));expect(fetcher).not.toHaveBeenCalled();
});
it.each([401,403,503])('keeps HTTP %s access failures unverified and never retries',async status=>{
 const fetcher=vi.fn().mockResolvedValue(reply(status,'account:authentication_required'));vi.stubGlobal('fetch',fetcher);render(<TriTowersConnectionCheck/>);fireEvent.click(screen.getByText('Check Tri-Towers connection'));
 await waitFor(()=>expect(screen.getByRole('status').textContent).toContain('not verified'));expect(fetcher).toHaveBeenCalledTimes(1);
});
it('bounds a lost response and stops its timer without retrying',async()=>{
 vi.useFakeTimers();const fetcher=vi.fn().mockImplementation(()=>new Promise(()=>{}));vi.stubGlobal('fetch',fetcher);render(<TriTowersConnectionCheck/>);
 await act(async()=>{fireEvent.click(screen.getByText('Check Tri-Towers connection'));});expect(fetcher).toHaveBeenCalledTimes(1);
 await act(async()=>{await vi.advanceTimersByTimeAsync(10000);});expect(fetcher.mock.calls[0][1].signal.aborted).toBe(true);expect(screen.getByRole('status').textContent).toContain('timed out');expect(vi.getTimerCount()).toBe(0);expect(fetcher).toHaveBeenCalledTimes(1);
});
it.each(['session','request'])('cancels on unmount during %s and cannot dispatch after a late session',async phase=>{
 vi.useFakeTimers();let resolveSession!:(value:unknown)=>void;
 if(phase==='session')mock.session.mockImplementationOnce(()=>new Promise(resolve=>resolveSession=resolve));
 const fetcher=vi.fn().mockImplementation(()=>new Promise(()=>{}));vi.stubGlobal('fetch',fetcher);const ui=render(<TriTowersConnectionCheck/>);
 await act(async()=>{fireEvent.click(screen.getByText('Check Tri-Towers connection'));});ui.unmount();expect(vi.getTimerCount()).toBe(0);
 if(phase==='session'){await act(async()=>resolveSession({data:{session:{access_token:'late-secret'}},error:null}));expect(fetcher).not.toHaveBeenCalled();}
 else{expect(fetcher).toHaveBeenCalledTimes(1);expect(fetcher.mock.calls[0][1].signal.aborted).toBe(true);}
});
