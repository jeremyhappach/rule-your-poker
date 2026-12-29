import {simultaneousCard} from './sealedRounds';
import type {ChildSummary,Home} from './client';
import {needsChildReview,pendingReviewCount,hasPendingReview,mayViewFinale} from './reviews';
import {gameName} from './client';
import {isAvailableTurn,turnDeadline,opponentTurnDeadline} from './notifications';

// Only an explicit server-projected ACK admits the compact presentation.
export const isReviewedGame=(child:ChildSummary,userId:string)=>
 child.terminal&&child.viewed===true&&!child.bonusAvailable&&!needsChildReview(child,userId);

// Result deltas are signed for the authenticated viewer. The settlement net
// includes sealed games, even when their per-game results have been withheld.
export function reviewedNet(lineup:ChildSummary[],userId:string){
 const cents=lineup.reduce((sum,child)=>{
  if(!isReviewedGame(child,userId)||!child.result)return sum;
  return sum+Math.round(child.result.delta*100);
 },0);
 return cents/100;
}

export const availableBonus=(child:ChildSummary,home:Home,now:number)=>
 child.bonusAvailable===true&&child.playable===true&&!home.held&&!home.removedAt&&turnDeadline(child)>now;

const isOwnLobbyTurn=(child:ChildSummary,home:Home,userId:string,now:number)=>
 availableBonus(child,home,now)||home.status==='active'&&!home.held&&!home.removedAt&&(simultaneousCard(child)?child.playable===true:child.actor===userId)&&isAvailableTurn(child,now);

export function lobbyGameGroup(child:ChildSummary,home:Home,userId:string,now:number){
 if(availableBonus(child,home,now)||unseenTurn(child))return 0;
 if(isReviewedGame(child,userId))return 3;
 if(child.terminal)return 1;
 if(hasPendingReview(child,userId))return 0;
 if(home.status==='active'&&!home.held&&!home.removedAt&&(simultaneousCard(child)?child.playable===true:child.actor===userId)&&isAvailableTurn(child,now))return 0;
 return 2;
}

export function orderedLobbyGames(home:Home,userId:string,now:number){
 return [...home.lineup].sort((a,b)=>{
  const group=lobbyGameGroup(a,home,userId,now)-lobbyGameGroup(b,home,userId,now);
  if(group)return group;
  const ownA=isOwnLobbyTurn(a,home,userId,now),ownB=isOwnLobbyTurn(b,home,userId,now);
  if(ownA!==ownB)return ownA?-1:1;
  // Equal deadlines (including two untimed games) retain lineup order.
  return (ownA&&ownB?turnDeadline(a)-turnDeadline(b):0)||a.ordinal-b.ordinal;
 });
}

type CardChild=Pick<ChildSummary,'id'|'ordinal'|'game'|'terminal'|'actor'|'flowVersion'|'untimed'|'bonusAvailable'|'opponentPlayable'|'playableDeadline'|'opponentPlayableDeadline'|'viewed'> & {expiresAt?:string|null};
export type LobbyCard=Pick<Home,'id'|'revision'|'status'|'realMoney'|'held'|'invitationExpiresAt'|'players'|'completed'|'removedAt'>&{
 attention:NonNullable<Home['attention']>;lineup:CardChild[];
};

const hasAttention=(home:Home|LobbyCard):home is LobbyCard=>!!home.attention;

// An unseen ending has the same lobby presentation as a regular turn.
// Only the server projection determines eligibility, deadlines and badge counts.
const turnGame=(child:CardChild)=>child.game==='shootin-stick'||child.game==='chess';
export const unseenTurn=(child:CardChild)=>turnGame(child)&&child.terminal&&child.viewed===false;
export const concealMatchProgress=(home:Home|LobbyCard)=>
 !home.removedAt&&(home.status==='active'||home.status==='settled')&&
 home.lineup.some(child=>turnGame(child)&&(!child.terminal||child.viewed===false));

// Older prepared returns may carry a full Home without the attention projection.
function legacyAttention(legacy:Home,userId:string,now:number){
 return {
  invitation:legacy.status==='invited'&&!legacy.held&&!legacy.removedAt&&legacy.opponent===userId&&Date.parse(legacy.invitationExpiresAt)>now,
  reviewCount:legacy.lineup.reduce((n,c)=>n+pendingReviewCount(c,userId),0),
  finale:legacy.status==='settled'&&!legacy.removedAt&&legacy.finaleViewed===false&&mayViewFinale(legacy),
  ownTurns:legacy.lineup.filter(c=>isOwnLobbyTurn(c,legacy,userId,now))
 };
}

export function matchLobbyStatus(home:Home|LobbyCard,userId:string,now:number){
 const opponent=home.players.find(player=>player.id!==userId);
 // Count server-eligible round receipts and completed-game outcomes, never sealed attempts.
 const {reviewCount:results,invitation:accepts,finale,ownTurns}=hasAttention(home)
  ?{...home.attention,ownTurns:home.lineup.filter(child=>home.attention.turnChildIds.includes(child.id))}
  :legacyAttention(home,userId,now);
 const hideProgress=concealMatchProgress(home);
 const turnReviews=home.lineup.filter(unseenTurn).length;
 const takeTurn=hideProgress&&(ownTurns.some(turnGame)||turnReviews>0);
 const finalResults=home.lineup.filter(child=>child.terminal&&child.viewed===false).length;
 // playable is viewer-specific; an opponent-owned turn deliberately has false.
 const turns=home.status==='active'&&!home.held&&!home.removedAt
  ?home.lineup.filter(child=>!child.terminal)
  :[];
 const bonuses=ownTurns.filter(child=>child.bonusAvailable);
 const otherTurns=opponent?turns.filter(child=>(simultaneousCard(child)?child.opponentPlayable===true:child.actor===opponent.id)&&opponentTurnDeadline(child)>now):[];
 const own=ownTurns.length,other=otherTurns.length;
 const invitation=home.status==='invited';
 return {home,opponent:opponent?.name??'Opponent',own,other,results,finalResults,finale,bonuses,invitation,accepts,hideProgress,takeTurn,turnReviews,
  actionable:accepts||own>0||results>0||finale,nextDeadline:Math.min(...ownTurns.map(turnDeadline),...otherTurns.map(opponentTurnDeadline),accepts?Date.parse(home.invitationExpiresAt):Infinity)};
}

export function matchGameMix(lineup:Pick<ChildSummary,'game'|'ordinal'>[]){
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
