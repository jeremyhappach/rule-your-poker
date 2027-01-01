import {isBradleyRound} from '../frolf/identity.mjs';
import type {ChildSummary,Home} from './client';
export const SEALED_POLICY='delayed/sealed/1';
export const isHoleReviewRound=(child?:Pick<ChildSummary,'game'|'config'>)=>child?.game==='hill-country'&&(child.config?.version==='ptown-golf/1'||isBradleyRound(child.config));
export const asyncRoundTitle=(round?:number)=>round?`Your Turn: Round ${round}`:'Your turn!';
export const postRoundPath=(matchId:string,childId:string,round:number)=>`/delayed/${matchId}?review=${childId}&postRound=${round}`;
export const returnToLobbyPath=(home:Pick<Home,'id'|'lineup'>)=>home.lineup.length===1?'/delayed':'/delayed/'+home.id;
export const simultaneousCard=(child:Pick<ChildSummary,"flowVersion"|"game">)=>child.flowVersion===SEALED_POLICY||child.game==='five-alive';
export const newSimultaneousCard=(child:ChildSummary,home:Home)=>home.policyVersion===SEALED_POLICY&&simultaneousCard(child);
// The authority projects completion of all regular rounds separately from
// terminal settlement: competitive bonuses and tiebreakers can still be open.
export const finalReviewAvailable=(child:ChildSummary)=>child.terminal||child.regularComplete===true;
export const bonusRoundAvailable=(child:ChildSummary,userId:string)=>
 ['tri-towers','quintzee','boxdrop'].includes(child.game)&&child.regularComplete===true&&child.regularRounds!==undefined&&
 child.round===child.regularRounds+1&&child.completedRounds?.[userId]===child.regularRounds&&
 !!(child.roundEligible||child.bonusAvailable||child.playable);
// Only the viewer's qualification selects the bonus entry label. Opponent
// qualification stays undisclosed until Round 2 playback. Required bonus and
// tiebreaker turns use play labels; final-only visits use View Results.
export const finalReviewLabel=(child:ChildSummary,userId:string)=>
 bonusRoundAvailable(child,userId)
 ?'Start Round '+child.round
 :child.playable||child.bonusAvailable?'Play Round '+child.round:'View Results';
