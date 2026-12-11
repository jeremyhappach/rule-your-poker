import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {useLocation} from 'react-router-dom';
import {supabase} from '@/integrations/supabase/client';
import {delayedRpc} from '@/lib/delayed/client';
import {matchLobbyStatus,type LobbyCard} from '@/lib/delayed/lobbyPresentation';
import {onAsyncActivityInvalidated} from '@/lib/delayed/activityUpdates';
import {syncAppBadge,validBadge,type BadgeSnapshot} from '@/lib/webPush/appBadge';
import {coalescedRefresh} from '@/lib/delayed/coalescedRefresh';
import type {PreparedTransition} from '@/lib/delayed/preparedTransition';

type State={listKey?:string;userId:string|null;homes:LobbyCard[];loaded:boolean;error:string;serverAt:number;receivedAt:number;badge?:BadgeSnapshot;nextDeadline?:number|null};
const empty=(userId:string|null):State=>({userId,homes:[],loaded:false,error:'',serverAt:0,receivedAt:0});
const Context=createContext<null|{userId:string|null;matches:ReturnType<typeof matchLobbyStatus>[];count:number;ready:boolean;loaded:boolean;error:string;refresh:()=>Promise<void>}>(null);
export const useAsyncActivity=()=>useContext(Context);
export const useAsyncActionCount=()=>useAsyncActivity()?.count??0;

export function AsyncActivityProvider({userId,authResolved=true,children}:{userId:string|null;authResolved?:boolean;children:ReactNode}){
 const [state,setState]=useState(()=>empty(userId)),[,tick]=useState(0),epoch=useRef(0);
 const location=useLocation();
 const prepared=location.state?.asyncPrepared as PreparedTransition|undefined,seed=prepared?.userId===userId&&location.pathname==='/delayed'?prepared.lobby:undefined;
 // Admit a freshly prepared return before the lobby's first render. Ordinary
 // visits still wait for their own read; another account cannot reuse this seed.
 if(seed&&Array.isArray(seed.matches)&&Number.isFinite(seed.serverAt)&&validBadge(seed.badge)&&state.listKey!==location.key){
  const prior=state.userId===userId?state:empty(userId);
  setState({userId,listKey:location.key,homes:seed.matches.map(home=>{
   const old=prior.homes.find(h=>h.id===home.id);return old&&old.revision>home.revision?{...old,attention:home.attention}:home;
  }),loaded:true,error:'',serverAt:seed.serverAt,receivedAt:performance.now(),badge:prior.badge&&prior.badge.version>=seed.badge.version?prior.badge:seed.badge});
 }
 const currentUser=useRef(userId);currentUser.current=userId;
 const listVisible=location.pathname==='/'||location.pathname==='/delayed';
 const visit=useRef(location.key);visit.current=location.key;
 const listVisibleRef=useRef(listVisible);listVisibleRef.current=listVisible;
 const load=useCallback(async()=>{
  const request=epoch.current;if(!userId||currentUser.current!==userId)return;
  const full=listVisibleRef.current,visitKey=visit.current;
  try{
   const value=await delayedRpc<{serverAt:number;matches?:LobbyCard[];badge?:BadgeSnapshot;nextDeadline?:number|null}>(full?'delayed_lobby':'delayed_activity');
   if(request!==epoch.current||full!==listVisibleRef.current||full&&visitKey!==visit.current)return;
   if(full&&!Array.isArray(value.matches)||!Number.isFinite(value.serverAt)||!validBadge(value.badge))throw Error('Invalid activity response');
   const snapshot=value.badge;
   setState(old=>{
    if(old.userId===userId&&old.badge&&(snapshot.version<old.badge.version||snapshot.version===old.badge.version&&snapshot.count!==old.badge.count))return old;
    return {userId,listKey:full?visitKey:old.listKey,homes:full?value.matches!.map(home=>{
    const prior=old.userId===userId?old.homes.find(h=>h.id===home.id):undefined;
    return prior&&prior.revision>home.revision?{...prior,attention:home.attention}:home;
   }):old.userId===userId?old.homes:[],loaded:full||old.userId===userId&&old.loaded,error:'',serverAt:value.serverAt,receivedAt:performance.now(),badge:snapshot,nextDeadline:full?undefined:value.nextDeadline};});
  }catch{if(request===epoch.current)setState(old=>({...old,error:'Unable to refresh async matches.'}));}
 },[userId]);
 const refresh=useMemo(()=>coalescedRefresh(load),[load]);
 useEffect(()=>{
  setState(empty(userId));if(!userId)return;
  const channel=supabase.channel('async-activity:'+userId).on('postgres_changes',
   {event:'*',schema:'public',table:'delayed_match_updates',filter:'user_id=eq.'+userId},()=>void refresh())
   .subscribe(status=>{if(status==='SUBSCRIBED')void refresh();});
  const focus=()=>{if(!document.hidden)void refresh();};
  const unsubscribe=onAsyncActivityInvalidated(()=>void refresh());
  document.addEventListener('visibilitychange',focus);window.addEventListener('online',focus);window.addEventListener('focus',focus);window.addEventListener('pageshow',focus);void refresh();
  navigator.serviceWorker?.addEventListener('controllerchange',focus);
  return()=>{epoch.current++;unsubscribe();void supabase.removeChannel(channel);document.removeEventListener('visibilitychange',focus);window.removeEventListener('online',focus);window.removeEventListener('focus',focus);window.removeEventListener('pageshow',focus);navigator.serviceWorker?.removeEventListener('controllerchange',focus);};
 },[userId,refresh]);
 // Covers return from every game transport, including a missed realtime delivery.
 useEffect(()=>{void refresh();},[location.key,location.pathname,refresh]);
 const current=state.userId===userId?state:empty(userId);
 useEffect(()=>{if(authResolved)void syncAppBadge(userId,current.badge);},[authResolved,userId,current.badge]);
 const now=current.serverAt+performance.now()-current.receivedAt;
 const matches=current.homes.map(home=>matchLobbyStatus(home,userId??'',now))
  .filter(m=>m.home.status!=='settled'||m.actionable)
  .sort((a,b)=>Number(b.actionable)-Number(a.actionable));
 const nextDeadline=listVisible?Math.min(...matches.map(m=>m.nextDeadline)):current.nextDeadline??Infinity;
 useEffect(()=>{
  if(!Number.isFinite(nextDeadline))return;
  const timer=setTimeout(()=>{tick(n=>n+1);void refresh();},Math.max(0,Math.ceil(nextDeadline-current.serverAt-performance.now()+current.receivedAt)));
  return()=>clearTimeout(timer);
 },[nextDeadline,current.serverAt,current.receivedAt,refresh]);
 return <Context.Provider value={{userId,matches,count:current.badge?.count??0,ready:!userId||!!current.badge,loaded:current.loaded&&current.listKey===location.key,error:current.error,refresh}}>{children}</Context.Provider>;
}
