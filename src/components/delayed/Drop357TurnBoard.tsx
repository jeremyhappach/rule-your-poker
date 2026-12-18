import {useMemo,useRef,useState,type ReactNode,type RefObject} from 'react';
import {Drop357Board,type DropBoardGame} from '@/components/arcade/Drop357Board';
import {Drop357AwardBoard,type DropPlayback} from './Drop357AwardBoard';
import type {DropCommand,DropSnapshot} from '@/lib/drop357/model';
import {finalRankMs} from '@/lib/drop357/presentation';
import type {GameplayOpponent} from '@/lib/canonicalShell/CompactGameplayHeader';

/** Presentation adapter only. DelayedTurn owns transport, commands and completion. */
export function Drop357TurnBoard({id,revision,board,userId,now,pending=false,error='',epoch=0,
 liveEntry=false,canAct=false,cue=null,replay=false,reviewAudio=false,controls,onIntent,reconnect,playback,scoreContent,revealedLanes,replayContent,continuedFromPlay=false,ownName,opponent}: {
 id:string;revision:number;board:DropSnapshot;userId:string;now:number;pending?:boolean;error?:string;
 epoch?:number;liveEntry?:boolean;canAct?:boolean;cue?:DropCommand|null;replay?:boolean;reviewAudio?:boolean;
 controls?:ReactNode;onIntent?:(intent:Record<string,unknown>)=>unknown;reconnect?:()=>void;
 playback?:DropPlayback;scoreContent?:ReactNode;revealedLanes?:number;replayContent?:(root:RefObject<HTMLDivElement>)=>ReactNode;continuedFromPlay?:boolean;
 ownName?:string;opponent?:GameplayOpponent;
}){
 const [placed,setPlaced]=useState<DropBoardGame['placement']>(null);
 const snapshot=useMemo(()=>({...board,id,revision,serverAt:now,status:'active' as const,completion:null}),[board,id,revision,now]);
 const liveLanes=(replay?reviewAudio:!!cue&&!error)?board.laneResults.flatMap((lane,index)=>lane?[index]:[]):[];
 const game:DropBoardGame={snapshot,now,ready:!error,pending,error,liveLanes,liveRevision:replay?reviewAudio?1:-1:cue?revision:-1,
  recoveryEpoch:epoch,bornEnded:false,cue:replay?null:cue,
  placement:pending&&placed?.roundId===board.roundId&&placed.revision===revision?placed:null,
  reconnect:()=>reconnect?.(),act:(type,items=[])=>{
   if(!canAct||pending||replay||!onIntent)return;
   if(type==='place'&&board.current!==null)setPlaced({roundId:board.roundId,revision,lane:items[0],slot:items[1],card:board.current});
   onIntent({type,items});
  }};
 const result=board.result;
 const identity=JSON.stringify([id,userId,board.roundId]);
 const presentation=useRef({identity,played:false,startedAt:null as number|null});
 if(presentation.current.identity!==identity)presentation.current={identity,played:false,startedAt:null};
 if(!replay&&board.phase==='playing')presentation.current.played=true;
 if(result&&!replay&&presentation.current.startedAt===null){
  // A live round counts from the prior bank on the first visible receipt.
  // Compress only the animation into the remaining authoritative result window.
  presentation.current.startedAt=presentation.current.played||continuedFromPlay?Math.max(result.completedAt,now):result.completedAt;
 }
 if(playback||result&&!replay){
  const startedAt=presentation.current.startedAt??result?.completedAt??now;
  const saved=playback??{
   actor:userId,scope:'357-own:'+id+':'+board.roundId,before:result!.scoreBefore??Math.max(0,result!.score-(result!.roundScore??(result!.base+result!.timeBonus))),
   after:result!.score,players:[{id:userId,name:ownName??'You',active:true,score:result!.score}],
   elapsed:now-startedAt,rankMs:finalRankMs(board),availableMs:board.deadline-startedAt,audio:(liveEntry||!!cue)&&!error,
  };
  return <Drop357AwardBoard key={saved.scope} game={game} board={board} userId={userId} playback={saved} controls={controls} opponent={opponent}/>;
 }
 return <Drop357Board game={game} userId={userId} liveEntry={liveEntry||reviewAudio} arcade={false} interactive={canAct&&!replay} controls={controls} replay={replay} reviewAudio={reviewAudio} scoreContent={scoreContent} revealedLanes={revealedLanes} replayContent={replayContent} ownName={ownName} opponent={opponent}/>;
}
