import {useEffect,useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
import {coalescedRefresh} from '@/lib/delayed/coalescedRefresh';
import {isUuid} from '@/lib/run21/model';
import {inspectAsyncChess} from '@/lib/chess/client';

// Keep passive History read-only. Recheck after subscribing and after reconnect.
export function watchChessHistory(mode:'live'|'async',matchId:string|undefined,id:string|undefined,refresh:()=>Promise<void>){
 let active=true;
 const update=coalescedRefresh(async()=>{if(active)await refresh();});
 const resume=()=>{if(!document.hidden)void update();};
 const live=mode==='live';
 const filter=live&&id?'dealer_game_id=eq.'+id:(live?'game_id':'match_id')+'=eq.'+matchId;
 const channel=supabase.channel('chess-history:'+crypto.randomUUID())
  .on('postgres_changes',{event:'*',schema:'public',table:live?'chess_revisions':'delayed_match_updates',filter},resume)
  .subscribe(status=>{if(status==='SUBSCRIBED')resume();});
 window.addEventListener('online',resume);
 window.addEventListener('pageshow',resume);
 document.addEventListener('visibilitychange',resume);
 return ()=>{
  active=false;
  void supabase.removeChannel(channel);
  window.removeEventListener('online',resume);
  window.removeEventListener('pageshow',resume);
  document.removeEventListener('visibilitychange',resume);
 };
}

export function useReopenedChess(matchId:string,id?:string,revision?:number){
 const [reopened,setReopened]=useState('');
 useEffect(()=>{
  if(!id||!isUuid(id)||!isUuid(matchId)||revision===undefined)return;
  let active=true;
  const stop=watchChessHistory('async',matchId,id,async()=>{
   try{
    const current=await inspectAsyncChess(id);
    if(active&&current.id===id&&current.identity.sessionId===matchId&&current.revision>revision&&current.adminUndoId)
     setReopened(id);
   }catch{/* The next subscription or reconnect retries the read. */}
  });
  return ()=>{active=false;stop();};
 },[matchId,id,revision]);
 return !!id&&reopened===id;
}
