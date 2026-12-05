// @vitest-environment jsdom
import {act,cleanup,renderHook} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {boundedAttempt} from './attempt';
import {useAutomaticRecovery} from '@/hooks/useAutomaticRecovery';
import {requestTrace,StageTimeout} from '../../../server/connectivity';
beforeEach(()=>{vi.useFakeTimers();Object.defineProperty(document,'hidden',{configurable:true,value:false});Object.defineProperty(navigator,'onLine',{configurable:true,value:true});});
afterEach(()=>{cleanup();vi.useRealTimers();});
it('bounds session, body and ignored aborts without treating a late completion as a new result',async()=>{
 let finish!:(v:number)=>void;const work=vi.fn(()=>new Promise<number>(r=>finish=r));
 const promise=boundedAttempt(work),failure=expect(promise).rejects.toThrow('Recovering automatically');
 await vi.advanceTimersByTimeAsync(10000);await failure;finish(99);await Promise.resolve();expect(work).toHaveBeenCalledTimes(1);expect(vi.getTimerCount()).toBe(0);
});
it('adds no healthy work, backs off failed attempts, pauses in background, resumes after JWT refresh and stops after success',async()=>{
 const recovery=vi.fn(async()=>{}),hook=renderHook(({needed})=>useAutomaticRecovery('game',needed,recovery),{initialProps:{needed:false}});
 await act(async()=>vi.advanceTimersByTimeAsync(60000));expect(recovery).not.toHaveBeenCalled();hook.rerender({needed:true});
 await act(async()=>vi.advanceTimersByTimeAsync(31000));expect(recovery).toHaveBeenCalledTimes(5);
 Object.defineProperty(document,'hidden',{value:true});document.dispatchEvent(new Event('visibilitychange'));
 await act(async()=>vi.advanceTimersByTimeAsync(120000));expect(recovery).toHaveBeenCalledTimes(5);
 Object.defineProperty(document,'hidden',{value:false});window.dispatchEvent(new Event('app:connectivity-restored'));
 await act(async()=>vi.advanceTimersByTimeAsync(1000));expect(recovery).toHaveBeenCalledTimes(6);
 hook.rerender({needed:false});await act(async()=>vi.advanceTimersByTimeAsync(60000));expect(recovery).toHaveBeenCalledTimes(6);
});
it('server authentication is bounded and a stalled RPC cannot launch another stage after timeout',async()=>{
 const log=vi.fn(),trace=requestTrace('0e86f948-08f8-4545-a3e9-fbed53ce08cc',false,log);
 const p=trace.stage('authentication',3000,()=>new Promise(()=>{})),failure=expect(p).rejects.toBeInstanceOf(StageTimeout);
 await vi.advanceTimersByTimeAsync(3000);await failure;
 const next=vi.fn(async()=>1);await expect(trace.stage('rpc',6000,next)).rejects.toBeInstanceOf(StageTimeout);expect(next).not.toHaveBeenCalled();trace.finish();
 expect(log).toHaveBeenCalledWith(expect.objectContaining({attemptId:'0e86f948-08f8-4545-a3e9-fbed53ce08cc',events:expect.arrayContaining([expect.objectContaining({stage:'authentication',event:'timeout'})])}));
});
it('server healthy operations add no requests and emit nothing unless tracing is enabled',async()=>{
 const log=vi.fn(),trace=requestTrace(undefined,false,log),work=vi.fn(async()=>1);
 await expect(trace.stage('request',8000,()=>trace.stage('rpc',6000,work))).resolves.toBe(1);trace.finish();expect(work).toHaveBeenCalledTimes(1);expect(log).not.toHaveBeenCalled();expect(vi.getTimerCount()).toBe(0);
});
