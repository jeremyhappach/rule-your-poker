import {variants} from '@/lib/darts/rules.mjs';

export function DartsFormat({value,onChange}:{value:string;onChange:(value:string)=>void}){
 return <label className="grid gap-1">Bullseye format
  <select className="rounded-md bg-background p-2 text-foreground" value={value} onChange={e=>onChange(e.target.value)}>
   {variants.map((format:string)=><option key={format}>{format}</option>)}
  </select>
 </label>;
}
