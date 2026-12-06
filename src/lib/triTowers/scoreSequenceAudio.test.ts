import {expect,it} from 'vitest';
import rules from './rules-v4.json';
import {triScorePlan} from './scoreSequence';
import {triScoreCue} from './scoreSequenceAudio';
const plan=triScorePlan(rules,[1,0,2],{score:87020,timeBonus:420,stockBonus:7000,reason:'cleared'});
function schedule(elapsed:number,state='running'){
 const tones:{type:string;start:number}[]=[],param={setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};
 const ctx={state,currentTime:0,createGain:()=>({gain:param,connect(){}}),createOscillator:()=>{const tone={type:'',start:0};tones.push(tone);return Object.assign(tone,{frequency:param,connect(){},start(at:number){tone.start=at;},stop(){}});}};
 triScoreCue(plan,elapsed,plan.countEnd+200-elapsed).schedule(ctx as any,{} as any,node=>node);
 return tones;
}
it('sounds one two-tone ding per stock card, between towers and timer only',()=>{
 const tones=schedule(0),dings=tones.filter(t=>t.type==='sine'),counts=tones.filter(t=>t.type==='square');
 expect(dings).toHaveLength(14);
 expect([...new Set(dings.map(t=>t.start))]).toEqual(Array.from({length:7},(_,i)=>(plan.stockStart+(i+1)*1250/7)/1000));
 expect(counts.every(t=>t.start<plan.stockStart/1000||t.start>=plan.timerStart/1000)).toBe(true);
});
it('seeks future card dings without replaying prior cards and does not sound a suspended context',()=>{
 expect(schedule(plan.stockStart+3.5*1250/7).filter(t=>t.type==='sine')).toHaveLength(8);
 expect(schedule(plan.stockEnd+1).filter(t=>t.type==='sine')).toHaveLength(0);
 expect(schedule(0,'suspended')).toHaveLength(0);
});
