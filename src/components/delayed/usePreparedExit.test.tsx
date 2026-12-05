// @vitest-environment jsdom
import {act,cleanup,renderHook} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {usePreparedExit} from './usePreparedExit';
const mock=vi.hoisted(()=>({prepare:vi.fn(),navigate:vi.fn()}));
vi.mock('@/lib/delayed/preparedTransition',()=>({prepareAsyncTransition:mock.prepare}));
vi.mock('react-router-dom',()=>({useNavigate:()=>mock.navigate}));
afterEach(()=>{cleanup();vi.resetAllMocks();});
it('holds the outgoing owner through delayed loading and ignores duplicate automatic completion',async()=>{
 let release!:(v:unknown)=>void;mock.prepare.mockImplementation(()=>new Promise(resolve=>release=resolve));
 const {result}=renderHook(()=>usePreparedExit('me'));
 act(()=>{result.current.leave('/delayed/m?review=c');result.current.leave('/delayed/m?review=c');});expect(mock.prepare).toHaveBeenCalledTimes(1);expect(mock.navigate).not.toHaveBeenCalled();
 await act(async()=>release({asyncPrepared:{matchId:'m'}}));expect(mock.navigate).toHaveBeenCalledExactlyOnceWith('/delayed/m?review=c',{replace:true,state:{asyncPrepared:{matchId:'m'}}});
});
it('leaves a failed transition retryable without retrying on every completion tick',async()=>{
 mock.prepare.mockRejectedValue(Error('Offline'));const {result}=renderHook(()=>usePreparedExit('me'));
 await act(async()=>result.current.leave('/delayed/m'));expect(result.current.error).toContain('Retry');
 act(()=>result.current.leave('/delayed/m'));expect(mock.prepare).toHaveBeenCalledTimes(1);
 mock.prepare.mockResolvedValue({});await act(async()=>result.current.retry());expect(mock.navigate).toHaveBeenCalledTimes(1);
});
it('does not navigate away after the user leaves during preparation',async()=>{
 let release!:(v:unknown)=>void;mock.prepare.mockImplementation(()=>new Promise(resolve=>release=resolve));
 const ui=renderHook(()=>usePreparedExit('me'));act(()=>ui.result.current.leave('/delayed/m'));ui.unmount();
 await act(async()=>release({}));expect(mock.navigate).not.toHaveBeenCalled();
});
