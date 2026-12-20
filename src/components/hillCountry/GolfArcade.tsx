import {useEffect,useRef,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {FullscreenGameShell} from '@/lib/canonicalShell/FullscreenGameShell';
import {arcadeRequest} from '@/lib/arcade/client';
import {GameplaySoundButton} from '@/components/GameplaySoundButton';
import {supabase} from '@/integrations/supabase/client';
import {platformAudio} from '@/lib/audio/platformAudio';
import type {AudioCue} from '@/lib/audio/audioManager';
import {isSoundSurfaceVisible} from '@/lib/audio/presentationSound';
import {mountGolf} from './client.mjs';
import layout from './index.html?raw';
import css from './play.css?inline';
import tee from './tee.avif';
import wide from './wide.avif';
import green from './green.avif';

const request=<T,>(body:Record<string,unknown>)=>arcadeRequest<T>({...body,game:'hill-country'});
const markup=layout.slice(layout.indexOf('<div class="phone"'),layout.indexOf('<script'))
  .replace(' data-canonical-felt-interaction-layer','');
function Board({userId,practice,matches,mode,canPractice}:{userId:string;practice:boolean;matches:boolean;mode:string;canPractice:boolean}){
  const target=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const root=target.current.shadowRoot??target.current.attachShadow({mode:'open'});
    // All markup is static and checked in. Game and leaderboard values use textContent.
    root.innerHTML='<style>'+css+'#hillview{width:100%;height:100%;}#hillview .phone{--top:0px;--bottom:0px;--left:0px;--right:0px}</style><div id="hillview">'+markup+'</div>';
    const key=(id:string)=>'hill-country/'+userId+'/'+(practice?'practice/':matches?'matches/':'')+id;
    const storage={
      setItem:(id:string,v:string)=>localStorage.setItem(key(id),v),
      getItem:(id:string)=>localStorage.getItem(key(id)),
      removeItem:(id:string)=>localStorage.removeItem(key(id))
    };
    let card:string|undefined;
    const drill=async(body:Record<string,unknown>)=>{
      const previous=card;
      const result=await arcadeRequest<{card:string}>({...body,game:'hill-country',practice:true,
        ...(body.op==='practice'||body.op==='preview'?{}:{card:previous})});
      if(body.op!=='read'||previous===card)card=result.card;
      return result;
    };
    const multiplayer=(body:Record<string,unknown>)=>request({...body,multiplayer:true});
    let channel:ReturnType<typeof supabase.channel>|undefined;
    const subscribe=(wake:()=>void)=>{
      channel=supabase.channel('hill-country-'+userId)
        .on('postgres_changes',{event:'*',schema:'public',table:'hill_match_signal',filter:'user_id=eq.'+userId},wake)
        .subscribe(status=>{if(status==='SUBSCRIBED')wake();});
    };
    const sound={
      enabled:()=>platformAudio.getSnapshot().userId===userId&&platformAudio.getSnapshot().enabled===true&&isSoundSurfaceVisible(target.current),
      subscribe:platformAudio.subscribe,
      present(id:string,cue?:AudioCue){
        if(platformAudio.getSnapshot().userId===userId)
          platformAudio.present({userId,id:'hill:'+id,cue:isSoundSurfaceVisible(target.current)?cue:undefined});
      }
    };
    const stop=mountGolf(root,{sound,request:practice?drill:matches?multiplayer:request,
      matches,mode,subscribe:matches?subscribe:undefined,practice,storage,images:{tee,green,wide}});
    return ()=>{stop();if(channel)void supabase.removeChannel(channel);root.replaceChildren();};
  },[userId,practice,matches,mode]);
  return <main className="arcade-run links-shell" data-shell-presentation-mode="fullscreen">
    <style>{'.links-shell .fullscreen-game-actions{display:none}.links-shell .fullscreen-game{padding:0;gap:0}.links-shell .fullscreen-game-toolbar{padding:4px 12px;min-height:44px}.links-shell .fullscreen-game-toolbar a{color:#ffdb8e;display:flex;align-items:center;min-height:44px;padding:0 6px;font-size:14px}'}</style>
    <FullscreenGameShell title="P-Town Links" description={practice?'Practice':matches?mode==='async'?'Async':mode==='live'?'Live':'Matches':'Arcade'} gameplay={false} activeTab="cards"
      setActiveTab={()=>{}} navigation={<nav aria-label="P-Town Links">
        <GameplaySoundButton/>
        <Link to={matches?'/arcade/hill-country':'/arcade/hill-country?matches=1'}>{matches?'Solo':'Live / Async'}</Link>
        {!matches&&canPractice&&<Link to={practice?'/arcade/hill-country':'/arcade/hill-country?practice=1'}>{practice?'Play hole':'Practice'}</Link>}
        <Link to={mode==='async'?'/delayed':mode==='live'?'/':'/arcade'}>{mode?'Lobby':'Arcade'}</Link>
      </nav>} panel={null} announcement={<></>}>
      <div ref={target} style={{position:'absolute',inset:0}}/>
    </FullscreenGameShell>
  </main>;
}
export default function GolfArcade({userId}:{userId:string}){
  const [params]=useSearchParams();
  const [access,setAccess]=useState<{enabled:boolean;practice?:boolean}>();
  useEffect(()=>{
    let active=true;
    request<{enabled:boolean;practice?:boolean}>({op:'access'}).then(value=>{if(active)setAccess(value);},
      ()=>{if(active)setAccess({enabled:false});});
    return ()=>{active=false;};
  },[userId]);
  if(!access)return <main className="arcade-page">Connecting…</main>;
  if(!access.enabled)return <main className="arcade-page"><p>This game is unavailable.</p><Link to="/arcade">Back to Arcade</Link></main>;
  const matches=params.get('matches')==='1';
  const mode=matches?params.get('mode'):null;
  return <Board userId={userId} matches={matches} mode={mode==='live'||mode==='async'?mode:''}
    canPractice={!!access.practice} practice={!!access.practice&&!matches&&params.get('practice')==='1'}/>;
}
