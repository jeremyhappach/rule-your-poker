import {useLayoutEffect,useRef,useSyncExternalStore,type RefObject,type SyntheticEvent} from 'react';
import {stopTriCapture,subscribeTriCapture,triCaptureFeedback,triCaptureInput,triCaptureMark,triCaptureMotion,triCaptureState,triCaptureVersion} from '@/lib/triTowers/localCapture';
export {cancelTriCaptureInput} from '@/lib/triTowers/localCapture';
import type {TriIntentBuffer} from '@/lib/triTowers/intentBuffer';

const idleSubscribe=()=>()=>{};
export function useTriCaptureActive(enabled=true){useSyncExternalStore(enabled?subscribeTriCapture:idleSubscribe,triCaptureVersion,triCaptureVersion);return enabled&&triCaptureState().active;}
export function useTriCaptureLifetime(enabled:boolean,identity:string){
 useLayoutEffect(()=>{if(enabled)return()=>stopTriCapture('game-unmounted');},[enabled,identity]);
}
export function triCaptureInputEvent(event:SyntheticEvent,kind:'pointer'|'click',bonus=false){
 const target=event.target instanceof Element?event.target.closest('button'):null;if(!target||target.disabled)return;
 const category=bonus?'bonus-action':target.matches('.tri-card')?'card-play':target.matches('.tri-stock')?'stock-draw':target.matches('.tri-take-score')?'take-score':null;
 if(category)triCaptureInput(category,kind,event.timeStamp);
}
type Motions={score:boolean;reveal:boolean;transition:boolean;celebration:boolean};
/** Reads presentation admissions, never card/score values, text or payloads. */
export function useTriCaptureBoard(root:RefObject<HTMLDivElement>,enabled:boolean,id:string|undefined,input:TriIntentBuffer|undefined,pendingStock:boolean,visible:boolean,motions:Motions){
 const active=useTriCaptureActive(enabled),current=useRef(id);current.current=id;
 useLayoutEffect(()=>{
  if(!active||!visible)return;
  if(input?.sent&&(input.sent.intent.type==='remove'||pendingStock))triCaptureMark(input.sent.requestId,'feedbackDOM');
  for(const entry of input?.queue??[])if(entry.intent.type==='remove')triCaptureFeedback(entry.intent);
 });
 useLayoutEffect(()=>{
  if(!active)return;
  for(const kind of ['score','reveal','transition','celebration'] as const)triCaptureMotion(id,kind,visible&&motions[kind]);
 },[active,id,visible,motions.score,motions.reveal,motions.transition,motions.celebration]);
 useLayoutEffect(()=>()=>{
  for(const kind of ['score','reveal','transition','celebration'] as const)triCaptureMotion(id,kind,false,'presentation',true);
 },[active,id]);
 useLayoutEffect(()=>{
  const element=root.current;if(!active||!element)return;
  const starts=new WeakMap<EventTarget,Map<string,{id:string;kind:keyof Motions}>>(),counts=new Map<string,{id:string;kind:keyof Motions;n:number}>();
  const event=(e:Event)=>{
   const target=e.target;if(!(target instanceof Element))return;
   const kind=target.matches('.tri-score-pill')?'transition':target.matches('.tri-upcard-flip,.tri-card,.tri-stock')?'reveal':target.matches('.tri-tower-award')?'celebration':null;
   if(!kind)return;
   const key=e.type.startsWith('animation')?'a:'+(e as AnimationEvent).animationName:'t:'+(e as TransitionEvent).propertyName;
   const starting=e.type==='animationstart'||e.type==='transitionrun';
   if(starting){
    const id=current.current;if(!id)return;
    let map=starts.get(target);if(!map){map=new Map();starts.set(target,map);}if(map.has(key))return;
    map.set(key,{id,kind});const group=id+':'+kind,entry=counts.get(group)??{id,kind,n:0};counts.set(group,entry);
    if(entry.n++===0)triCaptureMotion(id,kind,true,'css');
   }else{
    const map=starts.get(target),start=map?.get(key);if(!start)return;map!.delete(key);
    const entry=counts.get(start.id+':'+start.kind);if(entry&&--entry.n===0)triCaptureMotion(start.id,start.kind,false,'css',e.type.endsWith('cancel'));
   }
  };
  const names=['animationstart','animationend','animationcancel','transitionrun','transitionend','transitioncancel'];
  for(const name of names)element.addEventListener(name,event);
  return()=>{for(const name of names)element.removeEventListener(name,event);for(const entry of counts.values())if(entry.n)triCaptureMotion(entry.id,entry.kind,false,'css',true);};
 },[active,root]);
 return active;
}
