import {useParams} from 'react-router-dom';
import {AsyncTurnStage} from './AsyncTurnStage';
export function AsyncTurnEntry(){
 const {matchId}=useParams();
 // Route hints cannot admit a turn: earlier result review may still be owed.
 return <AsyncTurnStage matchId={matchId}/>;
}
