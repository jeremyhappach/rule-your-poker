import {createContext,useCallback,useContext,useEffect,useLayoutEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {useLocation} from 'react-router-dom';
import {supabase} from '@/integrations/supabase/client';
import {delayedRpc} from '@/lib/delayed/client';
import {matchLobbyStatus,type LobbyCard} from '@/lib/delayed/lobbyPresentation';
import {onAsyncActivityInvalidated} from '@/lib/delayed/activityUpdates';
import {syncAppBadge,validBadge,type BadgeSnapshot} from '@/lib/webPush/appBadge';
import {coalescedRefresh} from '@/lib/delayed/coalescedRefresh';
import type {PreparedTransition} from '@/lib/delayed/preparedTransition';

type ReadScope={userId:string|null;full:boolean};
type State={scope?:ReadScope;preparedKey?:string;userId:string|null;homes:LobbyCard[];loaded:boolean;error:string;serverAt:number;receivedAt:number;badge?:BadgeSnapshot;nextDeadline?:number|null};
const empty=(userId:string|null):State=>({userId,homes:[],loaded:false,error:'',serverAt:0,receivedAt:0});
const Context=createContext<null|{userId:string|null;matches:ReturnType<typeof matchLobbyStatus>[];count:number;ready:boolean;loaded:boolean;error:string;refresh:()=>Promise<void>}>(null);
export const useAsyncActivity=()=>useContext(Context);
export const useAsyncActionCount=()=>useAsyncActivity()?.count??0;

export function AsyncActivityProvider({userId,authResolved=true,children}:{userId:string|null;authResolved?:boolean;children:ReactNode}){
 const [state,setState]=useState(()=>empty(userId)),[,tick]=useState(0);
 const location=useLocation();
 // Live and Async share a live projection. Leaving the lobby retires it,
 // even if Back later restores the same history key.
 const listVisible=location.pathname==='/'||location.pathname==='/delayed';
 const scope=useMemo(()=>({userId,full:listVisible}),[userId,listVisible]);
 const prepared=location.state?.asyncPrepared as PreparedTransition|undefined;
 const seed=userId&&prepared?.userId===userId&&location.pathname==='/delayed'?prepared.lobby:undefined;
 if(seed&&Array.isArray(seed.matches)&&Number.isFinite(seed.serverAt)&&validBadge(seed.badge)&&state.preparedKey!==location.key){
  const prior=state.userId===userId?state:empty(userId);
  setState({userId,scope,preparedKey:location.key,homes:seed.matches.map(home=>{
   const old=prior.homes.find(h=>h.id===home.id);return old&&old.revision>home.revision?{...old,attention:home.attention}:home;
  }),loaded:true,error:'',serverAt:seed.serverAt,receivedAt:performance.now(),badge:prior.badge&&prior.badge.version>=seed.badge.version?prior.badge:seed.badge});
 }else if(state.userId!==userId)setState(empty(userId));

 // Keep one subscription for the account, but never queue lobby entry
 // behind an obsolete gameplay badge read (or its pending invalidations).
 const request=useRef<()=>Promise<void>>(async()=>{});
 const reading=useRef<ReadScope|null>(null);
 const refresh=useCallback(()=>request.current(),[]);
 useLayoutEffect(()=>{
  let retired=false;
  const {userId,full}=scope;
  request.current=coalescedRefresh(async()=>{
   if(retired||!userId)return;
   reading.current=scope;
   try{
    const value=await delayedRpc<{serverAt:number;matches?:LobbyCard[];badge?:BadgeSnapshot;nextDeadline?:number|null}>(full?'delayed_lobby':'delayed_activity');
    if(retired)return;
    if(full&&!Array.isArray(value.matches)||!Number.isFinite(value.serverAt)||!validBadge(value.badge))throw Error('Invalid activity response');
    const snapshot=value.badge;
    setState(old=>{
     if(old.userId!==userId||old.badge&&(snapshot.version<old.badge.version||snapshot.version===old.badge.version&&snapshot.count!==old.badge.count))return old;
     return {userId,scope,preparedKey:old.preparedKey,homes:full?value.matches!.map(home=>{
      const prior=old.homes.find(h=>h.id===home.id);
      return prior&&prior.revision>home.revision?{...prior,attention:home.attention}:home;
     }):old.homes,loaded:full,error:'',serverAt:value.serverAt,receivedAt:performance.now(),badge:snapshot,nextDeadline:full?undefined:value.nextDeadline};
    });
   }catch{
    if(!retired)setState(old=>({...old,scope,loaded:old.scope===scope&&old.loaded,error:'Unable to refresh async matches.'}));
   }finally{
    if(reading.current===scope)reading.current=null;
   }
  });
  return()=>{retired=true;};
 },[scope]);
 useEffect(()=>{
  if(!userId)return;
  const channel=supabase.channel('async-activity:'+userId).on('postgres_changes',
   {event:'*',schema:'public',table:'delayed_match_updates',filter:'user_id=eq.'+userId},()=>void refresh())
   .subscribe(status=>{if(status==='SUBSCRIBED')void refresh();});
  const focus=()=>{if(!document.hidden)void refresh();};
  const unsubscribe=onAsyncActivityInvalidated(()=>void refresh());
  document.addEventListener('visibilitychange',focus);window.addEventListener('online',focus);window.addEventListener('focus',focus);window.addEventListener('pageshow',focus);
  navigator.serviceWorker?.addEventListener('controllerchange',focus);
  return()=>{unsubscribe();void supabase.removeChannel(channel);document.removeEventListener('visibilitychange',focus);window.removeEventListener('online',focus);window.removeEventListener('focus',focus);window.removeEventListener('pageshow',focus);navigator.serviceWorker?.removeEventListener('controllerchange',focus);};
 },[userId,refresh]);
 // Live → Async can join the running list read. Subscription and mutation
 // signals above still request a follow-up if they arrive during that read.
 useEffect(()=>{
  if(!scope.full||reading.current!==scope)void refresh();
 },[scope,location.key,location.pathname,refresh]);
 const current=state.userId===userId?state:empty(userId);
 useEffect(()=>{if(authResolved)void syncAppBadge(userId,current.badge);},[authResolved,userId,current.badge]);
 const now=current.serverAt+performance.now()-current.receivedAt;
 const loaded=current.scope===scope&&current.loaded;
 const matches=(loaded?current.homes:[]).map(home=>matchLobbyStatus(home,userId??'',now))
  .filter(m=>m.home.status!=='settled'||m.actionable)
  .sort((a,b)=>Number(b.actionable)-Number(a.actionable));
 const nextDeadline=current.scope!==scope?Infinity:listVisible?Math.min(...matches.map(m=>m.nextDeadline)):current.nextDeadline??Infinity;
 useEffect(()=>{
  if(!Number.isFinite(nextDeadline))return;
  const timer=setTimeout(()=>{tick(n=>n+1);void refresh();},Math.max(0,Math.ceil(nextDeadline-current.serverAt-performance.now()+current.receivedAt)));
  return()=>clearTimeout(timer);
 },[nextDeadline,current.serverAt,current.receivedAt,refresh]);
 return <Context.Provider value={{userId,matches,count:current.badge?.count??0,ready:!userId||!!current.badge,loaded,error:current.scope===scope?current.error:'',refresh}}>{children}</Context.Provider>;
}
