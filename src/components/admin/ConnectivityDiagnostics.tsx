import {useState,useSyncExternalStore} from 'react';
import {connectivityVersion,subscribeConnectivity,connectivityState,startConnectivity,stopConnectivity,clearConnectivity,exportConnectivity} from '@/lib/connectivity/diagnostics';
export function ConnectivityDiagnostics(){
 useSyncExternalStore(subscribeConnectivity,connectivityVersion);
 const [message,setMessage]=useState('');
 const {active,count}=connectivityState();
 return <section className="space-y-2 border rounded p-3" aria-label="Connectivity diagnostics">
  <h3 className="font-semibold">Connectivity diagnostics</h3>
  <p className="text-sm">Capture up to 20 minutes on this device. Play normally, briefly switch apps or disconnect, then return here. The report contains timings and request IDs only.</p>
  <p role="status">{active?'Capture running':`Capture stopped · ${count} events`}. {message}</p>
  <div className="flex flex-wrap gap-2">
   <button className="border rounded px-3 py-2" onClick={()=>{active?stopConnectivity():startConnectivity();setMessage('');}}>{active?'Stop capture':'Start capture'}</button>
   <button className="border rounded px-3 py-2" onClick={async()=>{stopConnectivity();const data=exportConnectivity();try{if(navigator.share&&navigator.canShare?.({files:[new File([data],'ptown-connectivity.json',{type:'application/json'})]})){await navigator.share({files:[new File([data],'ptown-connectivity.json',{type:'application/json'})]});}else{await navigator.clipboard.writeText(data);setMessage('Report copied.');}}catch{setMessage('Could not share. Use Download report.');}}}>Share report</button>
   <button className="border rounded px-3 py-2" onClick={()=>{stopConnectivity();const url=URL.createObjectURL(new Blob([exportConnectivity()],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='ptown-connectivity.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}>Download report</button>
   <button className="border rounded px-3 py-2" onClick={()=>{clearConnectivity();setMessage('');}}>Clear</button>
  </div>
 </section>;
}
