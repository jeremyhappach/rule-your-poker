import {useEffect,useLayoutEffect,useRef,useState,type PointerEvent} from 'react';
import {createPortal,flushSync} from 'react-dom';
import {ArrowDown} from 'lucide-react';
import {Link,useNavigate} from 'react-router-dom';
import {FullscreenGameShell} from '@/lib/canonicalShell/FullscreenGameShell';
import {supabase} from '@/integrations/supabase/client';
import {arcadeRequest} from '@/lib/arcade/client';
import {describe,free,guide,simulate,validCall,pockets,pocketNames,rails,W,H} from '@/lib/stick/engine.mjs';
import {colors,draw,edge} from './table.mjs';
import {maxZoom,useTableView} from './tableView';
import './stick.css';

type Point=[number,number];
type Board={balls:(Point|null)[];groups:string[]|null;hand:string|null;breaking:boolean;choice?:string};
type Call={ball:number;pocket:number;route:(string|number)[]};
type Shot={actor:string;key:string;seq:number;label:string;before:Board;board:Board;input:{action:string;angle:number;spin:Point;place?:Point;call?:Call}};
type View={id:string;seq:number;turn:number;side:number;visit:number;shots:number;mode:string;paused:boolean;waiting:boolean;submit:boolean;
 board:Board;replay:Shot[];watched:number;delivery?:Shot;latest?:Shot;matchId?:string;stake:number;result?:string;reason?:string;
 table?:{finished:boolean;deadline?:number;pauseVersion:number;players:{name:string}[]}};
type Props={id?:string;mode:'practice'|'live'|'async';userId:string;matchId?:string;onView?:(view:View)=>void;onPresented?:()=>void;onBackToLobby?:()=>void};
type Menu='practice'|'english'|'call'|'routeStart'|'route'|'place'|null;
const zero:Point=[0,0],up=-Math.PI/2;
const empty:Call={ball:0,pocket:-1,route:[]};
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const noop=()=>{};
const ballColor=(n:number)=>colors[n>8?n-8:n];

