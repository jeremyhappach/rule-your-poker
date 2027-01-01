import {isBradleyRound} from '../../src/lib/frolf/identity.mjs';
import {sealHole,replaySteps} from '../megaCardGolf/fast.js';
import {emptyBoard,startBoardClock,presentBoardCard,boardActionError,moveBoardCard,type BoardAction} from '../../src/lib/run21/board.js';
import {scoreBoard} from '../../src/lib/run21/rules.js';
import {assertSharedRules} from '../../src/lib/run21/rulesets.js';
import {shuffleRound} from '../../src/lib/run21/shuffle.server.js';
import type {Board,Config,DeckEvidence} from '../../src/lib/run21/model.js';
import {startPlayerHole,playPlayerHole,completedHole,competitionWinner,projectPlayerHole,type MegaCompetitionConfig} from '../../src/lib/megaCardGolf/competition.js';
import {megaDecks} from '../../src/lib/megaCardGolf/shuffle.server.js';
import type {MegaRun} from '../../src/lib/megaCardGolf/engine.js';

export type Game='hill-country'|'357-drop'|'run21'|'tri-towers'|'quintzee'|'boxdrop'|'mega-card-golf'|'take-two'|'crib-lab'|'chucky-showdown';
export type Rpc=(name:string,args:Record<string,unknown>)=>Promise<any>;
export interface Attempt {
 actor:string; round:number; score:number; at:number;
 board:Board|Record<string,any>; evidence?:DeckEvidence;
}
export interface State {
 optionalBonus?:import('../../src/lib/optionalBonus.js').OptionalBonus;
 version:'delayed/1'; game:Game; child:string; players:[string,string];
 round:number; turn:number; totals:Record<string,number>; attempts:Attempt[];
 board:Board|Record<string,any>|null; deck:DeckEvidence|null;
 completed:boolean; winner:string|null; segmentStartedAt:number|null;
}
export interface Child {
 mega_fast?:boolean;
 run21_mode?:import('../../src/lib/run21/fastPlay.js').PlayMode;
 tri_mode?:import('../../src/lib/triTowers/fastMode.js').TriMode;
 sealed?:boolean;partRevision?:number;bonusAvailable?:boolean;
 id:string; match_id:string; game_type:Game; config:Config|Record<string,any>;
 starter:string; actor:string; segment:number; revision:number; terminal:boolean;
 available_at:string; expires_at:string; state:State|null; server_at:number;
 organizer:string; opponent:string;held?:boolean;
 reviewed?:string[];
 outcome?:{winner:string|null;reason:string;organizer_delta:number;opponent_delta:number}|null;
}
export type Intent={type:'begin'|'finish'|'stroke';key:string}|import('../../src/lib/megaCardGolf/fast.js').MegaSteps|{type:'start'|'tick'|'collect'|'pass'|'draw'|'take_score'|'bonus_play'|'bonus_skip'}|
 {type:'select'|'lock'|'replace'|'swap'|'stand';items:number[]}|{type:'fold'|'stay'|'press';level?:number}|
 {type:'discard'|'stand-pat'}|{type:'replace';index:number}|{type:'open';indices:number[]}|
 {type:'place';column:number}|{type:'remove';index:number}|{type:'carry'|'place'|'recycle'|'roll'|'score'|'score_zero'|'pair';items:number[]};

export function initial(row:Child):State {
 const second=row.starter===row.organizer?row.opponent:row.organizer;
 return {version:'delayed/1',game:row.game_type,child:row.id,players:[row.starter,second],
  round:1,turn:0,totals:{[row.starter]:0,[second]:0},attempts:[],board:null,deck:null,
  completed:false,winner:null,segmentStartedAt:null};
}
export function gameplayDue(s:State):number|null {
 if(!s.board||s.completed)return null;
 return (s.game==='crib-lab'||s.game==='chucky-showdown'?(s.board as Record<string,any>).nextDue:s.board.deadline)??null;
}
const actor=(s:State)=>s.players[s.turn];

