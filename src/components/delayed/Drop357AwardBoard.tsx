import {createPortal} from 'react-dom';
import type {GameplayOpponent} from "@/lib/canonicalShell/CompactGameplayHeader";
import {useMemo,useRef,type ReactNode} from 'react';
import {Drop357Board,type DropBoardGame} from '@/components/arcade/Drop357Board';
import {ScoreAwardFlight} from '@/components/triTowers/TriBonusFlight';
import type {TriScore} from '@/components/triTowers/TriTowersPresentation';
import {dropReplayFrame,dropReplayPlan} from '@/lib/drop357/replayPresentation';
import {usePresentedScoreAudio} from '@/hooks/usePresentedScoreAudio';
import type {DropSnapshot} from '@/lib/drop357/model';
import {AsyncScorePills} from './AsyncScorePills';

// The live score is in the compact header, outside the felt. Measure and
// render the flight in that same container so the award reaches the pill.
function FlightLayer({root,own,children}:{root:React.RefObject<HTMLDivElement>;own:boolean;children:ReactNode}){
 return own && root.current ? createPortal(children,root.current) : children;
}

export type DropPlayback = {
 players:TriScore[];before:number;after:number;actor:string;scope:string;elapsed:number;audio:boolean;availableMs?:number;rankMs?:number
};
export function Drop357AwardBoard({game,board,userId,playback,controls,opponent}:{
 game:DropBoardGame;board:DropSnapshot;userId:string;playback:DropPlayback;controls?:ReactNode;opponent?:GameplayOpponent
}){
 const {players,before,after,actor,scope,audio,availableMs,rankMs=0}=playback,own=actor===userId;
 const plan=useMemo(()=>dropReplayPlan(board,before,after,own?{availableMs}:undefined),[board,before,after,own,availableMs]);
 const previous=useRef(0);
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const reading=own&&playback.elapsed<rankMs&&!!board.result;
 const elapsed=reduced&&!reading?plan.end:Math.max(previous.current,playback.elapsed-rankMs);
 previous.current=elapsed;
 const frame=dropReplayFrame(plan,elapsed),step=frame.current,flight=frame.flight;
 usePresentedScoreAudio(userId,audio&&!reduced&&!game.error&&!document.hidden&&step&&step.amount>0&&elapsed>=step.countAt&&elapsed<step.end?scope+':'+step.key:null,
  step?{from:step.from,to:step.to,startedAt:step.countAt,endsAt:step.end}:null,elapsed);
 // Server-enforced play can switch to this board on the final accepted move.
 const cue=own&&board.result?.reason==='filled'?game.cue:null;
 const presented=reading?{...game,cue,now:board.result!.completedAt+playback.elapsed,liveLanes:reduced?[]:[2]}:
  {...game,now:1_000_000+elapsed,cue,liveLanes:!reduced && step?.lane!=null?[step.lane]:[],snapshot:{...game.snapshot!,laneResults:board.laneResults.map((lane,i)=>
  lane?{...lane,completedAt:1_000_000+(plan.steps[i]?.start??0)}:null)}};
 return <Drop357Board game={presented} userId={userId} liveEntry={false} arcade={false} interactive={false} replay controls={controls} ownAward={own} opponent={opponent}
  revealedLanes={reading?3:frame.revealedLanes} visibleCards={own?3:frame.revealedLanes}
  scoreContent={<AsyncScorePills players={players} userId={userId} actor={actor} score={reading?before:frame.score}/>}
  replayContent={reading?undefined:root=><><div className="drop357-draw drop357-replay-award" role="status">
   <strong>{frame.complete?'Round complete':step?.label}</strong>
   {!frame.complete&&<b data-drop357-award>{step?.amount?`+${step.amount.toLocaleString()}`:'No points'}</b>}
  </div>{flight&&<FlightLayer root={root} own={own}><ScoreAwardFlight root={root} className="drop357-replay-flight" amount={flight.amount} progress={flight.progress}
   sourceSelector={flight.lane===null?'[data-drop357-award]':`[data-lane="${[3,5,7][flight.lane]}"] .drop357-lane-result strong`}
   targetSelector=".async-score-comparison [data-active=true] .tri-score-pill"/></FlightLayer>}</>}/>
}
