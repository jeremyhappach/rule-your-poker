import {useLayoutEffect,useState,type RefObject} from 'react';

export function TriBonusFlight({root,tower,amount,progress}:{root:RefObject<HTMLDivElement>;tower:number;amount:number;progress:number}){
 return <ScoreAwardFlight root={root} sourceSelector={`[data-tower-award="${tower}"]`} amount={amount} progress={progress} label={`+${amount/1000}K`}/>;
}
/** Container-relative award flight; the default destination preserves tower playback. */
export function ScoreAwardFlight({root,sourceSelector,targetSelector,amount,progress,label,className='tri-bonus-flight'}:{root:RefObject<HTMLDivElement>;sourceSelector:string;targetSelector?:string;amount:number;progress:number;label?:string;className?:string}){
 const [source,setSource]=useState<{x:number;y:number;toX:number;toY:number}|null>(null);
 useLayoutEffect(()=>{
  const board=root.current,badge=board?.querySelector<HTMLElement>(sourceSelector),target=targetSelector?board?.querySelector<HTMLElement>(targetSelector):null;
  if(!board||!badge)return;
  const measure=()=>{const b=board.getBoundingClientRect(),a=badge.getBoundingClientRect(),t=target?.getBoundingClientRect();if(b.width&&b.height)setSource({x:100*(a.left+a.width/2-b.left)/b.width,y:100*(a.top+a.height/2-b.top)/b.height,toX:t?100*(t.left+t.width/2-b.left)/b.width:50,toY:t?100*(t.top+t.height/2-b.top)/b.height:48});};
  const observer=new ResizeObserver(measure);observer.observe(board);measure();return()=>observer.disconnect();
 },[root,sourceSelector,targetSelector]);
 return source?<span className={className} aria-hidden="true" style={{left:`${source.x+(source.toX-source.x)*progress}%`,top:`${source.y+(source.toY-source.y)*progress}%`}}>{label??`+${amount.toLocaleString()}`}</span>:null;
}
