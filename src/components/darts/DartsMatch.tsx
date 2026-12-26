import {useEffect,useRef,useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {supabase} from '@/integrations/supabase/client';
import {FullscreenGameShell} from '@/lib/canonicalShell/FullscreenGameShell';
import {arcadeRequest} from '@/lib/arcade/client';
import {platformAudio} from '@/lib/audio/platformAudio';
import {mountThrows} from '../arcadeThrows/surface.mjs';
import '../arcadeThrows/throws.css';

type MatchView={id:string;seq:number;variant:string;matchId?:string;stake?:number;waiting:boolean;paused:boolean;result:string|null;
 card:{score:number};rival:{score:number};table?:unknown};
type Props={id:string;userId:string;matchId?:string;onView:(v:MatchView)=>void;onPresented:(v:MatchView)=>void;onExit?:()=>void};

export function DartsBoard(props:Props){
 const {id,userId,matchId}=props;
 const current=useRef(props),node=useRef<HTMLDivElement>(null);
 current.current=props;
 useEffect(()=>{
  const mode=matchId?'async':'live';
  let channel:ReturnType<typeof supabase.channel>|undefined;
  const request=async(cmd:Record<string,unknown>)=>{
   const v=await arcadeRequest<MatchView>({...cmd,game:'darts',multiplayer:true,id,mode});
   if(v.id!==id||v.matchId!==matchId)throw Error('Match changed. Reopen Bullseye.');
   return v;
  };
  const unmount=mountThrows(node.current!,{game:'darts',runId:id,userId,request,platformAudio,
   exit:()=>current.current.onExit?.(),setFormat:()=>{},setVersion:()=>{},fast:()=>false,
   match:{
    async:!!matchId,
    snapshot:(v:MatchView)=>current.current.onView(v),
    presented:(v:MatchView)=>current.current.onPresented(v),
    subscribe(wake:()=>void){
     if(matchId)return;
     channel=supabase.channel('darts-'+id+'-'+userId)
      .on('postgres_changes',{event:'*',schema:'public',table:'hill_match_signal',filter:'user_id=eq.'+userId},wake)
      .subscribe(status=>{if(status==='SUBSCRIBED')wake();});
    }
   }});
  return ()=>{unmount();if(channel)void supabase.removeChannel(channel);};
 },[id,userId,matchId]);
 return <div className="throw-surface" ref={node}/>;
}

export default function AsyncDarts({childId,matchId,userId}:{childId:string;matchId:string;userId:string}){
 const [view,setView]=useState<MatchView>();
 const navigate=useNavigate(),home='/delayed/'+matchId;
 const leave=()=>navigate(home,{replace:true});
 return <main className="arcade-run" data-shell-presentation-mode="fullscreen">
  <FullscreenGameShell className="throw-shell" title="Bullseye" description={view?view.variant+' · $'+view.stake:''}
   activeTab="cards" setActiveTab={()=>{}} panel={null} navigation={<Link to={home}>Match home</Link>}>
   <DartsBoard id={childId} {...{userId,matchId}} onView={setView} onPresented={v=>{if(v.waiting||v.result)leave();}} onExit={leave}/>
  </FullscreenGameShell>
 </main>;
}
