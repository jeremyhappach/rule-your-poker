import {useEffect,useState} from 'react';
import {BRADLEY,LOWER_855,isHistoricBradley} from '@/lib/frolf/identity.mjs';
import {classic,lower,ledgestone,selection} from '@/lib/frolf/rounds.mjs';
import {delayedRequest,type Home,type ChildSummary} from '@/lib/delayed/client';
import {postRoundPath,SEALED_POLICY} from '@/lib/delayed/sealedRounds';
import {AsyncResultLink} from '@/components/delayed/AsyncResultLink';
import styles from './asyncCard.css?inline';
import {pencilPath} from './scorecard.mjs';

function Score({value}:{value:number}){
 const path=pencilPath(value);
 return <>{value}{path&&<svg viewBox="0 0 14 22" aria-hidden="true"><path pathLength="1" d={path}/></svg>}</>;
}

type Props={home:Home;child:ChildSummary;userId:string};
type Card={
 id:string;matchId:string;game:string;config:ChildSummary['config'];round:number;revision:number;reviewRevision:number;
 terminal:boolean;held:boolean;partial:number;holeResults:NonNullable<ChildSummary['holeResults']>;pendingResults:Record<string,number>;
};
type Hole={number:number;par:number;feet:number};
const relative=(n:number)=>n>0?'+'+n:n===0?'E':String(n);

// The hole in a receipt is a round ordinal. Display the frozen course number,
// including 18 → 1 on a back start. Only sum holes actually disclosed to us.
function player(data:Card,holes:Hole[],id:string,name:string){
 const scores=new Map(data.holeResults.filter(a=>a.actor===id).map(a=>[a.hole,a.score]));
 let strokes=0,par=0;
 for(const [ordinal,value] of scores){
  strokes+=value;
  par+=holes[ordinal-1].par;
 }
 const pending=data.pendingResults[id]??0;
 return {id,name,scores,pending,completed:scores.size+pending,strokes,relative:relative(strokes-par)};
}

function opponentProgress(holes:Hole[],completed:number,round:number,terminal:boolean){
 if(terminal||completed>=holes.length)return 'Finished';
 const hole=holes[round-1]?.number;
 return completed>=round?'Waiting for you on hole '+hole:'On hole '+hole;
}

function Comparison({data,home,userId}:Omit<Props,'child'>&{data:Card}){
 const other=home.players.find(p=>p.id!==userId)!;
 const woods=(data.config as {woods?:string}).woods;
 const layout=woods===LOWER_855?lower:isHistoricBradley(woods)?classic:ledgestone;
 const holes:Hole[]=selection(layout,data.config.rounds,data.config.side).holes;
 const me=player(data,holes,userId,'You'),them=player(data,holes,other.id,other.name);
 const through=Math.min(them.completed,me.completed,data.round-1);
 const ready=holes.find((_,i)=>i<through&&!them.scores.has(i+1));
 const review=data.terminal?'/delayed/'+home.id+'?review='+data.id:postRoundPath(home.id,data.id,me.completed);
 const status=data.held?'Match on hold':opponentProgress(holes,them.completed,data.round,data.terminal);
 return <section className="frolf-card" aria-label="Bradley Park scorecard">
  <div className="fc-heading"><span>{layout===ledgestone?'Bradley Park':layout.title}</span><span>{holes.length} holes · Par {holes.reduce((s,h)=>s+h.par,0)}</span></div>
  {[me,them].map(p=><div className="fc-line" key={p.id}>
   <div><div className="fc-name">{p.name}</div><div className="fc-meta">{p===them?status+' · ':''}{p.completed} of {holes.length} complete</div></div>
   <div className="fc-total">{p.scores.size?p.relative:'—'}<div className="fc-meta">{p.scores.size?p.strokes+(p.strokes===1?' stroke':' strokes')+(p.pending?' · '+p.scores.size+' shown':''):'No scores yet'}</div></div>
  </div>)}
  {[0,9].filter(start=>start<holes.length).map(start=>{
   const block=holes.slice(start,start+9);
   return <table key={start} aria-label={'Holes '+block[0].number+' to '+block[block.length-1].number}>
    <thead><tr><th scope="col">Hole</th>{block.map((h,i)=><th key={h.number} scope="col" aria-current={!data.terminal&&data.round===start+i+1?'step':undefined}>{h.number}</th>)}</tr></thead>
    <tbody><tr><th scope="row">Feet</th>{block.map(h=><td key={h.number}>{Math.round(h.feet)}</td>)}</tr>
    <tr><th scope="row">Par</th>{block.map(h=><td key={h.number}>{h.par}</td>)}</tr>
    {[me,them].map(p=><tr className="fc-player" key={p.id}><th scope="row" title={p.name}>{p.name}</th>{block.map((h,i)=>{
     const ordinal=start+i+1,value=p.scores.get(ordinal);
     const partial=p===me&&ordinal===data.round&&data.partial>0;
     return <td key={h.number}>{value!==undefined?<span data-pencil={ordinal===p.scores.size} className={value<h.par?'fc-bird':undefined}><Score value={value}/></span>:
      ordinal<=p.completed?<span aria-label="Score sealed" className="fc-sealed">•</span>:partial?<i data-pencil="true" aria-label="Throws so far"><Score value={data.partial}/></i>:null}</td>;
    })}</tr>)}</tbody>
   </table>;
  })}
  {them.pending>0&&<div className="fc-note">• Sealed scores stay out of totals until you watch or skip the replay.</div>}
  {ready&&!data.held&&<AsyncResultLink userId={userId} className="fc-watch" to={review}>Watch hole {ready.number} replay</AsyncResultLink>}
 </section>;
}

export function AsyncScorecard({home,child,userId}:Props){
 const [attempt,retry]=useState(0);
 const [loaded,setLoaded]=useState<{key:string;data?:Card}>();
 const {id,revision,reviewCount,viewed,config}=child;
 const key=JSON.stringify([userId,home.id,id,revision,reviewCount,viewed,home.held,attempt]);
 const opponent=home.players.find(p=>p.id!==userId);
 const allowed=!!opponent&&home.players.some(p=>p.id===userId)&&config.course===BRADLEY;
 useEffect(()=>{
  if(!allowed)return;
  let active=true;
  void delayedRequest<Card>({op:'state',scorecard:true,game:'hill-country',childId:id,flowVersion:SEALED_POLICY}).then(data=>{
   if(!active)return;
   if(data.id!==id||data.matchId!==home.id||data.game!=='hill-country'||data.config.course!==BRADLEY||
    data.config.side!==config.side||data.config.rounds!==config.rounds||data.revision<revision)throw Error('Match changed');
   setLoaded({key,data});
  }).catch(()=>{if(active)setLoaded({key});});
  return ()=>{active=false;};
 },[key,allowed,id,home.id,revision,config.side,config.rounds]);
 if(!allowed)return null;
 if(loaded?.key!==key)return <div role="status">Loading scorecard…</div>;
 if(!loaded.data)return <div role="alert">Scorecard unavailable. <button type="button" onClick={()=>retry(n=>n+1)}>Retry</button></div>;
 return <><style>{styles}</style><Comparison data={loaded.data} home={home} userId={userId}/></>;
}

export function MatchScorecard(props:Props){
 const [open,setOpen]=useState(false);
 return <div className="frolf-match-card">
  <button type="button" className="delayed-secondary" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?'Hide scorecard':'Scorecard'}</button>
  {open&&<AsyncScorecard {...props}/>}
 </div>;
}
