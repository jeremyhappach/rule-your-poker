import {useLayoutEffect,useState,type RefObject} from 'react';

export function TriBonusFlight({root,tower,amount,progress}:{root:RefObject<HTMLDivElement>;tower:number;amount:number;progress:number}){
 const [source,setSource]=useState<{x:number;y:number}|null>(null);
 useLayoutEffect(()=>{
  const board=root.current,badge=board?.querySelector<HTMLElement>(`[data-tower-award="${tower}"]`);
  if(!board||!badge)return;
  const measure=()=>{const b=board.getBoundingClientRect(),a=badge.getBoundingClientRect();if(b.width&&b.height)setSource({x:100*(a.left+a.width/2-b.left)/b.width,y:100*(a.top+a.height/2-b.top)/b.height});};
  const observer=new ResizeObserver(measure);observer.observe(board);measure();return()=>observer.disconnect();
 },[root,tower]);
 return source?<span className="tri-bonus-flight" aria-hidden="true" style={{left:`${source.x+(50-source.x)*progress}%`,top:`${source.y+(48-source.y)*progress}%`}}>+{amount/1000}K</span>:null;
}
