import {expect,it} from 'vitest';
import {coalescedRefresh} from './coalescedRefresh';
it('retains an event queued as the completed request releases its slot',async()=>{
 let calls=0;
 const refresh=coalescedRefresh(async()=>{calls++;if(calls===1)queueMicrotask(()=>queueMicrotask(()=>void refresh()));});
 await refresh();await Promise.resolve();await Promise.resolve();
 expect(calls).toBe(2);
});
it('serializes a burst and retains an invalidation received during the request',async()=>{
 let release!:()=>void,calls=0,active=0,max=0;
 const refresh=coalescedRefresh(async()=>{calls++;active++;max=Math.max(max,active);if(calls===1)await new Promise<void>(r=>release=r);active--;});
 const pending=refresh();await Promise.resolve();
 for(let i=0;i<100;i++)void refresh();
 expect(calls).toBe(1);release();await pending;
 expect(calls).toBe(2);expect(max).toBe(1);
 await refresh();expect(calls).toBe(3);
});
