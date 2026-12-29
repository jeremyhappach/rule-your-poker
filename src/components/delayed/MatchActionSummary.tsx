import {gameName} from '@/lib/delayed/client';
import type {matchLobbyStatus} from '@/lib/delayed/lobbyPresentation';

export function MatchActionSummary({status,activeList=false}:{status:ReturnType<typeof matchLobbyStatus>;activeList?:boolean}){
 const count=status.finalResults-(activeList?status.turnReviews:0);
 return <>
  {status.bonuses.map(child=><p key={child.id}><strong>{child.game==='tri-towers'?'Tri-Towers':gameName(child.game)} bonus awaiting Play or Skip</strong></p>)}
  {count>0&&<p><strong>{count} final game {count===1?'result':'results'} to view</strong></p>}
  {status.finale&&<p><strong>Match result to view</strong></p>}
 </>;
}
