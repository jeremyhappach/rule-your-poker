import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import type {Home} from '@/lib/delayed/client';
import {AsyncScorecard} from './AsyncScorecard';
import {Link,useNavigate} from 'react-router-dom';
import {FullscreenGameShell} from '@/lib/canonicalShell/FullscreenGameShell';
import {arcadeRequest} from '@/lib/arcade/client';
import {supabase} from '@/integrations/supabase/client';
import type {AsyncBoard,LiveBoard} from '../hillCountry/GolfArcade';
import {mountFrolf} from './play.mjs';
import {courses} from './scorecard.mjs';
import {session} from './session.mjs';
import {BRADLEY,TIMBER} from '@/lib/frolf/identity.mjs';
import {linksAssetURL} from '@/lib/hillCountry/assets.mjs';
import {ledgestone,timber} from '@/lib/frolf/rounds.mjs';
import layout from './index.html?raw';
import css from './play.css?inline';

type Params={userId:string;home?:Home;id?:string;asyncBoard?:AsyncBoard;liveBoard?:LiveBoard};
type Run={id:string;phase:string;revision:number;name:string;settings?:{rounds:number;side:string;number?:number}};
const solo=<T,>(body:Record<string,unknown>)=>arcadeRequest<T>({...body,game:'hill-country',frolf:true});
const styles=css.replace(/:root/g,':host').replace(/\bbody\b/g,'.surface')+
 '.surface{padding:0;grid-template-rows:minmax(0,1fr)}.lobby{align-content:start;padding:16px;width:min(100%,440px);height:100%;overflow:auto}.lobby h2{padding:12px 0}.lobby button{width:100%;margin-block:5px}.lobby summary{padding:16px 0}.lobby small{display:block;color:var(--quiet);margin-top:14px}';
const markup=layout.split('<body>')[1].split('<script')[0];

async function abandon(id:string,revision:number){
 if(!window.confirm('Abandon this Arcade round? Your progress will be discarded. No score will be posted. This cannot be undone.'))return false;
 const saved=await solo<Run>({op:'abandon',id,revision});
 if(saved.id!==id||saved.phase!=='abandoned')throw Error('Round changed');
 return true;
}

function lobby(el:HTMLElement,open:(id:string)=>void,notice=''){
 let busy=false;
 const error=(e:Error)=>{
  if(!el.isConnected)return;
  el.replaceChildren();
  const message=document.createElement('p'),retry=document.createElement('button');
  message.textContent=e.message;retry.textContent='Reload rounds';retry.onclick=()=>lobby(el,open);
  el.append(message,retry);
 };
 const start=async({course,rounds,side='front',number=1}:{course:string;rounds:number;side:string;number?:number})=>{
  if(busy||![ledgestone.key,timber.key].includes(course))return;
  busy=true;
  el.querySelectorAll('button').forEach(b=>b.disabled=true);
  try{
   const run=await solo<Run>({op:'create',mode:'arcade',id:crypto.randomUUID(),key:crypto.randomUUID(),
    course:course===ledgestone.key?BRADLEY:TIMBER,rounds,side,tee:0,pin:0,...(rounds===1?{number}:{})});
   if(el.isConnected)open(run.id);
  }catch(e){error(e as Error);}
 };
 el.innerHTML='<h2>Loading courses…</h2>';
 void solo<{games:Run[]}>({op:'lobby'}).then(({games})=>{
  if(!el.isConnected)return;
  const active=games.find(g=>g.phase==='play');
  el.querySelector('h2')!.textContent=active?'Round in progress':'';
  el.querySelector('h2')!.hidden=!active;
  if(notice&&active){const info=document.createElement('p');info.textContent=notice;el.append(info);}
  const add=(g:Run,title:string)=>{
   const b=document.createElement('button');
   const s=g.settings;
   b.textContent=title+' · '+(g.name==='Bradley Park'?'Bradley Park Lower':g.name)+(s?(s.rounds===1?' · Hole '+s.number:' · '+s.rounds+' / '+s.side):'');
   b.onclick=()=>open(g.id);el.append(b);
  };
  if(active){
   add(active,'Resume');
   const stop=document.createElement('button');
   stop.textContent='Abandon';
   stop.onclick=async()=>{
    if(busy)return;
    busy=true;el.inert=true;
    try{
     if(await abandon(active.id,active.revision)&&el.isConnected)lobby(el,open);
    }catch{if(el.isConnected)lobby(el,open,'Couldn’t confirm abandonment. Check your saved round.');}
    finally{busy=false;el.inert=false;}
   };
   el.append(stop);
  }
  else{
   courses(el,{shots:[]},start);
   const link=document.createElement('a');
   link.href=linksAssetURL('bradley');link.download='bradley-ledgestone-2025.json';
   link.style.color='#d5f760';link.textContent='Download adapted course data · ODbL 1.0';
   el.append(link);
  }
  const finished=games.filter(g=>g.phase==='complete');
  if(finished.length){
   const heading=document.createElement('h2');heading.textContent='Completed rounds';el.append(heading);
   finished.forEach(g=>add(g,'Scorecard'));
  }
 }).catch(error);
}

