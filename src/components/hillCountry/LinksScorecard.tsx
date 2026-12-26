import type {ChildSummary,Home} from '@/lib/delayed/client';
import {holeNumber} from '@/lib/hillCountry/rounds.mjs';
import './linksScorecard.css';

type Props={home:Home;child:ChildSummary;userId:string};

// Score at the same checkpoint even when the viewer has more completed holes.
// Receipt ordinals, not physical hole numbers, define play order on a Back start.
export function LinksScorecard({home,child,userId}:Props){
 const opponent=home.players.find(p=>p.id!==userId);
 if(!opponent||!child.holeResults)return null;
 const scores=(id:string)=>new Map(child.holeResults!.filter(r=>r.actor===id).map(r=>[r.hole,r.score]));
 const mine=scores(userId),other=scores(opponent.id);
 const holes=Array.from({length:child.config.rounds??1},(_,index)=>index+1);
 const shared=holes.filter(n=>mine.has(n)&&other.has(n));
 const sum=(values:Map<number,number>,ordinals=holes)=>ordinals.reduce((total,n)=>total+(values.get(n)??0),0);
 const lead=sum(other,shared)-sum(mine,shared);
 const standing=!lead?'Tied':(lead>0?'You lead by ':'You trail by ')+Math.abs(lead);
 const through=shared.at(-1);
 const pending=child.pendingResults?.[opponent.id]??0;
 const waiting=(child.completedRounds?.[opponent.id]??0)>mine.size&&pending>0;
 const players=[{id:userId,name:'You',values:mine},{id:opponent.id,name:opponent.name,values:other}];
 return <section className="links-async-card" aria-label="Links scorecard">
  <div className="links-standing">{through?standing+' through hole '+holeNumber(child.config,through):'Scorecard'}</div>
  <div className="links-running">{players.map(p=><div key={p.id}>
   <span>{p.name}</span><b>{p.values.size?sum(p.values):'—'}</b>
   <small>{p.values.size===1?'1 hole':p.values.size+' holes'}</small>
  </div>)}</div>
  {[0,9].filter(start=>start<holes.length).map(start=>{
   const block=holes.slice(start,start+9);
   return <table key={start} aria-label="Strokes by hole">
    <thead><tr><th scope="col">Hole</th>{block.map(n=><th scope="col" key={n}>{holeNumber(child.config,n)}</th>)}</tr></thead>
    <tbody>{players.map(p=><tr key={p.id}><th scope="row" title={p.name}>{p.name}</th>{block.map(n=>{
     const hidden=p.id===opponent.id&&pending>0&&n<=(child.completedRounds?.[p.id]??0);
     return <td key={n} data-latest={n===through||undefined}>{p.values.get(n)??(hidden?<span aria-label={mine.has(n)?'Replay ready':'Sealed'}>{mine.has(n)?'▶':'•'}</span>:'')}</td>;
    })}</tr>)}</tbody>
   </table>;
  })}
  {waiting&&<div className="links-sealed">Result sealed until you finish that hole.</div>}
 </section>;
}
