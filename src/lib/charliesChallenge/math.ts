import type {Config} from './rules';
/** Nonzero operands, bounded totals, and gradual challenge at the three gates. */
export function mathProblem(config:Config,stage:number,serial:number,rng:(max:number)=>number){
 const rules=config.mathRules!,limit=rules.limits[stage];
 const a=2+rng(limit-3),b=1+rng(limit-a);
 if(rules.groups&&serial%3===2){const groups=[2,5,10][rng(stage+1)],count=2+rng(5+stage*2);return {text:`${count} × ${groups}`,answer:count*groups};}
 if(rules.missing&&stage>0&&serial%3===1)return {text:`${a} + ? = ${a+b}`,answer:b};
 return serial%2===0?{text:`${a} + ${b}`,answer:a+b}:{text:`${a+b} − ${b}`,answer:a};
}
