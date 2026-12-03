import type {CSSProperties} from 'react';
import {type Direction,type View} from '@/lib/charliesChallenge/core';
import {HEROES,STAGES} from '@/lib/charliesChallenge/rules';
import {HeroSprite,EnemySprite,PropSprite,SpriteAlpha,sceneArt} from './GameplayArt';
import {centerThreat,displayLane,impactAt,IMPACT_MS,travelProgress} from '@/lib/charliesChallenge/presentation';
import {chaseObstacles,chasePosture,chasePizza} from '@/lib/charliesChallenge/chasePresentation';
import {VERSION} from '@/lib/charliesChallenge/rules';

export function ForwardWorld({view,now}:{view:View;now:number}){
 const progress=travelProgress(view,now)*(view.ruleset===VERSION?2:1);
 return <div className="cc-world" aria-hidden="true">
  <div className="cc-world-ground" style={{backgroundImage:`url(${sceneArt(view.stage)})`}}/>
  <div className="cc-world-haze"/>
  {view.phase==='chase'&&[0,.5].map((offset,i)=>{const distance=(progress*1.6+offset)%1;return <div key={i} className="cc-roadside" style={{left:i?'96%':'4%',top:'25%',opacity:Math.min(1,distance*6),transform:`translate(-50%,-50%) translateY(${distance*85}cqh) scale(${.25+distance})`}}><PropSprite frame={4}/></div>;})}
 </div>;
}

