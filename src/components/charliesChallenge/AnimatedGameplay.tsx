import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {Direction,View} from '@/lib/charliesChallenge/core';
import {centerThreat,displayLane,impactAt,IMPACT_MS,travelProgress} from '@/lib/charliesChallenge/presentation';
import {chaseObstacles,chasePizza,chasePosture} from '@/lib/charliesChallenge/chasePresentation';
import {VERSION,CHASE_VERSION} from '@/lib/charliesChallenge/rules';
import {ForwardWorld,VerticalGameplay} from './VerticalGameplay';

type Props={view:View;anchor:{current:{server:number;local:number}};pose:string;direction?:Direction;dodgedAt?:number};
function poseAt(s:View,now:number,pose:string,direction?:Direction){
 const authoritative=s.posture==='dodge'?'dodge-'+(s.lane??direction??'left'):s.posture;
 return pose||(s.event==='attack'&&now<s.updatedAt+400?'attack':now<s.postureUntil?authoritative:'')||'';
}
// React owns discrete presentation changes. Continuous positions never enter
// page state and never drive the HUD, controls, transport or gameplay clock.
function presentationKey(s:View,now:number,pose:string,direction?:Direction,dodgedAt?:number){
 const lane=displayLane(s,now,direction,dodgedAt),motion=chasePosture(s,now),pizza=chasePizza(s,now);
 const elapsed=now-(s.cueAt??(s.deadline??now)-(s.cue==='windup'?s.config.rules.warningMs:s.config.rules.openMs));
 const foe=s.cue==='windup'?Math.min(3,Math.floor(elapsed/s.config.rules.warningMs*4)):s.cue==='open'&&elapsed<400?3:Math.floor(now/500)%2;
 return JSON.stringify([s.ruleset===VERSION&&s.cue==='windup'&&s.deadline!-now<=s.config.rules.defenseMs,pose,lane,motion?.pose,centerThreat(s,now),s.cue==='open'&&elapsed<400,
  s.phase==='chase'?Math.floor((now-s.phaseAt)/170)%4:foe,
  chaseObstacles(s,now).map(o=>[o.index,o.passed,o.progress<1,o.kind==='duck'&&o.progress>.78||o.progress>1.04]),
  pizza&&pizza.collected,!!pizza,now-s.updatedAt<850]);
}
export function AnimatedGameplay({view:s,anchor,pose,direction,dodgedAt}:Props){
 const root=useRef<HTMLDivElement>(null),paint=useRef<(now:number)=>void>(()=>{}),key=useRef('');
 const [,setFrame]=useState(0);
 const now=anchor.current.server+performance.now()-anchor.current.local;
 const livePose=poseAt(s,now,pose,direction),moving=['chase','entrance','battle','defeat'].includes(s.phase);
 useLayoutEffect(()=>{
  const el=root.current!,scene=el.closest<HTMLElement>('.cc-scene')!;
  const ground=el.querySelector<HTMLElement>('.cc-world-ground'),haze=el.querySelector<HTMLElement>('.cc-world-haze');
  const roadside=el.querySelectorAll<HTMLElement>('.cc-roadside'),crossings=el.querySelectorAll<HTMLElement>('.cc-crossing');
  const pizza=el.querySelector<HTMLElement>('.cc-pizza-approach'),hazard=el.querySelector<HTMLElement>('.cc-side-hazard');
  const track=el.querySelector<HTMLElement>('.cc-route-track span'),body=el.querySelector<HTMLElement>('.cc-body');
  const clock=el.querySelector<HTMLProgressElement>('.cc-fight-signal progress');
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  paint.current=at=>{
   const progress=travelProgress(s,at)*([VERSION,CHASE_VERSION].includes(s.ruleset)?2:1);
   if(ground)ground.style.transform=`translateY(${progress*(reduced?8:32)}cqh)`;
   if(haze)haze.style.transform=`translateY(${progress*9}cqh)`;
   roadside.forEach((node,i)=>{const distance=(progress*1.6+i*.5)%1;node.style.opacity=String(Math.min(1,distance*6));node.style.transform=`translate(-50%,-50%) translateY(${distance*85}cqh) scale(${.25+distance})`;});
   const obstacles=chaseObstacles(s,at);
   crossings.forEach(node=>{const o=obstacles.find(o=>o.index===Number(node.dataset.obstacleIndex));if(o)node.style.transform=`translate(-50%,-75%) translateY(${o.progress*60}cqh) scale(${.35+o.progress*.65})`;});
   const p=chasePizza(s,at);if(pizza&&p)pizza.style.transform=`translate(-50%,-75%) translateY(${p.progress*60}cqh) scale(${.35+p.progress*.65})`;
   if(hazard){const p=s.cue==='windup'?1-Math.max(0,(s.deadline!-at)/s.config.rules.warningMs):1+Math.max(0,at-impactAt(s))/IMPACT_MS;hazard.style.transform=`translate(-50%,-50%) translateY(${p*47}cqh) scale(${.4+p*.6})`;}
   if(track)track.style.transform=`scaleX(${Math.min(1,(at-s.phaseAt)/s.config.rules.chaseMs)})`;
   const motion=chasePosture(s,at);if(body&&motion)body.style.transform=motion.pose==='jump'?`translateY(${-45*motion.lift}%)`:'';
   if(clock)clock.value=Math.max(0,(s.deadline??at)-at);
  };
  scene.dataset.pose=livePose;
  key.current=presentationKey(s,now,livePose,direction,dodgedAt);
  paint.current(now);
 });
 useEffect(()=>{
  const scene=root.current!.closest<HTMLElement>('.cc-scene')!;
  let frame=0,inView=true;
  const readNow=()=>anchor.current.server+performance.now()-anchor.current.local;
  const tick=()=>{
   frame=0;const at=readNow(),live=poseAt(s,at,pose,direction),next=presentationKey(s,at,live,direction,dodgedAt);
   paint.current(at);
   if(next!==key.current){key.current=next;setFrame(n=>n+1);}
   frame=requestAnimationFrame(tick);
  };
  const resume=()=>{
   cancelAnimationFrame(frame);frame=0;
   const active=moving&&!document.hidden&&inView;
   scene.dataset.animationPaused=String(!active);
   if(active)frame=requestAnimationFrame(tick);
  };
  const observer=new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;resume();});observer.observe(scene);
  document.addEventListener('visibilitychange',resume);resume();
  return()=>{cancelAnimationFrame(frame);observer.disconnect();document.removeEventListener('visibilitychange',resume);};
 },[s,anchor,pose,direction,dodgedAt,moving]);
 return <div ref={root} style={{display:'contents'}}><ForwardWorld view={s} now={now}/>{moving&&<VerticalGameplay view={s} now={now} pose={livePose} direction={direction} dodgedAt={dodgedAt}/>}</div>;
}
