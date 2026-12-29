import type {Home} from '@/lib/delayed/client';
import {reviewedNet} from '@/lib/delayed/lobbyPresentation';
import {money} from '@/lib/delayed/reviews';
import './currentNet.css';

export function CurrentNet({home,userId,hideUnsettled=false}:{home:Pick<Home,'players'|'unsettled'|'lineup'>;userId:string;hideUnsettled?:boolean}){
 const net=reviewedNet(home.lineup,userId);
 const unsettled=home.unsettled??home.lineup.filter(c=>!c.terminal).reduce((sum,c)=>sum+c.stake,0);
 return <div className="async-current-net" role="region" aria-label="Current Net">
  <div className="async-current-net-heading"><span>Current Net</span>{!hideUnsettled&&<span>${unsettled.toLocaleString()} unsettled</span>}</div>
  {home.players.map(player=><div className="async-current-net-player" key={player.id}>
   <span title={player.name}>{player.name}</span><strong>{money(player.id===userId?net:-net)}</strong>
  </div>)}
 </div>;
}
