import {useCallback,useEffect,useRef,useState} from 'react';
import {delayedRpc} from '@/lib/delayed/client';
import {useVisible} from '@/lib/delayed/usePlayback';
import {useFiveAliveScoreAudio} from './useFiveAliveScoreAudio';
import {FiveAliveBoard,type FiveAliveGuess} from './FiveAliveBoard';
import {FiveAliveScoreLine,fiveAliveOutcome,type FiveAliveWordResult} from './FiveAliveResults';
import {FiveAliveIntro} from './FiveAliveInterlude';
import {useReviewReceipts} from '@/components/delayed/ReviewActions';

export interface FiveAliveWordReview {id:string;round:number;seen:boolean}
interface Props {childId:string;remaining:string[];skipFinalId?:string;scoreAfter?:[number,number];event:FiveAliveWordReview;own:FiveAliveWordResult;opponent:FiveAliveWordResult;prior:[number,number];userId:string;matchId?:string;opponentName?:string;onDone:()=>Promise<unknown>;onBack:()=>void;onRules:()=>void}

/** The existing Async begin/ACK receipts own completion across devices. */
export function FiveAliveOpponentReview(props:Props){
 const [skipped,setSkipped]=useState<'lobby'|'skip'|null>(null),acknowledged=useRef(false);
 const {acknowledge,skipToMatch}=useReviewReceipts(props.userId,props.matchId,props.childId);
 const active=useVisible(),[ready,setReady]=useState(false),[error,setError]=useState(''),[retry,setRetry]=useState(0),busy=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{if(!active||skipped)return;let current=true;setReady(false);setError('');
  void delayedRpc<{seen:boolean}>('delayed_review_begin',{p_event:props.event.id}).then(async value=>{
   if(!current||busy.current)return;if(value.seen){acknowledged.current=true;await props.onDone();}else setReady(true);
  }).catch(()=>{if(current)setError('Unable to restore the saved word result.');});
  return()=>{current=false;};
 },[active,props.event.id,props.onDone,retry,skipped]);
 const complete=useCallback(async(mode:'watched'|'lobby'|'skip'='watched')=>{
  if(busy.current||document.hidden||!navigator.onLine)return;
  busy.current=true;
  setError('');
  if(mode!=='watched')setSkipped(mode);
  try{
   if(mode==='lobby'){await skipToMatch(props.remaining,props.skipFinalId);return;}
   if(!acknowledged.current)await acknowledge(mode==='skip'?props.remaining:[props.event.id],mode==='skip'?props.skipFinalId:undefined);
   acknowledged.current=true;
   if(alive.current)await props.onDone();
  }catch{if(alive.current){busy.current=false;setError('Unable to confirm viewing. Your result is still saved.');}}
 },[props.event.id,props.remaining,props.skipFinalId,props.onDone,acknowledge,skipToMatch]);
 if(skipped)return <div className="async-words-turn" role="status">{error?<p role="alert">{error} <button disabled={!active} onClick={()=>void complete(skipped)}>Retry</button></p>:'Continuing…'}</div>;
 if(!active||!ready)return <FiveAliveBoard mode="async" round={props.event.round} opponentName={props.opponentName} score={props.scoreAfter?.[0]??props.prior[0]} opponentScore={props.prior[1]} current={{completed:true,waiting:true}} pending onSubmit={()=>{}} onBack={props.onBack} onRules={props.onRules} summary={<p role="status">{error||(!active?'Return online to review the saved word.':'Restoring word results…')}{error&&<button onClick={()=>setRetry(n=>n+1)}>Retry</button>}</p>}/>;
 return <ReviewPlayback {...props} onComplete={complete} error={error}/>;
}

function ReviewPlayback({scoreAfter,event,own,opponent,prior,userId,matchId,opponentName='Opponent',onBack,onRules,onComplete,error}:Props&{onComplete:(mode?:'watched'|'lobby'|'skip')=>Promise<void>;error:string}){
 const count=opponent.guesses?.length??0,[introduced,setIntroduced]=useState(false),[row,setRow]=useState(0),[opponentScore,setOpponentScore]=useState(prior[1]);
 const finalDone=row>=count;
 const guesses:FiveAliveGuess[]=(opponent.guesses??[]).slice(0,row+1).map((guess,index)=>({
  word:finalDone&&opponent.solved&&index===count-1?guess.word:'',
  feedback:guess.feedback,
 }));
 const finish=useCallback((receipt:string)=>{if(receipt===event.id+':row:'+row)setRow(value=>value+1);},[event.id,row]);
 const finishIntro=useCallback(()=>setIntroduced(true),[]);
 return <>{introduced&&<button type="button" className="async-result-ok async-review-skip" onClick={()=>void onComplete('skip')}>Skip</button>}<FiveAliveBoard mode="async" opponentReview round={event.round} score={scoreAfter?.[0]??prior[0]} opponentScore={opponentScore} opponentName={opponentName} current={{completed:true,guesses:introduced?guesses:[]}} pending onSubmit={()=>{}} onBack={onBack} onRules={onRules}
  notice={!introduced?<FiveAliveIntro inline onSkip={()=>void onComplete('lobby')} identity={event.id+':intro'} title={`Viewing ${opponentName}’s Word ${event.round} results`} matchId={matchId} userId={userId} onDone={finishIntro}/>:<div className="five-alive-review-label" role="status"><strong>Word {event.round} results</strong>{finalDone?<OpponentScore opponentName={opponentName} id={event.id} opponent={opponent} from={prior[1]} to={scoreAfter?.[1]??prior[1]+(opponent.score??0)} userId={userId} onScore={setOpponentScore} onDone={onComplete}/>:<><p>{opponentName}: Revealing…</p><p>You: {fiveAliveOutcome(own)}</p></>}</div>}
  reviewAnswer={introduced?own.answer:undefined}
  reveal={introduced&&!finalDone?{id:event.id+':row:'+row,row}:undefined} onRevealComplete={finish}
  error={error} onReconnect={error?()=>void onComplete():undefined}/></>;
}

/** The viewer's banked total is never part of the opponent's count. */
function OpponentScore({id,opponent,from,to,userId,opponentName,onScore,onDone}:{opponentName:string;id:string;opponent:FiveAliveWordResult;from:number;to:number;userId:string;onScore:(score:number)=>void;onDone:()=>Promise<void>}){
 const [phase,setPhase]=useState<{startedAt:number;endsAt:number}|null>(null),done=useRef(false);
 useEffect(()=>{const startedAt=performance.now()+5000;setPhase({startedAt,endsAt:startedAt+700});},[id]);
 useFiveAliveScoreAudio(userId,phase?id+':opponent':null,phase?{...phase,from,to}:null,performance.now());
 useEffect(()=>{if(!phase)return;let frame=0;const tick=(at:number)=>{
  const progress=Math.max(0,Math.min(1,(at-phase.startedAt)/(phase.endsAt-phase.startedAt)));
  onScore(from+Math.round((to-from)*progress));
  if(progress<1)frame=requestAnimationFrame(tick);else if(!done.current){done.current=true;void onDone();}
 };frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
 },[phase,from,to,onScore,onDone]);
 return <div className="five-alive-opponent-calculation" role="status"><FiveAliveScoreLine compact label={opponentName} result={opponent}/></div>;
}
