import {afterEach,expect,it,vi} from 'vitest';
import {delayedRequest,DelayedRequestError} from './client';
import {authorizeConnectivity,startConnectivity,exportConnectivity} from '@/lib/connectivity/diagnostics';
vi.mock('@/integrations/supabase/client',()=>({supabase:{auth:{getSession:async()=>({data:{session:{access_token:'test-token'}}})}}}));
afterEach(()=>{authorizeConnectivity(false);vi.useRealTimers();vi.unstubAllGlobals();});
it.each(['place','pass','collect'])('bounds a lost %s response and preserves the command for replay',async type=>{
 vi.useFakeTimers();
 const body={op:'action',game:'run21',childId:'child',requestId:'original',revision:7,segment:2,intent:{type,column:0}};
 const fetcher=vi.fn((_url,init)=>new Promise((_resolve,reject)=>init.signal.addEventListener('abort',()=>reject(init.signal.reason))));
 vi.stubGlobal('fetch',fetcher);
 const pending=delayedRequest(body);const rejected=expect(pending).rejects.toThrow('Recovering automatically');
 await vi.advanceTimersByTimeAsync(10000);await rejected;
 expect(fetcher).toHaveBeenCalledTimes(1);expect(JSON.parse(String(fetcher.mock.calls[0][1].body))).toEqual(body);
 expect(fetcher.mock.calls[0][0]).toBe('/api/delayed-run21');
 fetcher.mockResolvedValueOnce({headers:new Headers(),ok:true,json:async()=>({revision:8})} as never);
 await expect(delayedRequest(body)).resolves.toEqual({revision:8});
 expect(fetcher.mock.calls[1][1].body).toBe(fetcher.mock.calls[0][1].body);
 expect(vi.getTimerCount()).toBe(0);
});
it('keeps the deadline active through a stalled response body',async()=>{
 vi.useFakeTimers();
 vi.stubGlobal('fetch',vi.fn(async(_url,init)=>({headers:new Headers(),ok:true,json:()=>new Promise((_resolve,reject)=>init.signal.addEventListener('abort',()=>reject(init.signal.reason)))})));
 const rejected=expect(delayedRequest({game:'run21',op:'action'})).rejects.toThrow('Recovering automatically');
 await vi.advanceTimersByTimeAsync(10000);await rejected;expect(vi.getTimerCount()).toBe(0);
});
it('keeps definitive rejection distinct from an uncertain timeout',async()=>{
 vi.useFakeTimers();vi.stubGlobal('fetch',vi.fn(async()=>({headers:new Headers(),ok:false,status:409,json:async()=>({error:'delayed:stale_action'})})));
 await expect(delayedRequest({game:'run21'})).rejects.toBeInstanceOf(DelayedRequestError);
 expect(vi.getTimerCount()).toBe(0);
});
it('leaves other Async games on the existing endpoint and transport',async()=>{
 const fetcher=vi.fn(async()=>({headers:new Headers(),ok:true,json:async()=>({revision:2})}));vi.stubGlobal('fetch',fetcher);
 await delayedRequest({game:'boxdrop',op:'action'});
 expect(fetcher).toHaveBeenCalledWith('/api/delayed',expect.objectContaining({signal:expect.any(AbortSignal)}));
});

it.each(['run21','tri-towers','quintzee','boxdrop','mega-card-golf','take-two','crib-lab','chucky-showdown','357-drop','five-alive'])('%s bounds a lost action with one healthy request and unchanged payload',async game=>{
 vi.useFakeTimers();const body={game,op:'action',requestId:'original',intent:{type:'test'}};
 const fetcher=vi.fn(async(_url:string,_init:RequestInit)=>({ok:true,headers:new Headers(),json:async()=>({revision:2})}));vi.stubGlobal('fetch',fetcher);
 await delayedRequest(body);expect(fetcher).toHaveBeenCalledTimes(1);expect(JSON.parse(String(fetcher.mock.calls[0][1].body))).toEqual(body);expect(vi.getTimerCount()).toBe(0);
 fetcher.mockImplementationOnce(()=>new Promise(()=>{}));const failure=expect(delayedRequest(body)).rejects.toThrow('Recovering automatically');await vi.advanceTimersByTimeAsync(10000);await failure;expect(fetcher).toHaveBeenCalledTimes(2);
});