/** Only scheduling differs from synchronous play. Board rules are shared. */
async function complete(s:State,row:Child,at:number,rpc:Rpc){
 const player=actor(s),board=s.board!;
 // Links starts every hole at zero. Its board records strokes for this hole.
 const score=s.game==='mega-card-golf'?completedHole(board as MegaRun)!.score:s.game==='run21'?(board as Board).result!.score:
  Number((board as Record<string,any>).score)-(s.game==='hill-country'?0:s.totals[player]);
 if(!Number.isSafeInteger(score))throw Error('delayed:invalid_score');
 s.totals[player]+=score;
 s.attempts.push({actor:player,round:s.round,score,at,board:structuredClone(board),...(s.deck?{evidence:s.deck}:{})});
 s.board=null;s.deck=null;s.segmentStartedAt=null;
 // The sealed-round database coordinator joins the two private submissions.
 // This adapter owns only this player's unchanged shared-rule board.
 if(row.sealed)return;
 s.turn++;
 if(s.turn===2){s.turn=0;s.round++;}
 if(s.game==='run21'){
  const cfg=row.config as Config;
  if(s.round>cfg.rounds&&s.turn===0&&s.totals[s.players[0]]!==s.totals[s.players[1]])s.completed=true;
 }else if(s.game==='tri-towers'){
  const cfg=row.config as Record<string,any>;
  // Eligibility remains the common SQL rule, including frozen configurations.
  while(s.round>cfg.stages&&!s.completed){
   if(s.round>cfg.stages+cfg.maxBonusStages){s.completed=true;break;}
   const eligible=await rpc('delayed_tri_core',{p_operation:'eligible',p_config:cfg,p_score:s.totals[actor(s)]});
   if(eligible)break;
   s.turn++;if(s.turn===2){s.turn=0;s.round++;}
  }
 }
 if(s.game==='quintzee'||s.game==='boxdrop'){
  const cfg=row.config as Record<string,any>;
  while(s.round>cfg.rounds&&!s.completed){
   if(s.round>cfg.maxRounds){s.completed=true;break;}
   const required=await rpc('delayed_board_core',{p_game:s.game,p_operation:'rounds',p_score:s.totals[actor(s)]});
   if(s.round<=required)break;
   s.turn++;if(s.turn===2){s.turn=0;s.round++;}
  }
 }
 if(s.game==='mega-card-golf'&&s.turn===0&&s.round>(row.config as MegaCompetitionConfig).course.holes)s.completed=true;
 if(['take-two','crib-lab','chucky-showdown'].includes(s.game)&&s.turn===0&&s.round>3)s.completed=true;
 if(s.completed){
  const [a,b]=s.players;s.winner=s.game==='mega-card-golf'?(competitionWinner(s.totals).length===1?competitionWinner(s.totals)[0]:null):s.totals[a]===s.totals[b]?null:s.totals[a]>s.totals[b]?a:b;
 }
}

export interface Transition {state:State; advanced:boolean; at:number; forfeit:boolean}
/** Expiry wins at the exact availability boundary. Earlier gameplay deadlines
 * are reduced at their persisted time, including recovery with zero browsers. */
