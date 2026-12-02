import type {ChildSummary,Home} from './client';
export const SEALED_POLICY='delayed/sealed/1';
export const asyncRoundTitle=(round?:number)=>round?`Your Turn: Round ${round}`:'Your turn!';
export const postRoundPath=(matchId:string,childId:string,round:number)=>`/delayed/${matchId}?review=${childId}&postRound=${round}`;
export const simultaneousCard=(child:ChildSummary)=>child.flowVersion===SEALED_POLICY||child.game==='five-alive';
export const newSimultaneousCard=(child:ChildSummary,home:Home)=>home.policyVersion===SEALED_POLICY&&simultaneousCard(child);
// The authority projects completion of all regular rounds separately from
// terminal settlement: competitive bonuses and tiebreakers can still be open.
export const finalReviewAvailable=(child:ChildSummary)=>child.terminal||child.regularComplete===true;
// Tri-Towers' first post-regular visit reviews Round 2 and then admits the
// authoritative bonus branch or ending. A completed bonus uses normal review.
export const finalReviewLabel=(child:ChildSummary,userId:string)=>
 child.game==='tri-towers'&&child.regularComplete&&child.regularRounds!==undefined&&
 child.completedRounds?.[userId]===child.regularRounds
 ?'Start Round '+(child.regularRounds+1):'View Results';
