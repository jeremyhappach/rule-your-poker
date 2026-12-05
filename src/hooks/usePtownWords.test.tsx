// @vitest-environment jsdom
import {act,renderHook,waitFor,cleanup} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {usePtownWords} from './usePtownWords';
import {acceptWordsSnapshot,type WordsSnapshot} from '@/lib/ptownWords/model';
import type {WordsTransport,Command} from '@/lib/ptownWords/client';
const snapshot={identity:{sessionId:'session',dealerGameId:'match',roundId:'round'},revision:0,serverAt:1000,board:Array(225).fill(null),rack:[],canAct:true,paused:false} as WordsSnapshot;
it('ignores an older background snapshot after an accepted action without reconnecting',async()=>{
 Object.defineProperty(document,'hidden',{configurable:true,value:false});Object.defineProperty(navigator,'onLine',{configurable:true,value:true});
 let changed!:()=>void,release!:(v:WordsSnapshot)=>void,slow=false;
 const transport:WordsTransport={load:()=>slow?new Promise(resolve=>release=resolve):Promise.resolve(snapshot),send:async()=>({...snapshot,revision:1}),subscribe:(refresh,status)=>{changed=refresh;status(true);return()=>{};}};
 const {result}=renderHook(()=>usePtownWords('match','user',transport));await waitFor(()=>expect(result.current.connected).toBe(true));
 slow=true;await act(async()=>changed());await act(async()=>{expect(await result.current.act({type:'pass'})).toBe(true);});
 await act(async()=>release(snapshot));expect(result.current.snapshot?.revision).toBe(1);expect(result.current.connected).toBe(true);expect(result.current.connection.phase).toBe('connected');
});
it('allows a seated waiting player to request pause without admitting gameplay or time-bank actions',async()=>{
 Object.defineProperty(document,'hidden',{configurable:true,value:false});const send=vi.fn(async(_command:Command)=>({...snapshot,canAct:false,revision:1}));
 const transport:WordsTransport={load:async()=>({...snapshot,canAct:false}),subscribe:(_refresh,status)=>{status(true);return()=>{};},send};
 const {result}=renderHook(()=>usePtownWords('match','user',transport));await waitFor(()=>expect(result.current.connected&&!!result.current.snapshot).toBe(true));
 await act(async()=>{expect(await result.current.act({type:'time_bank',items:[{slot:0}]})).toBe(false);expect(await result.current.act({type:'pass'})).toBe(false);expect(await result.current.act({type:'request_pause'})).toBe(true);});
 expect(send).toHaveBeenCalledTimes(1);expect(send.mock.calls[0][0].intent).toEqual({type:'request_pause'});
});
afterEach(()=>{cleanup();sessionStorage.clear();vi.restoreAllMocks();vi.useRealTimers();});
it('reconnect retries the exact cancellation while waiting and accepts a host pause that won the race',async()=>{
 Object.defineProperty(document,'hidden',{configurable:true,value:false});const request={id:'request-one',playerId:'me',hostUserId:'host',pauseVersion:0},sent:Command[]=[];
 let authority={...snapshot,canAct:false,pauseRequest:request} as WordsSnapshot;const transport:WordsTransport={load:async()=>authority,subscribe:(_refresh,status)=>{status(true);return()=>{};},send:async command=>{sent.push(command);if(sent.length===1)throw Error('Connection uncertain. Reconnect to retry.');authority={...snapshot,revision:2,canAct:false,paused:true};return authority;}};
 const {result}=renderHook(()=>usePtownWords('match','user',transport));await waitFor(()=>expect(result.current.connected&&!!result.current.snapshot).toBe(true));
 await act(async()=>{expect(await result.current.act({type:'cancel_pause_request',items:[{requestId:request.id}]})).toBe(false);});expect(result.current.pending).toBe(true);
 await act(async()=>{expect(await result.current.reconnect()).toBe(true);});expect(sent[1]).toEqual(sent[0]);expect(result.current.snapshot?.paused).toBe(true);expect(result.current.snapshot?.pauseRequest).toBeUndefined();expect(result.current.pending).toBe(false);
 await act(async()=>{expect(await result.current.act({type:'cancel_pause_request',items:[{requestId:request.id}]})).toBe(false);});expect(sent).toHaveLength(2);
});
it('retries the identical durable command after a committed move loses its reply',async()=>{
 Object.defineProperty(document,'hidden',{configurable:true,value:false});
 const sent:Command[]=[];
 let authority=snapshot;const transport:WordsTransport={load:async()=>authority,subscribe:(_refresh,status)=>{status(true);return()=>{};},send:async command=>{sent.push(command);if(sent.length===1)throw Error('Connection uncertain. Reconnect to retry.');authority={...snapshot,revision:1,canAct:false};return authority;}};
 const {result}=renderHook(()=>usePtownWords('match','user',transport));
 await waitFor(()=>expect(result.current.connected&&!!result.current.snapshot).toBe(true));
 await act(async()=>{expect(await result.current.act({type:'pass'})).toBe(false);});
 expect(result.current.pending).toBe(true);expect(sessionStorage.length).toBe(1);
 await act(async()=>{expect(await result.current.reconnect()).toBe(true);});
 expect(sent).toHaveLength(2);expect(sent[1]).toEqual(sent[0]);expect(result.current.pending).toBe(false);expect(result.current.snapshot?.revision).toBe(1);expect(sessionStorage.length).toBe(0);
});
it('rejects mismatched identity and conflicting equal progress, preserving newer state',()=>{
 const newer={...snapshot,revision:2};expect(acceptWordsSnapshot(newer,snapshot,'match')).toBe(newer);
 expect(()=>acceptWordsSnapshot(snapshot,{...snapshot,rack:[{id:1,face:'A',value:1}]},'match')).toThrow('Conflicting');
 expect(()=>acceptWordsSnapshot(null,snapshot,'another-match')).toThrow('Invalid');
});
it('reports repeated identical dictionary rejections separately without advancing the snapshot',async()=>{
 Object.defineProperty(document,'hidden',{configurable:true,value:false});const sent:Command[]=[];
 const transport:WordsTransport={load:async()=>snapshot,subscribe:(_refresh,status)=>{status(true);return()=>{};},send:async command=>{sent.push(command);throw Error('ptown_words:invalid_word:CT');}};
 const {result}=renderHook(()=>usePtownWords('match','user',transport));await waitFor(()=>expect(result.current.connected&&!!result.current.snapshot).toBe(true));
 for(let i=1;i<=2;i++){await act(async()=>{expect(await result.current.act({type:'place',items:[]})).toBe(false);});expect(result.current.errorVersion).toBe(i);expect(result.current.snapshot?.revision).toBe(0);expect(result.current.pending).toBe(false);}
 expect(sent[0].requestId).not.toBe(sent[1].requestId);expect(sessionStorage.length).toBe(0);
});
it('retains the board through failed subscription recovery and restores it only after a fresh ACK and snapshot',async()=>{
 vi.useFakeTimers();Object.defineProperty(document,'hidden',{configurable:true,value:false});Object.defineProperty(navigator,'onLine',{configurable:true,value:true});
 const channels:Array<{changed:()=>void;status:(connected:boolean,error?:unknown)=>void}>=[];
 let authority=snapshot;const send=vi.fn(),load=vi.fn(async()=>authority);
 const transport:WordsTransport={load,send,subscribe:(changed,status)=>{channels.push({changed,status});return()=>{};}};
 const {result}=renderHook(()=>usePtownWords('match','user',transport));
 await act(async()=>{channels[0].status(true);});expect(result.current.connected).toBe(true);
 await act(async()=>{channels[0].status(false,new Error('socket interrupted'));});
 await act(async()=>vi.advanceTimersByTimeAsync(30000));
 expect(result.current.snapshot).toBe(snapshot);expect(['recovering','failed']).toContain(result.current.connection.phase);expect(result.current.connected).toBe(false);expect(result.current.error).toBe('');
 const count=channels.length;await act(async()=>vi.advanceTimersByTimeAsync(30000));expect(channels.length).toBeGreaterThan(count);
 authority={...snapshot,revision:2};const previous=channels.length;for(let i=0;i<31&&channels.length===previous;i++)await act(async()=>vi.advanceTimersByTimeAsync(1000));
 expect(result.current.connection.phase).toBe('recovering');expect(result.current.connected).toBe(false);
 await act(async()=>{channels.at(-1)!.status(true);});
 expect(result.current.connected).toBe(true);expect(result.current.snapshot?.revision).toBe(2);expect(result.current.connection.phase).toBe('connected');expect(send).not.toHaveBeenCalled();
 await act(async()=>{channels[0].status(false);channels[0].changed();});expect(result.current.connected).toBe(true);
});
