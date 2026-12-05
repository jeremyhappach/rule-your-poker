import {createAuthoritativeSubscription,scheduleAuthoritativeBoundary,retireAcknowledgedCommand,type AuthoritativeConnectionState} from '@/lib/authoritativeSubscription';
import {useCallback,useEffect,useRef,useState} from 'react';
import {boundedAttempt} from '@/lib/connectivity/attempt';
import {useAutomaticRecovery} from './useAutomaticRecovery';
import {acceptWordsSnapshot,type WordsSnapshot,type Intent} from '@/lib/ptownWords/model';
import type {Command,WordsTransport} from '@/lib/ptownWords/client';
/** Pending UUID/payload survives uncertain replies. No client advances a turn. */
export function usePtownWords(id:string,userId:string,transport:WordsTransport,storageScope='ptown:words:1',enabled=true){
 const [snapshot,setSnapshot]=useState<WordsSnapshot|null>(null),[error,setError]=useState(''),[errorVersion,setErrorVersion]=useState(0),[pending,setPending]=useState(false),[connected,setConnected]=useState(false),[now,setNow]=useState(0);
 const [connection,setConnection]=useState<AuthoritativeConnectionState>({phase:'connecting'});
 const latest=useRef<WordsSnapshot|null>(null),generation=useRef(0),flight=useRef(false),clock=useRef({server:0,local:0});
 const recoveryRef=useRef<ReturnType<typeof createAuthoritativeSubscription>|null>(null);
 const key=`${storageScope}:${userId}:${id}`;
 const accept=useCallback((v:WordsSnapshot,token:number)=>{if(token!==generation.current||latest.current&&v.revision<latest.current.revision)return;const next=acceptWordsSnapshot(latest.current,v,id),local=performance.now(),server=latest.current?Math.max(next.serverAt,clock.current.server+local-clock.current.local):next.serverAt;latest.current=next;setSnapshot(next);clock.current={server,local};setNow(server);},[id]);
 const resolve=useCallback(async(freshId?:string)=>{if(!enabled||flight.current)return false;const token=generation.current;flight.current=true;let ok=false;
  try{const saved=sessionStorage.getItem(key);setPending(!!saved);if(saved){try{const command=JSON.parse(saved) as Command;
    const response=await boundedAttempt(()=>transport.send(command));
    accept(response,token);
    if(freshId!==command.requestId||response.revision<=command.revision||latest.current!==response)accept(await boundedAttempt(()=>transport.load()),token);
    if(token===generation.current)retireAcknowledgedCommand(key,saved);setError('');ok=true;}catch(e){if(/ptown_words:|42501/.test((e as Error).message)){if(token===generation.current)retireAcknowledgedCommand(key,saved);accept(await boundedAttempt(()=>transport.load()),token);}throw e;}}
   else{accept(await boundedAttempt(()=>transport.load()),token);setError('');ok=true;}
  }catch(e){if(token===generation.current){setError((e as Error).message);setErrorVersion(n=>n+1);}}finally{if(token===generation.current){flight.current=false;setPending(!!sessionStorage.getItem(key));}}return ok;
 },[key,transport,accept,enabled]);
 useAutomaticRecovery(key,pending&&!!error,()=>resolve());
 useEffect(()=>{if(!enabled)return;const token=++generation.current;latest.current=null;flight.current=false;setSnapshot(null);setConnected(false);setError('');
  const recovery=createAuthoritativeSubscription({isPaused:()=>!!latest.current?.paused,subscribe:transport.subscribe,load:transport.load,apply:v=>{if(v.identity?.dealerGameId!==id)throw Error('Invalid Ptown Words snapshot');accept(v,token);return token===generation.current&&!!latest.current&&latest.current.revision>=v.revision;},connected:setConnected,connectionState:setConnection,error:()=>{},interrupt:()=>{},recoverPending:async()=>{if(sessionStorage.getItem(key))await resolve();}});recoveryRef.current=recovery;
  const timer=setInterval(()=>setNow(clock.current.server+performance.now()-clock.current.local),100);
  return()=>{generation.current++;recovery.dispose();clearInterval(timer);};
 },[transport,accept,resolve,enabled]);
 useEffect(()=>{
  if(!snapshot||snapshot.paused||snapshot.finished||snapshot.phase==='complete'||snapshot.deadline===null)return;
  const at=clock.current.server+performance.now()-clock.current.local;
  return scheduleAuthoritativeBoundary(snapshot.deadline-at,()=>recoveryRef.current?.refresh());
 },[snapshot?.identity.roundId,snapshot?.deadline,snapshot?.phase,snapshot?.paused,snapshot?.finished]);
 const act=async(intent:Intent)=>{const v=latest.current;if(!enabled||!v||(!['request_pause','cancel_pause_request'].includes(intent.type)&&!v.canAct)||v.paused||!connected||!recoveryRef.current?.isReady()||flight.current||sessionStorage.getItem(key)||!navigator.onLine||document.hidden)return false;const requestId=crypto.randomUUID();sessionStorage.setItem(key,JSON.stringify({requestId,revision:v.revision,intent}));return resolve(requestId);};
 return {snapshot,error,errorVersion,pending,connected,connection,now,act,reconnect:()=>recoveryRef.current?.recover(true)??Promise.resolve(false)};
}
