import {useCallback,useEffect,useRef,useState,type CSSProperties} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {arcadeRequest} from '@/lib/arcade/client';
import {supabase} from '@/integrations/supabase/client';
import {GameplaySoundButton} from '@/components/GameplaySoundButton';
import {ArcadeInfo} from '@/components/arcade/ArcadeInfo';
import {platformAudio} from '@/lib/audio/platformAudio';
import {charlieCue,charlieSound} from '@/lib/charliesChallenge/audio';
import {HEROES,DIFFICULTIES,STAGES,isDifficulty,type Hero,type Difficulty} from '@/lib/charliesChallenge/rules';
import {type View,type Intent,type Direction} from '@/lib/charliesChallenge/core';
import {VERSION,CHASE_VERSION,VERTICAL_VERSION,LEGACY_VERSION,isRuleset,type Ruleset} from '@/lib/charliesChallenge/rules';
import {keyIntent} from '@/lib/charliesChallenge/gestures';
import {useGameplayGestures} from './useGameplayGestures';
import {AnimatedGameplay} from './AnimatedGameplay';
import {preloadGameplayArt} from './GameplayArt';
import {BUILD_IDENTITY} from '@/lib/buildIdentity';
import {fetchPublishedBuildManifest} from '@/lib/releaseVersion/releaseManifest';
import {isBuildCurrent} from '@/lib/releaseVersion/releasePublication';
import './charliesChallenge.css';

