import type {RoundConfig} from '../hillCountry/CoursePicker';
import {lengths} from '@/lib/hillCountry/rounds.mjs';

export function DiscMark(){
 return <svg width="72" height="48" viewBox="0 0 90 60" fill="none" aria-hidden>
  <path d="M5 46Q37 5 74 18" stroke="#ccebab" strokeDasharray="4 4" strokeWidth="2"/>
  <path d="M32 12h28l-6 21H38zM31 33h30l-4 9H35zM46 7v47" stroke="#efdfaf" strokeWidth="2.5"/>
  <path d="M29 11h34" stroke="#ffca4d" strokeWidth="6"/>
  <ellipse cx="68" cy="27" rx="20" ry="6" transform="rotate(-21 68 27)" fill="#d5f760" stroke="#244637" strokeWidth="2"/>
 </svg>;
}
export default function FrolfPicker({value,onChange}:{value:RoundConfig;onChange:(v:RoundConfig)=>void}){
 return <div style={{background:'#143e34',color:'#fff9e8',padding:12,borderRadius:16,display:'grid',gap:10}}>
  <div style={{display:'flex',alignItems:'center',gap:8}}><DiscMark/><div><strong>Bradley Park</strong><br/><small>Peoria · Ledgestone 2025 · Par 55</small></div></div>
  <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
   <label>Round <select style={{background:'#0a2925',color:'white',padding:8}} value={value.rounds} onChange={e=>onChange({...value,rounds:Number(e.target.value)})}>
    {lengths.map(n=><option key={n} value={n}>{n} holes</option>)}</select></label>
   <label>Start <select style={{background:'#0a2925',color:'white',padding:8}} value={value.side} onChange={e=>onChange({...value,side:e.target.value==='back'?'back':'front'})}>
    <option value="front">Front · 1</option><option value="back">Back · 10</option></select></label>
  </div>
 </div>;
}
