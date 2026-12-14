import {useEffect,useMemo,useRef} from 'react';
import {hasTriStart,retireTriStart} from '@/lib/triTowers/roundTimeline';
import {dropTransport,type DropTransport} from '@/lib/drop357/client';
import {useDrop357} from '@/hooks/useDrop357';
import {Drop357Board} from './Drop357FastBoard';
export function SoloDrop357({runId,userId,transport:provided}:{runId:string;userId:string;transport?:DropTransport}){
 const transport=useMemo(()=>provided??dropTransport(runId),[provided,runId]),live=useRef(hasTriStart(runId));
 const game=useDrop357(runId,userId,transport,live.current);
 useEffect(()=>()=>retireTriStart(runId),[runId]);
 if(!game.snapshot)return <div className="arcade-run drop357-page"><div className="drop357-loading" role="status">{game.error||'Shuffling the deck…'}{game.error&&<button onClick={game.reconnect}>Reconnect</button>}</div></div>;
 return <Drop357Board game={game} userId={userId} liveEntry={live.current}/>;
}
