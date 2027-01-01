import {ChessHistoryButton} from '@/components/chess/ChessHistory';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {RunbackLink} from './RunbackLink';
import {delayedRpc} from '@/lib/delayed/client';
import type {CompactGame} from '@/lib/delayed/gameDisplay';
import {matchGameMix} from '@/lib/delayed/lobbyPresentation';
import {money} from '@/lib/delayed/reviews';
import {matchRecordPath} from '@/lib/delayed/matchRecord';
import {supabase} from '@/integrations/supabase/client';
import {AsyncSessionName} from './AsyncSessionName';
import {useAsyncActivity} from './AsyncActivity';
import {MatchActionSummary} from './MatchActionSummary';
import '@/lib/delayed/delayed.css';

type Entry={id:string;opponent:string;startedAt:string;completedAt:string;count:number;net:number|null;realMoney:boolean};
type ArchiveRow=Omit<Entry,'net'|'startedAt'>&{viewer:string;net:number|null;lineup:CompactGame[]};
type Page={rows:ArchiveRow[];more:boolean};

function Archive({profileId}:{profileId?:string}){
 const activity=useAsyncActivity();
 const [rows,setRows]=useState<ArchiveRow[]>([]),[more,setMore]=useState(false),[error,setError]=useState(false),[pending,setPending]=useState(false);
 const busy=useRef(false),generation=useRef(0),next=useRef<HTMLButtonElement>(null);
 const load=useCallback(async(last?:ArchiveRow)=>{
  if(busy.current)return;
  const epoch=generation.current;busy.current=true;setPending(true);setError(false);
  try{
   const page=await delayedRpc<Page>('delayed_archive_page',{p_profile:profileId,p_before:last?.completedAt??null,p_before_id:last?.id??null});
   if(epoch!==generation.current)return;
   setRows(old=>{
    const seen=new Set(old.map(r=>r.id)),merged=[...old];
    for(const row of page.rows)if(!seen.has(row.id)){seen.add(row.id);merged.push(row);}
    return merged;
   });
   setMore(page.more);
  }catch{if(epoch===generation.current)setError(true);}
  finally{if(epoch===generation.current){busy.current=false;setPending(false);}}
 },[profileId]);
 useEffect(()=>{void load();return()=>{generation.current++;busy.current=false;};},[load]);
 const last=rows.at(-1);
 useEffect(()=>{
  if(!more||pending||error||!next.current||typeof IntersectionObserver==='undefined')return;
  let active=true;
  const observer=new IntersectionObserver(entries=>{if(active&&entries.some(e=>e.isIntersecting))void load(last);},{rootMargin:'0px 0px 320px'});
  observer.observe(next.current);
  return()=>{active=false;observer.disconnect();};
 },[more,pending,error,last,load]);
 return <section aria-label="Async match history">{rows.map(r=><article key={r.id} className="delayed-history-card delayed-history-card-link">
  <div className="async-history-heading"><Link className="delayed-card-link" to={'/delayed/'+r.id}><strong><AsyncSessionName realMoney={r.realMoney}>{r.viewer||'You'} vs {r.opponent}</AsyncSessionName></strong></Link><span className="async-badge">Async</span></div>
  <span>{new Date(r.completedAt).toLocaleString()} · {r.count} games</span>
  <p className="delayed-game-mix" aria-label="Match game mix">{matchGameMix(r.lineup)}</p>
  {activity?.userId===profileId&&activity?.matches.filter(m=>m.home.id===r.id).map(status=><MatchActionSummary key={r.id} status={status}/>)}
  {r.net===null?<b>Result sealed</b>:<b>{r.net>0?'W':r.net<0?'L':'Draw'} {money(r.net)}</b>}{r.realMoney&&<small>Balances have been settled</small>}
 </article>)}
 {pending&&<p role="status">Loading async history…</p>}
 {error?<p role="alert">Async match history unavailable.<button disabled={pending} onClick={()=>void load(last)}>Retry</button></p>:more&&<button ref={next} disabled={pending} onClick={()=>void load(last)}>Load older async matches</button>}
 </section>;
}

export function AsyncHistory({profileId,balance=false,viewerName,showGameMix=false}:{profileId?:string;balance?:boolean;viewerName?:string;showGameMix?:boolean}){
 const activity=useAsyncActivity();
 if(showGameMix&&activity&&activity.userId!==profileId)return null;
 if(showGameMix)return <Archive key={profileId} profileId={profileId}/>;
 return <History profileId={profileId} balance={balance} viewerName={viewerName}/>;
}
function History({profileId,balance,viewerName}:{profileId?:string;balance:boolean;viewerName?:string}){
 const location=useLocation();
 const [name,setName]=useState(viewerName??'You');
 const [rows,setRows]=useState<Entry[]>([]),[error,setError]=useState(''),[more,setMore]=useState(false),[pending,setPending]=useState(false),generation=useRef(0),busy=useRef(false);
 const load=async(older=false)=>{if(busy.current)return;busy.current=true;setPending(true);const epoch=++generation.current,last=older?rows.at(-1):undefined;
  try{const values=await delayedRpc<Entry[]>('delayed_history',{p_profile:profileId??null,p_before:last?.completedAt??null,p_before_id:last?.id??null});
   if(epoch!==generation.current)return;setRows(old=>older?[...old,...values.filter(v=>!old.some(r=>r.id===v.id))]:values);setMore(values.length===30);setError('');
  }catch{if(epoch===generation.current)setError('Async match history unavailable.');}finally{if(epoch===generation.current){busy.current=false;setPending(false);}}
 };
 useEffect(()=>{busy.current=false;setRows([]);setMore(false);void load();return()=>{generation.current++;};},[profileId]);
 useEffect(()=>{if(viewerName){setName(viewerName);return;}if(!profileId)return;let alive=true;setName('You');void supabase.from('profiles').select('username').eq('id',profileId).maybeSingle().then(({data})=>{if(alive&&data?.username)setName(data.username);});return()=>{alive=false;};},[profileId,viewerName]);
 return <section aria-label="Async match history">{error&&<p role="alert">{error}<button disabled={pending} onClick={()=>void load(rows.length>0)}>Retry</button></p>}{rows.map(r=><article key={r.id} className="delayed-history-card">
  <div className="async-history-heading"><strong><AsyncSessionName realMoney={r.realMoney}>{name} vs {r.opponent}</AsyncSessionName></strong><span className="async-badge">Async</span></div>
  <span>{new Date(r.completedAt).toLocaleString()} · {r.count} games</span>
  {!balance&&<small>Started {new Date(r.startedAt).toLocaleString()}</small>}
  {r.net===null?<b>Result sealed</b>:<b>{r.net>0?'W':r.net<0?'L':'Draw'} {money(r.net)}</b>}{r.realMoney&&<small>Balances have been settled</small>}
  <Link className="async-see-results" to={r.net===null?'/delayed/'+r.id:matchRecordPath(r.id)}>See Results</Link>
  <ChessHistoryButton mode="async" matchId={r.id} label="Chess boards"/>
  {!balance&&<RunbackLink matchId={r.id} returnTo={location.pathname+location.search} label={'Run It Back against '+r.opponent+' · '+new Date(r.completedAt).toLocaleString()}/>}
 </article>)}{pending&&<p role="status">Loading async history…</p>}{more&&<button disabled={pending} onClick={()=>void load(true)}>Load older async matches</button>}</section>;
}
