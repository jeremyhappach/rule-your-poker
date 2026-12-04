import {supabase} from '@/integrations/supabase/client';
import {run21CaptureAttempt} from '@/lib/run21/localCapture';
import {invalidateAsyncActivity} from './activityUpdates';
export interface ChildSummary {holeResults?:{actor:string;hole:number;score:number;at:number}[];id:string;ordinal:number;game:'357-drop'|'five-alive'|'chess'|'crib-lab'|'chucky-showdown'|'run21'|'tri-towers'|'ptown-words'|'quintzee'|'boxdrop'|'mega-card-golf'|'take-two';stake:number;config:any;starter:string|null;actor:string|null;
 flowVersion?:string;completedRounds?:Record<string,number>;round?:number;roundSubmitted?:boolean;roundEligible?:boolean;bonusAvailable?:boolean;regularRounds?:number;regularComplete?:boolean;
 segment:number;revision:number;terminal:boolean;availableAt:string|null;lastCallAt:string|null;expiresAt:string|null;startedAt:string|null;untimed?:boolean;playable?:boolean;opponentPlayable?:boolean;playableDeadline?:string|null;opponentPlayableDeadline?:string|null;scores?:Record<string,number|null>;pendingResults?:Record<string,number>;reviewCount?:number;progress?:Record<string,string>;bagCount?:number;reviewId?:string;viewed?:boolean;lastMove?:{action:string;points:number};
 result:{reason:string;winner:string|null;delta:number;at:string}|null}
export interface MatchAttention {invitation:boolean;turnChildIds:string[];reviewCount:number;finale:boolean}
export interface Home {attention?:MatchAttention;correction?:AsyncCorrection;id:string;status:string;revision:number;realMoney:boolean;offerHash:string;organizer:string;opponent:string;
 players:{id:string;name:string}[];createdAt:string;invitationExpiresAt:string;acceptedAt:string|null;settledAt:string|null;held:boolean;
 runbackEligible?:boolean;opponentEligible?:boolean;policyVersion?:string;removedAt?:string|null;lineup:ChildSummary[];net:number;completed:number;exposure:number;unsettled?:number;finaleViewed?:boolean;reviewsComplete?:boolean;receipt:any;serverAt:number}
export async function delayedRpc<T>(name:string,args:Record<string,unknown>={}):Promise<T>{
 const {data,error}=await (supabase.rpc as any)(name,args);if(error)throw Error(error.message);
 if(['delayed_review_ack','delayed_finale_ack','delayed_respond','delayed_create','delayed_remove'].includes(name))invalidateAsyncActivity();
 return data;
}
export const gameName=(game:string)=>game==='357-drop'?'357 Drop':game==='five-alive'?'Five Alive':game==='chess'?'P-Town Chess':game==='crib-lab'?'Crib Lab':game==='chucky-showdown'?'Chucky Showdown':game==='take-two'?'Take 2':game==='mega-card-golf'?'Mega Card Golf':game==='ptown-words'?'Ptown Words':game==='run21'?'Run 21':game==='tri-towers'?'Tri Towers':game==='quintzee'?'Quintzee':game==='boxdrop'?'Box Drop':game;
export const signed=(amount:number)=>amount>0?'+'+amount:amount<0?'−'+Math.abs(amount):'0';

export class DelayedRequestError extends Error {constructor(message:string,readonly status:number){super(message);}}
export async function delayedRequest<T>(body:Record<string,unknown>):Promise<T>{
 const timing=body.game==='run21'?run21CaptureAttempt(body.requestId):undefined;
 let data:Awaited<ReturnType<typeof supabase.auth.getSession>>['data'];
 try{({data}=await supabase.auth.getSession());timing?.mark('sessionEnd');if(!data.session)throw Error('Sign in to continue.');}catch(e){timing?.failed();throw e;}
 const controller=body.game==='run21'?new AbortController():null;
 const timeout=controller?setTimeout(()=>controller.abort(),10000):undefined;
 try{
  timing?.mark('dispatch');
  const response=await fetch(body.game==='run21'?'/api/delayed-run21':'/api/delayed',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify(body),...(controller?{signal:controller.signal}:{})});
  timing?.mark('headers',response.headers.get('x-vercel-id'));
  const result=await response.json();timing?.mark('bodyJson');if(!response.ok||result.error)throw new DelayedRequestError(result.error??'Unable to restore turn.',response.status);
  if(body.op==='action'||body.op==='start')invalidateAsyncActivity();
  return result;
 }catch(error){
  timing?.failed();
  // An abort is uncertain: DelayedTurn retains the original command for replay.
  if(controller?.signal.aborted)throw Error('Connection timed out. Reconnect to confirm your move.');
  throw error;
 }finally{clearTimeout(timeout);}
}
export type AsyncCorrection={id:string;reason:string;at:string;reversed:boolean};
