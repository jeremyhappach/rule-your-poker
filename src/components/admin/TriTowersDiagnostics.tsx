import {useEffect,useRef,useState} from 'react';
import {useAccountAccess} from '@/lib/accountAccessContext';
import {Button} from '@/components/ui/button';
import {useTriCaptureActive} from '@/hooks/useTriLocalCapture';
import {clearTriCapture,exportTriCapture,startTriCapture,stopTriCapture,triCaptureState} from '@/lib/triTowers/localCapture';
import {TriTowersConnectionCheck} from './TriTowersConnectionCheck';

export function TriCaptureIndicator(){const active=useTriCaptureActive();return active?<span role="status" className="text-xs font-semibold text-amber-300">Tri-Towers capture active</span>:null;}
export function TriTowersDiagnostics(){
 const account=useAccountAccess(),active=useTriCaptureActive(),[message,setMessage]=useState(''),urls=useRef<string[]>([]);
 useEffect(()=>()=>{for(const url of urls.current)URL.revokeObjectURL(url);},[]);
 if(!account?.access.admin||!account.access.enabled||account.access.kid)return null;
 const state=triCaptureState();
 const copy=async()=>{try{await navigator.clipboard.writeText(exportTriCapture());setMessage('Timings copied.');}catch{setMessage('Copy unavailable. Use Share or Download timings.');}};
 const share=async()=>{try{await navigator.share({title:'Async Tri-Towers timings',text:exportTriCapture()});setMessage('Share sheet opened.');}catch{setMessage('Sharing cancelled or unavailable. Use Download timings.');}};
 const download=()=>{try{for(const url of urls.current)URL.revokeObjectURL(url);urls.current=[];const url=URL.createObjectURL(new Blob([exportTriCapture()],{type:'application/json'}));urls.current.push(url);const a=document.createElement('a');a.href=url;a.download='tri-towers-timings.json';document.body.appendChild(a);a.click();a.remove();setMessage('Download opened. Save the JSON file.');}catch{setMessage('Download unavailable. Copy the selectable timings below.');}};
 return <section aria-label="Tri-Towers Diagnostics" className="space-y-3 rounded-lg border p-3">
  <h3 className="font-semibold">Tri-Towers Diagnostics</h3>
  {typeof __TRI_TOWERS_CONNECTION_CHECK__!=='undefined'&&__TRI_TOWERS_CONNECTION_CHECK__?<TriTowersConnectionCheck/>:null}
  <p className="text-sm">Capture Async Tri-Towers action timings on this device. Disabled by default; nothing is uploaded. No cards, scores, names or match IDs are recorded.</p>
  <p className="text-xs text-muted-foreground">Stops on leaving the game, after 64 actions or 20 minutes. Export before reloading, closing or signing out. Paint opportunity is not proof of physical pixels.</p>
  <TriCaptureIndicator/><p role="status">{active?'Capture running':`Capture stopped · ${state.status}`} · {state.actions} actions</p>
  <div className="flex flex-wrap gap-2">
   <Button disabled={active} onClick={()=>{if(startTriCapture())setMessage('Capture started. Close Settings and play Async Tri-Towers.');}}>Start Tri-Towers capture</Button>
   <Button variant="outline" disabled={!active} onClick={()=>stopTriCapture()}>Stop capture</Button>
   <Button variant="outline" disabled={!state.actions} onClick={()=>void copy()}>Copy timings</Button>
   <Button variant="outline" disabled={!state.actions} onClick={()=>void share()}>Share timings</Button>
   <Button variant="outline" disabled={!state.actions} onClick={download}>Download timings</Button>
   <Button variant="outline" onClick={()=>{clearTriCapture();setMessage('Capture cleared.');}}>Clear capture</Button>
  </div>
  {message&&<p role="status">{message}</p>}
  {!!state.actions&&<details><summary>View sanitized timings</summary><textarea aria-label="Sanitized Tri-Towers timings" readOnly value={exportTriCapture()} className="mt-2 min-h-40 w-full text-xs"/></details>}
 </section>;
}
