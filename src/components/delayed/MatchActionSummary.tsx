import {gameName} from '@/lib/delayed/client';
import type {matchLobbyStatus} from '@/lib/delayed/lobbyPresentation';

export function MatchActionSummary({status}:{status:ReturnType<typeof matchLobbyStatus>}){
 const pending=status.results-status.finalResults;
 return <>
  {pending>0&&status.home.lineup.some(c=>c.game==='hill-country'&&!c.terminal)&&<p><strong>{pending} {pending===1?'result':'results'} to view</strong></p>}
  {status.bonuses.map(child=><p key={child.id}><strong>{child.game==='tri-towers'?'Tri-Towers':gameName(child.game)} bonus awaiting Play or Skip</strong></p>)}
  {status.finalResults>0&&<p><strong>{status.finalResults} final game {status.finalResults===1?'result':'results'} to view</strong></p>}
  {status.finale&&<p><strong>Match result to view</strong></p>}
 </>;
}
