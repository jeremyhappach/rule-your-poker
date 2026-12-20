import {useMegaFast} from './useMegaFast';
import type {HoleEnvelope} from '@/lib/megaCardGolf/fast';
import {useEffect,useRef,useState} from 'react';
import {CourseClubhouse} from './CourseClubhouse';

import {CourseSelection,type ScoreRow} from '@/components/megaCardGolf/CourseSelection';
import {MegaCardGolfGame} from '@/components/megaCardGolf/MegaCardGolfGame';
import {acceptView,type Intent,type MegaView} from '@/lib/megaCardGolf/engine';
import type {CourseConfig,CourseId} from '@/lib/megaCardGolf/config';
import {AudioManager} from '@/lib/audio/audioManager';
import {approvedSound} from '@/lib/audio/approvedSounds';
import {isSoundSurfaceVisible} from '@/lib/audio/presentationSound';
import {megaCue} from '@/lib/megaCardGolf/audio';
import {emptyPresentation,reconcilePrediction,receivePresentation,presentationFrame} from '@/lib/megaCardGolf/presentation';
import '@/components/megaCardGolf/megaCardGolf.css';

type Catalog={courses:CourseConfig[];boards:{id:CourseId;rows:ScoreRow[]}[];archives:{config:CourseConfig;rows:ScoreRow[]}[];active:string|null;admission?:boolean;isAdmin?:boolean};
export function MegaArcade({request,audio,userId,preview=false,onBack,subscribe}:{request:<T>(body:object)=>Promise<T>;audio:AudioManager;userId:string;preview?:boolean;onBack?:()=>void;subscribe?:(runId:string,changed:(revision?:number)=>void)=>()=>void}){
 const [catalog,setCatalog]=useState<Catalog|null>(null),[screen,setScreen]=useState<'courses'|'game'|'board'>('courses'),[base,setView]=useState<MegaView|null>(null),[board,setBoard]=useState<CourseId>('sunny-meadows'),[error,setError]=useState(''),[busy,setBusy]=useState(false),[now,setNow]=useState(Date.now()),[sound,setSound]=useState(preview&&localStorage.getItem('mega-preview-sounds')==='true');
 const [presentation,setPresentation]=useState(emptyPresentation);
 const autoDrawAttempt=useRef<string|null>(null),autoDrawInFlight=useRef(false);
 const frame=presentationFrame(presentation,performance.now(),typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
 const clock=useRef({at:Date.now(),received:performance.now()}),lock=useRef(false),refreshQueued=useRef<{revision?:number}|null>(null),refresh=useRef<(revision?:number)=>void>(()=>{}),alive=useRef(true),current=useRef(base);current.current=base;
 const dbRevision=useRef(0),[envelope,setEnvelope]=useState<HoleEnvelope>();
 const fast=useMegaFast(base,screen==='game'?envelope:undefined,userId,now,busy,!error&&screen==='game',batch=>{
  if(!base)return;
  const body={op:'action',runId:base.id,requestId:crypto.randomUUID(),revision:dbRevision.current,hole:base.hole,intent:batch};
  return perform(async()=>{try{receive(await request<MegaView>(body));}catch(e){await restore(base.id);throw e;}});
 });
 const view=fast.view,waiting=fast.blocked||(!fast.local&&busy);
 const pendingIntent=useRef<Intent>(),lastReset=useRef(fast.reset);
 useEffect(()=>{if(fast.reset!==lastReset.current){lastReset.current=fast.reset;setPresentation({latest:base,events:[]});}},[fast.reset,base]);
 useEffect(()=>{
  if(!view||view===base||!fast.local)return;
  const action=pendingIntent.current;pendingIntent.current=undefined;
  setPresentation(old=>receivePresentation(old,view,performance.now(),false,action));
 },[view,base,fast.local]);
 const loadCatalog=async()=>setCatalog(await request<Catalog>({op:'catalog'}));
 const receive=(value:MegaView&{engineRevision?:number;megaFast?:HoleEnvelope},silent=false,intent?:Intent,announceStart=false)=>{
  const {engineRevision,megaFast,...raw}=value;
  if(current.current?.id===value.id&&value.revision<dbRevision.current)return;
  const next=engineRevision===undefined?raw:{...raw,revision:engineRevision};
  const confirmed=current.current,accepted=acceptView(confirmed,next);if(accepted!==next)return;
  dbRevision.current=value.revision;setEnvelope(megaFast);current.current=next;clock.current={at:next.serverAt,received:performance.now()};setNow(next.serverAt);setView(next);
  // Intermediate ACKs cannot rewind locally presented moves. A committed
  // result or timeout always supersedes predictions, even at equal progress.
  if(!megaFast||!fast.local)setPresentation(old=>receivePresentation(reconcilePrediction(old,confirmed,next),next,performance.now(),silent,intent,announceStart));};
 const restore=async(id:string,silent=true)=>{receive(await request<MegaView>({op:'state',runId:id}),silent);};
 const perform=async(fn:()=>Promise<void>,clearError=true)=>{if(lock.current)return;lock.current=true;setBusy(true);if(clearError)setError('');try{await fn();}catch(e){if(alive.current)setError(e instanceof Error?e.message:'Request failed');}finally{lock.current=false;if(alive.current){setBusy(false);const queued=refreshQueued.current;if(queued){refreshQueued.current=null;refresh.current(queued.revision);}}}};
 refresh.current=(revision?:number)=>{
  if(!alive.current||document.hidden)return;
  // Realtime announces commits already delivered by command responses too.
  // Recheck queued notices against the accepted response before taking the input lock.
  if(revision!==undefined&&current.current&&revision<=dbRevision.current)return;
  if(lock.current){
   const queued=refreshQueued.current;
   refreshQueued.current={revision:revision===undefined||queued&&queued.revision===undefined?undefined:Math.max(revision,queued?.revision??revision)};
   return;
  }
  void perform(async()=>{if(current.current&&screen==='game')await restore(current.current.id,false);else await loadCatalog();},false);
 };
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;refreshQueued.current=null;};},[]);
 useEffect(()=>{
  const id=view?.id;if(!id||!subscribe)return;
  return subscribe(id,revision=>{if(current.current?.id===id)refresh.current(revision);});
 },[view?.id,subscribe]);
 useEffect(()=>{const uninstall=preview?audio.install():undefined;if(preview)audio.setUser(userId);void perform(async()=>{await loadCatalog();const id=new URLSearchParams(location.search).get('run');if(id){await restore(id);setScreen('game');}});return uninstall;},[]);
 useEffect(()=>{const refresh=()=>{if(!document.hidden)void perform(async()=>{if(current.current&&screen==='game'){await restore(current.current.id);autoDrawAttempt.current=null;}else await loadCatalog();});};window.addEventListener('focus',refresh);window.addEventListener('online',refresh);document.addEventListener('visibilitychange',refresh);return()=>{window.removeEventListener('focus',refresh);window.removeEventListener('online',refresh);document.removeEventListener('visibilitychange',refresh);};},[screen]);
 useEffect(()=>{
  if(!view||screen!=='game')return;
  const due=view.dueAt;if(due===null)return;
  if(view.status!=='active')return;
  const timer=setTimeout(()=>refresh.current(),Math.max(0,due-view.serverAt)+60);
  return()=>clearTimeout(timer);
 },[view?.id,view?.revision,view?.dueAt,screen]);
 const animating=!!frame?.locked||view?.phase==='scoring';
 useEffect(()=>{if(screen!=='game'||!view||!animating)return;let raf:number;const tick=()=>{setNow(clock.current.at+performance.now()-clock.current.received);raf=requestAnimationFrame(tick);};raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf);},[screen,view?.id,animating]);
 useEffect(()=>{if(screen!=='game'||!frame?.cue?.fresh||document.hidden)return;return audio.request({userId,id:frame.cue.id,expiresAt:performance.now()+megaCue(frame.cue.kind).durationMs+200,cue:megaCue(frame.cue.kind)});},[screen,frame?.cue?.id,audio,userId]);
 const completedReady=view?.status==='completed'&&!frame?.locked&&now>=view.deadline;
 useEffect(()=>{if(screen!=='game'||!completedReady||!view||busy)return;void perform(async()=>{setBoard(view.config.id);setScreen('board');history.replaceState(null,'',location.pathname);await loadCatalog();});},[screen,completedReady,view?.id,busy]);
 const navigate=async(next:'courses')=>{setScreen(next);history.replaceState(null,'',location.pathname);await loadCatalog();};
 const drawKey=view?view.id+'/'+view.hole+'/'+view.revision:null;
 // Reserve the next draw during render, before its effect sets request busy.
 // A failed attempt releases this gate; only explicit recovery can retry it.
 const canScheduleAutoDraw=()=>screen==='game'&&!!view&&!waiting&&(fast.local||!lock.current)&&!error&&!frame?.locked&&!document.hidden
  &&view.status==='active'&&view.phase==='playing'&&view.pending===null&&view.stockRemaining>0
  &&clock.current.at+performance.now()-clock.current.received<view.deadline&&autoDrawAttempt.current!==drawKey;
 const autoDrawScheduled=canScheduleAutoDraw();
 const act=(intent:Intent,automatic=false)=>{if(!current.current||waiting||frame?.locked||(!automatic&&autoDrawScheduled))return;
  if(fast.local&&intent.type!=='abandon'){pendingIntent.current=intent;fast.act(intent);return;}
  if(lock.current)return;autoDrawInFlight.current=automatic;void perform(async()=>{const previous=current.current;if(!previous)return;const body={op:'action',runId:previous.id,requestId:crypto.randomUUID(),revision:dbRevision.current,hole:previous.hole,intent};try{const next=await request<MegaView>(body);receive(next,false,intent);if(next.status==='abandoned'){setBoard(next.config.id);setScreen('board');history.replaceState(null,'',location.pathname);await loadCatalog();}}catch(e){await restore(previous.id);throw e;}finally{autoDrawInFlight.current=false;}});};
 // Automatic input uses the same serialized, revision-checked server action as a tap.
 // Never retry a failed draw at the same revision without explicit recovery.
 useEffect(()=>{
  if(!canScheduleAutoDraw())return;
  autoDrawAttempt.current=drawKey;act({type:'draw'},true);
 },[autoDrawScheduled,drawKey]);
 const startCourse=()=>void perform(async()=>{const next=await request<MegaView>({op:'start',courseId:board,requestId:crypto.randomUUID()});receive(next,false,undefined,true);setScreen('game');history.replaceState(null,'','?run='+next.id);await loadCatalog();});
 const selectedCourse=catalog?.courses.find(c=>c.id===board);
 return <div className="mega-app" data-screen={screen}><header className="mega-topbar"><div className="mega-brand"><span aria-hidden>⚑</span> MEGA CARD GOLF</div><nav aria-label="Mega Card Golf navigation">
 {screen==='courses'&&onBack&&<button onClick={onBack}>Back to Arcade</button>}
 {preview&&screen==='game'&&<button aria-pressed={sound} onClick={()=>{const next=!sound;setSound(next);localStorage.setItem('mega-preview-sounds',String(next));audio.setPreference(userId,next);}}>Sound {sound?'on':'off'}</button>}
 </nav></header>
 {error&&<div role="alert" className="mega-error">{error}<button onClick={()=>void perform(async()=>{if(view&&screen==='game'){await restore(view.id);autoDrawAttempt.current=null;}else await loadCatalog();})}>Reconnect</button></div>}
 {!catalog?<p className="mega-full-board">Loading courses…</p>:<>
 {screen==='courses'&&<>

  <CourseSelection courses={catalog.courses} request={request} busy={busy} onSelect={id=>{setBoard(id);setScreen('board');}}/>
 </>}
  {screen==='board'&&catalog.active&&<div className="mega-resume">Your course is still in progress. <button disabled={busy} onClick={()=>void perform(async()=>{await restore(catalog.active!);setScreen('game');history.replaceState(null,'','?run='+catalog.active);})}>Resume course</button> · <button disabled={busy} onClick={()=>void perform(async()=>{const r=await request<MegaView>({op:'state',runId:catalog.active});await request({op:'action',runId:r.id,requestId:crypto.randomUUID(),revision:r.revision,hole:r.hole,intent:{type:'abandon'}});await loadCatalog();})}>Abandon unranked</button></div>}
 {screen==='game'&&view&&<MegaCardGolfGame onSound={(kind,id,surface)=>audio.present({userId,id:`palette:${kind}:mega:${id}`,cue:isSoundSurfaceVisible(surface)?approvedSound(kind):undefined})} view={frame?.view??view} presentation={frame??undefined} now={now} busy={waiting} autoDrawPending={autoDrawScheduled||autoDrawInFlight.current} canAbandon={view.status==='active'&&!busy&&!fast.buffered} onIntent={act} onExit={()=>act({type:'abandon'})}/>}
 {screen==='board'&&selectedCourse&&<CourseClubhouse course={selectedCourse} archives={catalog.archives.filter(a=>a.config.id===board)} request={request} busy={busy} canStart={selectedCourse.enabled&&catalog.admission!==false} completedScore={view?.status==='completed'&&view.config.id===board?view.score:undefined} onStart={startCourse} onReturn={()=>void perform(()=>navigate('courses'))}/>}
 </>}</div>;
}
