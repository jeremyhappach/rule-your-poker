import {useMemo,useRef} from 'react';
import {useNavigate} from 'react-router-dom';
import {delayedRequest,delayedRpc,type Home} from '@/lib/delayed/client';
import {SEALED_POLICY,postRoundPath} from '@/lib/delayed/sealedRounds';
import type {ReviewEvent} from '@/lib/delayed/reviews';
import {Board,type AsyncBoard} from './GolfArcade';
import FrolfArcade from '../frolf/FrolfSurface';
import {BRADLEY} from '@/lib/frolf/identity.mjs';
import {roundCard} from '@/lib/hillCountry/rounds.mjs';
import {loadSurvey} from '@/lib/hillCountry/assets.mjs';

async function survey(h:any){
 if(!h?.round||h.terrain||h.hash===BRADLEY)return h;
 return roundCard(await loadSurvey(h.hash),h.teeIndex,h.number,h.round);
}

type Identity={userId:string;matchId:string;childId:string};
type Props=Identity&{disc?:boolean;expectedRound?:number;home?:Home;event?:ReviewEvent;offset?:number;onDone?:(skipped:boolean)=>Promise<void>};
type Card={h:unknown;card:{done:boolean;lastAttempt?:string}};
type Snapshot={
 id:string;matchId:string;game:string;revision:number;segment:number;serverAt:number;terminal:boolean;
 held:boolean;hasHoleReview?:boolean;board:Card|null;ownResults:{board?:Card;round:number;score:number}[];round:number;actor:string;expiresAt:string;
};

// Translate the existing meter's inputs into ordinary versioned Async commands.
// Persist the original revision with the request key for lost-response retries.
export function linksHost({userId,matchId,childId,event,offset,disc,expectedRound}:Props,leave:()=>void,done:(skipped:boolean)=>Promise<void>,afterHole?:AsyncBoard['afterHole']):AsyncBoard{
 let current:Snapshot|undefined;
 const base={childId,game:'hill-country',flowVersion:SEALED_POLICY,...(!disc?{linksCard:true}:{})};
 const send=async(body:Record<string,unknown>)=>{
  const fresh=await delayedRequest<Snapshot>({...base,...body});
  if(fresh.id!==childId||fresh.matchId!==matchId||fresh.game!==base.game||fresh.held)throw Error('Match unavailable');
  if(!current||current.revision<fresh.revision||
     current.revision===fresh.revision&&current.serverAt<=fresh.serverAt)current=fresh;
  return current;
 };
 return {
  childId,matchId,exit:leave,replayId:event?.id,afterHole:disc||event?undefined:afterHole,
  stamp:()=>current?{revision:current.revision,segment:current.segment}:undefined,
  async request({op,id,revision,segment,...fields}){
   if(id!==childId)throw Error('Match changed');
   if(event){
    if(op==='checkpoint'){
     if(!event.seen)await delayedRpc('delayed_review_checkpoint',{p_event:event.id,p_offset:Math.floor(Number(fields.offset))});
    }else if(op==='viewed'){
     await done(fields.skipped===true);
    }else if(op==='read'){
     return {id,mode:'async',phase:'complete',review:'opened',now:Date.now(),h:await survey(event.board.h),
      offset:event.seen?0:offset??0,me:{shots:[]},other:{shots:event.board.shots}};
    }else throw Error('Replay is read only');
    return {now:Date.now()};
   }
   let state:Snapshot;
   if(op==='read'){
    state=await send({op:'state'});
    // Match the exact saved Frolf hole-out before a read can open a
    // subsequent hole, including after the response was lost.
    if(disc&&fields.recoverAttempt&&!state.board){
     const last=state.ownResults.at(-1);
     if(last?.board?.card.done&&last.board.card.lastAttempt===fields.recoverAttempt){
      return {id,mode:'async',phase:'play',revision:state.revision,segment:state.segment,me:last.board.card,
       h:last.board.h,completedHole:last.round,prior:state.ownResults.slice(0,-1).map(a=>a.score),
       expires:Date.parse(state.expiresAt),now:state.serverAt};
     }
    }
    if(!disc&&afterHole){
     const last=state.ownResults.filter(a=>a.board?.card.done).at(-1);
     if(last&&(state.hasHoleReview||expectedRound!==undefined&&last.round>=expectedRound)){
      // A lost finish response can leave the foreground putt waiting for
      // confirmation. Recover its saved trace only for that same attempt.
      if(!state.board&&fields.recoverAttempt&&last.board.card.lastAttempt===fields.recoverAttempt&&
         (expectedRound===undefined||last.round===expectedRound)){
       return {id,mode:'async',phase:'play',revision:state.revision,segment:state.segment,me:last.board.card,
        h:await survey(last.board.h),completedHole:last.round,prior:state.ownResults.slice(0,-1).map(a=>a.score),
        expires:Date.parse(state.expiresAt),now:state.serverAt};
      }
      return {id,phase:'submitted',completedHole:last.round,now:state.serverAt};
     }
     if(expectedRound!==undefined&&state.round!==expectedRound)return {id,phase:'closed',now:state.serverAt};
    }
    if(!state.board&&!state.terminal&&state.actor===userId&&!state.ownResults.some(a=>a.round===state.round)){
     try{
      state=await send({op:'action',revision:state.revision,segment:state.segment,requestId:crypto.randomUUID(),intent:{type:'start'}});
     }catch(error){
      // Another mount may already have started this hole. Read its board
      // without opening a second attempt or auto-starting a later hole.
      if(!(error instanceof Error)||error.message!=='delayed:stale_action')throw error;
      state=await send({op:'state'});
      if(expectedRound!==undefined&&state.round!==expectedRound)return {id,phase:'closed',now:state.serverAt};
     }
    }
   }else if(op==='begin'||op==='finish'||op==='stroke'){
    state=await send({op:'action',revision,segment,requestId:fields.key,intent:{type:op,...fields}});
   }else throw Error('Invalid shot');
   const board=state.board??state.ownResults.at(-1)?.board;
   if(!board||state.terminal&&!board.card.done)return {id,now:state.serverAt,phase:'closed'};
   return {id,mode:'async',phase:'play',revision:state.revision,segment:state.segment,me:board.card,h:await survey(board.h),completedHole:board.card.done?state.ownResults.at(-1)?.round:undefined,prior:state.ownResults.slice(0,board.card.done?-1:undefined).map(a=>a.score),expires:Date.parse(state.expiresAt),now:state.serverAt};
  }
 };
}

export default function AsyncLinks({disc,expectedRound,home,userId,matchId,childId,event,offset,onDone}:Props){
 const navigate=useNavigate(),finish=useRef(onDone);
 finish.current=onDone;
 const asyncBoard=useMemo(()=>linksHost({userId,matchId,childId,event,offset,disc,expectedRound},
  ()=>navigate('/delayed/'+matchId,{replace:true}),
  async skipped=>{await finish.current?.(skipped);},
  ordinal=>navigate(postRoundPath(matchId,childId,ordinal),{replace:true})),[userId,matchId,childId,event,offset,disc,expectedRound,navigate]);
 if(disc||(event?.board?.h as {hash?:string})?.hash===BRADLEY)return <FrolfArcade {...{userId,asyncBoard,home}}/>;
 return <Board userId={userId} matches mode="async" practice={false} canPractice={false} asyncBoard={asyncBoard}/>;
}
