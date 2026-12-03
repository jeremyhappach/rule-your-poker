// @vitest-environment jsdom
import {act,cleanup,render} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {Profiler} from 'react';
import {createRun,project,applyIntent} from '@/lib/charliesChallenge/core';
import {AnimatedGameplay} from './AnimatedGameplay';

let time=0,serial=0,frames=new Map<number,FrameRequestCallback>(),intersection:(visible:boolean)=>void;
const disconnect=vi.fn();
beforeEach(()=>{
 time=0;serial=0;frames=new Map();disconnect.mockClear();
 vi.spyOn(performance,'now').mockImplementation(()=>time);
 vi.stubGlobal('requestAnimationFrame',(cb:FrameRequestCallback)=>{frames.set(++serial,cb);return serial;});
 vi.stubGlobal('cancelAnimationFrame',(id:number)=>frames.delete(id));
 vi.stubGlobal('IntersectionObserver',class{constructor(cb:IntersectionObserverCallback){intersection=visible=>cb([{isIntersecting:visible}] as IntersectionObserverEntry[],this as any);}observe(){}disconnect=disconnect;});
 Object.defineProperty(document,'hidden',{configurable:true,value:false});
});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});
function mount(chase=false){
 let s=createRun('run','owner','blue','simple',1000,()=>1);
 if(chase)s=applyIntent(s,{type:'answer',value:s.question.answer,questionId:s.question.id},1000,()=>1);
 const commits=vi.fn(),view=project(s,1,1000),anchor={current:{server:1000,local:0}};
 const ui=render(<div className="cc-scene"><Profiler id="scene" onRender={commits}><AnimatedGameplay view={view} anchor={anchor} pose=""/></Profiler></div>);
 return {...ui,commits,view};
}
function frame(at:number){act(()=>{time=at;const pending=[...frames.values()];frames.clear();pending.forEach(cb=>cb(at));});}
it('does no frame work on an untimed question',()=>{const ui=mount();expect(frames.size).toBe(0);expect(ui.container.querySelector('.cc-scene')?.getAttribute('data-animation-paused')).toBe('true');});
it('updates transforms without a React render until a sprite/semantic boundary',()=>{
 const ui=mount(true),count=ui.commits.mock.calls.length;
 frame(16);frame(32);expect(ui.commits).toHaveBeenCalledTimes(count);
 expect(ui.container.querySelector<HTMLElement>('.cc-world-ground')!.style.transform).not.toBe('translateY(0cqh)');
 frame(180);expect(ui.commits.mock.calls.length).toBeGreaterThan(count);
});
it('stops when hidden or offscreen, resumes at anchored time and releases on unmount',()=>{
 const ui=mount(true);expect(frames.size).toBe(1);
 act(()=>intersection(false));expect(frames.size).toBe(0);
 time=2000;act(()=>intersection(true));frame(2016);expect(frames.size).toBe(1);
 const transform=ui.container.querySelector<HTMLElement>('.cc-world-ground')!.style.transform;
 act(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});expect(frames.size).toBe(0);
 time=4000;act(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));});frame(4016);
 expect(ui.container.querySelector<HTMLElement>('.cc-world-ground')!.style.transform).not.toBe(transform);
 ui.unmount();expect(frames.size).toBe(0);expect(disconnect).toHaveBeenCalledTimes(1);
});
