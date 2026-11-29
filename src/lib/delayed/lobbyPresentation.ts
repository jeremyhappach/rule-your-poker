import {simultaneousCard} from './sealedRounds';
import type {ChildSummary,Home} from './client';
import {needsChildReview,pendingReviewCount,hasPendingReview,mayViewFinale} from './reviews';
import {gameName} from './client';
import {isAvailableTurn,turnDeadline,opponentTurnDeadline} from './notifications';

// Only an explicit server-projected ACK admits the compact presentation.
export const isReviewedGame=(child:ChildSummary,userId:string)=>
 child.terminal&&child.viewed===true&&!needsChildReview(child,userId);

export function lobbyGameGroup(child:ChildSummary,home:Home,userId:string,now:number){
 if(isReviewedGame(child,userId))return 3;
 if(child.terminal)return 1;
 if(hasPendingReview(child,userId))return 0;
 if(home.status==='active'&&!home.held&&!home.removedAt&&(simultaneousCard(child)?child.playable===true:child.actor===userId)&&isAvailableTurn(child,now))return 0;
 return 2;
}

export function orderedLobbyGames(home:Home,userId:string,now:number){
 return [...home.lineup].sort((a,b)=>lobbyGameGroup(a,home,userId,now)-lobbyGameGroup(b,home,userId,now)||a.ordinal-b.ordinal);
}

export function matchLobbyStatus(home:Home,userId:string,now:number){
 const opponent=home.players.find(player=>player.id!==userId);
 // Count server-eligible round receipts and completed-game outcomes, never sealed attempts.
 const results=home.lineup.reduce((count,child)=>count+pendingReviewCount(child,userId),0);
 // playable is viewer-specific; an opponent-owned turn deliberately has false.
 const turns=home.status==='active'&&!home.held&&!home.removedAt
  ?home.lineup.filter(child=>!child.terminal)
  :[];
 const ownTurns=turns.filter(child=>(simultaneousCard(child)?child.playable===true:child.actor===userId)&&isAvailableTurn(child,now));
 const otherTurns=opponent?turns.filter(child=>(simultaneousCard(child)?child.opponentPlayable===true:child.actor===opponent.id)&&opponentTurnDeadline(child)>now):[];
 const own=ownTurns.length,other=otherTurns.length;
 const invitation=home.status==='invited';
 const accepts=invitation&&home.opponent===userId&&Date.parse(home.invitationExpiresAt)>now;
 const finale=home.status==='settled'&&!home.removedAt&&home.finaleViewed===false&&mayViewFinale(home);
 return {home,opponent:opponent?.name??'Opponent',own,other,results,finale,invitation,accepts,
  actionable:accepts||own>0||results>0||finale,nextDeadline:Math.min(...ownTurns.map(turnDeadline),...otherTurns.map(opponentTurnDeadline),accepts?Date.parse(home.invitationExpiresAt):Infinity)};
}

export function matchGameMix(lineup:ChildSummary[]){
 const counts=new Map<string,number>();
 for(const child of [...lineup].sort((a,b)=>a.ordinal-b.ordinal))counts.set(child.game,(counts.get(child.game)??0)+1);
 return [...counts].map(([game,count])=>{
  const name=game==='run21'?'Run21':game==='tri-towers'?'Tri-Towers':game==='ptown-words'?'P-Town Words':gameName(game);
  return (count>1?count+'x ':'')+name;
 }).join(', ');
}

export function localInvitationTime(value:string){
 const date=new Date(value);
 const hour=date.getHours();
 return `${date.getMonth()+1}/${date.getDate()} ${hour%12||12}:${String(date.getMinutes()).padStart(2,'0')}${hour<12?'am':'pm'}`;
}