export function StickBoard(props:Props){
 const {id,mode,userId,matchId}=props,practice=mode==='practice';
 const callbacks=useRef(props);callbacks.current=props;
 const anchor=useRef<HTMLSpanElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 const [layer,setLayer]=useState<HTMLElement|null>(null);
 useLayoutEffect(()=>setLayer(anchor.current?.parentElement?.querySelector<HTMLElement>('[data-canonical-felt-interaction-layer]')??null),[]);
 const [view,setView]=useState<View>(),[still,setStill]=useState<Board>(),[menu,setMenu]=useState<Menu>(null);
 const [angle,setAngle]=useState(up),[power,setPower]=useState(0),[spin,setSpin]=useState<Point>(zero);
 const [call,setCall]=useState<Call>(empty),[off,setOff]=useState(false),[placement,setPlacement]=useState<Point>();
 const [shooter,setShooter]=useState(''),[invalidPlace,setInvalidPlace]=useState(false);
 const [busy,setBusy]=useState(true),[playing,setPlaying]=useState(false),[message,setMessage]=useState('Opening table…'),[error,setError]=useState('');
 const [submitted,setSubmitted]=useState(false);
 const lobbyTimer=useRef<number>();
 function backToLobby(){
  if(lobbyTimer.current===undefined)return;
  window.clearTimeout(lobbyTimer.current);lobbyTimer.current=undefined;
  callbacks.current.onBackToLobby?.();
 }
 useEffect(()=>{
  if(!submitted)return;
  lobbyTimer.current=window.setTimeout(backToLobby,5000);
  return ()=>{window.clearTimeout(lobbyTimer.current);lobbyTimer.current=undefined};
 },[submitted]);
 const dispatch=useRef<(op:string,input?:unknown)=>void>(noop);
 const gesture=useRef<{id:number;kind:string;x:number;y:number;angle:number;power:number}|null>(null);
 const pointer=useRef<number>();
 const camera=useTableView();
 const overhead=camera.reset;
 const board=still??view?.board;
 const called=practice||board?.breaking;
 const valid=!!view&&!!board&&(called||validCall(board,view.side,call));
 const balls=board?.balls.slice();
 if(balls&&placement&&!playing)balls[0]=placement;
 const available=!!view&&!busy&&!view.waiting&&!view.result&&!view.paused&&!error;
 const ready=available&&!view.submit&&!board?.choice;
 const canShoot=ready&&!camera.exploring&&!!balls?.[0]&&valid&&!menu;
 const editingRoute=menu==='routeStart'||menu==='route';
 const editBalls=menu==='call'||editingRoute;
 const canConfirm=ready&&editBalls&&valid&&!off;
 useLayoutEffect(()=>{
  if(!playing)draw(canvas.current,{balls,angle,spin,power,aim:ready,place:menu==='place',head:!practice&&board?.hand==='head',call:called?null:call});
 },[playing,board,placement,angle,spin,power,ready,menu,practice,called,call,layer]);
 useLayoutEffect(()=>{overhead()},[overhead,mode,id,matchId,userId]);
 function reset(){
  overhead();
  setInvalidPlace(false);setMenu(null);setCall(empty);setOff(false);setPower(0);setSpin(zero);setPlacement(undefined);gesture.current=null;
 }
 useEffect(()=>{
  if(!layer)return;
  let active=true,running=false,dirty=false,current:View|undefined,frame=0,deadlineTimer:number|undefined,seen='',lastSeq=-1;
  let closing:{seq:number;visit:number;requestId:string;label:string}|undefined,finished=false;
  setSubmitted(false);
  const request=(op:string,input?:unknown,key?:string)=>arcadeRequest<View>({game:'shootin-stick',mode,id:current?.id??id,op,
   ...(op==='state'?{}:{requestId:key??crypto.randomUUID(),seq:current?.seq,input})});
  // A reconnect can observe the handoff even if its reply never arrived.
  // Never dismiss a newer visit, a spectator's board or an unsubmitted turn.
  function acceptHandoff(v:View){
   if(!closing||v.id!==id||v.matchId!==matchId||v.seq!==closing.seq+1||v.visit!==closing.visit+1||
    v.submit||(!v.waiting&&!v.result))return false;
   finished=true;
   callbacks.current.onView?.(v);
   setView(v);setMessage(closing.label);setSubmitted(true);
   return true;
  }
  const animate=(ms:number,paint:(t:number)=>void)=>new Promise<void>(done=>{
   const start=performance.now();
   const tick=(now:number)=>{
    if(!active)return;
    const progress=clamp((now-start)/ms);
    paint(progress);
    if(progress===1)done();else frame=requestAnimationFrame(tick);
   };
   frame=requestAnimationFrame(tick);
  });
  async function show(shot:Shot,caption:string){
   if(!active||shot.key===seen)return;
   const {before,input}=shot;
   setPlaying(true);setShooter(shot.actor);setStill(before);
   const b=before.balls.slice();
   if(input.place)b[0]=input.place;
   if(input.action==='shot'){
    const {film}=simulate(b,input,true);
    setMessage(caption+(input.call?describe(input.call):practice?'Practice shot':'Break'));
    await animate(shot.actor===userId?140:input.call?1500:800,t=>draw(canvas.current,{balls:b,angle:input.angle,spin:input.spin,call:input.call,aim:true,power:1-t}));
    await animate(Math.max(350,(film.length-1)*1000/60),t=>draw(canvas.current,{balls:film[Math.floor(t*(film.length-1))],call:input.call}));
   }
   if(!active)return;
   setStill(shot.board);setMessage(caption+shot.label);
   draw(canvas.current,{balls:shot.board.balls});
   if(shot.actor!==userId)await animate(850,noop);
   seen=shot.key;
  }
  async function run(op:string,input?:unknown){
   if(!active||finished)return;
   if(running){if(op==='state')dirty=true;return}
   running=true;
   if(op!=='state'||!current)setBusy(true);
   setError('');
   try{
    const v=await request(op,input);
    if(!active||v.seq<lastSeq)return;
    if((id&&v.id!==id)||(matchId&&v.matchId!==matchId))throw Error('Table changed. Reopen your match.');
    if(acceptHandoff(v))return;
    if(closing&&v.seq>closing.seq)closing=undefined;
    const changed=v.seq!==lastSeq;
    // A cancelled pointer or an incoming revision must never fire a shot.
    current=v;lastSeq=v.seq;
    if(changed||v.paused){reset();setBusy(true)}
    callbacks.current.onView?.(v);
    setView(v);
    if(mode==='async'){
     for(let i=v.watched;i<v.replay.length&&active;i++){
      await show(v.replay[i],'Replay '+(i+1)+'/'+v.replay.length+' · ');
      if(!active)return;
      const ack=await request('watch',{watched:i+1});
      if(ack.seq!==v.seq){dirty=true;return}
     }
    }
    // The server closes the entire visit. Submit it even if playback stalls
    // in a background tab. The five seconds only govern the local exit.
    let submission:Promise<View|Error>|undefined;
    if(mode==='async'&&callbacks.current.onBackToLobby&&v.submit&&v.turn===v.side&&!v.waiting&&!v.paused&&!v.result){
     setBusy(true);
     closing??={seq:v.seq,visit:v.visit,requestId:crypto.randomUUID(),label:v.delivery?.label??v.latest?.label??'Turn complete'};
     submission=request('submit',undefined,closing.requestId).catch(e=>e instanceof Error?e:Error('Reconnect to check your turn.'));
    }
    if(changed&&v.delivery)await show(v.delivery,'');
    else if(mode==='live'&&changed&&v.latest&&v.latest.actor!==userId)await show(v.latest,'');
    if(!active)return;
    setStill(undefined);setPlaying(false);
    if(changed){
     const pos=v.board.balls[0];
     setAngle(v.board.breaking||!pos?up:Math.atan2(1000-pos[1],500-pos[0]));
     const previous=v.delivery??v.latest??v.replay.at(-1);
     setMessage(previous?(previous.actor===userId?'':'Opponent · ')+previous.label:
      (v.board.breaking?'Drag to aim · pull back to break':'Drag to aim · pull back to shoot'));
    }
    if(submission){
     const next=await submission;
     if(!active)return;
     if(next instanceof Error)throw next;
     if(!acceptHandoff(next))throw Error('Reconnect to check your turn.');
     return;
    }
    if(v.result){
     callbacks.current.onPresented?.();
     if(mode==='live'&&!v.table?.finished&&v.table?.deadline&&deadlineTimer===undefined){
      deadlineTimer=window.setTimeout(wake,Math.max(0,v.table.deadline-Date.now()));
     }
    }
   }catch(e){
    if(active){cancel();overhead();setPlaying(false);setStill(undefined);setError(e instanceof Error?e.message:'Reopen the table to continue.')}
   }finally{
    running=false;
    if(active){setBusy(false);if(dirty){dirty=false;wake()}}
   }
  }
  const wake=()=>void run('state');
  const visible=()=>{if(!document.hidden)wake()};
  dispatch.current=run;
  const channel=mode==='live'?supabase.channel('stick-'+id+'-'+userId)
    .on('postgres_changes',{event:'*',schema:'public',table:'hill_match_signal',filter:'user_id=eq.'+userId},wake)
    .subscribe(status=>{if(status==='SUBSCRIBED')wake()}):undefined;
  window.addEventListener('online',wake);window.addEventListener('focus',wake);
  document.addEventListener('visibilitychange',visible);wake();
  return ()=>{active=false;cancelAnimationFrame(frame);window.clearTimeout(deadlineTimer);dispatch.current=noop;
   window.removeEventListener('focus',wake);window.removeEventListener('online',wake);document.removeEventListener('visibilitychange',visible);
   if(channel)void supabase.removeChannel(channel)};
 },[layer,mode,id,matchId,userId]);
 function shoot(strength:number){
  if(!canShoot||strength<.025)return;
  // Restore the full table before sending the shot, including on a fast response.
  if(camera.zoom>1)flushSync(overhead);
  dispatch.current('play',{action:'shot',angle,power:strength,spin,place:placement,call:called?undefined:call});
 }
 function editRoute(route:Call['route']){
  setOff(false);setCall({...call,route});setMenu('route');
 }
 function tapBall(n:number){
  if(!editingRoute){setCall({...call,ball:n,route:[n]});return}
  // A rail extends the preselected ball for a bank. An explicit first
  // ball still starts a combination (or reselects the same ball once).
  if(menu==='routeStart'&&!off)editRoute([n]);
  else editRoute([...call.route,off?'o'+n:n]);
 }
 function confirmCall(){
  if(!canConfirm)return;
  // Keep this revision's call for aiming. Only shoot() sends it.
  setMenu(null);
  setMessage(balls?.[0]?'Call confirmed · Aim and pull':'Call confirmed · Place cue ball');
 }
 function down(e:PointerEvent,strip=false){
  if(!e.isPrimary||e.button!==0||!ready||camera.exploring||gesture.current||!canvas.current||!balls)return;
  const r=canvas.current.getBoundingClientRect(),scale=(W+2*edge)/r.width;
  const x=(e.clientX-r.left)*scale-edge,y=(e.clientY-r.top)*scale-edge;
  if(menu==='place'){
   if(!free(balls,[x,y],practice?'any':board?.hand)){setInvalidPlace(true);return}
   setInvalidPlace(false);
   if(practice)dispatch.current('play',{action:'place',place:[x,y]});
   else{setPlacement([x,y]);setMessage('Ball in hand · ready to aim')}
   setMenu(null);return;
  }
  const pocket=pockets.findIndex(([a,b])=>Math.hypot(x-a,y-b)<76);
  if(!called&&!strip&&pocket>=0){
   setCall({...call,pocket});setMessage('Called '+pocketNames[pocket]);return;
  }
  const nearest=balls.map((p,i)=>i&&p?Math.hypot(x-p[0],y-p[1]):Infinity);
  if(!called&&!strip&&Math.min(...nearest)<38&&(!call.ball||menu==='call')){
   tapBall(nearest.indexOf(Math.min(...nearest)));setMessage('Tap the intended pocket');return;
  }
  if(menu||!balls[0])return;
  const dx=x-balls[0][0],dy=y-balls[0][1],u=Math.cos(angle),v=Math.sin(angle);
  const pull=strip||(dx*u+dy*v< -22&&Math.abs(dx*v-dy*u)<58);
  if(pull&&!canShoot){setMenu('call');return}
  e.currentTarget.setPointerCapture(e.pointerId);
  gesture.current={id:e.pointerId,x:e.clientX,y:e.clientY,angle,kind:strip?'strip':pull?'pull':'aim',power:0};
  if(!pull)setAngle(Math.atan2(dy,dx));
 }
 function move(e:PointerEvent){
  const g=gesture.current;if(!g||g.id!==e.pointerId||!canvas.current||!balls?.[0])return;
  const r=canvas.current.getBoundingClientRect(),scale=(W+2*edge)/r.width;
  if(g.kind==='aim'){
   setAngle(Math.atan2((e.clientY-r.top)*scale-edge-balls[0][1],(e.clientX-r.left)*scale-edge-balls[0][0]));
  }else{
   const dx=e.clientX-g.x,dy=e.clientY-g.y;
   const distance=g.kind==='strip'?dy:-dx*Math.cos(g.angle)-dy*Math.sin(g.angle);
   // The canvas rect includes zoom for aiming. Power uses the fixed frame.
   g.power=clamp(distance/(canvas.current.parentElement!.getBoundingClientRect().height*.23));setPower(g.power);
  }
 }
 function cancel(){gesture.current=null;setPower(0)}
 function release(e:PointerEvent){
  const g=gesture.current;
  if(g?.id!==e.pointerId)return;
  cancel();if(g.kind!=='aim')shoot(g.power);
 }
 function english(e:PointerEvent){
  if(pointer.current!==e.pointerId)return;
  const r=e.currentTarget.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/(.42*r.width),y=(e.clientY-r.top-r.height/2)/(.42*r.height);
  const d=Math.max(1,Math.hypot(x,y));setSpin([x/d,y/d]);
 }
 const dot=<i style={{left:(50+42*spin[0])+'%',top:(50+42*spin[1])+'%'}}/>;
 const handlers={onPointerMove:move,onPointerUp:release,onPointerCancel:cancel,onLostPointerCapture:cancel};
 const exploring=ready&&camera.exploring;
 // Consume native gestures on the felt. Otherwise the browser can treat
 // the next tap (for example Freeze Here) as a request to stop a fling.
 useLayoutEffect(()=>{
  const surface=canvas.current;
  if(!surface||!exploring)return;
  const consume=(e:TouchEvent)=>{if(e.cancelable)e.preventDefault()};
  surface.addEventListener('touchstart',consume,{passive:false});
  return ()=>surface.removeEventListener('touchstart',consume);
 },[exploring]);
 const zoomLabel=Number(camera.zoom.toFixed(1))+'×';
 const action=(action:string)=>{setMenu(null);dispatch.current('play',{action})};
 const callText=!call.ball?'Call shot':call.pocket<0?'Ball '+call.ball+' · choose pocket':
  !call.route.length?'Call '+call.ball+' · choose contacts for '+pocketNames[call.pocket]:describe(call);
 const status=view?.paused?'Paused':playing?message:view?.result?(view.reason==='timeout_forfeit'?'Time expired · ':'')+view.result:
  submitted?message+' · Turn sent':view?.submit?message+' · Sending turn…':view?.waiting?'Opponent shooting · '+message:
  editBalls?(!call.ball?'Choose a ball and pocket':callText):
  menu==='place'?(invalidPlace?'Cannot place here · try clear felt':'Tap clear felt')+(board?.hand==='head'&&!practice?' behind the line':''):message;
 const contact=ready&&balls?.[0]&&!menu?guide(balls,angle).first:0;
 return <><span ref={anchor}/>{layer&&createPortal(<div className="stick" data-mode={mode}>
  {!practice&&view&&<div className="stick-players">{[view.side,1-view.side].map((n,i)=><div key={n} data-active={playing?i===(shooter===userId?0:1):!view.result&&n===view.turn}>
   <span>{i?'Opponent':!view.waiting&&!view.result&&!playing&&!view.submit?'Your turn':'You'}</span><b>{board?.groups?.[n]??'OPEN TABLE'}</b></div>)}</div>}
  <div className="stick-stage">
   <div className="stick-frame">
    <canvas width={W+2*edge} height={H+2*edge} ref={canvas} aria-label="8-ball table"
     style={{transform:ready?camera.transform:undefined}} data-exploring={exploring}
     {...(exploring?camera.handlers:{onPointerDown:(e:PointerEvent)=>down(e),...handlers})}/>
   </div>
   {ready&&!menu&&!exploring&&<button className="stick-pull" disabled={!canShoot} aria-label="Pull down for power" onPointerDown={e=>down(e,true)} {...handlers}>
    <i style={{height:power*100+'%'}}/><ArrowDown aria-hidden="true" strokeWidth={2.5}/>
    <span>{power?Math.round(power*100)+'%':'PULL'}</span></button>}
   {!!contact&&<span className="stick-contact" aria-label={'First contact '+contact} style={{background:ballColor(contact)}}><b>{contact}</b></span>}
   {power>0&&<output>{Math.round(100*power)}%</output>}
   {menu&&menu!=='place'&&<div className="stick-pop" role="dialog" aria-label={editingRoute?'route':menu}>
    {menu==='practice'&&<><strong>Practice</strong><button onClick={()=>action('rerack')}>Rerack</button>
     <button onClick={()=>action('reset')}>Reset cue ball</button><button onClick={()=>setMenu('place')}>Place cue ball</button></>}
    {menu==='english'&&<><strong>English · Follow</strong>
     <div className="stick-white stick-spin" onPointerDown={e=>{pointer.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);english(e)}} onPointerMove={english}
      onLostPointerCapture={()=>pointer.current=undefined}>{dot}</div><span>Draw</span>
     <button onClick={()=>setSpin(zero)}>Center</button></>}
    {editBalls&&<>
     <strong>{menu==='call'?'Call a ball and pocket':'Route from the cue ball'}</strong>
     {editingRoute&&<small>Tap rails to bank the {call.ball}. For a kick or combination, start at the cue and tap contacts in order. Use Off for a deflection.</small>}
     <div className="stick-numbers">{balls?.map((p,i)=>i>0&&<button key={i} aria-label={'Ball '+i} disabled={!p} aria-pressed={call.ball===i}
      style={{background:i>8?'linear-gradient(#fff 18%, '+ballColor(i)+' 19% 81%, #fff 82%)':ballColor(i)}} onClick={()=>tapBall(i)}><span>{i}</span></button>)}</div>
     {menu==='call'?<><div className="stick-pockets">{pocketNames.map((name:string,i:number)=><button key={name} aria-pressed={call.pocket===i} onClick={()=>setCall({...call,pocket:i})}>{name}</button>)}</div>
      <button disabled={!call.ball||call.pocket<0} onClick={()=>setMenu(call.route.length===1&&call.route[0]===call.ball?'routeStart':'route')}>Add route</button></>:
      <><div className="stick-options">{Object.entries(rails).map(([id,name])=><button key={id} disabled={off} onClick={()=>editRoute([...call.route,id])}>{String(name)} rail</button>)}</div>
       <div className="stick-options"><button onClick={()=>editRoute([])}>Start at cue</button>
       <button aria-pressed={off} onClick={()=>setOff(!off)}>Off</button>
       <button disabled={!off&&!call.route.length} onClick={()=>off?setOff(false):editRoute(call.route.slice(0,-1))}>Undo</button>
       <button disabled={off} onClick={()=>setMenu('call')}>Ball &amp; pocket</button></div></>}
     {off?<small>Tap the ball to deflect off.</small>:!!call.ball&&call.pocket>=0&&!valid&&
      <small>{editingRoute?'Check the contacts and finish on the '+call.ball+'.':'Choose a legal ball and route.'}</small>}
    </>}
    {!editBalls&&<button className="stick-gold" onClick={()=>setMenu(null)}>Done</button>}
   </div>}
  </div>
  <div className="stick-info">
   {ready&&!menu&&!exploring&&<button onClick={()=>{cancel();camera.explore()}}>Explore{camera.zoom>1?' · '+zoomLabel:''}</button>}
   <div className="stick-status" role="status">{exploring?'Pinch to zoom · Drag to pan':error||status}</div>
   {ready&&!menu&&(exploring||camera.zoom>1)&&<button onClick={()=>{cancel();overhead()}}>Return</button>}
  </div>
  <div className="stick-bar">
   {exploring?<><button aria-label="Zoom out" disabled={camera.zoom<=1} onClick={()=>camera.step(1/1.5)}>−</button>
    <span className="stick-zoom">{zoomLabel}</span>
    <button aria-label="Zoom in" disabled={camera.zoom>=maxZoom} onClick={()=>camera.step(1.5)}>+</button>
    <button className="stick-gold" onClick={camera.freeze}>Freeze Here</button></>:
    error?<button onClick={()=>dispatch.current('state')}>Reconnect</button>:submitted?<button className="stick-gold" onClick={backToLobby}>Back to Lobby</button>:
    available&&board?.choice?<><button onClick={()=>action('accept')}>{board.choice==='illegal'?'Accept table':'Spot 8'}</button><button onClick={()=>action('rerack')}>Rerack</button>
     {board.choice==='illegal'&&<button onClick={()=>action('return')}>They break</button>}</>:
    ready&&<>{editBalls?<><button onClick={()=>{setCall(empty);setOff(false);setMenu(null);setMessage('Call a ball and pocket')}}>Clear call</button>
     <button className="stick-gold" disabled={!canConfirm} onClick={confirmCall}>Confirm call</button></>:
     menu==='place'?<button onClick={()=>setMenu(null)}>Cancel placement</button>:<>
     <button disabled={!!menu} className="stick-white" aria-label="English" onClick={()=>setMenu('english')}>{dot}</button>
     {practice?<button onClick={()=>setMenu('practice')}>Practice</button>:<>
      {board?.hand&&<button onClick={()=>setMenu('place')}>Place cue ball</button>}
      {!called&&<button className={valid?'':'stick-gold'} onClick={()=>setMenu('call')}>{callText}</button>}</>}
     <button aria-label="Fine aim left" onClick={()=>setAngle(a=>a-.002)}>−</button>
     <button aria-label="Fine aim right" onClick={()=>setAngle(a=>a+.002)}>+</button>
    </>}</>}
  </div>
 </div>,layer)}</>;
}

export default function Stick({userId,childId,matchId,onReviewed,lobbyPath='/delayed'}:{userId:string;childId?:string;matchId?:string;onReviewed?:()=>void;lobbyPath?:string}){
 const [stake,setStake]=useState<number>();
 const navigate=useNavigate();
 return <main className="arcade-run" data-shell-presentation-mode="fullscreen">
  <FullscreenGameShell className="stick-shell" title="Shootin’ Stick" description={matchId?(stake?'$'+stake:'8-ball'):'Practice'}
   activeTab="cards" setActiveTab={noop} panel={null} navigation={<Link to={matchId?'/delayed/'+matchId:'/arcade'}>{matchId?'Match home':'Arcade'}</Link>}>
   <StickBoard id={childId} mode={matchId?'async':'practice'} {...{matchId,userId}} onView={v=>setStake(v.stake)} onPresented={onReviewed}
    onBackToLobby={matchId&&!onReviewed?()=>navigate(lobbyPath,{replace:true}):undefined}/>
  </FullscreenGameShell>
 </main>;
}
