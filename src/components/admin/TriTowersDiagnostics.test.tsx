// @vitest-environment jsdom
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {AccountAccessContext} from '@/lib/accountAccessContext';
import {Run21CaptureOwner} from './Run21Diagnostics';
import {TriTowersDiagnostics} from './TriTowersDiagnostics';
import {beginTriAction,exportTriCapture,triCaptureState} from '@/lib/triTowers/localCapture';
const access={userId:'admin',enabled:true,kid:false,status:'enabled' as const,revision:1,email:'',verified:true,admin:true};
const mount=(admin=true)=>render(<AccountAccessContext.Provider value={{access:{...access,admin},reminderOpen:false}}><Run21CaptureOwner/><TriTowersDiagnostics/></AccountAccessContext.Provider>);
afterEach(()=>{cleanup();vi.restoreAllMocks();});
it('uses existing in-app access, starts and stops without a URL, and exports JSON through all controls',async()=>{
 const no=mount(false);expect(screen.queryByText('Start Tri-Towers capture')).toBeNull();no.unmount();const ui=mount();
 expect(triCaptureState().active).toBe(false);fireEvent.click(screen.getByText('Start Tri-Towers capture'));expect(screen.getByText('Tri-Towers capture active')).toBeTruthy();
 act(()=>beginTriAction({},'stock-draw'));fireEvent.click(screen.getByText('Stop capture'));expect(triCaptureState()).toMatchObject({active:false,actions:1});
 const copy=vi.fn().mockResolvedValue(undefined),share=vi.fn().mockResolvedValue(undefined);Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:copy}});Object.defineProperty(navigator,'share',{configurable:true,value:share});
 fireEvent.click(screen.getByText('Copy timings'));await waitFor(()=>expect(copy).toHaveBeenCalledWith(exportTriCapture()));fireEvent.click(screen.getByText('Share timings'));await waitFor(()=>expect(share).toHaveBeenCalledWith({title:'Async Tri-Towers timings',text:exportTriCapture()}));
 const create=vi.fn().mockReturnValue('blob:local-timing'),revoke=vi.fn();Object.defineProperty(URL,'createObjectURL',{configurable:true,value:create});Object.defineProperty(URL,'revokeObjectURL',{configurable:true,value:revoke});const click=vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
 fireEvent.click(screen.getByText('Download timings'));expect(create.mock.calls[0][0].type).toBe('application/json');expect(click).toHaveBeenCalledOnce();expect(screen.getByLabelText('Sanitized Tri-Towers timings')).toHaveProperty('value',exportTriCapture());
 ui.unmount();expect(revoke).toHaveBeenCalledWith('blob:local-timing');expect(triCaptureState()).toMatchObject({active:false,actions:0,status:'idle'});
});
it('clears capture and stops resources when the account owner unmounts while active',()=>{
 const ui=mount();fireEvent.click(screen.getByText('Start Tri-Towers capture'));act(()=>beginTriAction({},'card-play'));ui.unmount();expect(triCaptureState()).toMatchObject({active:false,actions:0});
});
