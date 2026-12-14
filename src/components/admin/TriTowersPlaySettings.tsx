import {useEffect,useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
import type {TriMode} from '@/lib/triTowers/fastMode';
type Setting={mode:TriMode;revision:number};
const games = {
 'tri-towers': {title:'Tri-Towers',rpc:'tri_towers_play_default'},
 run21: {title:'Run21',rpc:'run21_play_default'},
 '357-drop': {title:'357 Drop',rpc:'drop357_play_default'},
} as const;
export function TriTowersPlaySettings({game='tri-towers'}:{game?:keyof typeof games}){
 const {title,rpc}=games[game],drop=game==='357-drop',label=game+'-play-default';
 const [saved,setSaved]=useState<Setting|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function load(){const {data,error}=await supabase.rpc(rpc as never);if(error)setError(error.message);else setSaved(data as unknown as Setting);}
 useEffect(()=>{setSaved(null);setError('');void load();},[game]);
 async function change(mode:TriMode){
  if(!saved||busy)return;setBusy(true);setError('');
  const {data,error}=await supabase.rpc(rpc as never,{p_mode:mode,p_revision:saved.revision} as never);
  if(error){setError(error.message);await load();}else setSaved(data as unknown as Setting);setBusy(false);
 }
 return <section className="space-y-3 rounded-lg border p-3" aria-labelledby={label}>
  <h3 id={label}>{title} play default</h3>
  <label>Play mode <select aria-label={title+' play default'} disabled={!saved||busy} value={saved?.mode??'server_enforced'} onChange={e=>void change(e.target.value as TriMode)}>
   <option value="friendly_fast">Fast</option><option value="server_enforced">Server-Enforced</option>
  </select></label>
  <p>{drop?'New real-money and play-money matches inherit this choice when the invitation is created. New Arcade runs capture it at start.':'Applies to new Async matches, Arcade games and live games.'} Games already started keep their current mode.</p>
  <p>Fast makes the deck available on the device. A determined device owner can inspect future cards{game==='run21'?' and use them to choose whether to draw or stop':''}.{!drop&&' Use it for friendly games.'} The server verifies legal actions, scores and results. Server-Enforced keeps future cards on the server.</p>
  {error&&<p role="alert">{error}</p>}
 </section>;
}
