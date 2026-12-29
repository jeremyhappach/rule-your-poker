import {useLayoutEffect,useRef} from 'react';
import {coursePicker} from './selection.mjs';
export type RoundConfig={difficulty?:string;course:string;version:string;rounds:number;side:'front'|'back';tee:number;pin:number};
export default function CoursePicker({value,onChange}:{value:RoundConfig|null;onChange:(value:RoundConfig|null)=>void}){
 const root=useRef<HTMLDivElement>(null),initial=useRef(value),change=useRef(onChange);
 change.current=onChange;
 useLayoutEffect(()=>{
  const el=root.current!;
  coursePicker(el,initial.current,(config:RoundConfig|null)=>change.current(config));
  return ()=>el.replaceChildren();
 },[]);
 return <div ref={root}/>;
}
