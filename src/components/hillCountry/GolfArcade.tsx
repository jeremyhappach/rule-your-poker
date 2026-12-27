import {useEffect,useRef,useState,type RefObject} from 'react';
import {ChevronLeft} from 'lucide-react';
import {ArcadeAbandonButton} from '../arcade/ArcadeAbandonButton';
import './linksHeader.css';
import {Link,Navigate,useSearchParams} from 'react-router-dom';
import {FullscreenGameShell} from '@/lib/canonicalShell/FullscreenGameShell';
import {arcadeRequest} from '@/lib/arcade/client';
import {boundedAttempt} from '@/lib/connectivity/attempt';
import {GameplaySoundButton} from '@/components/GameplaySoundButton';
import {platformAudio} from '@/lib/audio/platformAudio';
import {supabase} from '@/integrations/supabase/client';
import {linksAudio} from './linksAudio';
import {mountGolf} from './client.mjs';
import layout from './index.html?raw';
import css from './play.css?inline';
import {linksAssetURL} from '@/lib/hillCountry/assets.mjs';

const tee=linksAssetURL('tee'),wide=linksAssetURL('wide'),green=linksAssetURL('green');

const request=<T,>(body:Record<string,unknown>)=>{
  const submit=()=>arcadeRequest<T>({...body,game:'hill-country'},{retryTransport:!['begin','finish','stroke'].includes(String(body.op))});
  // Include session lookup and response decoding in the recovery budget.
  return ['read','stroke','begin','finish'].includes(String(body.op))?boundedAttempt(submit):submit();
};
const markup=layout.slice(layout.indexOf('<div class="phone"'),layout.indexOf('<script'))
  .replace(' data-canonical-felt-interaction-layer','');
export interface AsyncBoard {
  childId:string;
  matchId:string;
  request:(input:Record<string,unknown>)=>Promise<unknown>;
  stamp:()=>{revision:number;segment:number}|undefined;
  exit:()=>void;
  afterHole?:(ordinal:number)=>void;
  replayId?:string;
}
type Toolbar={tools:RefObject<HTMLElement>;exit:RefObject<HTMLButtonElement>;setCaption:(title:string)=>void};
type SurfaceProps={asyncBoard?:AsyncBoard;userId:string;practice:boolean;matches:boolean;mode:string};
export interface LiveBoard<T=never> {
  id:string;
  snapshot:(view:T)=>void;
  presented:()=>void;
  pause:(view:T)=>Promise<void>;
}
export function CourseSurface({userId,practice,matches,mode,asyncBoard,liveBoard,toolbar}:SurfaceProps&{liveBoard?:LiveBoard;toolbar?:Toolbar}){
  const target=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const root=target.current.shadowRoot??target.current.attachShadow({mode:'open'});
    // All markup is static and checked in. Game and leaderboard values use textContent.
    root.innerHTML='<style>'+css+'#hillview{width:100%;height:100%;}.phone{--top:0px;--bottom:0px;--left:0px;--right:0px}</style><div id="hillview">'+markup+'</div>';
    if(toolbar){
      root.querySelector('.nav')!.remove();
      root.querySelector<HTMLElement>('.glass')!.style.gridTemplateRows='minmax(0,1fr)';
    }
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
    const sound=linksAudio(userId,target.current);
    const surveyArt=async()=>{
      const {surveyScene}=await import('../../../dev/hill-country/mount-hawley/scene.mjs');
      return surveyScene(linksAssetURL('sky'),linksAssetURL('trees'));
    };
    const stop=mountGolf(root,{sound,userId,liveBoard,surveyArt,
      tools:toolbar?.tools.current,exit:toolbar?.exit.current,setCaption:toolbar?.setCaption,
      request:asyncBoard?.request??(practice?drill:matches?multiplayer:request),asyncBoard,
      matches,mode,subscribe:matches&&!asyncBoard?subscribe:undefined,practice,storage,images:{tee,green,wide}});
    return ()=>{stop();if(channel)void supabase.removeChannel(channel);root.replaceChildren();};
  },[userId,practice,matches,mode,asyncBoard,liveBoard,toolbar]);
  return <div ref={target} style={{position:'absolute',inset:0}}/>;
}
export function Board({userId,practice,matches,mode,canPractice,asyncBoard,kidsCorner=false}:SurfaceProps&{canPractice:boolean;kidsCorner?:boolean}){
  const tools=useRef<HTMLElement>(null),exit=useRef<HTMLButtonElement>(null);
  const [caption,setCaption]=useState('');
  const toolbar=useRef({tools,exit,setCaption}).current;
  const solo=!matches&&!practice&&!asyncBoard;
  // Kids Arcade owns sound locally. The regular toggle reads and writes account preferences.
  useEffect(()=>{if(kidsCorner)return platformAudio.acquireGameplay();},[kidsCorner]);
  return <main className="arcade-run links-shell" data-shell-presentation-mode="fullscreen">
    <FullscreenGameShell title="P-Town Links" description={caption} gameplay={false} activeTab="cards"
      setActiveTab={()=>{}} navigation={<nav aria-label="Links controls" ref={tools}>
        <Link className="links-home" aria-label={kidsCorner?'Back to Kids Corner':asyncBoard?'Match home':matches?'Back to lobby':'Back to games'}
          to={kidsCorner?'/kids':asyncBoard?'/delayed/'+asyncBoard.matchId:matches?'/':'/arcade'}><ChevronLeft size={24}/></Link>
        <button type="button" id="hvBack" aria-label="Back to courses" hidden>‹</button>
        {!kidsCorner&&<GameplaySoundButton/>}
        <button type="button" id="hvPlan" hidden>Map</button>
        {!kidsCorner&&!asyncBoard&&<span className="links-destinations">
          <Link to={matches?'/arcade/hill-country':'/arcade/hill-country?matches=1&mode=live'}>{matches?'Solo':'Saved Live'}</Link>
          {!matches&&canPractice&&<Link to={practice?'/arcade/hill-country':'/arcade/hill-country?practice=1'}>{practice?'Solo':'Practice'}</Link>}
        </span>}
      </nav>} endControl={solo&&<ArcadeAbandonButton ref={exit} hidden disabled/>} panel={null} announcement={<></>}>
      <CourseSurface {...{userId,practice,matches,mode,asyncBoard,toolbar}}/>
    </FullscreenGameShell>
  </main>;
}
export default function GolfArcade({userId,kidsCorner=false}:{userId:string;kidsCorner?:boolean}){
  const [params]=useSearchParams();
  const [access,setAccess]=useState<{enabled:boolean;practice?:boolean}>();
  useEffect(()=>{
    let active=true;
    request<{enabled:boolean;practice?:boolean}>({op:'access'}).then(value=>{if(active)setAccess(value);},
      ()=>{if(active)setAccess({enabled:false});});
    return ()=>{active=false;};
  },[userId]);
  const matches=!kidsCorner&&params.get('matches')==='1';
  if(matches&&params.get('mode')==='async')return <Navigate to="/delayed" replace/>;
  if(!access)return <main className="arcade-page">Connecting…</main>;
  if(!access.enabled)return <main className="arcade-page"><p>This game is unavailable.</p>{kidsCorner?<Link to="/kids">Back to Kids Corner</Link>:<Link to="/arcade">Back to Arcade</Link>}</main>;
  const canPractice=!kidsCorner&&!!access.practice;
  const mode=matches?'live':'';
  return <Board userId={userId} matches={matches} mode={mode} kidsCorner={kidsCorner}
    canPractice={canPractice} practice={canPractice&&!matches&&params.get('practice')==='1'}/>;
}