export async function transition(row:Child,intent:Intent,rpc:Rpc):Promise<Transition>{
 const s=structuredClone(row.state??initial(row)),now=Number(row.server_at),expiry=Date.parse(row.expires_at);
 if(s.child!==row.id||s.game!==row.game_type||actor(s)!==row.actor||s.completed)throw Error('delayed:identity');
 if(s.game==='run21')assertSharedRules(row.config as Config);
 const due=gameplayDue(s);
 if(now>=expiry&&(due===null||expiry<=due)&&!(s.game==='quintzee'&&due!==null))return {state:s,advanced:false,at:expiry,forfeit:s.game!=='quintzee'};
 let advanced=false,at=now;
 if(due!==null&&now>=due){
  at=due;
  if(s.game==='run21'){
   const b=s.board as Board;b.result=scoreBoard(b,row.config as Config,'timeout',due);
  }else if(s.game==='mega-card-golf')s.board=playPlayerHole(s.board as MegaRun,{type:'tick'},due);
  else s.board=await sqlBoard(s,'reduce',row.config,due,rpc,{type:'tick'});
  if(s.game==='run21'||s.game==='mega-card-golf'&&completedHole(s.board as MegaRun)||(s.board as Record<string,any>).phase==='stage_complete'){await complete(s,row,due,rpc);advanced=true;}
  // An intro boundary may only release the ready phase. Do not apply a command
  // against a state the client has not observed; retry from the new revision.
  return {state:s,advanced,at,forfeit:false};
 }
 if(intent.type==='tick')return {state:s,advanced:false,at,forfeit:false};
 if(s.game==='hill-country'){
  if(!row.sealed)throw Error('delayed:wrong_flow');
  const {linksStep,compactBoard,hydrateBoard}=await import('../hillCountry/async.mjs');
  if(!s.board)s.segmentStartedAt=now;
  const prior=s.attempts.find(a=>a.actor===actor(s)&&(a.board as {card?:{bag?:string[]}})?.card?.bag)?.board as {card?:{bag?:string[]}}|undefined;
  const next=linksStep(hydrateBoard(s.board),row.config,row.id,row.actor,intent,now,expiry,s.round,s.segmentStartedAt??0,prior?.card?.bag);
  s.board=compactBoard(next,(row.config as Record<string,number>).tee);
  if((s.board as Record<string,unknown>).phase==='stage_complete'){await complete(s,row,now,rpc);advanced=true;}
  return {state:s,advanced,at,forfeit:false};
 }
 if(intent.type==='start'){
  if(s.board)throw Error('delayed:already_started');
  s.segmentStartedAt=now;
  if(s.game==='run21'){
   const config=row.config as Config;
   s.deck=await shuffleRound({sessionId:row.match_id,dealerGameId:row.id,handNumber:s.round},row.id+':'+row.segment,actor(s));
   const b=emptyBoard(actor(s),config);startBoardClock(b,config,now);presentBoardCard(b,s.deck.cards);s.board=b;
  }else if(s.game==='mega-card-golf'){
   const cfg=row.config as MegaCompetitionConfig,previous=s.attempts.filter(a=>a.actor===actor(s)).at(-1)?.board as MegaRun|undefined;
   s.board=startPlayerHole(row.id+':'+actor(s),actor(s),cfg,previous??null,previous?null:megaDecks(cfg.course.holes),now);
  }else s.board=await sqlBoard(s,'deal',row.config,now,rpc);
  return {state:s,advanced:false,at,forfeit:false};
 }
 if(!s.board)throw Error('delayed:not_started');
 if(s.game==='run21'){
  if(!['place','pass','collect'].includes(intent.type))throw Error('delayed:invalid_action');
  const b=s.board as Board,config=row.config as Config,action=intent as BoardAction;
  const invalid=boardActionError(b,config,action,now);if(invalid)throw Error('delayed:'+invalid);
  let reason: 'collect'|'bust'|'exhausted'|null=null;
  if(action.type==='collect')reason='collect';
  else {reason=moveBoardCard(b,config,action.type==='place'?action:{type:'pass'},now);if(!reason&&!presentBoardCard(b,s.deck!.cards))reason='exhausted';}
  b.revision++;
  if(reason){b.result=scoreBoard(b,config,reason,now);await complete(s,row,now,rpc);advanced=true;}
 }else if(s.game==='mega-card-golf'){
  if(!['open','draw','replace','discard','stand-pat','mega_steps'].includes(intent.type))throw Error('delayed:invalid_action');
  s.board=intent.type==='mega_steps'?replaySteps(s.board as MegaRun,intent,now,row.sealed&&row.mega_fast):playPlayerHole(s.board as MegaRun,intent as import('../../src/lib/megaCardGolf/engine.js').Intent,now);
  if(completedHole(s.board as MegaRun)){await complete(s,row,now,rpc);advanced=true;}
 }else{
  const allowed=s.game==='357-drop'?['place','pass','carry']:s.game==='crib-lab'?['select','lock','pass','replace','swap','stand']:s.game==='chucky-showdown'?['fold','stay','press']:s.game==='take-two'?['pair','draw','take_score']:s.game==='tri-towers'?['remove','draw','take_score']:s.game==='boxdrop'?['place','recycle','take_score']:['roll','score','score_zero'];
  if(!allowed.includes(intent.type))throw Error('delayed:invalid_action');
  s.board=await sqlBoard(s,'reduce',row.config,now,rpc,intent);
  if((s.board as Record<string,any>).phase==='stage_complete'){await complete(s,row,now,rpc);advanced=true;}
 }
 return {state:s,advanced,at,forfeit:false};
}

