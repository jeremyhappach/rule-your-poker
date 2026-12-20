import type {ChildSummary,Home} from './client';

// A historical finale ACK does not mean that all child reveals were watched.
export const mayViewFinale=(home:Home)=>!!home.receipt&&home.reviewsComplete===true&&!home.lineup.some(child=>child.bonusAvailable);
export const needsChildReview=(child:ChildSummary,_userId:string)=>child.flowVersion==='delayed/sealed/1'?(child.reviewCount??0)>0:child.terminal&&child.viewed===false;

// Server eligibility includes same-deal embargoes. Turn ownership is independent.
export const pendingReviewCount=(child:ChildSummary,userId:string)=>child.flowVersion==='delayed/sealed/1'
 ?Math.max(0,child.reviewCount??0):Number(needsChildReview(child,userId));
export const hasPendingReview=(child:ChildSummary,userId:string)=>pendingReviewCount(child,userId)>0;

export function pendingTurnReviews(value:Reviews,throughRound=Infinity){
 if(value.orderedReviews)return value.events.filter(e=>e.kind==='attempt'&&!e.seen&&e.round<=throughRound).sort((a,b)=>a.round-b.round);
 const latest=value.turnReviewId===undefined
  ?value.events.filter(e=>e.kind==='attempt').sort((a,b)=>a.round-b.round).at(-1)
  :value.events.find(e=>e.id===value.turnReviewId);
 return latest&&!latest.seen&&latest.round>(value.revealedThrough??-1)?[latest]:[];
}

export function latestTurnReview(value:Reviews,throughRound=Infinity){
 return pendingTurnReviews(value,throughRound)[0];
}

export interface ReviewEvent {
 id:string;kind:'attempt'|'child';actor:string|null;actorName?:string;round:number;score:number|null;at:string;
 receipt:{game:string;rules:any;result?:any;move?:any;reason?:string;winner?:string|null;stake?:number;organizerDelta?:number;opponentDelta?:number};
 board:any;seen:boolean;beforeScore?:number;afterScore?:number;
}
export interface Reviews {orderedReviews?:boolean;bonusAvailable?:boolean;turnReviewId?:string|null;revealedThrough?:number|null;events:ReviewEvent[];finalBoard?:import('@/lib/ptownWords/model').WordsSnapshot;terminal:boolean;actor:string;segment:number;revision:number;started:boolean;expiresAt:string;held:boolean;serverAt:number}
export const money=(n:number)=>`${n<0?'−':n>0?'+':''}$${Math.abs(n).toLocaleString()}`;
export const turnTime=(expires:string|null,now:number)=>{
 const minutes=Math.max(0,Math.ceil((Date.parse(expires??'')-now)/60000));
 return Number.isFinite(minutes)?`${Math.floor(minutes/60)}h ${minutes%60}m`:'—';
};
export const reviewDuration=(reduced:boolean)=>reduced?1000:5000;
export const mayStart=(v:Reviews,user:string,segment:number,now:number,visible:boolean,online:boolean)=>
 visible&&online&&!v.held&&!v.terminal&&v.actor===user&&v.segment===segment&&!v.started&&Date.parse(v.expiresAt)>now;
