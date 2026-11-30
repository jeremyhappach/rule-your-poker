import {expect,it} from 'vitest';
import {latestTurnReview,mayViewFinale,type Reviews} from './reviews';
it.each(['quintzee','run21','tri-towers','boxdrop','mega-card-golf','take-two','crib-lab','chucky-showdown','five-alive'])('%s sealed queue keeps earlier unacknowledged results after completion',game=>{
 const value={orderedReviews:true,terminal:true,events:[{id:'final',kind:'child',round:0,seen:true},{id:'r2',kind:'attempt',round:2,seen:true},{id:'r1',kind:'attempt',round:1,seen:false}].map(e=>({...e,receipt:{game}}))} as Reviews;
 expect(latestTurnReview(value)?.id).toBe('r1');value.events[2].seen=true;expect(latestTurnReview(value)).toBeUndefined();
});

it.each(['ptown-words','quintzee','run21','tri-towers','boxdrop','mega-card-golf','take-two','crib-lab','chucky-showdown'])('%s selects latest eligible play and never falls back to history',game=>{
 const events=Array.from({length:13},(_,i)=>({id:String(i),kind:'attempt' as const,actor:'opponent',round:i+1,score:10,at:'',receipt:{game,rules:{}},board:{},seen:false}));
 const value={events,turnReviewId:'12'} as Reviews;
 expect(latestTurnReview(value)?.round).toBe(13);
 events[12].seen=true;expect(latestTurnReview(value)).toBeUndefined();
 expect(events.slice(0,12).every(e=>!e.seen)).toBe(true);
});
it('does not replay a legacy Words turn already disclosed through gameplay',()=>{
 const value={events:[{id:'old',kind:'attempt',round:12,seen:false}],turnReviewId:'old',revealedThrough:12} as Reviews;
 expect(latestTurnReview(value)).toBeUndefined();
});
it('does not treat a completed outcome as an opponent turn',()=>{
 expect(latestTurnReview({events:[{id:'final',kind:'child',round:0,seen:false}],turnReviewId:null} as Reviews)).toBeUndefined();
});

it('keeps an owned pending bonus ahead of an already acknowledged match finale',()=>{
 const home={receipt:{},reviewsComplete:true,lineup:[{bonusAvailable:true}]} as any;expect(mayViewFinale(home)).toBe(false);home.lineup[0].bonusAvailable=false;expect(mayViewFinale(home)).toBe(true);
});
