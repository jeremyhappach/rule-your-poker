import type {Home} from './client';
import {SEALED_POLICY} from './sealedRounds';
import {ADJUSTABLE_LOFT,isHistoricBradley,BRADLEY,isBradleyRound,discConfig,FIXED_PUTT,PARK_WOODS} from '@/lib/frolf/identity.mjs';
import {isGolfRound,configuration,lengths,golfTees} from '@/lib/hillCountry/rounds.mjs';
import {modern as hasDiscProfile} from '@/lib/frolf/discs.mjs';
import {isTerrainFlight} from '@/lib/hillCountry/rules.mjs';
import {competitionConfig,type MegaCompetitionConfig} from '@/lib/megaCardGolf/competition';
import {MEGA_RULESET,MEGA_SEQUENTIAL_RULESET,MEGA_STAND_PAT_RULESET,type CourseConfig} from '@/lib/megaCardGolf/config';

export type InvitePerson={id:string;name:string;isHuman:boolean};
export type InviteEntry={key:string;game:string;stake:string;config?:unknown;triMode?:import('@/lib/triTowers/fastMode').TriMode};
export type Capabilities={enabled:boolean;fake_money_only:boolean;max_children:number;games:{id:string;stake?:number;fixedStake?:boolean;frolfAsync?:boolean;realOnly?:boolean;realQualified?:boolean;rules?:unknown;courses?:CourseConfig[]}[]};
export type RunbackDraft={source:string;lineup:InviteEntry[];opponent:InvitePerson;realMoney:boolean;policyVersion:string;submission?:Record<string,unknown>;sent?:boolean};
// Async uses a positive whole stake in both modes. The parent determines its units.
export const defaultInviteStake=(game:string,caps:Capabilities)=>String(caps.games.find(g=>g.id===game)?.stake??5);
export const validInviteStake=(stake:string)=>/^[1-9][0-9]{0,3}$/.test(stake);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function runbackUrl(matchId:string,returnTo:string,draftId=crypto.randomUUID()){
 return '/delayed/new?'+new URLSearchParams({runback:matchId,draft:draftId,return:runbackReturn(returnTo,matchId)});
}
export function runbackReturn(value:string|null,matchId:string){
 return value==='/?sessions=completed'||value==='/delayed'?value:
  value==='/delayed/'+matchId||value==='/delayed/'+matchId+'?finale=1'?value:'/?sessions=completed';
}
export const validDraftId=(id:string|null):id is string=>!!id&&uuid.test(id);
export const supportedRunbackPolicy=(policy?:string)=>policy==='delayed/1'||policy===SEALED_POLICY;
export function reconstructRunback(home:Home,userId:string,source=home.id):RunbackDraft{
 if(home.id!==source||home.removedAt||home.status!=='settled'||!home.receipt||![home.organizer,home.opponent].includes(userId)||!home.lineup.length)throw Error('This completed match is unavailable.');
 const id=home.organizer===userId?home.opponent:home.organizer;
 return {source:home.id,realMoney:home.realMoney,policyVersion:home.policyVersion??'unknown',
  opponent:{id,name:home.players.find(p=>p.id===id)?.name??'Original opponent',isHuman:home.opponentEligible===true},
  lineup:[...home.lineup].sort((a,b)=>a.ordinal-b.ordinal).map(c=>({key:crypto.randomUUID(),game:c.game,stake:String(c.stake),config:structuredClone(c.config??null)}))};
}
function canonical(value:unknown):string{
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 if(value&&typeof value==='object')return '{'+Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([key,v])=>JSON.stringify(key)+':'+canonical(v)).join(',')+'}';
 return JSON.stringify(value)??'undefined';
}
type Rules=Record<string,unknown>;
const record=(value:unknown):value is Rules=>!!value&&typeof value==='object'&&!Array.isArray(value);
const family=(value:unknown)=>typeof value==='string'?value.replace(/\/\d+$/,''):value;