type Board={admission:boolean;activeRun:string|null;personalBest:number|null;self:{rank:number;score:number}|null;rows:{runId:string;name:string;rank:number;score:number;completedAt:string}[]};
async function needsGameRefresh(){return import.meta.env.PROD&&!isBuildCurrent(BUILD_IDENTITY.buildSha,(await fetchPublishedBuildManifest()).buildId);}
type Request=<T>(body:object)=>Promise<T>;
const defaultRequest:Request=body=>arcadeRequest({...body,game:'charlies-challenge'});
const art='/charlies-challenge/';
function HeroArt({hero}:{hero:Hero}){const x={blue:1120,red:420,purple:55,orange:820}[hero];return <svg className="cc-hero-art" viewBox={`${x} 0 500 941`} aria-hidden="true"><image href={art+'Turtle_Hero_Lineup.jpg'} width="1672" height="941"/></svg>;}
export function CharliesChallengePage({userId,runId,request=defaultRequest,basePath='/arcade',restricted=false}:{userId:string;runId?:string;request?:Request;basePath?:string;restricted?:boolean}){
 const navigate=useNavigate(),[hero,setHero]=useState<Hero>('blue'),[difficulty,setDifficulty]=useState<Difficulty>('standard'),[period,setPeriod]=useState<'30'|'all'>('30'),[board,setBoard]=useState<Board|null>(null),[view,setView]=useState<View|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[pose,setPose]=useState(''),[boardVersion,setBoardVersion]=useState<Ruleset>(VERSION),[admission,setAdmission]=useState(false),[localDodge,setLocalDodge]=useState<{id:string;phaseAt:number;cycle:number;direction:Direction;at:number}|null>(null);
 const current=useRef<View|null>(null),alive=useRef(true),busyRef=useRef(false),generation=useRef(0),anchor=useRef({server:0,local:0}),startId=useRef<string|null>(null),lastEvent=useRef<number|null>(null),audioStops=useRef(new Set<()=>void>());
 const [mathDifficulty,setMathDifficulty]=useState<Difficulty>('standard'),[defaultsReady,setDefaultsReady]=useState(false),[defaultsError,setDefaultsError]=useState(''),[defaultsAttempt,setDefaultsAttempt]=useState(0);
 useEffect(()=>{if(runId)return;let active=true;setDefaultsReady(false);setDefaultsError('');void request<{mathDifficulty:Difficulty;gameplayDifficulty:Difficulty}>({op:'defaults'}).then(d=>{if(!isDifficulty(d?.mathDifficulty)||!isDifficulty(d?.gameplayDifficulty))throw Error('invalid defaults');if(active){setMathDifficulty(d.mathDifficulty);setDifficulty(d.gameplayDifficulty);setDefaultsReady(true);}}).catch(()=>{if(active)setDefaultsError('Could not load saved difficulty.');});return()=>{active=false;};},[runId,request,userId,defaultsAttempt]);
 const [updateRequired,setUpdateRequired]=useState(false);
 const accept=useCallback((next:View,recovery=false)=>{
  if(!alive.current||next.owner!==userId||!isRuleset(next.ruleset)||runId&&next.id!==runId)return;
  const previous=current.current;if(previous?.id===next.id&&next.revision<previous.revision)return;
  if(previous?.id===next.id&&next.revision===previous.revision){const {serverAt:a,...old}=previous,{serverAt:b,...fresh}=next;if(JSON.stringify(old)!==JSON.stringify(fresh)){setError('State changed unexpectedly. Reconnect to recover.');return;}}
  anchor.current={server:next.serverAt,local:performance.now()};current.current=next;setView(next);setError('');
  if(!recovery&&lastEvent.current!==null&&next.eventId!==lastEvent.current&&!document.hidden){const sound=charlieSound(previous,next);if(sound){const cue=charlieCue(sound),stop=platformAudio.request({userId,id:`charlie:${next.id}:${next.eventId}`,expiresAt:performance.now()+cue.durationMs+250,cue});audioStops.current.add(stop);}}
  lastEvent.current=next.eventId;
 },[userId,runId]);
 const refresh=useCallback(async(recovery=false)=>{if(!runId||busyRef.current)return;const epoch=generation.current;try{const v=await request<View>({op:'state',runId});if(epoch===generation.current){if(!current.current&&v.status!=='active'){navigate(basePath+'/charlies-challenge',{replace:true});return;}accept(v,recovery);}}catch(e){if(alive.current)setError(e instanceof Error?e.message:'Connection interrupted.');}},[runId,request,accept,navigate,basePath]);
 useEffect(()=>{alive.current=true;const release=platformAudio.acquireGameplay();return()=>{alive.current=false;generation.current++;release();audioStops.current.forEach(stop=>stop());};},[]);
 useEffect(()=>{generation.current++;current.current=null;setView(null);setPose('');setLocalDodge(null);lastEvent.current=null;setError('');if(runId)void refresh();},[runId,refresh]);
 useEffect(()=>{
  if(runId)return;let active=true,sequence=0;setBoard(null);
  const load=async()=>{const ticket=++sequence;try{
   const b=await request<Board>({op:'leaderboard',difficulty,gameplayDifficulty:difficulty,mathDifficulty,window:period,version:boardVersion});
   const update=boardVersion===VERSION&&!b.admission?await needsGameRefresh().catch(()=>false):false;
   if(active&&ticket===sequence){setBoard(b);if(boardVersion===VERSION){setAdmission(b.admission);setUpdateRequired(update);}setError('');}
  }catch(e){if(active&&ticket===sequence)setError(e instanceof Error?e.message:'Could not check availability. Try again.');}};
  const resume=()=>{if(!document.hidden)void load();};void load();
  window.addEventListener('focus',resume);window.addEventListener('online',resume);window.addEventListener('app:page-resumed',resume);document.addEventListener('visibilitychange',resume);
  return()=>{active=false;window.removeEventListener('focus',resume);window.removeEventListener('online',resume);window.removeEventListener('app:page-resumed',resume);document.removeEventListener('visibilitychange',resume);};
 },[runId,difficulty,mathDifficulty,period,boardVersion,request]);
 useEffect(()=>{if(!runId)return;const recover=()=>{audioStops.current.forEach(stop=>stop());audioStops.current.clear();if(!document.hidden)void refresh(true);};window.addEventListener('online',recover);window.addEventListener('focus',recover);document.addEventListener('visibilitychange',recover);
 const channel=request===defaultRequest?supabase.channel('charlie:'+runId+':'+crypto.randomUUID()).on('postgres_changes',{event:'UPDATE',schema:'public',table:'arcade_revisions',filter:'run_id=eq.'+runId},()=>{void refresh();}).subscribe():null;
 return()=>{window.removeEventListener('online',recover);window.removeEventListener('focus',recover);document.removeEventListener('visibilitychange',recover);if(channel)void supabase.removeChannel(channel);};},[runId,refresh,request]);
 useEffect(()=>{if(!view||view.deadline===null||view.status!=='active'||busy)return;const timer=setTimeout(()=>void refresh(),Math.max(25,view.deadline-(anchor.current.server+performance.now()-anchor.current.local)+30));return()=>clearTimeout(timer);},[view?.revision,view?.deadline,busy,refresh]);
 const act=useCallback(async(intent:Intent)=>{
  const previous=current.current;if(!previous||busyRef.current||document.hidden||!navigator.onLine)return;
  if(intent.type==='attack'&&(previous.cue!=='open'||(previous.ruleset===VERSION?previous.lastAttackAt!==undefined&&anchor.current.server+performance.now()-anchor.current.local-previous.lastAttackAt<previous.config.rules.attackGapMs!:previous.attackedCycle===previous.cycle)))return;
  busyRef.current=true;setBusy(true);const epoch=generation.current;platformAudio.unlock();
  if(intent.type==='dodge'&&intent.direction)setLocalDodge({id:previous.id,phaseAt:previous.phaseAt,cycle:previous.cycle,direction:intent.direction,at:anchor.current.server+performance.now()-anchor.current.local});
  if(['jump','duck','dodge','attack'].includes(intent.type))setPose(intent.type==='dodge'&&intent.direction?'dodge-'+intent.direction:intent.type);
  const body={op:'action',runId:previous.id,requestId:crypto.randomUUID(),revision:previous.revision,phaseKey:previous.phase+':'+previous.phaseAt,intent};
  try{const next=await request<View>(body);if(epoch===generation.current){accept(next);if(next.status==='abandoned')navigate(basePath+'/charlies-challenge');}}
  catch(e){if(epoch===generation.current){if(!(e instanceof Error&&/arcade:(wait_for_opening|invalid_dodge|stale_action|illegal_action)/.test(e.message)))setError('Connection interrupted. Reconnecting…');try{accept(await request<View>({op:'state',runId:previous.id}),true);}catch{setError('Connection interrupted. Reconnect to continue.');}}}
  finally{busyRef.current=false;if(alive.current){setBusy(false);setPose('');}}
 },[accept,request,navigate,basePath]);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.repeat||confirm||e.target instanceof Element&&e.target.closest('input,select,button,a,[role="dialog"],[contenteditable="true"]'))return;const v=current.current;if(!v)return;const intent=keyIntent(v,e.code);if(intent){e.preventDefault();void act(intent);}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[act,confirm]);
 const gestures=useGameplayGestures(view,intent=>{void act(intent);},!busy&&!error&&!confirm);
 async function start(){
  if(busyRef.current||!defaultsReady)return;busyRef.current=true;setBusy(true);setError('');platformAudio.unlock();
  try{
   // Admission from a previously loaded leaderboard cannot permanently block entry.
   const fresh=await request<Board>({op:'leaderboard',difficulty,gameplayDifficulty:difficulty,mathDifficulty,window:period,version:VERSION});
   setAdmission(fresh.admission);
   if(fresh.activeRun){navigate(basePath+'/charlies-challenge/run/'+fresh.activeRun);return;}
   if(!fresh.admission){const update=await needsGameRefresh();setUpdateRequired(update);if(!update)setError('New adventures are temporarily unavailable. Try checking again.');return;}
   setUpdateRequired(false);await preloadGameplayArt(hero);startId.current??=crypto.randomUUID();
   const v=await request<View>({op:'start',requestId:startId.current,hero,gameplayDifficulty:difficulty,mathDifficulty,version:VERSION});navigate(basePath+'/charlies-challenge/run/'+v.id);
  }catch(e){setError(e instanceof Error?e.message:'Unable to start.');}finally{busyRef.current=false;setBusy(false);}
 }
 const back=()=>navigate(basePath+'/charlies-challenge');
 const stage=view?STAGES[view.stage]:STAGES[0];
 const vertical=!!view;
 const dodge=view&&localDodge?.id===view.id&&localDodge.phaseAt===view.phaseAt&&localDodge.cycle===view.cycle?localDodge:null;
 return <main className="cc-app" style={{'--cc-accent':HEROES.find(h=>h.id===(view?.config.hero??hero))!.color} as CSSProperties}>
  <nav className="cc-nav"><Link to={basePath}>← {basePath==='/kids'?'Kids Arcade':'Arcade'}</Link><span>CHARLIE’S CHALLENGE</span><div><ArcadeInfo game="charlies-challenge" name="Charlie’s Challenge"/>{!restricted&&<GameplaySoundButton/>}{view?.status==='active'&&<button onClick={()=>setConfirm(true)}>Exit</button>}</div></nav>
  {error&&<div className="cc-error" role="alert">{error} <button onClick={()=>runId?void refresh():back()}>Reconnect</button></div>}
  {!runId&&defaultsError&&<div className="cc-error" role="alert">{defaultsError} <button onClick={()=>setDefaultsAttempt(n=>n+1)}>Retry settings</button></div>}
  {!runId?<section className="cc-select">
   <header><span className="cc-kicker">ONE CITY. FOUR HEROES. YOUR CHALLENGE.</span><h1>Charlie’s<br/><em>Challenge</em></h1><p>A sharp mind opens the way. A brave heart finishes the journey.</p></header>
   <h2 className="cc-choose-heading">Choose your hero</h2><div className="cc-difficulties"><label>Math Difficulty<select aria-label="Math Difficulty" value={mathDifficulty} disabled={busy||!defaultsReady} onChange={e=>{setMathDifficulty(e.target.value as Difficulty);startId.current=null;}}>{Object.entries(DIFFICULTIES).map(([id,d])=><option key={id} value={id}>{d.label}</option>)}</select></label><label>Gameplay Difficulty<select aria-label="Gameplay Difficulty" value={difficulty} disabled={busy||!defaultsReady} onChange={e=>{setDifficulty(e.target.value as Difficulty);startId.current=null;}}>{Object.entries(DIFFICULTIES).map(([id,d])=><option key={id} value={id}>{d.label}</option>)}</select></label></div><p className="cc-difficulty-help">Math: numbers &amp; puzzles · Gameplay: moves &amp; bosses</p>
   <div className="cc-heroes">{HEROES.map(h=><button key={h.id} className="cc-hero-choice" aria-pressed={hero===h.id} onClick={()=>{setHero(h.id);startId.current=null;}} style={{'--hero-color':h.color} as CSSProperties}><HeroArt hero={h.id}/><span><strong>{h.name}</strong><small>{h.gear}</small></span></button>)}</div>
   <div className="cc-launch"><p>100% energy · 3 lives · No timer on questions</p>{updateRequired&&<p role="status">An update is ready. Refresh to start a new adventure.</p>}{board?.activeRun?<button className="cc-primary" onClick={()=>navigate(basePath+'/charlies-challenge/run/'+board.activeRun)}>Resume your adventure →</button>:<button className="cc-primary" disabled={busy||!defaultsReady&&!runId} onClick={()=>updateRequired?window.location.reload():void start()}>{busy?'Opening the city…':updateRequired?'Refresh game':board&&!admission?'Check availability':'Begin the challenge →'}</button>}</div>
   <details className="cc-leaderboard"><summary>Hall of heroes · Play: {DIFFICULTIES[difficulty].label}{boardVersion===VERSION?` · Math: ${DIFFICULTIES[mathDifficulty].label}`:''}{board?.personalBest!=null?` · Personal best ${board.personalBest.toLocaleString()}`:''}</summary><div className="cc-periods"><label>Records <select aria-label="Record version" value={boardVersion} onChange={e=>setBoardVersion(e.target.value as Ruleset)}><option value={VERSION}>Current</option><option value={CHASE_VERSION}>Previous long routes</option><option value={VERTICAL_VERSION}>Previous routes</option><option value={LEGACY_VERSION}>Legacy</option></select></label>{(['30','all'] as const).map(p=><button key={p} aria-pressed={p===period} onClick={()=>setPeriod(p)}>{p==='30'?'Last 30 days':'All time'}</button>)}</div>{!board?<p>Loading…</p>:board.rows.length?<table><thead><tr><th>Rank</th><th>Hero</th><th>Score</th></tr></thead><tbody>{board.rows.map(r=><tr key={r.runId}><td>{r.rank}</td><td>{r.name}</td><td>{r.score.toLocaleString()}</td></tr>)}</tbody></table>:<p>Be the first to save the city.</p>}{board?.self&&<p>Your best entry: #{board.self.rank} · {board.self.score.toLocaleString()}</p>}<p>Victories only. Each math and gameplay combination has its own current leaderboard.</p></details>
  </section>:!view?<div className="cc-loading" role="status">Lighting up the city…</div>:<section className="cc-game" data-phase={view.phase} data-layout={vertical?"vertical":"legacy"}>
   <div className="cc-hud"><div><span>ENERGY</span><meter min={0} max={100} value={view.energy} aria-label="Energy"/><strong>{view.energy}%</strong></div><div><span>LIVES</span><strong aria-label={`${view.lives} lives`}>{'♥'.repeat(view.lives)}<i>{'♡'.repeat(3-view.lives)}</i></strong></div><div><span>BOSSES</span><strong>{view.bosses} / 3</strong></div><div><span>SCORE</span><strong>{view.score.toLocaleString()}</strong></div></div>
   <div {...gestures} className={'cc-scene cc-location-'+view.stage} data-canonical-felt-interaction-layer data-gesture-phase={view.phase} style={{isolation:'isolate'}}>
    <AnimatedGameplay view={view} anchor={anchor} pose={pose} direction={dodge?.direction} dodgedAt={dodge?.at}/><div className="cc-atmosphere"/><div className="cc-location"><span>Play: {DIFFICULTIES[view.config.difficulty].label} · Math: {DIFFICULTIES[view.config.mathDifficulty??view.config.difficulty].label}</span><strong>{stage.name}</strong></div>
    {view.phase==='question'?<div className="cc-question" key={view.question.id}><span className="cc-kicker">{view.mistakes?'A FRESH QUESTION. YOU’VE GOT THIS.':'UNLOCK THE WAY'}</span><h2>{view.question.text}{view.question.text.includes('?')?'':' = ?'}</h2><p>Answer to reach {stage.boss}.</p><div className="cc-answers">{view.question.choices.map(n=><button key={n} disabled={busy||!defaultsReady&&!runId} onClick={()=>void act({type:'answer',value:n,questionId:view.question.id})}>{n}</button>)}</div><small>Take your time. There’s no rush.</small></div>:null}
    {view.phase==='retry'&&<div className="cc-message"><span className="cc-kicker">GET BACK UP</span><h2>Another chance.</h2><p>Energy restored. {view.lives} {view.lives===1?'life':'lives'} left.</p><p>Your defeated bosses stay defeated.</p></div>}
    {['victory','game_over'].includes(view.phase)&&<div className={'cc-message cc-finale '+(view.phase==='victory'?'cc-victory':'')}><span className="cc-kicker">{view.phase==='victory'?'THREE BOSSES. ONE INCREDIBLE HERO.':'EVERY HERO STARTS SOMEWHERE'}</span><h2>{view.phase==='victory'?'City saved.':'Try again, hero.'}</h2><p>{view.phase==='victory'?'Charlie’s Challenge · COMPLETE':'Your next adventure starts with a fresh question.'}</p><strong className="cc-final-score">{view.score.toLocaleString()}</strong><p>{view.phase==='victory'?'You outsmarted the gates and stood up to Jack.':'You cleared '+view.bosses+' of 3 bosses.'}</p><button className="cc-primary" onClick={back}>{view.phase==='victory'?'Hall of heroes & play again':'Restart from the beginning'}</button></div>}
   </div>
   <div className="cc-controls" aria-label="Game controls">{view.phase==='chase'?<p>Swipe <b>↑ Jump</b> · <b>↓ Duck</b>{view.ruleset===VERSION&&<> · <b>← / → Move</b></>}<small>Keyboard: arrow keys · Space to jump</small></p>:view.phase==='battle'?<p>Swipe <b>← / → Dodge</b> · <b>↑ Attack on green</b><small>Follow the current prompt · Keyboard: arrows / A</small></p>:<p role="status">{view.phase==='question'?'Think first. Then make your move.':view.phase==='entrance'?'Swipe to dodge the warning. Swipe up on the attack prompt.':view.phase==='defeat'?'Victory looks good on you.':'Charlie’s Challenge'}</p>}</div>
  </section>}
  {confirm&&<div className="cc-confirm" role="alertdialog" aria-modal="true" aria-labelledby="cc-exit-title"><div><h2 id="cc-exit-title">Leave this adventure?</h2><p>This ends your run without a leaderboard score.</p><button onClick={()=>setConfirm(false)}>Keep playing</button><button onClick={()=>{setConfirm(false);void act({type:'abandon'});}}>End run</button></div></div>}
 </main>;
}
