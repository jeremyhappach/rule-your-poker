/* Push only: no fetch handler or application caching. */
const STORE='ptown-push-v1';
const key=name=>new URL('/__push_local__/'+name,self.location.origin).href;
const read=async name=>{const c=await caches.open(STORE);return (await c.match(key(name)))?.json();};
const write=async(name,value)=>{const c=await caches.open(STORE);await c.put(key(name),new Response(JSON.stringify(value)));};
// Temporary, local-only trace for the failed Hap phone test. Expires automatically.
const TRACE_VERSION='push-trace-20261107-2',TRACE_UNTIL=Date.parse('2026-11-09T00:00:00Z');
const traceHash=async value=>typeof value==='string'?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join(''):null;
async function trace(p,stage,details={}){try{
 if(Date.now()>=TRACE_UNTIL||p?.matchId!=='d78bc9e8-2ede-4bbd-9032-80cfdef01aa6')return;
 const payloadBindingHash=await traceHash(p.binding);
 if(payloadBindingHash!=='ce088752b9efb265bf36c0cb633c195a2d829c9aaf55d0476eaa6ed8c4c78111'&&(await read('binding'))?.userId!=='d7dc1928-3727-4351-b0ff-0e80c81c2953')return;
 const {currentBinding,...safe}=details;
 await write('diagnostics',[...(await read('diagnostics')??[]),{version:TRACE_VERSION,at:Date.now(),eventId:p.eventId,stage,payloadBindingHash,...safe,
  ...('currentBinding' in details?{currentBindingHash:await traceHash(currentBinding)}:{})}].slice(-48));
 }catch{/* Diagnostic storage must never affect delivery. */}}
