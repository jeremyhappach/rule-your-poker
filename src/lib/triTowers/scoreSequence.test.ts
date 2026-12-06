import {expect,it} from 'vitest';
import rules from './rules-v4.json';
import {triScorePlan,triScoreFrame,triLiveScore} from './scoreSequence';
const result={score:87020,timeBonus:420,stockBonus:7000,reason:'cleared'};
const removed=[1,0,2],plan=triScorePlan(rules,removed,result);
it('keeps net run points visible and counts actual tower locations in unlock order',()=>{
 expect(triLiveScore(79600,removed,rules)).toBe(49600);
 expect(plan.towers).toEqual([{tower:1,amount:5000},{tower:0,amount:10000},{tower:2,amount:15000}]);
 expect(triScoreFrame(plan,0).score).toBe(49600);
 expect(triScoreFrame(plan,3250)).toMatchObject({score:49600,flight:{tower:1,amount:5000,progress:0}});
 expect(triScoreFrame(plan,3950).score).toBe(54600);
 expect(triScoreFrame(plan,4650).score).toBe(64600);
 expect(triScoreFrame(plan,5350).score).toBe(79600);
});
it.each([1,7,23])('adds each of %i stock cards as an exact jump before the timer',cards=>{
 const p=triScorePlan(rules,removed,{...result,score:80020+cards*1000,stockBonus:cards*1000});
 for(let i=0;i<=cards;i++)expect(triScoreFrame(p,p.stockStart+i*1250/cards)).toMatchObject({score:79600+i*1000,stockRemaining:cards-i,timerProgress:0});
 expect(triScoreFrame(p,(p.timerStart+p.countEnd)/2).score).toBe(p.final-210);
 expect(triScoreFrame(p,p.countEnd)).toMatchObject({score:p.final,timerProgress:1});
 expect(triScoreFrame(p,p.homeAt).center).toBe(0);
});
it.each([['take_score',420,64420],['timeout',0,64000]])('preserves %s awards and final total',(reason,timeBonus,score)=>{
 const p=triScorePlan(rules,[1,0],{reason:reason as string,timeBonus:timeBonus as number,score:score as number,stockBonus:0});
 expect(p.base).toBe(49000);expect(p.cards).toBe(0);expect(triScoreFrame(p,4650).score).toBe(score);
});
it('does not invent a new floor while hiding already-awarded tower points',()=>{
 // Canonical draw penalties can spend pending tower points. Display arithmetic must conserve them.
 const p=triScorePlan(rules,[1],{reason:'timeout',timeBonus:0,stockBonus:0,score:4900});
 expect(triLiveScore(4900,[1],rules)).toBe(-100);expect(p.base).toBe(-100);expect(triScoreFrame(p,4650).score).toBe(4900);
});

it('slows the sequence while fitting the unchanged result hold',()=>{
 expect(plan.countEnd-plan.offset).toBe(4650);expect(plan.homeAt-plan.offset).toBeLessThan(rules.holdMs);
 expect(plan.stockStart-plan.offset).toBe(2350);expect(plan.stockEnd-plan.stockStart).toBe(1250);
 expect(plan.countEnd-plan.timerStart).toBe(1050);
});
