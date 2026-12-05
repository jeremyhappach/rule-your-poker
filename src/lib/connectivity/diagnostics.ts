type Phase='start'|'session'|'headers'|'complete'|'failure'|'timeout'|'reconnecting'|'connected';
type Row={at:number;phase:Phase;kind:string;requestId?:string;attemptId?:string;serverId?:string};
let allowed=false,active=false,started=0,startedUTC='',rows:Row[]=[],version=0;
let timer:ReturnType<typeof setTimeout>|undefined;
const listeners=new Set<()=>void>();
const publish=()=>{version++;listeners.forEach(f=>f());};
const opaque=(s:unknown)=>typeof s==='string'&&/^[a-z0-9:-]{1,120}$/i.test(s)?s:undefined;
export const connectivityVersion=()=>version;
export const subscribeConnectivity=(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn);};};
export const connectivityState=()=>({active,count:rows.length});
export function clearConnectivity(){clearTimeout(timer);active=false;rows=[];startedUTC='';publish();}
export function authorizeConnectivity(value:boolean){allowed=value;if(!value)clearConnectivity();}
export function startConnectivity(){if(!allowed)return;clearConnectivity();active=true;started=performance.now();startedUTC=new Date().toISOString();timer=setTimeout(stopConnectivity,20*60*1000);publish();}
export function stopConnectivity(){clearTimeout(timer);active=false;publish();}
export function connectivityMark(phase:Phase,kind:string,requestId?:unknown,attemptId?:unknown,serverId?:unknown){
  if(!allowed||!active)return;
  if(rows.length>=1000){stopConnectivity();return;}
  rows.push({at:Math.round(performance.now()-started),phase,kind:/^[a-z0-9_:-]{1,64}$/i.test(kind)?kind:'transport',requestId:opaque(requestId),attemptId:opaque(attemptId),serverId:opaque(serverId)});
  // No subscribed UI work per action. The count refreshes when settings remounts or capture stops.
}
export const connectivityCaptureActive=()=>allowed&&active;
export const exportConnectivity=()=>JSON.stringify({version:'connectivity/1',startedUTC,active,events:rows},null,2);
