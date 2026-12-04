// @vitest-environment jsdom
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {AccountAccessContext} from '@/lib/accountAccessContext';
import {Run21CaptureOwner,Run21Diagnostics} from './Run21Diagnostics';
import {beginRun21Placement,exportRun21Capture,finishRun21Capture,run21CaptureState} from '@/lib/run21/localCapture';
const access={userId:'admin',enabled:true,kid:false,status:'enabled' as const,revision:1,email:'',verified:true,admin:true};
const mount=(admin=true)=>render(<AccountAccessContext.Provider value={{access:{...access,admin},reminderOpen:false}}><Run21CaptureOwner/><Run21Diagnostics/></AccountAccessContext.Provider>);
afterEach(()=>{cleanup();vi.restoreAllMocks();});
it('hides controls from non-admins and starts, stops, exports and clears from UI',async()=>{
 const unauthorized=mount(false);expect(screen.queryByText('Start one-round capture')).toBeNull();unauthorized.unmount();mount();
 fireEvent.click(screen.getByText('Start one-round capture'));expect(screen.getByText('Run21 capture active')).toBeTruthy();
 act(()=>{beginRun21Placement('round','00000000-0000-4000-8000-000000000001');finishRun21Capture('round');});
 expect(screen.queryByText('Run21 capture active')).toBeNull();expect(run21CaptureState().status).toBe('complete');
 const copy=vi.fn().mockRejectedValue(Error('denied'));Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:copy}});
 fireEvent.click(screen.getByText('Copy timings'));await screen.findByText(/Clipboard unavailable/);
 const share=vi.fn().mockResolvedValue(undefined);Object.defineProperty(navigator,'share',{configurable:true,value:share});fireEvent.click(screen.getByText('Share timings'));
 await waitFor(()=>expect(share).toHaveBeenCalledWith({title:'Run21 timings',text:exportRun21Capture()}));
 const create=vi.fn().mockReturnValue('blob:local-only');Object.defineProperty(URL,'createObjectURL',{configurable:true,value:create});Object.defineProperty(URL,'revokeObjectURL',{configurable:true,value:vi.fn()});vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
 fireEvent.click(screen.getByText('Download timings'));expect(create).toHaveBeenCalledTimes(1);
 fireEvent.click(screen.getByText('Clear capture'));expect(screen.getByText('Capture cleared.')).toBeTruthy();expect(JSON.parse(exportRun21Capture()).placements).toEqual([]);
});
it('clears memory on account-owner unmount',()=>{const view=mount();fireEvent.click(screen.getByText('Start one-round capture'));view.unmount();expect(run21CaptureState().status).toBe('idle');});