let queue=Promise.resolve();
const serial=fn=>{const task=queue.then(fn);queue=task.catch(()=>{});return task;};
const badgeSupported=()=>typeof self.navigator?.setAppBadge==='function'&&typeof self.navigator?.clearAppBadge==='function';
const validBadge=v=>v&&v.basis==='actionable-matches/1'&&Number.isSafeInteger(v.count)&&v.count>=0&&Number.isSafeInteger(v.version)&&v.version>0;
async function appBadge(userId,snapshot,fromPush=false){
 if(!badgeSupported())return;
 let previous=await read('app-badge');
 // An old account's push cannot replace a newer foreground account or sign-out.
 if(fromPush&&previous&&previous.userId!==userId)return;
 if(!previous||previous.userId!==userId){
  previous={userId};await write('app-badge',previous);
  await self.navigator.clearAppBadge();
 }
 if(!userId){await self.navigator.clearAppBadge();return;}
 if(!validBadge(snapshot))return;
 const old=validBadge(previous.snapshot)?previous.snapshot:undefined;
 if(old&&(snapshot.version<old.version||snapshot.version===old.version&&snapshot.count!==old.count))return;
 if(snapshot.count)await self.navigator.setAppBadge(snapshot.count);else await self.navigator.clearAppBadge();
 await write('app-badge',{userId,snapshot});
}
// Push-only worker: activation does not replace a cached application shell.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
function handoffMatch(target,destination){
 return new Promise(resolve=>{
  const channel=new MessageChannel();
  const finish=accepted=>{clearTimeout(timeout);channel.port1.close();resolve(accepted);};
  // Bounded capability handshake for older app bundles / discarded windows.
  const timeout=setTimeout(()=>finish(false),1500);
  channel.port1.onmessage=event=>finish(event.data?.accepted===true&&event.data.eventId===destination.eventId);
  try{target.postMessage({type:'push-match-navigation',destination},[channel.port2]);}catch{finish(false);}
 });
}
self.addEventListener('message',event=>{
 if(!event.source?.url||new URL(event.source.url).origin!==self.location.origin)return;
 if(event.data?.type==='async-app-badge')event.waitUntil(serial(async()=>{
  if(event.data.userId!==null&&typeof event.data.userId!=='string')return;
  try{await appBadge(event.data.userId,event.data.snapshot);}catch{/* Badging must not affect gameplay or notification delivery. */}
  event.ports[0]?.postMessage({badgeSupported:badgeSupported()});
 }));
 if(event.data?.type==='push-diagnostic-version')event.ports[0]?.postMessage(TRACE_VERSION);
 if(event.data?.type==='push-binding')event.waitUntil(serial(async()=>{
  const previous=await read('binding');
  const pending=await read('pending-registration');
  if(event.data.value&&pending&&(pending.userId?pending.userId!==event.data.value.userId:previous?.binding!==event.data.value.binding))await write('pending-registration',null);
  await write('binding',event.data.value);await write('receipts',[]);
  for(const n of await self.registration.getNotifications())n.close();event.ports[0]?.postMessage({ok:true});}));
 if(['push-pending-registration','push-registration-opened'].includes(event.data?.type))event.waitUntil(serial(async()=>{
  const current=await read('binding'),pending=await read('pending-registration');
  const valid=pending&&(pending.userId
   ?pending.userId===event.data.ownerId&&(!current||current.userId===pending.userId)
   :current&&current.binding===pending.binding&&current.binding===event.data.binding);
  if(event.data.type==='push-registration-opened'&&valid&&pending.registrationUserId===event.data.userId)await write('pending-registration',null);
  event.ports[0]?.postMessage(valid&&event.data.type==='push-pending-registration'?pending:null);
 }));
});
self.addEventListener('push',event=>event.waitUntil(serial(async()=>{
 let p;try{p=event.data?.json();}catch{return;}
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 if(!p||!uuid.test(p.eventId)||!['invite','turn','last_call','table_open','registration'].includes(p.kind))return;
 const table=p.kind==='table_open',registration=p.kind==='registration';if(!uuid.test(registration?p.registrationUserId:table?p.tableId:p.matchId))return;
 try{
 await trace(p,'received');
 const current=await read('binding');
 await trace(p,'binding_checked',{bindingPresent:!!current,currentBinding:current?.binding,currentAccountMatches:current?.userId==='d7dc1928-3727-4351-b0ff-0e80c81c2953'});
 if(!current||current.binding!==p.binding){await trace(p,'binding_rejected');return;}
 const receipts=await read('receipts')??[];
 const duplicate=receipts.includes(p.eventId),expired=!Number.isFinite(p.expiresAt)||p.expiresAt<=Date.now();
 await trace(p,'show_attempt',{duplicate,expired,silent:duplicate||expired,renotify:!table&&!registration&&!duplicate&&!expired});
 // Fresh async events re-alert when replacing an earlier card for this match.
 // Safari requires visible handling even for retries; keep retries/expiry silent.
 const result=p.kind==='turn'&&p.activity==='result';
 const title=registration?'New P-Town Poker User':expired?(table?'Table Update':'Match Update'):result?'Async results ready':{invite:'New Match Invitation',turn:'Your turn',last_call:'Last Call!',table_open:'New Table Available'}[p.kind];
 const opponent=typeof p.opponentName==='string'?p.opponentName.trim():'';
 const turnBody=result?(opponent?'Results are ready in your async match with '+opponent+'.':'Results are ready in your async match.'):(opponent?'Your turn in an async match with '+opponent+'.':'Your turn in an async match.');
 await self.registration.showNotification(title,{
  body:registration?(expired?'Open Admin → Players to check account access.':String(p.username??'New player').slice(0,80)+' — Approval Required'):expired?(table?'Open the app to check available tables.':'Open the app to check your async matches.'):table?'A new table is open for joining.':p.kind==='invite'?'You have a new async match invitation.':p.kind==='last_call'?(opponent?'An async turn with '+opponent+' is still waiting. Check its deadline.':'An async turn is still waiting. Check its deadline.'):turnBody,
  tag:registration?'ptown-registration-'+p.registrationUserId:table?'ptown-table-'+p.tableId:'ptown-match-'+p.matchId,renotify:!table&&!registration&&!duplicate&&!expired,silent:duplicate||expired,
  data:{registrationUserId:p.registrationUserId,matchId:p.matchId,tableId:p.tableId,kind:p.kind,binding:p.binding,eventId:p.eventId},
 }).then(()=>trace(p,'show_resolved'),async error=>{await trace(p,'show_rejected',{errorName:error?.name??'Error'});throw error;});
 await write('receipts',[...receipts.filter(id=>id!==p.eventId),p.eventId].slice(-128));
 // No silent pushes: update only alongside the existing visible notification.
 if(!expired&&validBadge(p.badge)&&current.userId){try{await appBadge(current.userId,p.badge,true);}catch{/* Retry through the next push or foreground refresh. */}}
 await trace(p,'receipt_saved');
 }catch(error){await trace(p,'worker_error',{errorName:error?.name??'Error'});throw error;}
})));
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil(serial(async()=>{
 const p=event.notification.data,current=await read('binding');
 const table=p?.kind==='table_open',registration=p?.kind==='registration';
 if(!current||current.binding!==p?.binding||!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(registration?p?.registrationUserId:table?p?.tableId:p?.matchId))return;
 // The authenticated landing RPC checks membership, removal and current state again.
 const path=registration?'/?adminPlayer='+p.registrationUserId:table?'/notifications/table/'+p.tableId:'/delayed/'+p.matchId;
 if(registration)await write('pending-registration',{registrationUserId:p.registrationUserId,binding:p.binding,userId:current.userId,eventId:p.eventId});
 const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
 const target=windows.find(w=>new URL(w.url).origin===self.location.origin);
 if(target&&!table&&!registration){
  // Wake a backgrounded PWA before waiting for its receiver to acknowledge.
  try{await target.focus();}catch{/* Still try the existing receiver. */}
  if(await handoffMatch(target,{eventId:p.eventId,matchId:p.matchId,userId:current.userId}))return;
 }
 if(target){try{await target.navigate(path);await target.focus();target.postMessage?.({type:'push-navigation'});}catch{await self.clients.openWindow(path);}}else await self.clients.openWindow(path);
}));});
