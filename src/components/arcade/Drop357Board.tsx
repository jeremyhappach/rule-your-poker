import {useEffect,useRef,useState,type ReactNode,type RefObject} from 'react';
import {useNavigate} from 'react-router-dom';
import {Drop357Lanes,DropFace as Face} from './Drop357Lanes';
import {useDrop357ActionTap} from './useDrop357ActionTap';
import {GameplaySoundButton} from '@/components/GameplaySoundButton';
import {ArcadeAbandonButton} from './ArcadeAbandonButton';
import {ArcadeInfo} from './ArcadeInfo';
import {ArcadeCompletion} from '@/components/run21/ArcadeCompletion';
import {AlertDialog,AlertDialogContent,AlertDialogTitle,AlertDialogDescription,AlertDialogFooter,AlertDialogAction,AlertDialogCancel} from '@/components/ui/alert-dialog';
import {TriScorePill,TriRoundIntro,useTriRoundPresentation} from '@/components/triTowers/TriTowersPresentation';
import type {useDrop357} from '@/hooks/useDrop357';
import {useDrop357Audio} from '@/hooks/useDrop357Audio';
import {isSoundSurfaceVisible} from '@/lib/audio/presentationSound';
import {dropActionCue} from '@/lib/drop357/audio';
import {platformAudio} from '@/lib/audio/platformAudio';
import './drop357.css';
import {usePresentedScoreAudio} from '@/hooks/usePresentedScoreAudio';
import {CompactGameplayHeader,GameplayTimeBar,type GameplayOpponent} from '@/lib/canonicalShell/CompactGameplayHeader';
export type DropBoardGame=ReturnType<typeof useDrop357>;
const noReplayLanes:number[]=[];
export function Drop357Board({game,userId,liveEntry,arcade=true,interactive=true,controls,replay=false,reviewAudio=false,scoreContent,revealedLanes=3,visibleCards=revealedLanes,replayContent,ownName='You',opponent,ownAward=false}: {game:DropBoardGame;userId:string;liveEntry:boolean;arcade?:boolean;interactive?:boolean;controls?:ReactNode;replay?:boolean;reviewAudio?:boolean;scoreContent?:ReactNode;revealedLanes?:number;visibleCards?:number;replayContent?:(root:RefObject<HTMLDivElement>)=>ReactNode;ownName?:string;opponent?:GameplayOpponent;ownAward?:boolean}){
 const v=game.snapshot!,partial=['357-drop/4','357-drop/5','357-drop/6','357-drop/7'].includes(v.ruleset),carry=partial||v.ruleset==='357-drop/3',r=v.result,navigate=useNavigate(),runId=v.id;
 const surface=useRef<HTMLDivElement>(null),board=useRef<HTMLDivElement>(null),[abandon,setAbandon]=useState(false),done=useRef(false);
 const actionTap=useDrop357ActionTap(v.roundId,v.current);
 useDrop357Audio(userId,v,replay?noReplayLanes:game.liveLanes,game.now,surface);
 const carryLane=partial&&!replay&&v.phase==='playing'?v.laneResults.findIndex((result,i)=>i<2&&result&&v.carryChoices?.[i]===null):-1;
 const tally=r?Math.max(0,game.now-r.completedAt):0;
 const bonusDelay=r&&r.allBonus>0?(v.allFilledMs??0):0;
 const bonusCount=r&&bonusDelay?{from:0,to:r.allBonus,startedAt:r.completedAt+1000,endsAt:r.completedAt+2000}:null;
 const bonusValue=bonusCount?Math.round(r!.allBonus*Math.max(0,Math.min(1,(game.now-bonusCount.startedAt)/1000))):0;
 usePresentedScoreAudio(userId,!replay&&bonusCount&&!game.bornEnded&&game.liveRevision>=0&&tally>=1000&&tally<2000?'357-all-filled:'+v.roundId:null,bonusCount,game.now);
 const result=r?{...r,id:r.id??v.roundId+':result',completedAt:r.completedAt+bonusDelay,elapsed:tally-bonusDelay,scoreBefore:(r.scoreBefore??0)+(bonusDelay?r.allBonus:0),displayScore:r.score}:null;
 const presentation=useTriRoundPresentation({replay,reviewAudio,countAudio:!replay,scope:'357-drop:'+v.roundId,phase:r?'stage_complete':v.phase,connected:game.ready&&!game.error,paused:false,result,
  now:game.now,deadline:v.deadline,userId,active:true,modern:true,liveEntry,recoveryEpoch:game.recoveryEpoch});
 const seconds=v.phase==='intro'?120:r?Math.ceil(r.remainingMs/1000):Math.max(0,Math.ceil((v.deadline-game.now)/1000));
 useEffect(()=>{
  if(!arcade||v.status==='active'||done.current)return;
  if(v.status==='abandoned'||game.bornEnded||r&&tally>=8000+bonusDelay){done.current=true;navigate('/arcade/357-drop?result='+runId,{replace:true});}
 },[arcade,v.status,game.bornEnded,r,tally,bonusDelay,navigate,runId]);
 const hasNextCard=v.current!==null;
 useEffect(()=>{
  if(!game.cue||game.cue.roundId!==v.roundId||game.cue.intent.type==='abandon'||v.result?.reason==='timeout')return;
  platformAudio.present({userId,id:'357-action:'+runId+':'+game.cue.requestId,
   cue:isSoundSurfaceVisible(surface.current)?dropActionCue(game.cue.intent.type,hasNextCard):undefined});
 },[game.cue,runId,userId,v.roundId,hasNextCard,v.result?.reason]);
 const locked=!interactive||v.phase!=='playing'||v.status!=='active'||game.pending||!game.ready||game.now>=v.deadline;
 const showFinal=arcade&&v.status==='completed'&&!!r&&(game.bornEnded||tally>=5000+bonusDelay);
 if(showFinal){
  const naturalBonus=v.laneResults.reduce((sum,lane)=>sum+(lane?.bonus??0),0);
  const rounds=v.roundScores??(v.ruleset==='357-drop/1'?[{round:1,score:r.score,handPoints:r.base-r.allBonus-naturalBonus,naturalBonus,allBonus:r.allBonus,timeBonus:r.timeBonus}]:[]);
  return <ArcadeCompletion title="Final Score" score={v.score} record={v.completion}>
   <dl className="drop357-final-rounds">{rounds.map(round=><div key={round.round} data-round-score={round.round}>
    <dt>Round {round.round}</dt><dd><strong>{round.score.toLocaleString()}</strong></dd>
    <dd className="drop357-final-bonuses"><span>Hands {round.handPoints.toLocaleString()}</span>{round.naturalBonus>0&&<span>Natural +{round.naturalBonus.toLocaleString()}</span>}{round.allBonus>0&&<span>All lanes +{round.allBonus.toLocaleString()}</span>}{round.timeBonus>0&&<span>Time +{round.timeBonus.toLocaleString()}</span>}</dd>
   </div>)}</dl>
  </ArcadeCompletion>;
 }
 const rules=<ArcadeInfo gameplayTrigger={!replay||!!ownAward} game="357-drop" name="357 Drop" ruleset={v.ruleset}/>;
 const own=<TriScorePill item={{id:userId,name:ownName,active:true,score:v.score}} root={board} fraction={presentation.fraction} value={r?bonusDelay&&tally<bonusDelay?r.scoreBefore??0:presentation.displayScore??r.score:v.banked??v.score}/>;
 return <div className="arcade-run drop357-page" ref={surface} data-status={v.status} data-phase={v.phase} data-round={v.round??1} data-partial={partial} data-compact-header={!replay||ownAward||undefined}>
  {replay&&!ownAward?<header className="drop357-header"><div><small>{partial?'PARTIAL CARRY TEST':carry?'CARRY-FORWARD TEST':'P-TOWN ORIGINAL'}</small><h1>357 DROP</h1></div><nav aria-label="Game controls">{rules}<GameplaySoundButton/>{controls}</nav></header>:
   <CompactGameplayHeader title="357 DROP" round={`Round ${v.round??1} / ${v.rounds??1}`} own={ownAward?scoreContent:own} opponent={arcade?undefined:opponent??{name:'Opponent'}}
    leading={arcade?<ArcadeAbandonButton disabled={v.status!=='active'} onClick={()=>setAbandon(true)}/>:controls} controls={rules}
    clock={<GameplayTimeBar remaining={ownAward&&replayContent?0:seconds} full={120}/>} status={game.error?'Connection needs attention':undefined}/>}
  <main className="drop357-board" ref={board} {...(partial&&interactive&&!replay?actionTap:{})}>
   {replay&&!ownAward&&<div className="drop357-score"><span className="drop357-round">ROUND <b>{v.round??1}/{v.rounds??1}</b></span>{scoreContent??own}</div>}
   <div className="drop357-bridge" aria-hidden="true"/>
   {replayContent?replayContent(ownAward?surface:board):<div className="drop357-draw"><div className="drop357-stock" role="img" aria-label={`${v.stockLeft} cards in stock`}><svg className="drop357-truss" viewBox="0 0 100 60" fill="none" aria-hidden="true"><path d="M8 45h84M12 45 50 13l38 32M22 45V37l14 8V25l14 20V13l14 32V25l14 20V37M50 13v38M44 51h12"/></svg><span>{v.stockLeft}</span></div><div className="drop357-current" aria-label="Current card">{v.current!==null?game.pending?<span>Placing…</span>:<Face card={v.current}/>:<span>{partial&&v.phase==='playing'?'Choose carry':'DONE'}</span>}</div><button className="drop357-pass" disabled={locked||v.current===null||v.passesLeft===0} onClick={()=>game.act('pass',[],v.revision)}>PASS · {v.passesLeft}</button></div>}
   <Drop357Lanes key={JSON.stringify([userId,v.id,v.roundId,carryLane,carryLane>=0?v.lanes[carryLane]:null])}
    game={game} userId={userId} partial={partial} carry={carry} locked={locked} revealedLanes={revealedLanes} visibleCards={visibleCards} carryLane={carryLane<0?null:carryLane}/>
   {v.phase==='intro'&&<div className="drop357-intro"><TriRoundIntro remaining={Math.max(0,v.deadline-game.now)} roundLabel={`ROUND ${v.round??1}`} paused={false}/></div>}
   {!replay&&r&&<div className="drop357-tally" data-filled={r.allBonus>0&&tally>=180&&tally<(bonusDelay||1200)} role="status"><strong>{r.reason==='timeout'?'TIME UP':r.allBonus>0&&tally>=180&&tally<(bonusDelay||1200)?'ALL FILLED':'ROUND COMPLETE'}</strong>{bonusDelay>0&&tally>=180&&tally<bonusDelay&&<b className="drop357-bonus-award">+{bonusValue}</b>}<span className="sr-only">Round award {(r.roundScore??r.score).toLocaleString()}; total {r.score.toLocaleString()}</span></div>}
  </main>
  {game.error&&<div className="drop357-error" role="alert">{game.error}<button onClick={game.reconnect}>Reconnect</button></div>}
  <AlertDialog open={abandon} onOpenChange={setAbandon}><AlertDialogContent><AlertDialogTitle>Abandon game?</AlertDialogTitle><AlertDialogDescription>Its score will not enter the leaderboard. The clock continues while this dialog is open.</AlertDialogDescription><AlertDialogFooter><AlertDialogCancel>Keep Playing</AlertDialogCancel><AlertDialogAction disabled={game.pending} onClick={()=>game.act('abandon')}>Abandon</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
 </div>;
}
