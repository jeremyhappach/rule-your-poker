import {useRef} from 'react';
import {TriScorePill,type TriScore} from '@/components/triTowers/TriTowersPresentation';
import './asyncScorePills.css';

/** Shared competitive display. Only the explicitly reviewed player's value animates. */
export function AsyncScorePills({players,userId,actor,score,label='Cumulative scores'}:{
 players:TriScore[];userId:string;actor?:string;score?:number;label?:string;
}){
 const root=useRef<HTMLDivElement>(null);
 const ordered=[...players].sort((a,b)=>Number(b.id===userId)-Number(a.id===userId));
 return <div ref={root} className="async-score-comparison" aria-label={label}>
  {ordered.map(item=><TriScorePill key={item.id} root={root} item={item} value={item.id===actor?score??item.score:item.score}/>)}
 </div>;
}
