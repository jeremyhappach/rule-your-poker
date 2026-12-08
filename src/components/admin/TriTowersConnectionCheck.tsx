import {useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {supabase} from '@/integrations/supabase/client';

type Receipt={attemptId:string;at:string;status?:number;serverId?:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Mounted only by the existing admin diagnostics gate in the named Preview. */
export function TriTowersConnectionCheck(){
 const flight=useRef<{controller:AbortController;timer:ReturnType<typeof setTimeout>}|null>(null);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[receipt,setReceipt]=useState<Receipt|null>(null);
 useEffect(()=>()=>{const active=flight.current;flight.current=null;if(active){clearTimeout(active.timer);active.controller.abort();}},[]);
 async function check(){
  if(flight.current)return;
  const controller=new AbortController();
  const timer=setTimeout(()=>{
   if(flight.current?.controller!==controller)return;
   flight.current=null;controller.abort();setBusy(false);setMessage('Connection check timed out. Nothing was retried. Keep the play test on hold.');
  },10000);
  flight.current={controller,timer};setBusy(true);setMessage('Checking connection…');setReceipt(null);
  try{
   const {data,error}=await supabase.auth.getSession();
   if(controller.signal.aborted)return;
   if(error||!data.session){setMessage('Sign in again before checking the connection.');return;}
   const attemptId=crypto.randomUUID(),at=new Date().toISOString();setReceipt({attemptId,at});
   // GET is rejected by the identical handler before body parsing or gameplay.
   // The normal account middleware still validates this bearer token and access.
   const response=await fetch('/api/delayed-tri-towers',{
    method:'GET',cache:'no-store',signal:controller.signal,
    headers:{Authorization:'Bearer '+data.session.access_token,'x-ptown-diagnostics':'1','x-ptown-attempt':attemptId},
   });
   const body=await response.json();if(controller.signal.aborted)return;
   const rawId=response.headers.get('x-ptown-request-id'),serverId=rawId&&uuid.test(rawId)?rawId:undefined;
   setReceipt({attemptId,at,status:response.status,serverId});
   setMessage(response.status===405&&body?.error==='delayed:method'&&serverId&&serverId!==response.headers.get('x-ptown-gate-id')
    ?'Check reached the handler. Wait for Codex to verify its region in server logs before playing.'
    :'The handler was not verified. Keep the play test on hold and report the check result.');
  }catch{
   if(!controller.signal.aborted)setMessage('Unable to verify the connection. Nothing was retried. Keep the play test on hold.');
  }finally{
   clearTimeout(timer);
   if(flight.current?.controller===controller){flight.current=null;setBusy(false);}
  }
 }
 return <div className="space-y-2 rounded border p-3" aria-label="Preview connection check">
  <p className="text-sm">Preview only. This read-only check does not start or change a match.</p>
  <Button disabled={busy} onClick={()=>void check()}>Check Tri-Towers connection</Button>
  {message?<p role="status">{message}</p>:null}
  {receipt?<div className="break-all text-xs" aria-label="Connection check receipt">
   <p>Check time: {receipt.at}</p><p>Attempt: {receipt.attemptId}</p>
   {receipt.status!==undefined?<p>HTTP {receipt.status}{receipt.status===405?' (expected method rejection)':''}</p>:null}
   {receipt.serverId?<p>Server request: {receipt.serverId}</p>:null}
  </div>:null}
 </div>;
}
