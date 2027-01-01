import type {LobbyCard} from './lobbyPresentation';
import {delayedRpc,type Home} from './client';
import {latestTurnReview,mayViewFinale,type Reviews} from './reviews';
import {isHoleReviewRound,returnToLobbyPath} from './sealedRounds';
import boxingWinner from '@/assets/async-finale/boxing-winner-cash-v1.jpg';
import boxingDraw from '@/assets/async-finale/boxing-draw-v1.jpg';
import {wordsRpc} from '@/lib/ptownWords/client';
import {inspectAsyncChess,type ChessSnapshot} from '@/lib/chess/client';
import type {WordsSnapshot} from '@/lib/ptownWords/model';
import {validBadge,type BadgeSnapshot} from '@/lib/webPush/appBadge';

export type PreparedReviews=Reviews&{playbackStart?:{id:string;elapsed:number}};
export type PreparedLobby={serverAt:number;matches:LobbyCard[];badge:BadgeSnapshot};
export type PreparedTransition={userId:string;matchId:string;childId?:string;home:Home;reviews?:PreparedReviews;artReady?:boolean;entry?:WordsSnapshot|ChessSnapshot;chessFinal?:ChessSnapshot;lobby?:PreparedLobby};
export async function prepareLobbyReturn(home:Home,userId:string){
 const path=returnToLobbyPath(home),data:PreparedTransition={userId,matchId:home.id,home};
 if(path==='/delayed'){
  const lobby=await delayedRpc<PreparedLobby>('delayed_lobby');
  if(!Array.isArray(lobby.matches)||!Number.isFinite(lobby.serverAt)||!validBadge(lobby.badge))throw Error('Invalid lobby response');
  data.lobby=lobby;
 }
 return {asyncPrepared:data,asyncDestination:path};
}
export async function prepareReview(reviews:Reviews,through=Infinity):Promise<PreparedReviews>{
 const event=latestTurnReview(reviews,through);
 if(!event)return reviews;
 const begun=await delayedRpc<{elapsed:number;board?:unknown}>('delayed_review_begin',{p_event:event.id});
 return {...reviews,events:begun.board?reviews.events.map(item=>item.id===event.id?{...item,board:begun.board}:item):reviews.events,playbackStart:{id:event.id,elapsed:begun.elapsed}};
}
const images=new Map<string,Promise<void>>();
export function prepareFinaleArt(home:Home){
 const src=home.net===0?boxingDraw:boxingWinner;
 let task=images.get(src);
 if(!task){task=new Promise<void>((resolve,reject)=>{const image=new Image();image.onload=()=>resolve();image.onerror=()=>{images.delete(src);reject(Error('Unable to load match artwork.'));};image.src=src;});images.set(src,task);}
 return task;
}
/** Keep the outgoing owner mounted until its destination can render. No ACK here. */
export async function prepareAsyncTransition(path:string,userId:string):Promise<{asyncPrepared:PreparedTransition;asyncDestination?:string}>{
 const url=new URL(path,location.origin),matchId=url.pathname.split('/')[2],playChild=url.pathname.split('/')[4],childId=url.searchParams.get('review')??playChild??undefined;
 const home=await delayedRpc<Home>(url.searchParams.has('finale')?'delayed_history_detail':'delayed_home',{p_match:matchId});
 const data:PreparedTransition={userId,matchId,childId,home};
 if(url.searchParams.has('finale')&&!mayViewFinale(home))throw Error('Match reviews are not complete.');
 const target=home.lineup.find(c=>c.id===childId);
 if(target?.turnPause)return {asyncPrepared:data};
 const game=target?.game;
 if(playChild&&(game==='ptown-words'||game==='chess')){
  data.entry=game==='ptown-words'?await wordsRpc<WordsSnapshot>('delayed_words_inspect',{p_child:childId}):await inspectAsyncChess(childId!);
  if(data.entry.identity.sessionId!==matchId||data.entry.identity.dealerGameId!==childId||data.entry.viewerId!==userId)throw Error('Match identity mismatch.');
 }else if(childId&&(!playChild||game!=='five-alive'&&game!=='backgammon')){
  const child=home.lineup.find(c=>c.id===childId);
  // Course play revalidates receipts on arrival, including restored browser history.
  // Do not start a replay or persist its shot list on the way to the tee.
  if(isHoleReviewRound(child))return {asyncPrepared:data};
  const r=await delayedRpc<Reviews>('delayed_reviews',{p_child:childId});
  const through=!r.orderedReviews?Infinity:playChild?(Number(url.searchParams.get('round'))||child?.round||1)-1:
   child?.game==='hill-country'&&child.terminal?Infinity:child?.completedRounds?.[userId]??(Number(url.searchParams.get('postRound'))||Infinity);
  // A submitted round can have no eligible opponent result. Resolve the same
  // lobby destination here, while the outgoing round is still mounted.
  if(url.searchParams.has('postRound')&&r.orderedReviews&&child&&!child.terminal&&!child.playable&&!child.bonusAvailable&&!r.bonusAvailable&&!latestTurnReview(r,through))
   return prepareLobbyReturn(home,userId);
  data.reviews=await prepareReview(r,through);
  if(game==='ptown-words'&&!r.finalBoard)data.reviews.finalBoard=await wordsRpc<WordsSnapshot>('delayed_words_inspect',{p_child:childId});
  if(game==='chess'&&!url.searchParams.has('chess-reviewed')){
   const saved=await delayedRpc<{state:ChessSnapshot}[]>('chess_history',{p_mode:'async',p_match:matchId,p_id:childId});
   if(saved[0]?.state.phase==='complete')data.chessFinal={...saved[0].state,id:childId,serverAt:home.serverAt,canAct:false,paused:false,pausedAt:null,finished:true,settled:true,settlement:null,financial:{balances:{},resultId:null,batch:null}};
  }
 }
 if(url.searchParams.has('finale')){await prepareFinaleArt(home);data.artReady=true;}
 return {asyncPrepared:data};
}
export function preparedTransition(state:any,matchId:string,childId?:string,userId?:string):PreparedTransition|undefined{
 const value=state?.asyncPrepared as PreparedTransition|undefined;
 return value?.matchId===matchId&&value.childId===childId&&(!userId||value.userId===userId)?value:undefined;
}