export function FrolfSurface({userId,id,asyncBoard,liveBoard,home}:Params){
 const [slot,setSlot]=useState<HTMLElement|null>(null);
 const child=home?.lineup.find(c=>c.id===asyncBoard?.childId);
 const hasScorecard=!!child;
 const target=useRef<HTMLDivElement>(null),navigate=useNavigate();
 const [generation,reset]=useState(0);
 useEffect(()=>{
  const node=target.current!,root=node.shadowRoot??node.attachShadow({mode:'open'});
  const style=document.createElement('style');style.textContent=styles;
  const frame=document.createElement('div');frame.className='surface';
  root.replaceChildren(style,frame);
  const run=asyncBoard?.childId??liveBoard?.id??id;
  if(!run){
   frame.innerHTML='<section class="lobby" id="sheet"></section>';
   lobby(frame.firstElementChild as HTMLElement,runId=>navigate('/arcade/frolf/run/'+runId));
   return ()=>root.replaceChildren();
  }
  frame.innerHTML=markup;
  // Finish retries belong to the session, after reading the saved attempt.
  const send=asyncBoard?.request??((body:Record<string,unknown>)=>arcadeRequest(
   {...body,game:'hill-country',...(liveBoard?{multiplayer:true}:{frolf:true})},
   {retryTransport:body.op==='read'}));
  let channel:ReturnType<typeof supabase.channel>|undefined;
  const subscribe=(wake:()=>void)=>{
   if(liveBoard)channel=supabase.channel('frolf-'+run+'-'+userId)
    .on('postgres_changes',{event:'*',schema:'public',table:'hill_match_signal',filter:'user_id=eq.'+userId},wake)
    .subscribe(status=>{if(status==='SUBSCRIBED')wake();});
  };
  const onAbandoned=()=>{if(frame.isConnected)navigate('/arcade/frolf',{replace:true});};
  const stop=mountFrolf(root,{userId,liveBoard,asyncBoard,subscribe,scorecard:hasScorecard?setSlot:undefined,
   abandon:asyncBoard||liveBoard?undefined:async(revision:number)=>{
    if(await abandon(run,revision))onAbandoned();
   },
   request:session({id:run,userId,send,asyncBoard,liveBoard,onAbandoned}),
   home:asyncBoard?.exit??(()=>navigate('/arcade/frolf')),remount:()=>reset(n=>n+1)});
  return ()=>{stop();root.replaceChildren();if(channel)void supabase.removeChannel(channel);};
 },[id,userId,asyncBoard,liveBoard,navigate,generation,hasScorecard]);
 return <><div ref={target} style={{position:'absolute',inset:0,overflow:'hidden'}}/>
  {slot&&home&&child&&createPortal(<AsyncScorecard {...{home,child,userId}}/>,slot)}
 </>;
}

export default function FrolfArcade(props:Params){
 return <main className="arcade-run links-shell" data-shell-presentation-mode="fullscreen">
  <style>{'.links-shell .fullscreen-game-actions{display:none}.links-shell .fullscreen-game{padding:0;gap:0}.links-shell .fullscreen-game-toolbar{padding:4px 12px;min-height:44px}.links-shell .fullscreen-game-toolbar a{color:#ffdb8e;padding:10px}'}</style>
  <FullscreenGameShell title="P-Town Frolf" description={props.asyncBoard?'Async':'Arcade'} activeTab="cards" gameplay={false} setActiveTab={()=>{}}
    navigation={props.asyncBoard?<Link to={'/delayed/'+props.asyncBoard.matchId}>Match home</Link>:<Link to="/arcade">Arcade</Link>} panel={null} announcement={<></>}>
   <FrolfSurface {...props}/>
  </FullscreenGameShell>
 </main>;
}