// Compare gameplay fields, never the request itself. Pool/dictionary identities,
// ordered awards, course choices and other nested rules are significant.
function effectiveRules(game:string,rules:Rules,realMoney:boolean):Rules{
 const result={...rules};
 // Weather is drawn on each new offer, never copied into Run It Back.
 if(game==='hill-country'&&isGolfRound(rules.course)&&record(rules.flight)&&isTerrainFlight(rules.flight.version))delete result.flight;
 // Admission stamps these known profiles again for the new offer.
 if(game==='hill-country'&&rules.course===BRADLEY){
  if(rules.putt===FIXED_PUTT)delete result.putt;
  if(rules.woods===PARK_WOODS||isHistoricBradley(rules.woods))delete result.woods;
  if(rules.loft===ADJUSTABLE_LOFT)delete result.loft;
  if(hasDiscProfile(rules))delete result.discFlight;
  delete result.difficulty;
 }
 if('version' in result)result.version=family(result.version);
 if(game==='run21'&&'preset' in result)result.preset=family(result.preset);
 if(game==='chucky-showdown'||game==='crib-lab'){
  if('ruleset' in result)result.ruleset=family(result.ruleset);
  if(record(result.gameplay))result.gameplay={...result.gameplay,version:family(result.gameplay.version)};
 }
 if(game==='mega-card-golf'){
  // These versions change opening and Stand Pat actions even on identical courses.
  if([MEGA_RULESET,MEGA_SEQUENTIAL_RULESET,MEGA_STAND_PAT_RULESET].some(v=>rules.version===v))result.version=rules.version;
  if(record(result.course)){
   const {configId,revision,name,difficulty,...course}=result.course;
   result.course=course;
  }
 }
 if(game==='chess'){
  // Real-money v1 always timed an opened turn. An inactive timer's
  // stored duration does not change how a turn plays.
  result.timerEnabled=realMoney&&(rules.timerEnabled??true);
  if(!result.timerEnabled)delete result.turnMs;
 }
 return result;
}

function describeChange(key:string,before:unknown,after:unknown){
 const labels:Record<string,string>={turnMs:'turn time',timerEnabled:'turn timer',timeBankMs:'time bank duration',expiryDisposition:'missed turns'};
 const label=labels[key]??key.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/_/g,' ').toLowerCase();
 const display=(value:unknown)=>{
  if(typeof value==='boolean')return value?'on':'off';
  if(typeof value==='number'&&key.endsWith('Ms')){
   if(value%3600000===0)return value/3600000+' hr';
   return value%60000===0?value/60000+' min':value/1000+' sec';
  }
  return String(value);
 };
 return before==null||after==null||typeof before==='object'||typeof after==='object'?label:label+' ('+display(before)+' → '+display(after)+')';
}

