import {useLayoutEffect,useState,useSyncExternalStore} from 'react';
import {useAccountAccess} from '@/lib/accountAccessContext';
import {authorizeRun21Capture,clearRun21Capture,exportRun21Capture,run21CaptureState,run21CaptureVersion,startRun21Capture,subscribeRun21Capture} from '@/lib/run21/localCapture';
import {Button} from '@/components/ui/button';
import {authorizeTriCapture} from '@/lib/triTowers/localCapture';

/** Existing account-access authority; no diagnostic auth request or persistence. */
export function Run21CaptureOwner(){
 const account=useAccountAccess(),access=account?.access;
 const permitted=!!access?.admin&&access.enabled&&!access.kid;
 useLayoutEffect(()=>{authorizeRun21Capture(permitted);authorizeTriCapture(permitted);return()=>{authorizeRun21Capture(false);authorizeTriCapture(false);};},[permitted,access?.userId]);
 return null;
}
function useCapture(){useSyncExternalStore(subscribeRun21Capture,run21CaptureVersion,run21CaptureVersion);return run21CaptureState();}
export function Run21CaptureIndicator(){const capture=useCapture();return capture.active?<span role="status" className="text-xs font-semibold text-amber-300">Run21 capture active</span>:null;}
export function Run21Diagnostics(){
 const account=useAccountAccess(),capture=useCapture(),[message,setMessage]=useState('');
 if(!account?.access.admin||!account.access.enabled||account.access.kid)return null;
 const copy=async()=>{try{await navigator.clipboard.writeText(exportRun21Capture());setMessage('Timings copied.');}catch{setMessage('Clipboard unavailable. Tap Share timings or Download timings below.');}};
 const share=async()=>{try{if(!navigator.share){setMessage('Sharing unavailable. Tap Download timings.');return;}await navigator.share({title:'Run21 timings',text:exportRun21Capture()});setMessage('Share sheet opened.');}catch{setMessage('Sharing was cancelled or unavailable. You can download instead.');}};
 const download=()=>{try{const url=URL.createObjectURL(new Blob([exportRun21Capture()],{type:'text/plain'})),a=document.createElement('a');a.href=url;a.download='run21-timings.txt';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);setMessage('Download opened. Save the timings file.');}catch{setMessage('Download unavailable. Copy the selectable summary below.');}};
 return <section aria-label="Run21 Diagnostics" className="space-y-3 rounded-lg border p-3">
  <h3 className="font-semibold">Run21 Diagnostics</h3>
  <p className="text-sm">Temporary timing capture for your next Async Run21 round. No gameplay data is collected or uploaded. It stops when that round ends.</p>
  <p className="text-xs text-muted-foreground">Keep the app open until you copy or share. Reloading, closing the app or signing out loses the capture. Limited to 64 placements and 20 minutes.</p>
  <Run21CaptureIndicator/>
  <p role="status" className="text-sm">{capture.status==='complete'?'Capture complete':capture.status==='limited'?'Capture stopped at its limit':capture.active?'Ready to record one round':'Capture off'} · {capture.placements} placements</p>
  <div className="flex flex-wrap gap-2">
   <Button disabled={capture.active} onClick={()=>{if(startRun21Capture())setMessage('Capture started. Close Settings and play one ordinary Async Run21 round.');}}>Start one-round capture</Button>
   <Button variant="outline" disabled={!capture.placements} onClick={()=>void copy()}>Copy timings</Button>
   <Button variant="outline" disabled={!capture.placements} onClick={()=>void share()}>Share timings</Button>
   <Button variant="outline" disabled={!capture.placements} onClick={download}>Download timings</Button>
   <Button variant="outline" onClick={()=>{clearRun21Capture();setMessage('Capture cleared.');}}>Clear capture</Button>
  </div>
  {message&&<p role="status" className="text-sm">{message}</p>}
  {!!capture.placements&&<details><summary>View sanitized timings</summary><textarea aria-label="Sanitized Run21 timings" readOnly value={exportRun21Capture()} className="mt-2 min-h-40 w-full text-xs"/></details>}
 </section>;
}
