import type {ChildSummary,Home} from './client';
export const SEALED_POLICY='delayed/sealed/1';
export const asyncRoundTitle=(round?:number)=>round?`Your Turn: Round ${round}`:'Your turn!';
export const simultaneousCard=(child:ChildSummary)=>child.flowVersion===SEALED_POLICY||child.game==='five-alive';
export const newSimultaneousCard=(child:ChildSummary,home:Home)=>home.policyVersion===SEALED_POLICY&&simultaneousCard(child);
// The authority projects completion of all regular rounds separately from
// terminal settlement: competitive bonuses and tiebreakers can still be open.
export const finalReviewAvailable=(child:ChildSummary)=>child.terminal||child.regularComplete===true;
