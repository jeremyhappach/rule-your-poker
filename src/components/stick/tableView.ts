import {useCallback,useRef,useState,type PointerEvent} from 'react';

type Position={x:number;y:number};
type View=Position & {zoom:number};
const full={x:0,y:0,zoom:1};
const center={x:.5,y:.5};
export const maxZoom=4;

// Offsets and anchors are fractions of the unscaled frame. Keep the same
// spot on the felt under the fingers, even as the pinch midpoint travels.
export function reframe(view:View,from:Position,to:Position,factor:number):View{
 const zoom=Math.max(1,Math.min(maxZoom,view.zoom*factor));
 if(zoom===1)return full;
 const offset=(axis:'x'|'y')=>Math.max(1-zoom,Math.min(0,to[axis]-(from[axis]-view[axis])*zoom/view.zoom));
 return {zoom,x:offset('x'),y:offset('y')};
}

function measure(points:Map<number,Position>,frame:DOMRect){
 const [a,b=a]=points.values();
 return {
  x:((a.x+b.x)/2-frame.left)/frame.width,
  y:((a.y+b.y)/2-frame.top)/frame.height,
  span:Math.hypot(a.x-b.x,a.y-b.y)
 };
}

export function useTableView(){
 const [view,setView]=useState(full);
 const [exploring,setExploring]=useState(false);
 const touches=useRef(new Map<number,Position>());
 // A pointer can lift before React has painted the latest pinch.
 const latest=useRef(view);
 function update(next:View){
  latest.current=next;setView(next);
 }
 const origin=useRef<{view:View;anchor:ReturnType<typeof measure>}>();
 const reset=useCallback(()=>{
  touches.current.clear();origin.current=undefined;
  latest.current=full;setExploring(false);setView(full);
 },[]);
 function freeze(){
  touches.current.clear();origin.current=undefined;
  setExploring(false);
 }
 function start(e:PointerEvent<HTMLCanvasElement>){
  const points=touches.current;
  if(e.button!==0||points.size>=2)return;
  e.currentTarget.setPointerCapture(e.pointerId);
  points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  origin.current={view:latest.current,anchor:measure(points,e.currentTarget.parentElement!.getBoundingClientRect())};
 }
 function move(e:PointerEvent<HTMLCanvasElement>){
  const points=touches.current,base=origin.current;
  if(!points.has(e.pointerId)||!base)return;
  points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  const now=measure(points,e.currentTarget.parentElement!.getBoundingClientRect());
  update(reframe(base.view,base.anchor,now,base.anchor.span?now.span/base.anchor.span:1));
 }
 function end(e:PointerEvent<HTMLCanvasElement>){
  const points=touches.current;
  if(!points.delete(e.pointerId))return;
  // Lifting one finger hands the remaining finger a fresh pan origin.
  origin.current=points.size?{view:latest.current,anchor:measure(points,e.currentTarget.parentElement!.getBoundingClientRect())}:undefined;
 }
 return {
  exploring,zoom:view.zoom,reset,freeze,explore:()=>setExploring(true),
  step:(factor:number)=>update(reframe(latest.current,center,center,factor)),
  transform:view.zoom===1?undefined:`translate(${view.x*100}%,${view.y*100}%) scale(${view.zoom})`,
  handlers:{onPointerDown:start,onPointerMove:move,onPointerUp:end,onPointerCancel:end,onLostPointerCapture:end}
 };
}
