import type {CSSProperties} from 'react';
import {obstacleAt,obstacleKind,type Direction,type View} from '@/lib/charliesChallenge/core';
import {HEROES,STAGES} from '@/lib/charliesChallenge/rules';
import {HeroSprite,EnemySprite,PropSprite,SpriteAlpha,sceneArt} from './GameplayArt';
import {centerThreat,displayLane,impactAt,IMPACT_MS,travelProgress} from '@/lib/charliesChallenge/presentation';

export function ForwardWorld({view,now}:{view:View;now:number}){
 const progress=travelProgress(view,now);
 return <div className="cc-world" aria-hidden="true" style={{'--cc-travel':progress} as CSSProperties}>
  <div className="cc-world-ground" style={{backgroundImage:`url(${sceneArt(view.stage)})`}}/>
  <div className="cc-world-haze"/>
  {view.phase==='chase'&&[0,.5].map((offset,i)=>{const distance=(progress*1.6+offset)%1;return <div key={i} className="cc-roadside" style={{left:i?'96%':'4%',top:`${25+distance*85}%`,opacity:Math.min(1,distance*6),transform:`translate(-50%,-50%) scale(${.25+distance})`}}><PropSprite frame={4}/></div>;})}
 </div>;
}

export function VerticalGameplay({view:s,now,pose,direction,dodgedAt}:{view:View;now:number;pose:string;direction?:Direction;dodgedAt?:number}){
 const chase=s.phase==='chase',enemy=s.opponent==='bazooka'?'Big Bazooka Man':STAGES[s.stage].boss;
 const lane=displayLane(s,now,direction,dodgedAt);
 const action=pose.startsWith('dodge')?(lane?'dodge-'+lane:'ready'):pose||'ready';
 const heroPose=chase&&!pose?'walk':action;
 const hasObstacle=chase&&s.obstacle<s.config.rules.obstacles;
 const remaining=hasObstacle?obstacleAt(s as never)-now:0;
 const approach=1-Math.max(0,Math.min(1,remaining/1800));
 const tellElapsed=now-(s.cueAt??(s.deadline??now)-(s.cue==='windup'?s.config.rules.warningMs:s.config.rules.openMs)),impact=s.cue==='open'&&tellElapsed<400;
 const foeFrame=s.cue==='windup'?Math.min(3,Math.floor(tellElapsed/s.config.rules.warningMs*4)):impact?3:Math.floor(now/500)%2;
 const blocked=centerThreat(s,now)&&s.blockedSide;
 const hazardProgress=s.cue==='windup'?1-Math.max(0,(s.deadline!-now)/s.config.rules.warningMs):1+Math.max(0,now-impactAt(s))/IMPACT_MS;
 const cue=s.cue==='recovery'?'BREATHE · GET READY':s.cue==='open'?(s.attackedCycle===s.cycle?'GOOD HIT!':'SWIPE UP ↑ TO ATTACK'):blocked?`SWIPE ${blocked==='left'?'RIGHT →':'← LEFT'}`:'← SWIPE TO DODGE →';
 return <>
  <SpriteAlpha/>
  {chase&&<><div className="cc-forward-motion"/><div className="cc-route-track"><span style={{width:`${Math.min(100,(now-s.phaseAt)/s.config.rules.chaseMs*100)}%`}}/></div><p className="cc-route-hint">Swipe ↑ to jump · Swipe ↓ to duck</p></>}
  {s.phase==='battle'&&<div className="cc-lane-guides" aria-hidden="true"><i className={blocked==='left'?'is-blocked':''}/><i/><i className={blocked==='right'?'is-blocked':''}/></div>}
  {hasObstacle&&<div className={'cc-incoming cc-incoming-'+obstacleKind(s.obstacle)} data-obstacle={obstacleKind(s.obstacle)} style={{top:`${30+approach*52}%`,transform:`translate(-50%,-50%) scale(${.25+approach*.75})`} as CSSProperties}>
   <strong>{obstacleKind(s.obstacle)==='jump'?'↑ JUMP':'↓ DUCK'}</strong>
   {obstacleKind(s.obstacle)==='jump'?<PropSprite frame={1}/>:<div className="cc-overhead-pipe"><span/></div>}
  </div>}
  {blocked&&<div className={'cc-side-hazard cc-hazard-'+blocked} data-blocked-side={blocked} style={{top:`${36+hazardProgress*47}%`,transform:`translate(-50%,-50%) scale(${.4+hazardProgress*.6})`}}><strong>{blocked.toUpperCase()} BLOCKED</strong><PropSprite frame={3}/></div>}
  {chase&&s.obstacle===s.config.rules.obstacles&&<div className="cc-route-pizza"><PropSprite frame={0}/><strong>Pizza · +10 energy</strong></div>}
  {!chase&&<div className={'cc-foe '+(s.phase==='defeat'?'cc-foe-defeated':'')+(impact?' cc-foe-striking':'')}><span className="cc-contact-shadow"/><EnemySprite stage={s.stage} bazooka={s.opponent==='bazooka'} frame={foeFrame}/></div>}
  <div className={'cc-avatar cc-action-'+heroPose} data-hero={s.config.hero} data-lane={lane??'center'} data-action={heroPose} style={{left:lane==='left'?'28%':lane==='right'?'72%':'50%'}}>
   <span className="cc-contact-shadow"/><div className="cc-body" key={heroPose==='attack'?`${s.id}:${s.eventId}`:heroPose}><HeroSprite hero={s.config.hero} pose={heroPose} frame={Math.floor((now-s.phaseAt)/170)%4}/></div>
  </div>
  {s.phase==='entrance'&&<div className="cc-encounter-intro"><span className="cc-kicker">{s.opponent==='bazooka'?'SURPRISE CHALLENGE':'THE WAY IS GUARDED'}</span><h2>{enemy}</h2><p>Swipe left or right to dodge. Swipe up on the green attack prompt.</p></div>}
  {s.phase==='battle'&&<div className={'cc-fight-signal cc-signal-'+s.cue} role="status" aria-live="polite"><span>{enemy} · {'●'.repeat(s.hp)}{'○'.repeat(s.maxHp-s.hp)}</span><strong>{cue}</strong>{blocked&&<small>{blocked==='left'?'Left lane blocked · right lane clear':'Right lane blocked · left lane clear'}</small>}<progress max={s.cue==='windup'?s.config.rules.warningMs:s.cue==='open'?s.config.rules.openMs:s.config.rules.recoveryMs} value={Math.max(0,(s.deadline??now)-now)} aria-label={s.cue==='windup'?'Time to dodge':s.cue==='open'?'Time to attack':'Recovery'}/></div>}
  {s.phase==='defeat'&&<div className="cc-encounter-intro cc-encounter-won"><span className="cc-kicker">WAY TO GO, {HEROES.find(h=>h.id===s.config.hero)!.name.toUpperCase()}!</span><h2>{enemy} defeated</h2><p>{s.opponent==='bazooka'?'Back to a fresh question.':s.bosses===3?'The city is yours!':'Your next challenge awaits.'}</p></div>}
 </>;
}
