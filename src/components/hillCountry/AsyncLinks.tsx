import {useMemo,useRef} from 'react';
import {useNavigate} from 'react-router-dom';
import {delayedRequest,delayedRpc,type Home} from '@/lib/delayed/client';
import {SEALED_POLICY} from '@/lib/delayed/sealedRounds';
import type {ReviewEvent} from '@/lib/delayed/reviews';
import {Board,type AsyncBoard} from './GolfArcade';
import FrolfArcade from '../frolf/FrolfSurface';
import {BRADLEY} from '@/lib/frolf/identity.mjs';
import {MOUNT,roundCard} from '@/lib/hillCountry/rounds.mjs';
import {loadMount} from '@/lib/hillCountry/assets.mjs';

async function survey(h:any){
 if(!h?.round||h.terrain||h.hash===BRADLEY)return h;
 if(h.hash!==MOUNT)throw Error('Unknown course revision');
 return roundCard(await loadMount(),h.teeIndex,h.number,h.round);
}

type Identity={userId:string;matchId:string;childId:string};
type Props=Identity&{disc?:boolean;home?:Home;event?:ReviewEvent;offset?:number;onDone?:(skipped:boolean)=>Promise<void>};
type Card={h:unknown;card:{done:boolean}};
type Snapshot={
 id:string;matchId:string;game:string;revision:number;segment:number;serverAt:number;terminal:boolean;
 held:boolean;board:Card|null;ownResults:{board:Card;round:number;score:number}[];round:number;actor:string;expiresAt:string;
};

// Translate the existing meter's inputs into ordinary versioned Async commands.
// Persist the original revision with the request key for lost-response retries.
export function linksHost({userId,matchId,childId,event,offset}:Props,leave:()=>void,done:(skipped:boolean)=>Promise<void>):AsyncBoard{
 let current:Snapshot|undefined;
 const base={childId,game:'hill-country',flowVersion:SEALED_POLICY};
 const send=async(body:Record<string,unknown>)=>{
  const fresh=await delayedRequest<Snapshot>({...base,...body});
  if(fresh.id!==childId||fresh.matchId!==matchId||fresh.game!==base.game||fresh.held)throw Error('Match unavailable');
  if(!current||current.revision<=fresh.revision)current=fresh;
  return current;
 };
 return {
  childId,matchId,exit:leave,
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
    if(!state.board&&!state.terminal&&state.actor===userId&&!state.ownResults.some(a=>a.round===state.round)){
     state=await send({op:'action',revision:state.revision,segment:state.segment,requestId:crypto.randomUUID(),intent:{type:'start'}});
    }
   }else if(op==='begin'||op==='finish'){
    state=await send({op:'action',revision,segment,requestId:fields.key,intent:{type:op,...fields}});
   }else throw Error('Invalid shot');
   const board=state.board??state.ownResults.at(-1)?.board;
   if(!board||state.terminal&&!board.card.done)return {id,now:state.serverAt,phase:'closed'};
   return {id,mode:'async',phase:'play',me:board.card,h:await survey(board.h),prior:state.ownResults.slice(0,board.card.done?-1:undefined).map(a=>a.score),expires:Date.parse(state.expiresAt),now:state.serverAt};
  }
 };
}

export default function AsyncLinks({disc,home,userId,matchId,childId,event,offset,onDone}:Props){
 const navigate=useNavigate(),finish=useRef(onDone);
 finish.current=onDone;
 const asyncBoard=useMemo(()=>linksHost({userId,matchId,childId,event,offset},
  ()=>navigate('/delayed/'+matchId,{replace:true}),
  async skipped=>{await finish.current?.(skipped);}),[userId,matchId,childId,event,offset,navigate]);
 if(disc||(event?.board?.h as {hash?:string})?.hash===BRADLEY)return <FrolfArcade {...{userId,asyncBoard,home}}/>;
 return <Board userId={userId} matches mode="async" practice={false} canPractice={false} asyncBoard={asyncBoard}/>;
}
