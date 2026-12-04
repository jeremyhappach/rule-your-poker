// Temporary Async Run21 diagnostic. No storage, network, global export, or game data.
// Only this module's allowlisted scalars enter the user-initiated export.
type Phase='tap'|'click'|'clientPending'|'sessionStart'|'sessionEnd'|'dispatch'|'headers'|'bodyJson'|'admissionStart'|'admitted'|'confirmedDOM'|'paintOpportunity';
type Marks=Partial<Record<Phase,number>>;
type Attempt={number:number;marks:Marks;serverRequestId?:string;outcome?:'response'|'failed'|'rejected'};
type Placement={number:number;requestId:string;marks:Marks;attempts:Attempt[];hidden:boolean};
type Status='idle'|'armed'|'recording'|'complete'|'limited';
const LIMIT=64,ATTEMPTS=4,MAX_MS=20*60*1000;
let allowed=false,status:Status='idle',started=0,startedUTC='',scope:string|null=null;
let rows:Placement[]=[],pointer:{scope:string;tap:number;click?:number}|null=null,timer:ReturnType<typeof setTimeout>|undefined;
let version=0;
const listeners=new Set<()=>void>();
const publish=()=>{version++;for(const fn of listeners)try{fn();}catch{/* Diagnostics cannot interrupt an action. */}};
export const subscribeRun21Capture=(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn);};};
export const run21CaptureVersion=()=>version;
export const run21CaptureState=()=>({status,placements:rows.length,active:status==='armed'||status==='recording'});
export function clearRun21Capture(){clearTimeout(timer);status='idle';started=0;startedUTC='';scope=null;rows=[];pointer=null;publish();}
export function authorizeRun21Capture(value:boolean){allowed=value;if(!value)clearRun21Capture();}
export function startRun21Capture(){
 if(!allowed)return false;
 clearRun21Capture();started=performance.now();startedUTC=new Date().toISOString();status='armed';
 timer=setTimeout(()=>{if(status==='armed'||status==='recording'){status='limited';pointer=null;publish();}},MAX_MS);
 publish();return true;
}
// Scope is a non-exported hash of child/round, never a player or card identity.
export function run21CaptureScope(child:string,round:number){let h=2166136261;for(const c of child+':'+round)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(16);}
const active=(key:string)=>allowed&&(status==='armed'||status==='recording')&&(scope===null||scope===key);
export function observeRun21CaptureRound(key:string){if(allowed&&status==='armed'){scope=key;status='recording';publish();}}
const stamp=()=>Math.round((performance.now()-started)*10)/10;
const find=(id:unknown)=>typeof id==='string'?rows.find(r=>r.requestId===id):undefined;
export const hasRun21PlacementCapture=(id:unknown)=>allowed&&!!find(id);
export function run21CaptureInput(key:string,eventTime:number,kind:'pointer'|'click'){
 if(!active(key))return;
 const now=performance.now(),at=eventTime>0&&eventTime<=now?eventTime:now;
 if(kind==='pointer')pointer={scope:key,tap:at};
 else if(pointer?.scope===key&&now-pointer.tap<5000)pointer.click=now;
 else pointer={scope:key,tap:at,click:now};
}
export function beginRun21Placement(key:string,id:unknown){
 if(!active(key)||typeof id!=='string'||!uuid(id))return;
 if(rows.length>=LIMIT){status='limited';publish();return;}
 scope=key;status='recording';const now=performance.now(),input=pointer?.scope===key&&now-pointer.tap<5000?pointer:null;
 rows.push({number:rows.length+1,requestId:id,marks:{tap:Math.round(((input?.tap??now)-started)*10)/10,click:Math.round(((input?.click??now)-started)*10)/10},attempts:[],hidden:document.hidden});
 pointer=null;publish();
}
const uuid=(id:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
export function run21CaptureMark(id:unknown,phase:'clientPending'|'admissionStart'|'admitted'|'confirmedDOM'|'paintOpportunity'){
 const row=find(id);if(!allowed||!row)return;
 if(row.marks[phase]===undefined)row.marks[phase]=stamp();
 if(document.hidden)row.hidden=true;
}
export function run21CaptureAttempt(id:unknown){
 const row=find(id);if(!allowed||!row||row.attempts.length>=ATTEMPTS)return;
 const attempt:Attempt={number:row.attempts.length+1,marks:{sessionStart:stamp()}};row.attempts.push(attempt);
 const current=()=>allowed&&rows.includes(row);
 return {
  mark(phase:'sessionEnd'|'dispatch'|'headers'|'bodyJson',serverRequestId?:string|null){
   if(!current())return;attempt.marks[phase]=stamp();
   // Vercel ID is opaque request correlation, never arbitrary response headers.
   if(phase==='headers'&&serverRequestId&&/^[a-z0-9:-]{1,120}$/i.test(serverRequestId))attempt.serverRequestId=serverRequestId;
   if(phase==='bodyJson')attempt.outcome='response';
  },
  failed(){if(current())attempt.outcome='failed';},
 };
}
export function finishRun21Capture(key:string){if(scope!==key||status!=='recording')return;clearTimeout(timer);status='complete';pointer=null;publish();}
export function exportRun21Capture(){
 const elapsed=(a:number|undefined,b:number|undefined)=>a===undefined||b===undefined?null:Math.round((b-a)*10)/10;
 return JSON.stringify({version:'run21-client-local/1',mode:'async',status,startedUTC,limits:{placements:LIMIT,attemptsPerPlacement:ATTEMPTS,activeMinutes:20},
  note:'Milliseconds. Null means not observed. Paint opportunity is two animation frames after DOM commit, not proof of physical pixels. Body read and JSON parse are measured together.',
  placements:rows.map(r=>({number:r.number,requestId:r.requestId,hidden:r.hidden,marksMs:{...r.marks},attempts:r.attempts.map(a=>({number:a.number,serverRequestId:a.serverRequestId??null,outcome:a.outcome??'pending',marksMs:{...a.marks},durationsMs:{session:elapsed(a.marks.sessionStart,a.marks.sessionEnd),sessionToDispatch:elapsed(a.marks.sessionEnd,a.marks.dispatch),fetchToHeaders:elapsed(a.marks.dispatch,a.marks.headers),bodyAndJSON:elapsed(a.marks.headers,a.marks.bodyJson)}})),durationsMs:{tapToClick:elapsed(r.marks.tap,r.marks.click),clickToPending:elapsed(r.marks.click,r.marks.clientPending),responseToAdmission:elapsed(r.attempts.at(-1)?.marks.bodyJson,r.marks.admissionStart),admission:elapsed(r.marks.admissionStart,r.marks.admitted),admissionToDOM:elapsed(r.marks.admitted,r.marks.confirmedDOM),DOMToPaintOpportunity:elapsed(r.marks.confirmedDOM,r.marks.paintOpportunity),tapToConfirmedDOM:elapsed(r.marks.tap,r.marks.confirmedDOM),tapToPaintOpportunity:elapsed(r.marks.tap,r.marks.paintOpportunity)}}))},null,2);
}
