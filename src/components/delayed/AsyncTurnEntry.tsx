import {useLocation,useParams} from 'react-router-dom';
import {AsyncTurnStage} from './AsyncTurnStage';
import {asyncRoundTitle} from '@/lib/delayed/sealedRounds';
export function AsyncTurnEntry(){
 const {matchId,childId}=useParams(),{state,search}=useLocation(),hint=state?.asyncEntry;
 const matchingTurn=!!matchId&&!!childId&&hint?.matchId===matchId&&hint?.childId===childId;
 const round=Number(new URLSearchParams(search).get('round'))||(matchingTurn?hint.round:undefined);
 const title=childId&&Number.isSafeInteger(round)&&round>0?asyncRoundTitle(round):undefined;
 return <AsyncTurnStage matchId={matchId} title={title}/>;
}
