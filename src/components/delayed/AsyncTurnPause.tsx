import {createContext,useContext,useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {Link,useNavigate} from 'react-router-dom';
import {boundedAttempt} from '@/lib/connectivity/attempt';
import {GameplayPauseContext,ResumedSelection} from '@/lib/canonicalShell/GameplayPause';
import {delayedRpc,gameName,type ChildSummary,type Home} from '@/lib/delayed/client';
import './asyncTurnPause.css';

type Detail=Record<string,unknown>;
interface Reply {revision:number;segment:number;draft?:{placements?:unknown;selected?:number|null}}
interface Command {revision:number;label:string;pause:boolean;detail:Detail}
const RequestPause=createContext<((command:Command)=>void)|null>(null);

export function turnLabel(game:string,round?:number){
  if(game==='chess'||game==='ptown-words')return round?'Turn '+round:'Your turn';
  return (game==='mega-card-golf'?'Hole ':'Round ')+(round??1);
}

const timedRounds=new Set(['run21','tri-towers','357-drop','boxdrop','take-two','quintzee','crib-lab','mega-card-golf','chucky-showdown']);
export const hasRoundClock=(game:string)=>timedRounds.has(game);

/** Timers used for entry, animation, scoring or review are not play clocks. */
export function runningRound(game:string,board:unknown,now:number){
  if(!hasRoundClock(game)||!board||typeof board!=='object')return false;
  const b=board as {result?:unknown;phase?:string;status?:string;deadline?:number;due?:number;startedAt?:number;phaseUntil?:number|null;transition?:unknown};
  if(b.result)return false;
  if(game==='chucky-showdown')return ['choose','fold_stay'].includes(b.phase??'')&&typeof b.due==='number'&&now<b.due;
  if(typeof b.deadline!=='number'||!Number.isFinite(b.deadline)||now>=b.deadline)return false;
  if(game==='tri-towers'&&b.phase==='ready')return true;
  if(game==='run21')return typeof b.startedAt==='number'&&Number.isFinite(b.startedAt)&&now>=b.startedAt;
  if(game==='crib-lab')return !b.transition&&b.phaseUntil==null&&['discard','stock','cut','swap'].includes(b.phase??'');
  if(game==='mega-card-golf')return b.status==='active'&&['opening','playing'].includes(b.phase??'');
  return b.phase==='playing';
}

export function TimedTurn({timed,running,revision,label,busy,children}:{
  timed:boolean;running:boolean;revision:number;label:string;busy:boolean;children:ReactNode;
}){
  const send=useContext(RequestPause);
  const action=send&&running?{disabled:busy,pause:(detail:Detail={})=>send({revision,label,pause:true,detail})}:null;
  return <GameplayPauseContext.Provider value={send&&timed?{label,action}:null}>{children}</GameplayPauseContext.Provider>;
}

function PauseScreen({title,status,backTo,action,busy,warning}:{
 title:string;status:string;backTo:string;action?:()=>void;busy:boolean;warning?:string;
}){
 const dialog=useRef<HTMLDialogElement>(null);
 useLayoutEffect(()=>{
   const el=dialog.current!;
   el.showModal();
   return ()=>el.close();
 },[]);
 return createPortal(<dialog className="async-pause-screen" ref={dialog} aria-labelledby="pause-title"
   onCancel={e=>e.preventDefault()}>
   <div>
     <h1 id="pause-title">{title} · {status}</h1>
     <p>The 72-hour turn deadline keeps running.</p>
     {warning&&<p role="alert">{warning}</p>}
     {action&&<button type="button" autoFocus className="delayed-primary" onClick={action}>{warning?'Check turn':'Resume'}</button>}
     {!busy&&<Link className="delayed-secondary" replace to={backTo}>Back to Match</Link>}
   </div>
 </dialog>,document.body);
}

/** Replace the entire game subtree, including its portals, input listeners,
 * playback and auto-actions. Only a confirmed new home can reopen the board. */
export function AsyncTurnPause({child,home,onHome,children}:{
 child:ChildSummary;home:Home;onHome:(value:Home)=>void;children:ReactNode;
}){
 const navigate=useNavigate(),back='/delayed/'+home.id;
 const parked=child.turnPause;
 const [selection,setSelection]=useState<Reply|null>(null);
 const [pending,setPending]=useState<Command|null>(null),[warning,setWarning]=useState('');
 const busy=useRef(false),alive=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
   if(!parked)return;
   const id=setTimeout(()=>navigate(back,{replace:true}),Math.max(0,Date.parse(parked.expiresAt)-home.serverAt));
   return ()=>clearTimeout(id);
 },[parked?.expiresAt,home.serverAt,back,navigate]);
 async function change(command:Command,checkOnly=false){
   if(busy.current)return;
   busy.current=true;setPending(command);setWarning('');
   try{
     let accepted:number|undefined;
     if(!checkOnly){
       const req=crypto.randomUUID();
       try{
         const result=await boundedAttempt(()=>delayedRpc<Reply>('delayed_turn_pause',{
           p_child:child.id,p_request:req,p_revision:command.revision,p_pause:command.pause,p_detail:command.detail,
         }));
         if(!alive.current)return;
         accepted=result.revision;
         setSelection(result.draft?result:null);
       }catch{
         // The write may have committed. Reconcile before showing either state.
       }
     }
     const next=await boundedAttempt(()=>delayedRpc<Home>('delayed_home',{p_match:home.id}));
     if(!alive.current)return;
     const current=next.lineup.find(c=>c.id===child.id);
     if(next.id!==home.id||!current||next.removedAt){navigate(back,{replace:true});return;}
     if(next.revision<home.revision||current.revision<(accepted??child.revision))throw Error('Stale turn');
     onHome(next);
     if(!current.turnPause&&!checkOnly&&command.pause){
       setWarning('Pause was not confirmed. The clock may still be running.');
       return;
     }
     if(!current.turnPause&&(current.terminal&&!current.bonusAvailable||current.playable===false)){
       navigate(back,{replace:true});return;
     }
     setPending(null);
   }catch{
     if(alive.current)setWarning('Could not verify the turn. The clock may still be running.');
   }finally{busy.current=false;}
 }
 if(!pending&&!parked)return <RequestPause.Provider value={change}>
   <ResumedSelection.Provider value={selection?.draft?{...selection,draft:selection.draft}:null}>{children}</ResumedSelection.Provider>
 </RequestPause.Provider>;
 const label=parked?turnLabel(child.game,parked.round):pending!.label;
 const working=!!pending&&!warning;
 const status=working?(pending.pause?'Pausing…':'Resuming…'):parked?'Paused':'Checking turn';
 const action=warning?()=>void change(pending!,true):parked&&!working&&!home.held?
   ()=>void change({revision:parked.revision,pause:false,label,detail:{}}):undefined;
 return <PauseScreen title={gameName(child.game)+' · '+label} status={status} backTo={back}
   action={action} warning={warning} busy={working}/>;
}
