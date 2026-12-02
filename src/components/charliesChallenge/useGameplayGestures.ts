import {useRef,type PointerEvent} from 'react';
import {gestureKey,swipeIntent} from '@/lib/charliesChallenge/gestures';
import type {Intent,View} from '@/lib/charliesChallenge/core';

/** Only the scene owns swipes. Buttons, questions and overlays never join a swipe. */
export function useGameplayGestures(view:View|null,send:(intent:Intent)=>void,enabled:boolean){
 const drag=useRef<{id:number;x:number;y:number;key:string;sent:boolean}|null>(null);
 const cancel=()=>{drag.current=null;};
 const onPointerDown=(e:PointerEvent<HTMLDivElement>)=>{
  if(!enabled||!view||!['chase','battle'].includes(view.phase)||!e.isPrimary||e.button!==0)return;
  if(e.target instanceof Element&&e.target.closest('button,a,input,select,[role="dialog"]'))return;
  drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,key:gestureKey(view),sent:false};
  e.currentTarget.setPointerCapture(e.pointerId);e.preventDefault();
 };
 const onPointerMove=(e:PointerEvent<HTMLDivElement>)=>{
  const start=drag.current;
  if(!enabled||!view||!start||start.id!==e.pointerId||start.key!==gestureKey(view)){cancel();return;}
  e.preventDefault();e.stopPropagation();
  if(start.sent)return;
  const intent=swipeIntent(view,e.clientX-start.x,e.clientY-start.y);
  if(intent){start.sent=true;send(intent);}
 };
 const onPointerUp=(e:PointerEvent<HTMLDivElement>)=>{
  if(drag.current?.id===e.pointerId){onPointerMove(e);cancel();}
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
 };
 return {onPointerDown,onPointerMove,onPointerUp,onPointerCancel:cancel,onLostPointerCapture:cancel};
}