/** Own attempts and acknowledged opponent contributions are public. No future deck, salt,
 * opponent board or unpaired opponent score crosses this boundary. */
export async function project(row:Child,viewer:string,rpc:Rpc,prepared?:{visible:unknown;ownBoards:unknown[]},cachedHole?:number){
 const s=row.state??initial(row),paired=Math.min(...s.players.map(p=>s.attempts.filter(a=>a.actor===p).length));
 const shared=s.game==='take-two'||s.game==='crib-lab'&&!!(row.config as Record<string,unknown>).sharedDeck;
 const frolf=row.sealed&&s.game==='hill-country'&&isBradleyRound(row.config);
 const links=frolf||row.sealed&&s.game==='hill-country'&&(row.config as {version?:string}).version==='ptown-golf/1';
 const completed=(a:Attempt)=>(a.board as {card?:{done?:boolean}}).card?.done===true;
 const ownHoles=links?new Set(s.attempts.filter(a=>a.actor===viewer&&completed(a)).map(a=>a.round)):null;
 const pairedHole=(a:Attempt)=>ownHoles?.has(a.round)&&completed(a);
 const disclosed=(p:string,a:Attempt)=>p===viewer?(!frolf||completed(a)):(row.sealed?!(a as Attempt&{nonCompetitive?:boolean}).nonCompetitive&&(links?pairedHole(a):a.round<s.round)&&!!row.reviewed?.includes(p+':'+a.round):((!shared||row.terminal||s.attempts.some(own=>own.actor===viewer&&own.round===a.round))&&(row.reviewed?row.reviewed.includes(p+':'+a.round):row.terminal||a.round<=paired)));
 const totals=Object.fromEntries(s.players.map(p=>[p,s.attempts.filter(a=>a.actor===p&&disclosed(p,a)).reduce((n,a)=>n+a.score,0)]));
 const pendingResults=Object.fromEntries(s.players.map(p=>[p,s.attempts.filter(a=>a.actor===p&&!disclosed(p,a)&&(!frolf||completed(a)&&(!row.terminal||pairedHole(a)))&&!(a as Attempt&{nonCompetitive?:boolean}).nonCompetitive).length]));
 let board:unknown=null;
 if(viewer===row.actor&&s.board)board=prepared?prepared.visible:s.game==='mega-card-golf'?projectPlayerHole(s.board as MegaRun,Number(row.server_at)):s.game==='run21'?structuredClone(s.board):await sqlBoard(s,'visible',row.config,row.server_at,rpc);
 return {id:row.id,matchId:row.match_id,game:row.game_type,config:row.config,revision:row.revision,segment:row.segment,...(row.sealed?{flowVersion:'delayed/sealed/1'}:{}),
  run21Mode:row.game_type==='run21'?row.run21_mode??'server_enforced':undefined,requestId:undefined as string|undefined,acceptedRequestIds:undefined as string[]|undefined,batchError:undefined as string|undefined,
  megaFast:row.game_type==='mega-card-golf'&&row.mega_fast&&row.sealed&&!row.held&&!row.terminal&&viewer===row.actor&&(s.board as MegaRun|null)?.owner===viewer&&Number(row.server_at)<Date.parse(row.expires_at)
   ?await sealHole(s.board as MegaRun,viewer,Number(row.server_at),cachedHole):undefined,
  fastDeck:row.game_type==='run21'&&row.run21_mode==='friendly_fast'&&viewer===row.actor&&s.board&&!s.board.result&&!row.held?structuredClone(s.deck?.cards):undefined,
  ...(row.game_type==='tri-towers'?{triMode:row.tri_mode??'server_enforced' as const}:{}),fast:undefined as import('../../src/lib/triTowers/fastCrypto.js').FastEnvelope|undefined,
  actor:row.actor,round:s.round,board,totals,pendingResults,reviewRevision:row.reviewed?.length??0,terminal:row.terminal,...(row.sealed?{bonusAvailable:row.bonusAvailable===true}:{}),held:!!row.held,expiresAt:row.expires_at,serverAt:Number(row.server_at),
  // A restored play URL must not start a new tee ahead of an unviewed pair.
  ...(links?{hasHoleReview:s.attempts.some(a=>a.actor!==viewer&&pairedHole(a)&&!disclosed(a.actor,a))}:{}),
  holeResults:s.game==='mega-card-golf'||frolf?s.attempts.filter(a=>disclosed(a.actor,a)).map(a=>({actor:a.actor,hole:a.round,score:a.score,at:a.at})):[],
  ownResults:await Promise.all(s.attempts.filter(a=>a.actor===viewer).map(async (a,index)=>({round:a.round,score:a.score,at:a.at,result:s.game==='mega-card-golf'?completedHole(a.board as MegaRun):a.board.result,
   board:prepared?prepared.ownBoards[index]:s.game==='mega-card-golf'?projectPlayerHole(a.board as MegaRun,Number(row.server_at)):s.game==='run21'?a.board:await sqlBoard({...s,board:a.board},'visible',row.config,row.server_at,rpc)}))),
  winner:row.terminal&&s.game!=='hill-country'?row.outcome?.winner??null:null,
  result:row.terminal&&s.game!=='hill-country'&&row.outcome?{reason:row.outcome.reason,winner:row.outcome.winner,
   delta:viewer===row.organizer?row.outcome.organizer_delta:row.outcome.opponent_delta}:null,
  ...(s.optionalBonus&&(s.optionalBonus.actor===viewer||row.terminal)?{optionalBonus:s.optionalBonus}:{})};
}

