import {useEffect,useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
import type {TriMode} from '@/lib/triTowers/fastMode';
type Setting={mode:TriMode;revision:number};
export function TriTowersPlaySettings(){
 const [saved,setSaved]=useState<Setting|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function load(){const {data,error}=await supabase.rpc('tri_towers_play_default' as never);if(error)setError(error.message);else setSaved(data as unknown as Setting);}
 useEffect(()=>{void load();},[]);
 async function change(mode:TriMode){
  if(!saved||busy)return;setBusy(true);setError('');
  const {data,error}=await supabase.rpc('tri_towers_play_default' as never,{p_mode:mode,p_revision:saved.revision} as never);
  if(error){setError(error.message);await load();}else setSaved(data as unknown as Setting);setBusy(false);
 }
 return <section className="space-y-3 rounded-lg border p-3" aria-labelledby="tri-play-default">
  <h3 id="tri-play-default">Tri-Towers play default</h3>
  <label>Play mode <select aria-label="Tri-Towers play default" disabled={!saved||busy} value={saved?.mode??'friendly_fast'} onChange={e=>void change(e.target.value as TriMode)}>
   <option value="friendly_fast">Fast Local</option><option value="server_enforced">Server-Enforced</option>
  </select></label>
  <p>Applies to new Async matches, Arcade games and live games. Games already started keep their current mode.</p>
  <p>Fast Local makes the deck available on the device; encryption only discourages casual inspection. The server verifies actions and results. Server-Enforced keeps hidden cards on the server.</p>
  {error&&<p role="alert">{error}</p>}
 </section>;
}
