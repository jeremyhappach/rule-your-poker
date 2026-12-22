import type {RoundConfig} from '../hillCountry/CoursePicker';
import {useLayoutEffect,useRef} from 'react';
import {coursePicker} from './scorecard.mjs';

export function DiscMark(){
 return <svg width="72" height="48" viewBox="0 0 90 60" fill="none" aria-hidden>
  <path d="M5 46Q37 5 74 18" stroke="#ccebab" strokeDasharray="4 4" strokeWidth="2"/>
  <path d="M32 12h28l-6 21H38zM31 33h30l-4 9H35zM46 7v47" stroke="#efdfaf" strokeWidth="2.5"/>
  <path d="M29 11h34" stroke="#ffca4d" strokeWidth="6"/>
  <ellipse cx="68" cy="27" rx="20" ry="6" transform="rotate(-21 68 27)" fill="#d5f760" stroke="#244637" strokeWidth="2"/>
 </svg>;
}
export default function FrolfPicker({value,onChange}:{value:RoundConfig|null;onChange:(v:RoundConfig|null)=>void}){
 const root=useRef<HTMLDivElement>(null),initial=useRef(value),change=useRef(onChange);
 change.current=onChange;
 useLayoutEffect(()=>{
  const el=root.current!;
  coursePicker(el,initial.current,(config:RoundConfig|null)=>change.current(config));
  return ()=>el.replaceChildren();
 },[]);
 return <div ref={root}/>;
}