async function sqlBoard(s:State,operation:string,config:Child['config'],at:number,rpc:Rpc,intent?:Intent){
 if(s.game==='hill-country'&&operation==='visible'){
  // As in delayed_board_core, keep the prospective timeout private. Only
  // the viewer's current card and own attempts pass through this projection.
  const {timeout,...visible}=s.board as Record<string,unknown>;
  return visible;
 }
 if(s.game==='357-drop')return rpc('delayed_drop357_core',{p_child:s.child,p_actor:actor(s),p_operation:operation,p_round:s.round,p_score:s.totals[actor(s)],p_board:s.board,p_action:intent?.type??null,p_items:intent&&'items'in intent?intent.items:null,p_at:at});
 if(s.game==='crib-lab'||s.game==='chucky-showdown')return rpc('delayed_originals_core',{p_child:s.child,p_operation:operation,p_round:s.round,p_score:s.totals[actor(s)],p_board:s.board,p_action:intent?.type??null,p_items:intent&&'items'in intent?intent.items:null,p_at:at,p_level:intent&&'level'in intent?intent.level:null});
 if(s.game==='take-two')return rpc('delayed_take_two_core',{p_child:s.child,p_operation:operation,p_round:s.round,p_score:s.totals[actor(s)],p_board:s.board,p_action:intent?.type??null,p_items:intent&&'items'in intent?intent.items:null,p_at:at});
 if(s.game==='tri-towers')return rpc('delayed_tri_core',{p_operation:operation,p_config:config,p_score:s.totals[actor(s)],p_board:s.board,p_action:intent?.type??null,p_index:intent?.type==='remove'?intent.index:null,p_at:at});
 return rpc('delayed_board_core',{p_game:s.game,p_operation:operation,p_config:config,p_score:s.totals[actor(s)],p_board:s.board,p_action:intent?.type??null,p_items:intent&&'items'in intent?intent.items:null,p_at:at});
}
