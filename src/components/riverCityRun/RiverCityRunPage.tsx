import {useEffect,useMemo,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {arcadeRequest} from '@/lib/arcade/client';
import {ArcadeInfo} from '@/components/arcade/ArcadeInfo';
import {ArcadeAbandonButton} from '@/components/arcade/ArcadeAbandonButton';
import {AchievementTime} from '@/components/arcade/AchievementTime';
import {GameplaySoundButton} from '@/components/GameplaySoundButton';
import {platformAudio} from '@/lib/audio/platformAudio';
import {riverCue} from '@/lib/riverCityRun/audio';
import presentation from '@/lib/riverCityRun/presentation.txt?raw';
import coreUrl from '@/lib/riverCityRun/core.mjs?url';
import './riverCityRun.css';

import survey from '@/lib/riverCityRun/warSurvey.json?raw';
import scenery from '@/lib/riverCityRun/warScenery.mjs?url';
import crusens from '@/lib/riverCityRun/crusens.svg?inline';
import marquee from '@/lib/riverCityRun/crusensMarquee.svg?inline';
import emos from '@/lib/riverCityRun/emos.svg?inline';
import alwan from '@/lib/riverCityRun/alwan.svg?inline';
import leonardos from '@/lib/riverCityRun/leonardos.svg?inline';
import leonardosSign from '@/lib/riverCityRun/leonardosSign.svg?inline';
import walgreens from '@/lib/riverCityRun/walgreens.svg?inline';
import mainSurvey from '@/lib/riverCityRun/mainSurvey.json?raw';
import ducks from '@/lib/riverCityRun/ducks.svg?inline';
import oneWorld from '@/lib/riverCityRun/oneWorld.svg?inline';
import gateway from '@/lib/riverCityRun/goldin.svg?inline';
import harper from '@/lib/riverCityRun/harper.svg?inline';
import {payouts} from '@/lib/riverCityRun/poker.mjs';
import trees from '@/lib/riverCityRun/warTrees.svg?inline';

const warArt={Crusens:crusens,"Emo's":emos,"Alwan & Sons":alwan,LaGondola:leonardos,Walgreens:walgreens,marquee,leonardosSign,trees};
const mainArt={"Duck's":ducks,"One World":oneWorld,"Harper Hall":harper,gateway,trees};
const courses={'the-boat':'The Boat','war-drive':'War Drive to Crusens','main-ducks':'Main Street to Duck’s'} as const;
type Course=keyof typeof courses;
const initialCourse=new URLSearchParams(location.search).get('course');
function gameDocument(course:Course){
 const war=course==='war-drive',main=course==='main-ducks';
 const html=presentation.replace('__CORE_URL__',new URL(coreUrl,location.origin).href)
  .replace(/__COURSE_ID__/g,course)
  .replace('__SCENERY__',()=>war||main?`import {${main?'createMainScene':'createWarScene'} as makeScene} from '${new URL(scenery,location.origin).href}';
const street=makeScene(${main?mainSurvey:survey},${JSON.stringify(main?mainArt:warArt)},{box,plane,polygon,worldText,glow,sprite},DRIVE_SECONDS*SPEED);`:'const street=null;');
 if(main){
  const paytable=payouts.slice(1).reverse().map(([name,rate])=>`<div><span>${name}</span><b>${rate}×</b></div>`).join('');
  return html.replace('<body>','<body class="war ducks">')
   .replace(/<div class="felt">[\s\S]*?<div class="player-bank">/,`<div class="machine">
    <div class="rates">${paytable}</div><div id="pokerCards"></div><strong id="pokerStatus" role="status"></strong>
   </div><div class="player-bank">`)
   .replace(/<details class="rules">[\s\S]*?<\/details>/,'')
   .replace(/Par-A-Dice/g,'Duck’s').replace('PAR-A-DICE','DUCK’S')
   .replace('East Peoria · Illinois River','2016 W Farmington Rd').replace('The Boat / Peoria','Main Street / Peoria')
   .replace('3 minute drive','4 minute drive').replace('One bridge.','Main Street.').replace('across the river','up Main Street')
   .replace('Three-lane bridge','Main Street to Duck’s').replace('Go inside and play?','Made it to Duck’s!')
   .replace('Go Inside','Play Video Poker').replace('Bank &amp; Leave','Bank Points')
   .replace('The night isn’t over.','Jacks or Better').replace('Duck’s blackjack','Duck’s video poker')
   .replace('Up to 3 blackjack deals · risk any or all of your points','Jacks or Better · Up to 3 deals · Points only')
   .replace('The casino stays closed.','Video poker stays closed.');
 }
 if(!war)return html;
 return html.replace('<body>','<body class="war">')
  .replace(/<div class="dealer-portrait"[\s\S]*?<div class="dealer-hand">/,'<div class="machine-brand">◆ CRUSENS ◆</div><div class="dealer-hand">')
  .replace(/Par-A-Dice/g,'Crusens').replace('PAR-A-DICE','CRUSENS')
  .replace('East Peoria · Illinois River','426 E War Memorial Dr').replace('The Boat / Peoria','War Drive / Peoria')
  .replace('Three-lane bridge','Westbound War Memorial Drive').replace('Go inside and play?','Play video blackjack?')
  .replace('Go Inside','Video Blackjack').replace('The night isn’t over.','Video Blackjack')
  .replace('The casino stays closed.','Video blackjack stays closed.');
}
const requestDefault=<T,>(body:object)=>arcadeRequest<T>({...body,game:'river-city-run'});
type Row={runId:string;name:string;score:number;rank:number;completedAt:string};
type Board={courseId:string;rows:Row[];personalBest:number|null;self:Row|null;activeRun:string|null;admission:boolean};
type View={id:string;config:{id:Course};revision:number;status:string;serverAt:number;deadline:number|null;score:number;road:{phase:string};casino?:unknown};
const points=(n:number)=>n.toLocaleString(undefined,{maximumFractionDigits:2});
function DucksBanner(){
 return <span className="war-banner ducks-banner"><span><small>PEORIA &nbsp; / &nbsp; 4 MIN DRIVE</small><b>MAIN ST.</b>TO DUCK’S</span><img src={ducks} alt="Duck’s on Farmington Road"/></span>;
}
function WarBanner(){
 return <span className="war-banner"><span><small>PEORIA &nbsp; / &nbsp; US 150 WEST</small><b>WAR DRIVE</b>TO CRUSENS</span><img src={crusens} alt="Crusens War Drive"/></span>;
}
export function RiverCityRunPage({userId,request=requestDefault,lobbyPath='/arcade',restricted=false}:{userId:string;request?:<T>(body:object)=>Promise<T>;lobbyPath?:string;restricted?:boolean}){
 const [course,setCourse]=useState<Course>(initialCourse==='main-ducks'?'main-ducks':initialCourse==='war-drive'?'war-drive':'the-boat');
 const title=courses[course],war=course==='war-drive';
 const [screen,setScreen]=useState<'courses'|'board'|'game'>(initialCourse===course?'board':'courses'),[period,setPeriod]=useState<'30'|'all'>('30'),[board,setBoard]=useState<Board|null>(null),[view,setView]=useState<View|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[confirm,setConfirm]=useState(false);
 const iframe=useRef<HTMLIFrameElement>(null),current=useRef<View|null>(null),queue=useRef(Promise.resolve()),alive=useRef(true),serial=useRef(0),generation=useRef(0),audioStops=useRef(new Set<()=>void>());
 const src=useMemo(()=>screen==='game'?gameDocument(course):'',[course,screen]);
 const post=(data:object)=>iframe.current?.contentWindow?.postMessage({river:true,...data},location.origin);
 const receive=(next:View,reconcile=false,discardOptimistic=false)=>{if(!alive.current)return;if(current.current?.id===next.id&&next.revision<current.current.revision)return;if(!Object.prototype.hasOwnProperty.call(courses,next.config.id))throw Error('Unknown course.');setCourse(next.config.id);current.current=next;setView(next);post({kind:'snapshot',view:next,reconcile,discardOptimistic});};
 const loadBoard=async()=>{const value=await request<Board>({op:'leaderboard',courseId:course,window:period});if(value.courseId!==course)throw Error('Wrong course leaderboard.');if(alive.current)setBoard(value);};
 const perform=(fn:()=>Promise<void>)=>{queue.current=queue.current.then(async()=>{if(!alive.current)return;setBusy(true);try{await fn();setError('');}catch(e){setError(e instanceof Error&&e.message.includes('other_course_active')?'Finish or abandon your run on the other course first.':e instanceof Error?e.message:'Connection interrupted.');}finally{if(alive.current){setBusy(false);post({kind:'busy',value:false});}}});return queue.current;};
 const refresh=()=>perform(async()=>{if(current.current&&screen==='game')receive(await request<View>({op:'state',runId:current.current.id}),true);else await loadBoard();});
 const intent=(value:Record<string,unknown>)=>{
  const ticket=generation.current;
  return perform(async()=>{if(ticket!==generation.current||!current.current)return;const previous=current.current;
   const body={op:'action',runId:previous.id,requestId:crypto.randomUUID(),revision:previous.revision,intent:value};
   try{receive(await request<View>(body));}catch(e){generation.current++;receive(await request<View>({op:'state',runId:previous.id}),true,true);throw e;}
  });
 };
 useEffect(()=>{alive.current=true;const release=platformAudio.acquireGameplay();return()=>{alive.current=false;release();audioStops.current.forEach(stop=>stop());};},[]);
 useEffect(()=>{if(screen==='board'){setBoard(null);void perform(loadBoard);}},[period,course,screen]);
 const choose=(id:Course)=>{setBoard(null);setCourse(id);setScreen('board');history.replaceState(null,'','?course='+id);};
 useEffect(()=>{const id=new URLSearchParams(location.search).get('run');if(id)void perform(async()=>{receive(await request<View>({op:'state',runId:id}));setScreen('game');});},[]);
 useEffect(()=>{
  const listener=(e:MessageEvent)=>{
   if(e.source!==iframe.current?.contentWindow||e.origin!==location.origin||!e.data?.river)return;
   const data=e.data;
   if(data.kind==='ready'&&current.current)post({kind:'snapshot',view:current.current,reconcile:true});
   if(data.kind==='intent')void intent(data.intent);
   if(data.kind==='state')void refresh();
   if(data.kind==='unlock')platformAudio.unlock();
   if(data.kind==='exit')void perform(async()=>{if(current.current?.status==='active')return;setScreen('board');history.replaceState(null,'','?course='+course);});
   if(data.kind==='sound'&&!document.hidden){const cue=riverCue(data.type);const stop=platformAudio.request({userId,id:'river:'+current.current?.id+':'+serial.current++,expiresAt:performance.now()+900,cue});audioStops.current.add(stop);setTimeout(()=>audioStops.current.delete(stop),1000);}
  };
  window.addEventListener('message',listener);return()=>window.removeEventListener('message',listener);
 },[screen,period,userId,course]);
 useEffect(()=>{if(screen!=='game'||!view||view.status!=='active'||view.deadline===null)return;const timer=setTimeout(()=>void refresh(),Math.max(20,view.deadline-view.serverAt+25));return()=>clearTimeout(timer);},[screen,view?.id,view?.revision,view?.deadline]);
 useEffect(()=>{const reconnect=()=>{if(!document.hidden)void refresh();};window.addEventListener('online',reconnect);window.addEventListener('focus',reconnect);document.addEventListener('visibilitychange',reconnect);return()=>{window.removeEventListener('online',reconnect);window.removeEventListener('focus',reconnect);document.removeEventListener('visibilitychange',reconnect);};},[screen,period,course]);
 const launch=()=>void perform(async()=>{platformAudio.unlock();const next=board?.activeRun?await request<View>({op:'state',runId:board.activeRun}):await request<View>({op:'start',courseId:course,requestId:crypto.randomUUID()});current.current=null;receive(next);history.replaceState(null,'','?run='+next.id);setScreen('game');});
 return <main className={'river-app river-'+screen}>
  <nav className="river-nav" aria-label="River City Run navigation">{screen==='game'?<span>{title}</span>:screen==='board'?<button onClick={()=>{setScreen('courses');history.replaceState(null,'',location.pathname);}}>← Courses</button>:<Link to={lobbyPath}>← {lobbyPath==='/kids'?'Kids Arcade':'Arcade'}</Link>}<div><ArcadeInfo game="river-city-run" name="River City Run" ruleset="river-city-run/1"/>{!restricted&&<GameplaySoundButton/>}{screen==='game'&&view?.status==='active'&&<ArcadeAbandonButton onClick={()=>setConfirm(true)}/>}</div></nav>
  {error&&<div role="alert" className="river-error">{error}<button onClick={()=>void refresh()}>Reconnect</button></div>}
  {screen==='courses'&&<section className="river-courses"><p className="eyebrow">P-Town Originals</p><h1>River City Run</h1><h2>Select a Course</h2><button className="river-course-tile" onClick={()=>choose('the-boat')} aria-label="Select The Boat"><img src="/river-city-run/the-boat.png" width="1466" height="564" alt="The Boat"/></button><p>Cross the river to Par-A-Dice for blackjack.</p>
   <button className="river-course-tile war-tile" onClick={()=>choose('war-drive')} aria-label="Select War Drive to Crusens"><WarBanner/></button>
   <p>Head west past Emo’s and try video blackjack at Crusens.</p>
   <button className="river-course-tile war-tile" onClick={()=>choose('main-ducks')} aria-label="Select Main Street to Duck’s"><DucksBanner/></button>
   <p>Climb Main past Bradley, turn onto Farmington and play video poker at Duck’s.</p></section>}
  {screen==='board'&&<section className="river-board">{course==='main-ducks'?<DucksBanner/>:war?<WarBanner/>:<img className="river-landmark" src="/river-city-run/the-boat-waterfront.png" alt="Illuminated Par-A-Dice waterfront and white riverboat, with Peoria across the river"/>}<div className="river-board-content"><p className="eyebrow">River City Run · Leaderboard</p><h1>{title}</h1><div className="river-board-actions"><ArcadeInfo game="river-city-run" name={title} triggerLabel="Rules"/><button className="river-primary" disabled={busy||board?.courseId!==course||!board?.admission} onClick={launch}>{board?.activeRun?'Resume':view?.config.id===course&&view.status==='completed'?'Play Again':'Play'}</button></div>
   {view?.config.id===course&&view.status==='completed'&&<p className="river-completed">Final score <strong>{points(view.score)} points</strong></p>}
   <section className="river-rankings" aria-label={title+' leaderboard'}><div className="river-periods">{(['30','all'] as const).map(p=><button key={p} aria-pressed={period===p} onClick={()=>setPeriod(p)}>{p==='30'?'Last 30 Days':'All Time'}</button>)}</div>{!board||board.courseId!==course?<p>Loading scores…</p>:<><table className="arcade-score-table"><thead><tr><th>Rank</th><th>Player</th><th>Achieved</th><th>Points</th></tr></thead><tbody>{board.rows.map(row=><tr key={row.runId}><td>{row.rank}</td><td>{row.name}</td><td><AchievementTime completedAt={row.completedAt}/></td><td>{points(row.score)}</td></tr>)}</tbody></table>{!board.rows.length&&<p>No completed runs in this period.</p>}<p>Personal best: {board.personalBest===null?'No completed run':points(board.personalBest)+' points'}</p></>}</section>
  </div></section>}
  {screen==='game'&&view&&<iframe ref={iframe} key={view.id} title={'River City Run · '+title} srcDoc={src} className="river-game-frame"/>}
  {confirm&&<div className="river-confirm" role="alertdialog" aria-modal="true" aria-labelledby="river-abandon-title"><section><h2 id="river-abandon-title">Abandon this run?</h2><p>No score will be posted.</p><button onClick={()=>setConfirm(false)}>Keep playing</button><button className="river-primary" disabled={busy} onClick={()=>{setConfirm(false);void intent({type:'abandon'}).then(()=>{if(current.current?.status==='abandoned'){setScreen('board');history.replaceState(null,'','?course='+course);}});}}>Abandon</button></section></div>}
 </main>;
}
