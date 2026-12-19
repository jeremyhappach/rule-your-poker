import {useEffect,useRef,useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
import {createAuthoritativeSubscription,retireAcknowledgedCommand,scheduleAuthoritativeBoundary} from '@/lib/authoritativeSubscription';
import {type Position,type Intent,type Mode,validSnapshot} from './projection';

interface Request {revision:number;request:string;intent:Intent}
export function useBackgammon(id:string,user:string,mode:Mode,matchId?:string){
  const [view,setView]=useState<Position|null>(null);
  const [connected,setConnected]=useState(false),[pending,setPending]=useState(false),[error,setError]=useState('');
  const actions=useRef<{send:(intent:Intent)=>void;recover:()=>void;refresh:()=>void}>();
  useEffect(()=>{
    const key=`backgammon:1:${mode}:${id}:${user}`;
    let active=true,busy=false,latest:Position|null=null,aborting:AbortController|undefined;
    setView(null);setConnected(false);setPending(!!sessionStorage.getItem(key));setError('');
    const call=async(c?:Request,signal?:AbortSignal)=>{
      const args={p_id:id,p_mode:mode,...(c?{p_revision:c.revision,p_request:c.request,p_intent:c.intent}:{})};
      let query=supabase.rpc('backgammon_turn' as never,args as never);
      if(signal)query=query.abortSignal(signal);
      const {error,data}=await query;
      if(error)throw error;
      return data as unknown as Position;
    };
    const apply=(next:Position)=>{
      if(!active||!validSnapshot(latest,next,id,user,mode,matchId))return false;
      latest=next;
      setView(next);
      if(!sessionStorage.getItem(key)||busy)setError('');
      return true;
    };
    const resolve=async()=>{
      const raw=sessionStorage.getItem(key);
      if(!raw||busy||!active)return;
      busy=true;setPending(true);
      const controller=new AbortController();
      aborting=controller;
      const limit=setTimeout(()=>controller.abort(),12000);
      try{
        const result=await call(JSON.parse(raw),controller.signal);
        if(!active)return;
        if(apply(result)||latest&&latest.revision>result.revision)retireAcknowledgedCommand(key,raw);
        else setError('Position changed. Reconnect to continue.');
      }catch(e){
        if(!active)return;
        if(e instanceof SyntaxError||/backgammon:/.test((e as Error).message)){
          retireAcknowledgedCommand(key,raw);
          setError('Restoring the latest position…');
          void channel.refresh();
        }else setError('Move unconfirmed. Reconnect to retry.');
      }finally{
        clearTimeout(limit);busy=false;
        if(active)setPending(!!sessionStorage.getItem(key));
      }
    };
    const channel=createAuthoritativeSubscription<Position>({
      subscribe:(refresh,status)=>{
        const live=mode==='live';
        const sub=supabase.channel('backgammon:'+id+':'+crypto.randomUUID()).on('postgres_changes',{
          event:'*',schema:'public',table:live?'backgammon_revisions':'delayed_match_updates',
          filter:live?'dealer_game_id=eq.'+id:'user_id=eq.'+user
        },refresh).subscribe(s=>status(s==='SUBSCRIBED'));
        return ()=>{void supabase.removeChannel(sub);};
      },
      load:()=>call(),apply,connected:setConnected,interrupt:()=>setConnected(false),
      error:()=>setError('Connection interrupted.'),recoverPending:resolve
    });
    actions.current={
      recover:()=>void channel.recover(true),refresh:()=>void channel.refresh(),
      send:intent=>{
        if(!channel.isReady()||!latest?.canAct||sessionStorage.getItem(key)||busy)return;
        sessionStorage.setItem(key,JSON.stringify({revision:latest.revision,request:crypto.randomUUID(),intent}));
        void resolve();
      }
    };
    return ()=>{active=false;aborting?.abort();channel.dispose();actions.current=undefined;};
  },[id,user,mode,matchId]);
  const boundary=view?.terminal?.deadline??view?.expiresAt;
  useEffect(()=>{
    if(!view||view.finished||view.paused||!boundary)return;
    return scheduleAuthoritativeBoundary(boundary-view.serverAt,()=>actions.current?.refresh());
  },[boundary,view?.finished,view?.paused,view?.revision,id]);
  return {view,connected,pending,error,act:(intent:Intent)=>actions.current?.send(intent),reconnect:()=>actions.current?.recover()};
}
