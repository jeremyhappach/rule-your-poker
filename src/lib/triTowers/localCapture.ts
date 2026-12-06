import {observeConnectivity,type ConnectivityEvent} from '@/lib/connectivity/diagnostics';

type Category='card-play'|'stock-draw'|'bonus-action'|'take-score'|'round-start';
type Mark='pointer'|'click'|'intentHandling'|'requestAdmission'|'feedbackDOM'|'admissionStart'|'accepted'|'confirmedDOM'|'paintOpportunity';
type Motion='score'|'reveal'|'transition'|'celebration';
type Frames={samples:number;longGaps:number;maxGapMs:number;longest:{atMs:number;gapMs:number}[]};
type Window={last:number;until:number;frames:Frames;active:boolean};
type Attempt={attemptId:string;serverId?:string;marks:Partial<Record<'sessionStart'|'sessionEnd'|'dispatch'|'headers'|'bodyJson'|'complete'|'failure'|'timeout',number>>};
type Action={number:number;category:Category;requestId?:string;marks:Partial<Record<Mark,number>>;attempts:Attempt[];hidden:boolean;window:Window;paintFrames:number;motions:{kind:Motion;source:'presentation'|'css';startMs:number;endMs:number|null;interrupted:boolean}[]};
const LIMIT=64,MAX_MS=20*60*1000,WINDOW_MS=30000,TAIL_MS=250;
let allowed=false,active=false,status='idle',started=0,startedUTC='',rows:Action[]=[];
let intents=new WeakMap<object,Action>(),pointer:{category:Category;marks:Action['marks'];window:Window}|undefined;
let timer:ReturnType<typeof setTimeout>|undefined,frame:number|undefined,disconnect:(()=>void)|undefined;
let version=0;
const listeners=new Set<()=>void>();
const stamp=()=>Math.round((performance.now()-started)*10)/10;
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const publish=()=>{version++;for(const fn of listeners)try{fn();}catch{/* Observation never owns gameplay. */}};
export const subscribeTriCapture=(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn);};};
export const triCaptureVersion=()=>version;
export const triCaptureState=()=>({active,status,actions:rows.length});
const find=(id:unknown)=>active&&typeof id==='string'?rows.find(r=>r.requestId===id):undefined;
const windowAt=():Window=>({last:performance.now(),until:performance.now()+WINDOW_MS,active:true,frames:{samples:0,longGaps:0,maxGapMs:0,longest:[]}});
function sample(w:Window,now:number){
 if(!w.active)return;
 if(now>w.until){w.active=false;return;}
 const gap=Math.round((now-w.last)*10)/10;w.last=now;
 w.frames.samples++;w.frames.maxGapMs=Math.max(w.frames.maxGapMs,gap);
 if(gap>50){w.frames.longGaps++;w.frames.longest.push({atMs:stamp(),gapMs:gap});w.frames.longest.sort((a,b)=>b.gapMs-a.gapMs);w.frames.longest.length=Math.min(8,w.frames.longest.length);}
}
function tick(){
 frame=undefined;if(!active||document.hidden)return;
 const now=performance.now();
 if(pointer){sample(pointer.window,now);if(!pointer.window.active)pointer=undefined;}
 for(const row of rows){
  sample(row.window,now);
  if(!row.window.active)for(const motion of row.motions)if(motion.endMs===null){motion.endMs=stamp();motion.interrupted=true;}
  if(row.window.active&&row.marks.confirmedDOM!==undefined&&row.marks.paintOpportunity===undefined&&++row.paintFrames===2)row.marks.paintOpportunity=stamp();
  if(row.marks.confirmedDOM!==undefined&&!row.motions.some(m=>m.endMs===null)&&row.marks.paintOpportunity!==undefined&&stamp()-Math.max(row.marks.confirmedDOM,...row.motions.map(m=>m.endMs??0))>TAIL_MS)row.window.active=false;
 }
 if(rows.length===LIMIT&&!rows.some(r=>r.window.active)){stopTriCapture('limit');return;}
 schedule();
}
function schedule(){if(active&&!document.hidden&&frame===undefined&&(pointer||rows.some(r=>r.window.active)))frame=requestAnimationFrame(tick);}
function visibility(){
 if(frame!==undefined)cancelAnimationFrame(frame);frame=undefined;
 for(const row of rows)if(row.window.active){row.hidden||=document.hidden;row.window.last=performance.now();}
 if(pointer)pointer.window.last=performance.now();schedule();
}
export function stopTriCapture(reason='stopped'){
 if(!active)return;
 active=false;status=reason;clearTimeout(timer);timer=undefined;
 if(frame!==undefined)cancelAnimationFrame(frame);frame=undefined;
 document.removeEventListener('visibilitychange',visibility);disconnect?.();disconnect=undefined;pointer=undefined;
 for(const row of rows){row.window.active=false;for(const m of row.motions)if(m.endMs===null){m.endMs=stamp();m.interrupted=true;}}
 intents=new WeakMap();publish();
}
export function clearTriCapture(){stopTriCapture();rows=[];pointer=undefined;intents=new WeakMap();status='idle';startedUTC='';publish();}
export function authorizeTriCapture(value:boolean){allowed=value;if(!value)clearTriCapture();}
export function startTriCapture(){
 if(!allowed)return false;
 clearTriCapture();started=performance.now();startedUTC=new Date().toISOString();active=true;status='recording';
 timer=setTimeout(()=>stopTriCapture('time-limit'),MAX_MS);
 disconnect=observeConnectivity(network);document.addEventListener('visibilitychange',visibility);publish();return true;
}
export function triCaptureInput(category:Category,kind:'pointer'|'click',eventTime:number){
 if(!active||rows.length>=LIMIT)return;
 const now=performance.now(),at=eventTime>0&&eventTime<=now?eventTime:now;
 if(kind==='pointer'||!pointer||pointer.category!==category||now>pointer.window.until){pointer={category,marks:{},window:windowAt()};pointer.window.until=now+5000;}
 pointer.marks[kind]=Math.round(((kind==='pointer'?at:now)-started)*10)/10;schedule();
}
export function cancelTriCaptureInput(){
 pointer=undefined;
 if(!rows.some(r=>r.window.active)&&frame!==undefined){cancelAnimationFrame(frame);frame=undefined;}
}
/** Object identity only; never inspect, copy, serialize or retain the intent payload. */
export function beginTriAction(intent:object,category:Category){
 if(!active||rows.length>=LIMIT)return;
 const input=pointer?.category===category&&performance.now()<=pointer.window.until?pointer:undefined;
 const row:Action={number:rows.length+1,category,marks:{...input?.marks,intentHandling:stamp()},attempts:[],hidden:document.hidden,window:input?.window??windowAt(),paintFrames:0,motions:[]};
 row.window.until=performance.now()+WINDOW_MS;rows.push(row);intents.set(intent,row);pointer=undefined;schedule();
}
export function bindTriCommand(intent:object,id:unknown){
 if(!active||!uuid(id))return;
 const row=intents.get(intent);if(row&&!row.requestId){row.requestId=id;row.marks.requestAdmission=stamp();}
}
export function triCaptureMark(id:unknown,mark:Mark){
 const row=find(id);if(!row)return;
 const first=row.marks[mark]===undefined;
 row.marks[mark]??=stamp();row.hidden||=document.hidden;
 // A late, explicitly recovered response gets its own bounded presentation window.
 if(mark==='accepted'&&first&&!row.window.active){row.window.active=true;row.window.last=performance.now();row.window.until=performance.now()+WINDOW_MS;schedule();}
 if(mark==='confirmedDOM'){row.marks.feedbackDOM??=stamp();schedule();}
}
export function triCaptureFeedback(intent:object){const row=active?intents.get(intent):undefined;if(row)row.marks.feedbackDOM??=stamp();}
export function triCaptureMotion(id:unknown,kind:Motion,on:boolean,source:'presentation'|'css'='presentation',interrupted=false){
 const row=find(id);if(!row||!row.window.active)return;
 const open=row.motions.find(m=>m.kind===kind&&m.source===source&&m.endMs===null);
 if(on&&!open&&row.motions.length<48){row.motions.push({kind,source,startMs:stamp(),endMs:null,interrupted:false});schedule();}
 else if(!on&&open){open.endMs=stamp();open.interrupted=interrupted;}
}
function network(event:ConnectivityEvent){
 if(event.kind!=='tri-towers')return;
 const row=find(event.requestId);if(!row||!uuid(event.attemptId))return;
 let attempt=row.attempts.find(a=>a.attemptId===event.attemptId);
 if(!attempt){if(event.phase!=='start'||row.attempts.length>=4)return;attempt={attemptId:event.attemptId,marks:{}};row.attempts.push(attempt);}
 const key=event.phase==='start'?'sessionStart':event.phase==='session'?'sessionEnd':event.phase;
 if(['sessionStart','sessionEnd','dispatch','headers','bodyJson','complete','failure','timeout'].includes(key))attempt.marks[key as keyof Attempt['marks']]=Math.round((event.at-started)*10)/10;
 if(event.phase==='headers')attempt.serverId=event.serverId;
}
export function exportTriCapture(){
 const elapsed=(a:number|undefined,b:number|undefined)=>a===undefined||b===undefined?null:Math.round((b-a)*10)/10;
 return JSON.stringify({version:'tri-towers-client-local/1',mode:'async',status,startedUTC,limits:{actions:LIMIT,minutes:20,attemptsPerAction:4,frameWindowMs:WINDOW_MS,longGapThresholdMs:50,longestGapsPerAction:8,animationSpansPerAction:48},
  note:'Local milliseconds. Missing marks mean not observed. Feedback/confirmed DOM are DOM observations, not proof of visible pixels. Paint opportunity is two requestAnimationFrame callbacks after DOM commit, not proof of physical pixels. Frame gaps are sampled callback intervals, not browser long-task entries; hidden periods are excluded. Body read and JSON parse are combined. Network spans include server execution; no server-stage timings are available. Animation boundaries are observed presentation/CSS events; missing or interrupted ends are not successful completion.',
  actions:rows.map(r=>({number:r.number,category:r.category,requestId:r.requestId??null,hidden:r.hidden,marksMs:{...r.marks},attempts:r.attempts.map(a=>({attemptId:a.attemptId,serverId:a.serverId??null,marksMs:{...a.marks},durationsMs:{session:elapsed(a.marks.sessionStart,a.marks.sessionEnd),fetchToHeaders:elapsed(a.marks.dispatch,a.marks.headers),bodyAndJSON:elapsed(a.marks.headers,a.marks.bodyJson)}})),durationsMs:{pointerToClick:elapsed(r.marks.pointer,r.marks.click),clickToFeedbackDOM:elapsed(r.marks.click,r.marks.feedbackDOM),clickToRequestAdmission:elapsed(r.marks.click,r.marks.requestAdmission),acceptanceToDOM:elapsed(r.marks.accepted,r.marks.confirmedDOM),DOMToPaintOpportunity:elapsed(r.marks.confirmedDOM,r.marks.paintOpportunity),pointerToConfirmedDOM:elapsed(r.marks.pointer,r.marks.confirmedDOM)},animations:r.motions.map(m=>({...m})),frames:{...r.window.frames,longest:[...r.window.frames.longest]}}))},null,2);
}
