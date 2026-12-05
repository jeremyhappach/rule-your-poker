export const BOARD_TURN_NOTICE_MS=3000;
export const BOARD_ZOOM_MS=900;

/** Presentation time only. Begin/open still belongs to the existing command owner. */
export function wordsHandoffPlan(presentationMs:number,hasOpponent:boolean){
 const scoreEnd=hasOpponent?BOARD_TURN_NOTICE_MS+BOARD_ZOOM_MS+presentationMs:0;
 const fullAt=hasOpponent?scoreEnd+BOARD_ZOOM_MS:0;
 return {scoreEnd,fullAt,end:fullAt+BOARD_TURN_NOTICE_MS};
}
