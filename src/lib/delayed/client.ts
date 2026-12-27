import {supabase} from '@/integrations/supabase/client';
import {boundedAttempt,UncertainConnection} from '@/lib/connectivity/attempt';
import {connectivityCaptureActive,connectivityMark} from '@/lib/connectivity/diagnostics';
import {run21CaptureAttempt} from '@/lib/run21/localCapture';
import {invalidateAsyncActivity} from './activityUpdates';
import {validChessTurnSeconds} from '@/lib/chess/rules';
export interface TurnPause {revision:number;segment:number;round:number;expiresAt:string}
export interface ChildSummary {turnPause?:TurnPause;triMode?:import("@/lib/triTowers/fastMode").TriMode;holeResults?:{actor:string;hole:number;score:number;at:number}[];id:string;ordinal:number;game:'shootin-stick'|'darts'|'hill-country'|'357-drop'|'five-alive'|'backgammon'|'chess'|'crib-lab'|'chucky-showdown'|'run21'|'tri-towers'|'ptown-words'|'quintzee'|'boxdrop'|'mega-card-golf'|'take-two';stake:number;config:any;starter:string|null;actor:string|null;
 flowVersion?:string;completedRounds?:Record<string,number>;round?:number;roundSubmitted?:boolean;roundEligible?:boolean;bonusAvailable?:boolean;regularRounds?:number;regularComplete?:boolean;
 segment:number;revision:number;terminal:boolean;availableAt:string|null;lastCallAt:string|null;expiresAt:string|null;startedAt:string|null;untimed?:boolean;playable?:boolean;opponentPlayable?:boolean;playableDeadline?:string|null;opponentPlayableDeadline?:string|null;scores?:Record<string,number|null>;pendingResults?:Record<string,number>;reviewCount?:number;progress?:Record<string,string>;bagCount?:number;reviewId?:string;viewed?:boolean;lastMove?:{action:string;points:number};
 result:{reason:string;winner:string|null;delta:number;at:string}|null}
export interface MatchAttention {invitation:boolean;turnChildIds:string[];reviewCount:number;finale:boolean}
export interface Home {attention?:MatchAttention;correction?:AsyncCorrection;id:string;status:string;revision:number;realMoney:boolean;offerHash:string;organizer:string;opponent:string;
 players:{id:string;name:string}[];createdAt:string;invitationExpiresAt:string;acceptedAt:string|null;settledAt:string|null;held:boolean;
 runbackEligible?:boolean;opponentEligible?:boolean;policyVersion?:string;removedAt?:string|null;lineup:ChildSummary[];net:number;completed:number;exposure:number;unsettled?:number;finaleViewed?:boolean;reviewsComplete?:boolean;receipt:any;serverAt:number}
export async function delayedRpc<T>(name:string,args:Record<string,unknown>={}):Promise<T>{
 const {data,error}=await (supabase.rpc as any)(name,args);if(error)throw Error(error.message);
 if(['delayed_turn_pause','delayed_review_ack','delayed_skip_final','delayed_finale_ack','delayed_respond','delayed_create','delayed_remove'].includes(name))invalidateAsyncActivity();
 return data;
}
// delayed_capabilities exposes the base Chess rules. Real-money admission
// also freezes the current game_defaults timer in private.chess_admission_rules.
export async function realChessTimer(){
 const {data,error}=await supabase.from('game_defaults').select('chess_timer_enabled,chess_turn_seconds').eq('game_type','chess').single();
 if(error||!data||typeof data.chess_timer_enabled!=='boolean'||!validChessTurnSeconds(data.chess_turn_seconds))throw Error('Chess timer unavailable.');
 return {version:'ptown-chess/2',timerEnabled:data.chess_timer_enabled,turnMs:data.chess_turn_seconds*1000};
}
export const gameName=(game:string)=>game==='shootin-stick'?'Shootin’ Stick':game==='darts'?'Bullseye':game==='hill-country'?'P-Town Links':game==='357-drop'?'357 Drop':game==='five-alive'?'Five Alive':game==='backgammon'?'Backgammon':game==='chess'?'P-Town Chess':game==='crib-lab'?'Crib Lab':game==='chucky-showdown'?'Chucky Showdown':game==='take-two'?'Take 2':game==='mega-card-golf'?'Mega Card Golf':game==='ptown-words'?'Ptown Words':game==='run21'?'Run 21':game==='tri-towers'?'Tri Towers':game==='quintzee'?'Quintzee':game==='boxdrop'?'Box Drop':game;
export const signed=(amount:number)=>amount>0?'+'+amount:amount<0?'−'+Math.abs(amount):'0';

export class DelayedRequestError extends Error {constructor(message:string,readonly status:number){super(message);}}
// Authentication, throttling and transport failures do not prove non-commit.
export const definitiveDelayedRejection=(e:unknown)=>e instanceof DelayedRequestError&&[400,403,404,409,422].includes(e.status)&&e.message.startsWith('delayed:')&&!['delayed:request_failed','delayed:database_rejected','delayed:held','delayed:unavailable'].includes(e.message);
export async function delayedRequest<T>(body:Record<string,unknown>):Promise<T>{
 const timing=body.game==='run21'?run21CaptureAttempt(body.requestId):undefined;
 const attemptId=crypto.randomUUID(),kind=typeof body.game==='string'?body.game:'async';
 connectivityMark('start',kind,body.requestId,attemptId);
 try{
  return await boundedAttempt(async signal=>{
  const {data}=await supabase.auth.getSession();timing?.mark('sessionEnd');
  if(signal.aborted)throw new UncertainConnection();
  if(!data.session)throw Error('Sign in to continue.');
  connectivityMark('session',kind,body.requestId,attemptId);
  timing?.mark('dispatch');
  if(kind==='tri-towers')connectivityMark('dispatch',kind,body.requestId,attemptId);
  const response=await fetch(body.game==='run21'?'/api/delayed-run21':'/api/delayed',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token,'x-ptown-attempt':attemptId,...(connectivityCaptureActive()?{'x-ptown-diagnostics':'1'}:{})},body:JSON.stringify(body),signal});
  timing?.mark('headers',response.headers.get('x-vercel-id'));
  connectivityMark('headers',kind,body.requestId,attemptId,response.headers.get('x-ptown-request-id')??response.headers.get('x-vercel-id'));
  const result=await response.json();timing?.mark('bodyJson');if(kind==='tri-towers')connectivityMark('bodyJson',kind,body.requestId,attemptId);if(!response.ok||result.error)throw new DelayedRequestError(result.error??'Unable to restore turn.',response.status);
  if(signal.aborted)throw new UncertainConnection();
  if(body.op==='action'||body.op==='start')invalidateAsyncActivity();
  connectivityMark('complete',kind,body.requestId,attemptId);
  return result;
  });
 }catch(error){
  timing?.failed();
  connectivityMark(error instanceof UncertainConnection?'timeout':'failure',kind,body.requestId,attemptId);
  throw error;
 }
}
export type AsyncCorrection={id:string;reason:string;at:string;reversed:boolean};
