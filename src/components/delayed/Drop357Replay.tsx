import {useMemo} from 'react';
import type {DropSnapshot} from '@/lib/drop357/model';
import {dropReplayFrame,dropReplayPlan} from '@/lib/drop357/replayPresentation';
import {usePresentedScoreAudio} from '@/hooks/usePresentedScoreAudio';
import {ScoreAwardFlight} from '@/components/triTowers/TriBonusFlight';
import type {TriScore} from '@/components/triTowers/TriTowersPresentation';
import {AsyncScorePills} from './AsyncScorePills';
import {Drop357TurnBoard} from './Drop357TurnBoard';

export function Drop357Replay({board,players,before,after,actor,userId,scope,elapsed,audio}:{
 board:DropSnapshot;players:TriScore[];before:number;after:number;actor:string;userId:string;scope:string;elapsed:number;audio:boolean;
}){
 const plan=useMemo(()=>dropReplayPlan(board,before,after),[board,before,after]),frame=dropReplayFrame(plan,elapsed),step=frame.current;
 usePresentedScoreAudio(userId,audio&&step&&step.amount>0&&elapsed>=step.countAt&&elapsed<step.end?scope+':'+step.key:null,
  step?{from:step.from,to:step.to,startedAt:step.countAt,endsAt:step.end}:null,elapsed);
 const flight=frame.flight;
 const presentedBoard=useMemo(()=>({...board,laneResults:board.laneResults.map((lane,i)=>lane?{...lane,completedAt:1_000_000+plan.steps[i].start}:null)}),[board,plan]);
 return <Drop357TurnBoard id={scope} revision={1} board={presentedBoard} userId={userId} now={1_000_000+elapsed} replay reviewAudio={audio}
  revealedLanes={frame.revealedLanes} scoreContent={<AsyncScorePills players={players} userId={userId} actor={actor} score={frame.score}/>}
  replayContent={root=><><div className="drop357-draw drop357-replay-award" role="status">
   <strong>{frame.complete?'Round complete':step?.label}</strong>
   {!frame.complete&&<b data-drop357-award>{step?.amount?`+${step.amount.toLocaleString()}`:'No points'}</b>}
  </div>{flight&&<ScoreAwardFlight root={root} className="drop357-replay-flight" amount={flight.amount} progress={flight.progress}
   sourceSelector={flight.lane===null?'[data-drop357-award]':`[data-lane="${[3,5,7][flight.lane]}"] .drop357-lane-result strong`}
   targetSelector=".async-score-comparison [data-active=true] .tri-score-pill"/>}</>}/>
}