export function VerticalGameplay({view:s,now,pose,direction,dodgedAt}:{view:View;now:number;pose:string;direction?:Direction;dodgedAt?:number}){
 const chase=s.phase==='chase',enemy=s.opponent==='bazooka'?'Big Bazooka Man':STAGES[s.stage].boss;
 const lane=displayLane(s,now,direction,dodgedAt);
 const action=pose.startsWith('dodge')?(lane?'dodge-'+lane:'ready'):pose||'ready';
 const motion=chasePosture(s,now),heroPose=motion?.pose??(chase&&!pose?'walk':action);
 const obstacles=chaseObstacles(s,now),pizza=chasePizza(s,now);
 const approaching=obstacles.find(o=>!o.passed&&o.progress<1);
 const routeHint=approaching?(approaching.kind==='jump'?'↑ SWIPE UP · JUMP THE BARRIER':'↓ SWIPE DOWN · DUCK UNDER THE BEAM'):pizza&&!pizza.collected?'PIZZA AHEAD · KEEP MOVING':'Swipe ↑ to jump · Swipe ↓ to duck';
 const feedback=chase&&['clear','hit'].includes(s.event)&&now-s.updatedAt<850?s.event:null;
 const tellElapsed=now-(s.cueAt??(s.deadline??now)-(s.cue==='windup'?s.config.rules.warningMs:s.config.rules.openMs)),impact=s.cue==='open'&&tellElapsed<400;
 const foeFrame=s.cue==='windup'?Math.min(3,Math.floor(tellElapsed/s.config.rules.warningMs*4)):impact?3:Math.floor(now/500)%2;
 const blocked=centerThreat(s,now)&&s.blockedSide;
 const hazardProgress=s.cue==='windup'?1-Math.max(0,(s.deadline!-now)/s.config.rules.warningMs):1+Math.max(0,now-impactAt(s))/IMPACT_MS;
 const cue=s.cue==='recovery'?'BREATHE · GET READY':s.cue==='open'?(s.attackedCycle===s.cycle?'GOOD HIT!':'SWIPE UP ↑ TO ATTACK'):blocked?`SWIPE ${blocked==='left'?'RIGHT →':'← LEFT'}`:'← SWIPE TO DODGE →';
 return <>
  <SpriteAlpha/>
  {chase&&<><div className="cc-forward-motion"/><div className="cc-route-track"><span style={{transformOrigin:'left',transform:`scaleX(${Math.min(1,(now-s.phaseAt)/s.config.rules.chaseMs)})`}}/></div><p className="cc-route-hint">{routeHint}</p></>}
  {s.phase==='battle'&&<div className="cc-lane-guides" aria-hidden="true"><i className={blocked==='left'?'is-blocked':''}/><i/><i className={blocked==='right'?'is-blocked':''}/></div>}
  {obstacles.map(o=><div key={`${s.id}:${s.phaseAt}:${o.index}`} className={'cc-crossing cc-crossing-'+o.kind} data-obstacle={o.kind} data-obstacle-index={o.index} data-passed={o.passed} style={{top:'30%',zIndex:o.kind==='duck'&&o.progress>.78||o.progress>1.04?5:3,transform:`translate(-50%,-75%) translateY(${o.progress*60}cqh) scale(${.35+o.progress*.65})`} as CSSProperties}>
   {o.progress<1&&<strong>{o.kind==='jump'?'↑ JUMP OVER':'↓ DUCK UNDER'}</strong>}
   <span className="cc-obstacle-shadow"/>
   {o.kind==='jump'?<PropSprite frame={1}/>:<div className="cc-overhead-beam"><i/><span/><b/></div>}
  </div>)}
  {blocked&&<div className={'cc-side-hazard cc-hazard-'+blocked} data-blocked-side={blocked} style={{top:'36%',transform:`translate(-50%,-50%) translateY(${hazardProgress*47}cqh) scale(${.4+hazardProgress*.6})`}}><strong>{blocked.toUpperCase()} BLOCKED</strong><PropSprite frame={3}/></div>}
  {pizza&&<div className={'cc-pizza-approach'+(pizza.collected?' cc-pizza-collected':'')} data-collected={pizza.collected} style={{top:'30%',transform:`translate(-50%,-75%) translateY(${pizza.progress*60}cqh) scale(${.35+pizza.progress*.65})`} as CSSProperties}><PropSprite frame={0}/><strong>{pizza.collected?'Pizza collected!':'Pizza ahead · +10 energy'}</strong></div>}
  {feedback&&<div key={s.eventId} className={'cc-crossing-result cc-result-'+feedback} role="status">{feedback==='clear'?'CLEAR!':'HIT · −10 ENERGY'}</div>}
  {!chase&&<div className={'cc-foe '+(s.phase==='defeat'?'cc-foe-defeated':'')+(impact?' cc-foe-striking':'')}><span className="cc-contact-shadow"/><EnemySprite stage={s.stage} bazooka={s.opponent==='bazooka'} frame={foeFrame}/></div>}
  <div className={'cc-avatar cc-action-'+heroPose} data-hero={s.config.hero} data-lane={lane??'center'} data-action={heroPose} style={{left:lane==='left'?'28%':lane==='right'?'72%':'50%'}}>
   <span className="cc-contact-shadow"/><div className="cc-body" style={motion?{animation:'none',transform:motion.pose==='jump'?`translateY(${-45*motion.lift}%)`:undefined}:undefined} key={heroPose==='attack'?`${s.id}:${s.eventId}`:heroPose}><HeroSprite hero={s.config.hero} pose={heroPose} frame={Math.floor((now-s.phaseAt)/170)%4}/></div>
  </div>
  {s.phase==='entrance'&&<div className="cc-encounter-intro"><span className="cc-kicker">{s.opponent==='bazooka'?'SURPRISE CHALLENGE':'THE WAY IS GUARDED'}</span><h2>{enemy}</h2><p>Swipe left or right to dodge. Swipe up on the green attack prompt.</p></div>}
  {s.phase==='battle'&&<div className={'cc-fight-signal cc-signal-'+s.cue} role="status" aria-live="polite"><span>{enemy} · {'●'.repeat(s.hp)}{'○'.repeat(s.maxHp-s.hp)}</span><strong>{cue}</strong>{blocked&&<small>{blocked==='left'?'Left lane blocked · right lane clear':'Right lane blocked · left lane clear'}</small>}<progress max={s.cue==='windup'?s.config.rules.warningMs:s.cue==='open'?s.config.rules.openMs:s.config.rules.recoveryMs} value={Math.max(0,(s.deadline??now)-now)} aria-label={s.cue==='windup'?'Time to dodge':s.cue==='open'?'Time to attack':'Recovery'}/></div>}
  {s.phase==='defeat'&&<div className="cc-encounter-intro cc-encounter-won"><span className="cc-kicker">WAY TO GO, {HEROES.find(h=>h.id===s.config.hero)!.name.toUpperCase()}!</span><h2>{enemy} defeated</h2><p>{s.opponent==='bazooka'?'Back to a fresh question.':s.bosses===3?'The city is yours!':'Your next challenge awaits.'}</p></div>}
 </>;
}
