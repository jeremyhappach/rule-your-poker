import {configuration,VERSION,CHASE_VERSION,isVerticalRuleset,type Config,type Hero,type Difficulty,type Ruleset} from './rules.js';
import {mathProblem} from './math.js';
export type Phase='question'|'chase'|'entrance'|'battle'|'defeat'|'retry'|'victory'|'game_over';
export type Direction='left'|'right';
export type Intent={type:'answer';value:number;questionId:number}|{type:'jump'|'duck'|'abandon'}|{type:'move';direction:Direction}|{type:'dodge';direction?:Direction;cycle?:number}|{type:'attack';cycle?:number};
export type Question={id:number;text:string;choices:number[];answer:number};
export type Run={id:string;owner:string;ruleset:string;config:Config;status:'active'|'completed'|'abandoned';phase:Phase;phaseAt:number;deadline:number|null;updatedAt:number;stage:number;bosses:number;energy:number;lives:number;score:number;firstAnswers:number;mistakes:number;question:Question;questionSerial:number;opponent:'boss'|'bazooka';hp:number;maxHp:number;cue:'windup'|'open'|'recovery';cycle:number;attackedCycle:number;posture:'jump'|'duck'|'dodge'|null;postureUntil:number;obstacle:number;event:string;eventId:number;retryPhase:'chase'|'entrance';lane?:Direction|null;blockedSide?:Direction|null;dodgedCycle?:number;cueAt?:number;lastAttackAt?:number;pizzaLane?:Direction|null;pizzaReward?:number;pizzaCollected?:boolean};
export type View=Omit<Run,'question'> & {question:Omit<Question,'answer'>;revision:number;serverAt:number};
export type Random=(max:number)=>number;
export function secureInt(max:number){const a=new Uint32Array(1);const bound=0x100000000-0x100000000%max;do{crypto.getRandomValues(a);}while(a[0]>=bound);return a[0]%max;}
const clone=<T,>(x:T):T=>structuredClone(x);
function event(s:Run,name:string){s.event=name;s.eventId++;}
function enter(s:Run,phase:Phase,at:number,duration:number|null){s.phase=phase;s.phaseAt=at;s.deadline=duration===null?null:at+duration;s.posture=null;s.postureUntil=0;if(isVerticalRuleset(s.ruleset)){s.lane=null;s.blockedSide=null;s.dodgedCycle=-1;s.cueAt=at;}event(s,phase);}
function ask(s:Run,at:number,rng:Random){
 const old=s.question?.text;let a=0,b=0,answer=0,text='';
 // Bounded selection, with a deterministic distinct fallback even for a broken RNG.
 for(let i=0;i<8;i++){if(s.ruleset===VERSION){({text,answer}=mathProblem(s.config,s.stage,s.questionSerial+i,rng));if(text!==old)break;continue;}a=rng(s.config.rules.range+1);b=rng(s.config.rules.range+1);
  if(s.config.rules.multiply&&rng(3)===0){a=1+rng(10);b=1+rng(10);answer=a*b;text=`${a} × ${b}`;}
  else if(rng(2)){[a,b]=[Math.max(a,b),Math.min(a,b)];answer=a-b;text=`${a} − ${b}`;}
  else{answer=a+b;text=`${a} + ${b}`;}if(text!==old)break;
 }
 if(text===old&&s.ruleset===VERSION){({text,answer}=mathProblem(s.config,s.stage,s.questionSerial+9,n=>(rng(n)+1)%n));}
 if(text===old){a=(a+1)%(s.config.rules.range+1);b=0;answer=a;text=`${a} + 0`;if(text===old){answer=(a+1)%(s.config.rules.range+1);text=`${answer} + 0`;}}
 const choices=new Set([answer]);for(const offset of [1,-1,2,-2,3])if(answer+offset>=0&&choices.size<4)choices.add(answer+offset);
 const options=[...choices];for(let i=options.length-1;i>0;i--){const j=rng(i+1);[options[i],options[j]]=[options[j],options[i]];}
 s.question={id:++s.questionSerial,text,answer,choices:options};enter(s,'question',at,null);
}
export function createRun(id:string,owner:string,hero:Hero,difficulty:Difficulty,at:number,rng:Random=secureInt,version:Ruleset=VERSION,mathDifficulty:Difficulty=difficulty):Run {
 const config=configuration(hero,difficulty,version,mathDifficulty);
 const s={id,owner,ruleset:version,config,status:'active',phase:'question',phaseAt:at,deadline:null,updatedAt:at,stage:0,bosses:0,energy:config.values.energy,lives:config.values.lives,score:0,firstAnswers:0,mistakes:0,question:null,questionSerial:0,opponent:'boss',hp:0,maxHp:0,cue:'windup',cycle:0,attackedCycle:-1,posture:null,postureUntil:0,obstacle:0,event:'question',eventId:0,retryPhase:'entrance'} as Run;
 ask(s,at,rng);return s;
}
export function obstacleAt(s:Pick<Run,'phaseAt'|'ruleset'|'config'|'obstacle'>,index=s.obstacle){return [VERSION,CHASE_VERSION].includes(s.ruleset)?s.phaseAt+3000+index*(s.config.rules.chaseMs-6500)/Math.max(1,s.config.rules.obstacles-1):s.phaseAt+1800+index*(s.config.rules.chaseMs-3100)/Math.max(1,s.config.rules.obstacles-1);}
export function pizzaAt(s:Pick<Run,'phaseAt'|'ruleset'|'config'>){return s.phaseAt+s.config.rules.chaseMs-([VERSION,CHASE_VERSION].includes(s.ruleset)?800:600);}
export function obstacleKind(index:number){return index%2===0?'jump':'duck';}
export function routeObstacle(s:Pick<Run,'ruleset'|'stage'|'config'>,index:number):'jump'|'duck'|Direction {
 if(s.ruleset!==VERSION)return obstacleKind(index);
 const pattern:(Direction|'jump'|'duck')[]=s.config.difficulty==='challenge'?['left','jump','right','duck']:['jump','duck','left','right'];
 const kind=pattern[index%4];return s.stage%2&&kind==='left'?'right':s.stage%2&&kind==='right'?'left':kind;
}
function chase(s:Run,at:number,rng:Random){s.obstacle=0;enter(s,'chase',at,null);if(s.ruleset===VERSION){s.pizzaLane=([null,'left','right'] as const)[(s.stage+rng(3))%3];s.pizzaReward=s.config.rules.pizzaRewards![rng(3)];s.pizzaCollected=false;}s.deadline=obstacleAt(s);}
function entrance(s:Run,at:number){s.maxHp=s.config.rules.hits+(s.opponent==='boss'?s.stage*(s.ruleset===VERSION?2:1):0);s.hp=s.maxHp;s.cycle=0;s.attackedCycle=-1;s.lastAttackAt=undefined;enter(s,'entrance',at,s.config.values.entranceMs);}
// One blocked side at most, fixed before the tell starts. Recovery always recenters.
export function blockedSide(s:Pick<Run,'ruleset'|'opponent'|'stage'|'cycle'>):Direction|null {
 return isVerticalRuleset(s.ruleset)&&s.opponent==='boss'&&s.stage===2 ? [null,'left','right'][s.cycle%3] as Direction|null : null;
}
function warning(s:Run,at:number){s.cue='windup';s.cueAt=at;s.deadline=at+s.config.rules.warningMs;s.lane=null;s.posture=null;s.postureUntil=0;s.dodgedCycle=-1;s.blockedSide=blockedSide(s);event(s,'warning');}
function damage(s:Run,amount:number,at:number){
 s.energy=Math.max(0,s.energy-amount);event(s,'hit');
 if(s.energy>0)return;
 s.lives--;if(s.lives===0){s.status='completed';enter(s,'game_over',at,null);return;}
 s.energy=s.config.values.energy;s.retryPhase=s.phase==='chase'?'chase':'entrance';enter(s,'retry',at,s.config.values.retryMs);
}
export function advance(input:Run,at:number,rng:Random=secureInt):Run {
 const s=clone(input);if(!Number.isFinite(at)||at<s.updatedAt)throw Error('arcade:invalid_clock');
 // Every boundary comes from persisted game timing. Waiting at a question is untimed.
 for(let guard=0;s.status==='active'&&s.deadline!==null&&s.deadline<=at&&guard<400;guard++){
  const due=s.deadline;
  if(s.phase==='chase'){
   if(s.obstacle<s.config.rules.obstacles){
    if((['left','right'].includes(routeObstacle(s,s.obstacle))?s.lane!==routeObstacle(s,s.obstacle):s.posture!==routeObstacle(s,s.obstacle)||s.postureUntil<due))damage(s,s.config.values.obstacleDamage,due);else event(s,'clear');
    if(s.phase!=='chase')continue;
    s.obstacle++;s.deadline=s.obstacle<s.config.rules.obstacles?obstacleAt(s):pizzaAt(s);
   }else if(s.obstacle===s.config.rules.obstacles){const collected=s.ruleset!==VERSION||s.lane===s.pizzaLane;if(collected)s.energy=Math.min(s.config.values.energy,s.energy+(s.pizzaReward??s.config.values.pizza));if(s.ruleset===VERSION)s.pizzaCollected=collected;event(s,collected?'pizza':'pizza_missed');s.obstacle++;s.deadline=s.phaseAt+s.config.rules.chaseMs;}
   else{s.opponent='boss';entrance(s,due);}
  }else if(s.phase==='entrance'){s.cue='windup';enter(s,'battle',due,s.config.rules.warningMs);if(isVerticalRuleset(s.ruleset))warning(s,due);}
  else if(s.phase==='battle'){
   if(s.cue==='windup'){
    const safe=isVerticalRuleset(s.ruleset)?s.dodgedCycle===s.cycle&&s.lane!==null&&s.lane!==s.blockedSide&&(s.ruleset!==VERSION||s.postureUntil>=due):s.posture==='dodge'&&s.postureUntil>=due;
    if(!safe){damage(s,s.config.values.enemyDamage,due);if(s.ruleset===VERSION){s.lane=null;s.dodgedCycle=-1;}}else event(s,'dodged');
    if(s.phase!=='battle')continue;s.cue='open';s.deadline=due+s.config.rules.openMs;if(isVerticalRuleset(s.ruleset)){s.cueAt=due;s.posture=null;s.postureUntil=0;}
   }else if(isVerticalRuleset(s.ruleset)){
    if(s.cue==='open'){s.cue='recovery';s.cueAt=due;s.deadline=due+s.config.rules.recoveryMs!;s.lane=null;s.blockedSide=null;event(s,'recovery');}
    else{s.cycle++;warning(s,due);}
   }else{s.cue='windup';s.cycle++;s.deadline=due+s.config.rules.warningMs;event(s,'warning');}
  }else if(s.phase==='defeat'){
   if(s.opponent==='bazooka'){ask(s,due,rng);}
   else if(s.bosses===3){s.score+=s.lives*s.config.values.lifePoints+s.energy;s.status='completed';enter(s,'victory',due,null);}
   else{s.stage++;s.mistakes=0;ask(s,due,rng);}
  }else if(s.phase==='retry'){if(s.retryPhase==='chase')chase(s,due,rng);else entrance(s,due);}
  else throw Error('arcade:invalid_phase');
 }
 s.updatedAt=at;return s;
}
export function applyIntent(input:Run,intent:Intent,at:number,rng:Random=secureInt):Run {
 if(input.status!=='active')throw Error('arcade:terminal_run');
 const s=advance(input,at,rng);if(s.status!=='active')return s;
 if(intent.type==='abandon'){s.status='abandoned';s.deadline=null;return s;}
 if(intent.type==='answer'){
  if(s.phase!=='question'||intent.questionId!==s.question.id||!Number.isSafeInteger(intent.value)||!s.question.choices.includes(intent.value))throw Error('arcade:invalid_answer');
  if(intent.value===s.question.answer){if(s.mistakes===0){s.firstAnswers++;s.score+=s.config.values.firstAnswerPoints;}chase(s,at,rng);}
  else{s.mistakes++;s.opponent='bazooka';entrance(s,at);}return s;
 }
 if(s.phase==='chase'&&s.ruleset===VERSION&&intent.type==='move'){if(!['left','right'].includes(intent.direction))throw Error('arcade:invalid_move');const position=s.lane==='left'?-1:s.lane==='right'?1:0;const next=Math.max(-1,Math.min(1,position+(intent.direction==='left'?-1:1)));s.lane=next===-1?'left':next===1?'right':null;event(s,'move');return s;}
 if(s.phase==='chase'&&(intent.type==='jump'||intent.type==='duck')){s.posture=intent.type;s.postureUntil=at+(s.config.rules.postureMs??1100);event(s,intent.type);return s;}
 if(s.phase==='battle'&&intent.type==='dodge'){
  if(isVerticalRuleset(s.ruleset)){
   if(s.cue!=='windup'||intent.cycle!==s.cycle||!['left','right'].includes(intent.direction??''))throw Error('arcade:invalid_dodge');
   s.lane=intent.direction!;s.dodgedCycle=s.cycle;s.posture='dodge';s.postureUntil=s.ruleset===VERSION?at+s.config.rules.defenseMs:s.deadline!;event(s,s.lane===s.blockedSide?'blocked':'dodge');
  }else{s.posture='dodge';s.postureUntil=at+s.config.rules.defenseMs;event(s,'dodge');}return s;
 }
 if(s.phase==='battle'&&intent.type==='attack'){
  if(s.cue!=='open'||(s.ruleset===VERSION?s.lastAttackAt!==undefined&&at-s.lastAttackAt<s.config.rules.attackGapMs!:s.attackedCycle===s.cycle)||isVerticalRuleset(s.ruleset)&&intent.cycle!==s.cycle)throw Error('arcade:wait_for_opening');
  s.attackedCycle=s.cycle;s.lastAttackAt=at;s.hp--;event(s,'attack');
  if(s.hp===0){if(s.opponent==='boss'){s.bosses++;s.score+=s.config.values.bossPoints;}enter(s,'defeat',at,s.config.values.defeatMs);}return s;
 }
 throw Error('arcade:illegal_action');
}
export function project(s:Run,revision:number,serverAt:number):View {const {answer,...question}=s.question;return {...clone(s),question,revision,serverAt};}
