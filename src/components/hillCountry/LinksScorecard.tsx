import type {ChildSummary,Home} from '@/lib/delayed/client';
import olmosCard from '@/lib/hillCountry/olmos-card.json';
import coyoteCard from '@/lib/hillCountry/coyote-card.json';
import peoriaCard from '@/lib/hillCountry/peoria-card.json';
import {COYOTE,OLMOS,PEORIA,areaCourse,holeNumber} from '@/lib/hillCountry/rounds.mjs';
import {isBradleyRound} from '@/lib/frolf/identity.mjs';
import {bradleyLayout} from '@/lib/frolf/rounds.mjs';
import {scoreName} from './impact.mjs';
import {sources} from '@/lib/hillCountry/mount-hawley-v5.json';
import {holes as originalHoles} from '@/lib/hillCountry/hill-country.json';
import './linksScorecard.css';

type Props={home:Home;child:ChildSummary;userId:string};
const relative=(delta:number)=>delta===0?'E':delta>0?'+'+delta:'−'+Math.abs(delta);

// Score at the same checkpoint even when the viewer has more completed holes.
// Receipt ordinals, not physical hole numbers, define play order on a Back start.
function linksScores({home,child,userId}:Props){
 const opponent=home.players.find(p=>p.id!==userId);
 if(!opponent)return null;
 const scores=(id:string)=>new Map((child.holeResults??[]).filter(r=>r.actor===id).map(r=>[r.hole,r.score]));
 const mine=scores(userId),other=scores(opponent.id);
 const holes=Array.from({length:child.config.rounds??1},(_,index)=>index+1);
 const numbers=holes.map(n=>holeNumber(child.config,n));
 const sum=(values:Map<number,number>,ordinals=holes)=>ordinals.reduce((total,n)=>total+(values.get(n)??0),0);
 const players=[{id:userId,name:'You',values:mine},{id:opponent.id,name:opponent.name,values:other}];
 // Thru includes sealed holes. Only the disclosed ordinals contribute strokes
 // and par, including when a Back start wraps from hole 18 to hole 1.
 const regional=areaCourse(child.config.course);
 const course=isBradleyRound(child.config)?bradleyLayout(child.config.woods).holes:holes.length===1?originalHoles:regional?
   Array.from(regional.pars as string,par=>({par:Number(par)})):
   child.config.course===OLMOS?olmosCard.holes:child.config.course===COYOTE?coyoteCard.holes:child.config.course===PEORIA?peoriaCard.holes:sources.scorecard.holes;
 const leaderboard=players.map(({id,name,values})=>{
  const shown=holes.filter(n=>values.has(n));
  const strokes=sum(values);
  const par=shown.reduce((total,n)=>total+course[numbers[n-1]-1].par,0);
  const thru=child.completedRounds?.[id]??shown.length;
  return {id,name:home.players.find(p=>p.id===id)?.name||name,strokes,thru,shown:shown.length,
   delta:shown.length?strokes-par:null};
 }).sort((a,b)=>(a.delta??Infinity)-(b.delta??Infinity));
 return {leaderboard,players,opponent,mine,other,holes,numbers,sum,course,title:isBradleyRound(child.config)?'Frolf':'Links'};
}

// Use the same disclosed holes as review. The raw totals can include sealed strokes.
export function LinksLobbyScores(props:Props){
 const scores=linksScores(props);
 if(!scores)return null;
 return <div className="delayed-scoreboard" aria-label={scores.title+' scores'}>
  {scores.leaderboard.map(p=><div key={p.id} data-player-id={p.id}>
   <span>{p.name}</span>
   <div className="async-score-value">
    <strong>{p.delta===null?'—':relative(p.delta)}</strong>
    {p.shown<p.thru&&<em className="async-pending">Sealed</em>}
   </div>
  </div>)}
 </div>;
}

export function LinksScorecard(props:Props){
 const {child}=props;
 const scores=linksScores(props);
 if(!scores||!child.holeResults)return null;
 const {leaderboard,players,opponent,mine,other,holes,numbers,sum,course}=scores;
 const shared=holes.filter(n=>mine.has(n)&&other.has(n));
 const lead=sum(other,shared)-sum(mine,shared);
 const standing=!lead?'Tied':(lead>0?'You lead by ':'You trail by ')+Math.abs(lead);
 const through=shared.at(-1);
 // Only paired, disclosed strokes can describe a result. The course number
 // can differ from the saved ordinal on a back-nine start.
 const number=through&&numbers[through-1];
 const strokes=through&&other.get(through);
 const par=number&&course[number-1]?.par;
 const pending=child.pendingResults?.[opponent.id]??0;
 const waiting=(child.completedRounds?.[opponent.id]??0)>mine.size&&pending>0;
 return <section className="links-async-card" aria-label={scores.title+' scorecard'}>
  <div className="links-standing">{through?standing+' through hole '+numbers[through-1]:'Scorecard'}</div>
  {strokes&&par?<div className="links-hole-result" role="status">
   <span>{opponent.name} · Hole {number}</span>
   <strong>{scoreName(strokes,par)}</strong>
   <span>{strokes} {strokes===1?'stroke':'strokes'} · Par {par}</span>
  </div>:null}
  <table className="links-running" aria-label={scores.title+' leaderboard'}>
   <thead><tr><th scope="col">Player</th><th scope="col" title="Relative to par">Score</th><th scope="col">Thru</th></tr></thead>
   <tbody>{leaderboard.map(p=><tr key={p.id}>
    <th scope="row"><div><span title={p.name}>{p.name}</span>
     {p.shown>0&&<small><b>{p.strokes}</b> {p.strokes===1?'stroke':'strokes'}</small>}
    </div></th>
    <td>{p.delta===null?'—':relative(p.delta)}
     {p.shown<p.thru&&<small>{p.shown?p.shown+' shown':'Sealed'}</small>}
    </td>
    <td>{p.thru}</td>
   </tr>)}</tbody>
  </table>
  {[0,9].filter(start=>start<holes.length).map(start=>{
   const block=holes.slice(start,start+9);
   return <table key={start} aria-label="Strokes by hole">
    <thead><tr><th scope="col">Hole</th>{block.map(n=><th scope="col" key={n}>{numbers[n-1]}</th>)}</tr></thead>
    <tbody>{players.map(p=><tr key={p.id}><th scope="row" title={p.name}>{p.name}</th>{block.map(n=>{
     const hidden=p.id===opponent.id&&pending>0&&n<=(child.completedRounds?.[p.id]??0);
     return <td key={n} data-latest={n===through||undefined}>{p.values.get(n)??(hidden?<span aria-label={mine.has(n)?'Replay ready':'Sealed'}>{mine.has(n)?'▶':'•'}</span>:'')}</td>;
    })}</tr>)}</tbody>
   </table>;
  })}
  {waiting&&<div className="links-sealed">Result sealed until you finish that hole.</div>}
 </section>;
}
