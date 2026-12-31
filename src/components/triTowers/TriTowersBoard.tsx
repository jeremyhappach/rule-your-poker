import {memo,useContext,useEffect,useLayoutEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react';
import {audioTrace} from '@/lib/audio/audioTrace';
import {presentSound} from '@/lib/audio/presentationSound';
import {PlayingCard} from '@/components/PlayingCard';
import {CountdownDots} from '@/components/ui/CountdownDots';
import {GameplayHeaderSlot,GameplayHeaderSlots,GameplayTimeBar} from '@/lib/canonicalShell/CompactGameplayHeader';
import {adjacent,cardName,position,isV2,type Projection,type Intent} from '@/lib/triTowers/model';
import {towerAwards,dotClock} from '@/lib/triTowers/polishPresentation';
import {TriScorePill,TriRoundIntro,useTriRoundPresentation,type TriScore} from './TriTowersPresentation';
import {TriAllClear} from './TriAllClear';
import {triDealProgress} from '@/lib/triTowers/roundTimeline';
import type {TriIntentBuffer} from '@/lib/triTowers/intentBuffer';
import {triInputTiming,triTiming,triPaintTiming} from '@/lib/triTowers/diagnostics';
import {useTriTowerClearAudio} from './useTriTowerClearAudio';
import {useTriCardAudio} from '@/hooks/useTriCardAudio';
import {orderedTriScores,triLiveScore,triScorePlan} from '@/lib/triTowers/scoreSequence';
import {useTriScoreSequence} from './useTriScoreSequence';
import {TriBonusFlight} from './TriBonusFlight';
import {cancelTriCaptureInput,triCaptureInputEvent,useTriCaptureBoard} from '@/hooks/useTriLocalCapture';
import type {TriTowersStageResult} from './TriTowersStageResult';
import tower from '@/assets/cartoon/tower.webp';
import './triTowersScene.css';
const ranks=['A','2','3','4','5','6','7','8','9','10','J','Q','K'] as const;
const suits=['♠','♥','♦','♣'] as const;
function roundSummary(reason:string|undefined,replay:boolean){
 switch(reason){
  case 'cleared':return 'All towers cleared';
  case 'ready_timeout':return 'Round not started';
  case 'timeout':return 'Time expired';
  case 'take_score':if(replay)return 'Score taken';break;
  case 'exhausted':if(replay)return 'No moves left';break;
  case 'give_up':if(replay)return 'Opponent ended the turn';break;
 }
 return 'Round complete';
}
// Keep unchanged cards out of the presentation clock's render work.
const TowerCard=memo(function TowerCard({card,tableau=false,stockCount}:{card:number|null;tableau?:boolean;stockCount?:number}){
 const ref=useRef<HTMLSpanElement>(null),[width,setWidth]=useState(32);
 useLayoutEffect(()=>{const observer=new ResizeObserver(([entry])=>setWidth(Math.min(entry.contentRect.width,entry.contentRect.height/1.5)));if(ref.current)observer.observe(ref.current);return()=>observer.disconnect();},[]);
 return <span ref={ref} className="tri-card-art"><span style={{position:'relative',display:'block',width,height:width*1.5}}><PlayingCard frontStyle="cartoon" cartoonLayout={tableau?'tableau':'standard'} card={card===null?undefined:{rank:ranks[card%13],suit:suits[Math.floor(card/13)]}} isHidden={card===null} faceFillPx={width} size="sm" style={{width,height:width*1.5}}/>{stockCount!==undefined&&<span className="tri-stock-count" aria-hidden="true">{stockCount}</span>}</span></span>;
});
export type TriTowersBoardView=Pick<Projection,'rules'|'phase'|'cards'|'removed'|'waste'|'stockRemaining'|'run'|'deadline'|'highRun'>;
interface Props {asyncCapture?:boolean;captureRequestId?:string;pendingStockFeedback?:boolean;replay?:boolean;reviewAudio?:boolean;view:TriTowersBoardView;canAct:boolean;onIntent:(intent:Intent)=>void;result:Parameters<typeof TriTowersStageResult>[0]['result']|null;roundKey:string;now?:number;paused?:boolean;highRun?:number;scores?:TriScore[];takeScore?:ReactNode;userId?:string;connected?:boolean;presentationActive?:boolean;roundLabel?:string;turnLabel?:string;showRoundIntro?:boolean;liveEntry?:boolean;recoveryEpoch?:number;input?:TriIntentBuffer;diagnosticRevision?:number}
export function TriTowersBoard({asyncCapture=false,captureRequestId,pendingStockFeedback=false,replay=false,reviewAudio=false,view:v,canAct,onIntent,result,roundKey,now=0,paused=false,highRun=v.highRun,scores=[],takeScore,userId='',connected=true,presentationActive=true,roundLabel='ROUND 1',turnLabel,showRoundIntro=true,liveEntry=false,recoveryEpoch=0,input,diagnosticRevision}:Props){
 const root=useRef<HTMLDivElement>(null),v2=isV2(v.rules),awards=towerAwards(v.removed,v.rules);
 const compact=!!useContext(GameplayHeaderSlots);
 const previous=useRef({roundKey,cleared:v.removed.filter(i=>i<3)});
 const fresh=previous.current.roundKey===roundKey?awards.filter(a=>!previous.current.cleared.includes(a.tower)).map(a=>a.tower):[];
 const [animated,setAnimated]=useState<number[]>([]);
 useLayoutEffect(()=>{setAnimated(fresh);previous.current={roundKey,cleared:v.removed.filter(i=>i<3)};},[roundKey,v.removed]);
 const modern=['tri-towers/3','tri-towers/4','tri-towers/5'].includes(v.rules.version);
 const ordered=orderedTriScores(v.rules);
 const motion=useTriRoundPresentation({replay,reviewAudio,countAudio:!ordered,scope:roundKey,phase:v.phase,connected,paused,result,now,deadline:v.deadline,userId,active:presentationActive,modern,liveEntry,recoveryEpoch,celebrationMs:v.rules.clearCelebrationMs??0});
 const plan=ordered&&result?triScorePlan(v.rules,v.removed,result):null;
 const sequencing=!!plan&&motion.admitted&&!motion.reduced;
 const sequence=useTriScoreSequence(plan,result?.elapsed??0,sequencing?roundKey+':'+result!.id:null,userId,!replay||reviewAudio);
 const pillFraction=sequencing?sequence!.center:motion.fraction;
 const displayScore=(item:TriScore)=>!item.active?item.score:ordered?
  result?(sequencing?sequence!.score:result.score):triLiveScore(item.score,v.removed,v.rules):motion.displayScore??item.score;
 const stockShown=ordered&&result?.reason==='cleared'?(sequencing?sequence!.stockRemaining:0):v.stockRemaining;
 useEffect(()=>{
  audioTrace.record('tri-presentation',{scope:roundKey,phase:v.phase,liveEntry,recoveryEpoch,connected,paused,replay,
   active:presentationActive,reduced:motion.reduced,introAdmitted:motion.introAdmitted,resultAdmitted:motion.admitted,
   result:result?.id,reason:result?.reason,elapsedMs:result?.elapsed,remainingMs:v.deadline-now,hidden:document.hidden});
 },[roundKey,v.phase,liveEntry,recoveryEpoch,connected,paused,replay,presentationActive,motion.reduced,motion.introAdmitted,motion.admitted,result?.id]);
 useEffect(()=>()=>audioTrace.record('tri-unmounted',{scope:roundKey}),[roundKey]);
 useTriCardAudio({userId,scope:roundKey,epoch:recoveryEpoch,active:connected&&presentationActive&&!paused,replay,view:v});
 useTriTowerClearAudio({scope:roundKey,userId,removed:v.removed,phase:v.phase,recoveryEpoch,
  active:modern&&connected&&presentationActive&&!paused,reduced:motion.reduced,replay});
 useLayoutEffect(()=>{if(!presentationActive||!connected||paused)input?.interrupt();},[input,presentationActive,connected,paused]);
 const remaining=Math.max(0,v.deadline-now),full=modern?v.rules.stageMs:v.phase==='intro'?v.rules.roundIntroMs??2500:v.phase==='ready'?v.rules.readyMs:v.phase==='stage_complete'?v.rules.holdMs:v.rules.stageMs;
 const displayRemaining=sequencing?result!.timeBonus/v.rules.timePerSecond*1000*(1-sequence!.timerProgress):modern&&v.phase==='stage_complete'?motion.drainRemaining:remaining,dots=dotClock(displayRemaining,full);
 const dealing=modern&&v.phase==='intro',dealElapsed=(v.rules.roundIntroMs??2500)-remaining;
 const deal=(index:number|'stock'|'upcard')=>dealing&&!motion.reduced?triDealProgress(dealElapsed,index):1;
 const startsOnDraw=v.rules.version==='tri-towers/5';
 const clickStart=startsOnDraw&&(v.phase==='intro'||v.phase==='ready');
 const startPrompt=startsOnDraw?'Tap deck to start':'Ready';
 const [opening,setOpening]=useState<string|null>(null);
 const openingVisible=opening===roundKey&&clickStart;
 const displayStock=stockShown+(clickStart&&!openingVisible?1:0);
 useEffect(()=>setOpening(null),[roundKey,recoveryEpoch]);
 useEffect(()=>{if(!connected||paused||!presentationActive)setOpening(null);},[connected,paused,presentationActive,recoveryEpoch]);
 const flip=clickStart?openingVisible?1:0:deal('upcard');
 const dealAudio=useRef({scope:roundKey,count:0,flipped:false});
 const dealtCount=dealing?v.cards.filter((_,i)=>deal(i)>0).length+(deal('stock')>0?1:0):0;
 useLayoutEffect(()=>{
  const previous=dealAudio.current;
  dealAudio.current={scope:roundKey,count:dealtCount,flipped:flip>=.5};
  if(!dealing||replay||motion.reduced||!motion.introAdmitted)return;
  if(dealtCount>(previous.scope===roundKey?previous.count:0))presentSound('slide',`${roundKey}:deal:${dealtCount}`,root.current);
  if(flip>=.5&&previous.scope===roundKey&&!previous.flipped)presentSound('flip',`${roundKey}:opening-upcard`,root.current);
 },[roundKey,dealtCount,flip,dealing,replay,motion.reduced,motion.introAdmitted]);
 useLayoutEffect(()=>triPaintTiming(roundKey+':'+diagnosticRevision),[roundKey,diagnosticRevision]);
 const canAttempt=canAct&&!replay&&connected&&presentationActive&&!paused&&(v.phase==='playing'||v2&&v.phase==='ready');
 const pendingStock=pendingStockFeedback&&canAttempt&&!input?.uncertain&&input?.sent?.intent.type==='draw';
 const capturing=useTriCaptureBoard(root,asyncCapture,captureRequestId,input,pendingStock,connected&&presentationActive&&!paused,{
  score:sequencing&&!!sequence&&sequence.timerProgress<1,reveal:dealing&&motion.introAdmitted&&!motion.reduced,
  transition:pillFraction>0,celebration:motion.admitted&&result?.reason==='cleared'&&motion.elapsed<(v.rules.clearCelebrationMs??0),
 });
 const invalid=()=>presentSound('triInvalid',`${roundKey}:${crypto.randomUUID()}`,root.current);
 const attemptCard=(index:number)=>{
  if(!canAttempt||clickStart||input?.pendingCards.includes(index))return;
  // Match the existing ordered buffer's expected upcard without reducing gameplay.
  // A pending draw has no public successor yet: leave that wait to the buffer.
  const waste=input?.busy?v.cards[input.pendingCards.at(-1)??-1]:v.waste;
  const card=v.cards[index];
  if(card===null||waste!=null&&!adjacent(card,waste)){invalid();return;}
  onIntent({type:'remove',index});
 };
 const own=scores.find(item=>item.id===userId);
 return <div ref={root} onPointerCancelCapture={capturing?cancelTriCaptureInput:undefined} onPointerDownCapture={capturing?e=>triCaptureInputEvent(e,'pointer'):undefined} onClickCapture={capturing?e=>triCaptureInputEvent(e,'click'):undefined} className="tri-shared-board" data-round-key={roundKey} data-stage-result={result?.id} data-dealing={dealing} data-result-elapsed={result?.elapsed}>
  {compact&&<>
   <GameplayHeaderSlot slot="own">{own&&<TriScorePill item={own} root={root} fraction={own.active?pillFraction:0} value={displayScore(own)}/>}</GameplayHeaderSlot>
   <GameplayHeaderSlot slot="detail">
    <span className="tri-start-hint" data-prompt={startPrompt}>
     <span>{v.phase==='ready'?(paused?'Paused':startPrompt):null}</span>
    </span>
   </GameplayHeaderSlot>
   <GameplayHeaderSlot slot="clock"><GameplayTimeBar remaining={displayRemaining}
    full={v.phase==='ready'?v.rules.readyMs:v.phase==='intro'?v.rules.roundIntroMs??2500:full}
    label={v.phase==='ready'?'Time to start':v.phase==='intro'?'Time to round start':'Round time remaining'}/></GameplayHeaderSlot>
  </>}
  <div className="tri-gameplay-top">
   <div className="tri-take-slot tri-actions">{takeScore}</div>
   {compact?<div/>:<div className="tri-score-group" aria-label="Game scores" data-players={scores.length}>{scores.map(item=><TriScorePill key={item.id} item={item} root={root} fraction={item.active?pillFraction:0} value={displayScore(item)}/>)}</div>}
   <div className="tri-high-run" aria-label={`Round highest streak ${highRun??'unavailable'}`}><svg viewBox="0 0 100 70" aria-hidden="true"><path d="M8 15 28 30 50 4 72 30 92 15 81 64H19Z" fill="#f5c32e" stroke="#a96d10" strokeWidth="4"/><path d="M19 56H81" stroke="#fff1a1" strokeWidth="3"/><text x="50" y="52" textAnchor="middle" fontSize="31" fontWeight="900" fill="#4c300a">{highRun??'—'}</text></svg><strong>HI-RUN</strong></div>
  </div>
  <div className="tri-tableau-space"><div className="tri-tableau" aria-label="Three towers">
   <div className="tri-castle" aria-hidden="true">{[0,1,2].map(i=><img key={i} src={tower} alt="" draggable={false} style={{left:`${(position(i).x+.485)*10}%`}}/>)}</div>
   {awards.map((a,i)=><span key={`${roundKey}:${a.tower}`} className="tri-tower-award" data-animate={animated.includes(a.tower)} data-tower-award={a.tower} data-counted={ordered&&!!result&&(!sequencing||i<sequence!.paid)} style={{left:`${(position(a.tower).x+.485)*10}%`}} aria-label={`Tower ${a.tower+1} bonus ${a.amount}`}>+{a.amount/1000}K</span>)}
   {v.cards.map((card,i)=>{if(v.removed.includes(i))return null;const pos=position(i),legal=card!==null&&adjacent(card,v.waste);
    return <button key={`${roundKey}:${i}`} className="tri-card" style={{'--x':pos.x,'--y':pos.y,opacity:deal(i),...(dealing?{transform:`translateY(${(1-deal(i))*-45}%) scale(${.85+.15*deal(i)})`}:{} )} as CSSProperties} data-tri-card={i} data-pending={input?.pendingCards.includes(i)} data-exposed={card!==null} data-legal={legal} aria-label={card===null?`Covered card ${i+1}`:`Remove ${cardName(card)}`} disabled={!canAttempt||clickStart} onPointerDown={e=>triInputTiming('pointerdown',e.timeStamp)} onPointerUp={e=>triInputTiming('pointerup',e.timeStamp)} onClick={e=>{triInputTiming('click-handler',e.timeStamp);triTiming('intent',roundKey);attemptCard(i);}}><TowerCard card={card} tableau/></button>;
   })}
  </div></div>
  {!compact&&(modern&&(v.phase==='ready'||v.phase==='intro')?<div className="tri-dot-clock tri-ready-text">{v.phase==='ready'&&<small>{paused?'Paused · ':''}{clickStart?'Click deck to start.':'Play a card or draw'} · {Math.ceil(remaining/1000)}s</small>}</div>:<div className="tri-dot-clock" role="progressbar" aria-label={v.phase==='stage_complete'?'Round timer completion':v.phase==='ready'?'Ready time remaining':'Round time remaining'} aria-valuemin={0} aria-valuemax={full/1000} aria-valuenow={Math.min(full,displayRemaining)/1000} aria-valuetext={`${paused?'Paused · ':''}${Math.ceil(displayRemaining/1000)} seconds remaining`} data-tone={dots.tone} data-intro={v.phase==='intro'}>
   <CountdownDots remaining={displayRemaining} duration={full}/>
   {(paused||v.phase==='ready')&&<small>{paused?'Paused':`Ready · ${Math.ceil(remaining/1000)}s`}</small>}
  </div>)}
  <div className="tri-deck-row">
   <div className="tri-run"><strong>CURRENT RUN</strong><output aria-label="Current removal streak">{v.run}</output></div>
   <div className="tri-waste" aria-label={clickStart&&!openingVisible?'Empty discard pile':`Waste ${cardName(v.waste)}`}>{clickStart&&!openingVisible?<div className="tri-discard-outline">{v.phase==='ready'&&<span>Click deck to start.</span>}</div>:<div className="tri-upcard-flip" style={{visibility:flip===0?'hidden':'visible',transform:`scaleX(${Math.abs(1-flip*2)})`}}><TowerCard card={flip<.5?null:v.waste}/></div>}</div>
   <button className="tri-stock" style={{opacity:deal('stock')}} data-empty={displayStock===0} data-pending={pendingStock||undefined} aria-busy={pendingStock||undefined} disabled={!canAttempt||openingVisible} onClick={()=>{if(!canAttempt||openingVisible)return;if(clickStart){setOpening(roundKey);presentSound('flip',roundKey+':opening-upcard',root.current);onIntent({type:'draw'});}else if(v.stockRemaining===0)invalid();else onIntent({type:'draw'});}} aria-label={`Draw stock, ${displayStock} stock cards remaining`}><TowerCard card={null} stockCount={displayStock}/></button>
  </div>
  {(modern||replay)&&result&&(!motion.admitted||result.reason!=='cleared'||motion.elapsed>=(v.rules.clearCelebrationMs??0))&&<div className="tri-round-summary" role="status"><strong>{roundSummary(result.reason,replay)}</strong><span>{result.timeBonus>0&&`Time +${result.timeBonus.toLocaleString()}`}{result.timeBonus>0&&!!result.stockBonus?' · ':''}{!!result.stockBonus&&`Stock +${result.stockBonus.toLocaleString()}`}</span></div>}
  {modern&&motion.admitted&&result?.reason==='cleared'&&motion.elapsed<(v.rules.clearCelebrationMs??4000)&&<TriAllClear root={root} elapsed={motion.elapsed} opacity={motion.timeline.crest} reduced={motion.reduced}/>}
  {sequencing&&sequence?.flight&&<TriBonusFlight root={root} {...sequence.flight}/>}
  {showRoundIntro&&v.phase==='intro'&&<div className="tri-deal-title"><TriRoundIntro key={roundKey} remaining={remaining} roundLabel={roundLabel} turnLabel={turnLabel} paused={paused}/></div>}
  {input?.message&&<div className="tri-input-status" role="status">{input.message}{input.uncertain&&<button onClick={()=>void input.recover()}>Resolve play</button>}</div>}
 </div>;
}