it.each([
 ['run21','/api/delayed-run21'],['tri-towers','/api/delayed-tri-towers'],
 ...['quintzee','boxdrop','mega-card-golf','take-two','crib-lab','chucky-showdown','357-drop','five-alive','ptown-words','chess'].map(game=>[game,'/api/delayed']),
])('routes hinted %s commands and state refreshes without changing their payload',async(game,url)=>{
 const value={revision:8,segment:2},fetcher=vi.fn(async()=>({headers:new Headers(),ok:true,json:async()=>value}));vi.stubGlobal('fetch',fetcher);
 for(const op of ['action','state']){
  const body={game,op,childId:'child',...(op==='action'?{requestId:'original',revision:7,segment:2,intent:{type:'draw'}}:{})};
  await expect(delayedRequest(body)).resolves.toBe(value);
  expect(fetcher).toHaveBeenLastCalledWith(url,expect.objectContaining({method:'POST',body:JSON.stringify(body),headers:expect.objectContaining({Authorization:'Bearer test-token'}),signal:expect.any(AbortSignal)}));
 }
 expect(fetcher).toHaveBeenCalledTimes(2);
});

it.each([{}, {flowVersion:'delayed/sealed/1'}])('keeps unhinted bootstrap/restoration on /api/delayed: %j',async extra=>{
 const body={op:'state',childId:'child',...extra},fetcher=vi.fn(async()=>({headers:new Headers(),ok:true,json:async()=>({revision:8})}));vi.stubGlobal('fetch',fetcher);
 await delayedRequest(body);expect(fetcher).toHaveBeenCalledExactlyOnceWith('/api/delayed',expect.objectContaining({body:JSON.stringify(body)}));
});

it.each(['start','remove','draw','take_score','bonus_play','bonus_skip'])('keeps Tri-Towers %s immutable across a lost-response retry on the regional route',async type=>{
 vi.useFakeTimers();const body={op:'action',game:'tri-towers',flowVersion:'delayed/sealed/1',childId:'child',requestId:'original',revision:7,segment:2,intent:{type,...(type==='remove'?{index:18}:{})}};
 const original=JSON.stringify(body),fetcher=vi.fn((_url:string,init:RequestInit)=>new Promise((_resolve,reject)=>init.signal!.addEventListener('abort',()=>reject(init.signal!.reason))));vi.stubGlobal('fetch',fetcher);
 const rejected=expect(delayedRequest(body)).rejects.toThrow('Recovering automatically');await vi.advanceTimersByTimeAsync(10000);await rejected;
 expect(fetcher).toHaveBeenCalledTimes(1);
 fetcher.mockResolvedValueOnce({headers:new Headers(),ok:true,json:async()=>({revision:8,segment:3})} as never);
 await expect(delayedRequest(body)).resolves.toEqual({revision:8,segment:3});
 for(const [url,init] of fetcher.mock.calls){expect(url).toBe('/api/delayed-tri-towers');expect(init.body).toBe(original);}
 expect(JSON.stringify(body)).toBe(original);
 expect(new Set(fetcher.mock.calls.map(([,init])=>(init.headers as Record<string,string>)['x-ptown-attempt'])).size).toBe(2);
 expect(vi.getTimerCount()).toBe(0);
});

it.each([
 [{game:'tri-towers',op:'action',requestId:'original'},'/api/delayed-tri-towers','tri-towers'],
 [{op:'state',childId:'child'},'/api/delayed','async'],
 [{game:'run21',op:'action',requestId:'original'},'/api/delayed-run21','run21'],
] as const)('preserves opt-in diagnostic correlation for %j',async(body,url,kind)=>{
 authorizeConnectivity(true);startConnectivity();
 const fetcher=vi.fn(async()=>({headers:new Headers({'x-ptown-request-id':'server-id'}),ok:true,json:async()=>({revision:8})}));vi.stubGlobal('fetch',fetcher);
 await delayedRequest(body);
 expect(fetcher).toHaveBeenCalledWith(url,expect.objectContaining({headers:expect.objectContaining({'x-ptown-diagnostics':'1'})}));
 const init=(fetcher.mock.calls[0] as unknown as [string,RequestInit])[1],attemptId=(init.headers as Record<string,string>)['x-ptown-attempt'];
 const {events}=JSON.parse(exportConnectivity());
 expect(events.map((event:any)=>event.phase)).toEqual(kind==='tri-towers'?['start','session','dispatch','headers','bodyJson','complete']:['start','session','headers','complete']);
 for(const event of events){expect(event.attemptId).toBe(attemptId);expect(event.kind).toBe(kind);expect(event.requestId).toBe('requestId' in body?body.requestId:undefined);}
 expect(events.find((event:any)=>event.phase==='headers').serverId).toBe('server-id');
});