// delayed_create requires exact JSONB equality with current admission. Return
// that full configuration alongside the review decision, including its version.
export function reviewConfiguration(entry:InviteEntry,caps:Capabilities,realMoney=true):{issue:string|null;rules?:unknown}{
 const supported=caps.games.find(g=>g.id===entry.game);
 if(!supported)return {issue:'This game is no longer available. Choose another game or remove it.'};
 if(!realMoney&&supported.realOnly)return {issue:'This game requires Real Money. Switch modes or remove it.'};
 const disc=entry.game==='hill-country'&&isBradleyRound(entry.config);
 const variableDisc=disc&&supported.frolfAsync===true;
 if(realMoney&&(disc?!variableDisc:supported.realQualified===false))return {issue:'This game is unavailable for real money. Change money mode or remove it.'};
 if(supported.fixedStake&&!variableDisc&&entry.stake!==String(supported.stake))return {issue:'This game requires '+(realMoney?'$'+supported.stake:supported.stake+' play chips')+'.'};
 if(entry.config===undefined)return {issue:null}; // Ordinary new invitations use server defaults.
 const saved=entry.config;
 if(!record(supported.rules))return {issue:'Current rules are unavailable. Try again or remove this game.'};
 let rules:Rules=supported.rules;
 if(entry.game==='crib-lab'&&record(saved)&&typeof saved.sharedDeck==='boolean')rules={...rules,sharedDeck:saved.sharedDeck};
 if(entry.game==='darts'){
  if(!record(saved)||!['501','301','Cricket'].includes(String(saved.variant)))return {issue:'Choose a Bullseye format.'};
  rules={...rules,variant:saved.variant};
 }
 if(entry.game==='hill-country'&&record(saved)&&saved.course===BRADLEY){
  if(!disc||!lengths.includes(saved.rounds)||!['front','back'].includes(String(saved.side)))return {issue:'Choose a Bradley Park round.'};
  rules=discConfig(Number(saved.rounds),String(saved.side));
 }else if(entry.game==='hill-country'){
  if(!record(saved)||!isGolfRound(saved.course)||!lengths.includes(saved.rounds)||!['front','back'].includes(String(saved.side))||
    !golfTees(saved.course)[Number(saved.tee)]||saved.pin!==0)return {issue:'Choose a Links round for the new match.'};
  rules=configuration(Number(saved.tee),Number(saved.rounds),String(saved.side),String(saved.course));
 }
 if(entry.game==='mega-card-golf'){
  const course=(saved as MegaCompetitionConfig|null)?.course;
  const available=supported.courses?.find(c=>c.enabled&&c.id===course?.id);
  if(available&&course){
   try{rules={...competitionConfig(available,course.holes,supported.rules.version as MegaCompetitionConfig['version'])};}
   catch{return {issue:'The saved hole count is unavailable. Choose another hole count or remove this game.'};}
  }else return {issue:'The saved course is unavailable. Choose another course or remove this game.'};
 }
 if(!record(saved))return {issue:'Saved settings are missing. Review the current rules before sending.',rules};
 const before=effectiveRules(entry.game,saved,realMoney),after=effectiveRules(entry.game,rules,realMoney);
 const changed=[...new Set([...Object.keys(before),...Object.keys(after)])].filter(key=>canonical(before[key])!==canonical(after[key]));
 if(!changed.length)return {issue:null,rules};
 const labels=changed.filter(key=>key!=='turnMs'||after.timerEnabled!==false)
  .map(key=>entry.game==='mega-card-golf'&&key==='version'?'opening or Stand Pat actions':describeChange(key,before[key],after[key])).join(', ');
 return {rules,issue:'New rules change the '+labels+'.'};
}
export const configurationIssue=(entry:InviteEntry,caps:Capabilities)=>reviewConfiguration(entry,caps).issue;
const storageKey=(user:string,draft:string)=>'async-runback:v1:'+user+':'+draft;
export function readRunback(user:string,id:string,source:string):RunbackDraft|null{
 const raw=sessionStorage.getItem(storageKey(user,id));if(!raw)return null;
 const draft=JSON.parse(raw) as RunbackDraft;
 if(draft.source!==source||typeof draft.realMoney!=='boolean'||typeof draft.policyVersion!=='string'||!Array.isArray(draft.lineup)||(!draft.lineup.length&&(draft.submission||draft.sent))||
  !draft.lineup.every(c=>c&&typeof c.key==='string'&&typeof c.game==='string'&&typeof c.stake==='string'&&Object.prototype.hasOwnProperty.call(c,'config'))||
  !draft.opponent||typeof draft.opponent.id!=='string'||typeof draft.opponent.name!=='string'||typeof draft.opponent.isHuman!=='boolean'||
  (draft.submission&&(draft.submission.p_request!==id||typeof draft.submission.p_opponent!=='string'||typeof draft.submission.p_real_money!=='boolean'||!Array.isArray(draft.submission.p_lineup))))
  throw Error('The saved draft could not be restored. Reopen Run It Back from the completed match.');
 return draft;
}
export function saveRunback(user:string,id:string,draft:RunbackDraft){
 try{sessionStorage.setItem(storageKey(user,id),JSON.stringify(draft));}
 catch{throw Error('Unable to save this draft safely. Enable browser storage before sending.');}
}
