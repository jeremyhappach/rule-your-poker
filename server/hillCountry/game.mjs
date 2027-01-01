import {isDisc} from '../../src/lib/frolf/identity.mjs'
import {version as discVersion} from '../../src/lib/frolf/course.mjs'
import {committedThrows} from '../../src/lib/frolf/discs.mjs'
import {timingFor,strength} from '../../src/lib/frolf/throws.mjs'
import {beginDisc,throwDisc} from '../frolf/competition.mjs'
import {randomInt,randomBytes,createHash,createHmac} from 'node:crypto'
import {check,checkSpin,legal,rest,strike,dist,version,powerOnly,swingDuration} from '../../src/lib/hillCountry/rules.mjs'
import {freeze} from './import.mjs'
const hour=3600000
export const uid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(s)
export const digest=s=>createHash('sha256').update(s).digest('hex')
export const token=()=>randomBytes(24).toString('hex')
export function card(h) {
  const disc=isDisc(h.hash)
  return {...(disc?{rules:discVersion}:{}),ball:disc?{p:h.tee.at}:rest(h,h.tee.at,randomInt,true),score:0,shots:[],miss:0,review:'sealed',offset:0,done:false,attempt:null}
}
export function create(id,user,mode,course,tee,pin,now,index=0,settings){
  check(uid(id)&&uid(user)&&['arcade','live','async'].includes(mode))
  const h=freeze(course,tee,pin,index,settings)
  const s={id,mode,h,phase:'invitation',users:[user],cards:[],created:now,expires:now+24*hour,invite:token(),receipts:{}}
  if(mode==='arcade')start(s,now)
  return s
}
function start(s,now) {
  delete s.invite
  s.phase='play'; s.cards=s.users.map(()=>card(s.h))
  s.expires=s.mode==='async'?now+48*hour:null
  if(s.mode==='live'){s.turn=0;s.turnDue=now+35000;s.events=[]}
}
function close(s,reason,winner){
  s.phase='complete';s.result={reason,winner}
  s.turnDue=null
}
function commit(s,i,e,now){
  const c=s.cards[i]
  if(c.attempt)c.lastAttempt=c.attempt.key
  else delete c.lastAttempt
  c.attempt=null
  c.miss=e.whiff?c.miss+1:0
  const disc=isDisc(s.h.hash)
  const strokes=c.score+1+e.penalty
  c.score=disc?strokes:Math.min(8,strokes)
  c.ball=disc&&!e.whiff?{p:e.after}:e.after
  c.done=!!e.holed||!disc&&c.score===8
  if(s.mode==='live'&&c.miss===2){c.score=Math.max(8,c.score);c.done=true;e.pickup=true}
  e.score=c.score;e.at=now;e.seq=c.shots.length+1
  c.shots.push(e)
  c.ready=now+e.ms
  if(s.mode==='live')s.events.push({i,seq:e.seq})
  if(s.cards.every(v=>v.done)){
    const diff=c.score-(s.cards[1-i]?.score??c.score)
    return close(s,s.mode==='arcade'?'solo':diff===0?'draw':'normal',diff===0?null:diff<0?i:1-i)
  }
  if(s.mode==='live'){
    const [a,b]=s.cards
    s.turn=a.done?1:b.done?0:b.shots.length===0?1:dist(a.ball.p,s.h.pin)>=dist(b.ball.p,s.h.pin)?0:1
    s.notBefore=c.ready;s.turnDue=s.notBefore+35000
  }
}
function whiff(s,i,now){
  const c=s.cards[i]
  commit(s,i,{whiff:true,penalty:0,before:c.ball,after:c.ball,ms:900,trace:[[0,...c.ball.p,0]]},now)
}
// The meter and delivery have separate limits. The database permits an
// outstanding attempt for 5400 ms, including the wait for the start receipt.
// The recorded tap still has to fit the club's original meter.
const saveWindow=5400, clockTolerance=600
// Stable private draw for concurrent workers evaluating the same uncommitted
// slot. Neither the client request key nor a retry can select another lie.
const localKey=randomBytes(32)
function lieDraw(s,user,seq,domain='links/lie/1'){
  const secret=process.env.RUN21_SUPABASE_SERVICE_ROLE_KEY||localKey
  let index=0
  return n=>{
    const limit=0x100000000-0x100000000%n
    for(;;){
      const x=createHmac('sha256',secret).update(JSON.stringify(
        [domain,s.id,user,s.h.hash,s.h.number,seq,index++])).digest().readUInt32BE()
      if(x<limit)return x%n
    }
  }
}

// A new request key or reconnect cannot reroll this stroke's ground.
function rollerDraw(s,i){
  const draw=lieDraw(s,s.users[i],s.cards[i].shots.length,'frolf/roller/1')
  return ()=>draw(0x100000000)/0x100000000
}

// A completed release contains both the plan and the taps. Revalidate it
// against this card, even when a Live reservation has already been released.
function discStroke(s,i,r,now){
  const c=s.cards[i],a=c?.attempt
  const start=Math.max(s.created??0,c?.ready??0,s.notBefore??0)
  check(c&&s.phase==='play'&&!c.done&&s.pausedAt==null&&now>=start&&(!s.expires||now<s.expires)&&
    r.hole===s.h.number&&r.seq===c.shots.length,'Shot changed')
  const locked=a?.powerTap!==undefined
  if(committedThrows(s.h.round)&&r.club?.shotMode!=='putt'){
    check(locked&&a.key===r.attempt&&a.powerTap===r.powerTap&&now<a.due,'Power changed')
  }else check(!locked,'Power changed')
  if(s.mode==='live'){
    check(s.turn===i&&uid(r.attempt)&&r.attempt!==r.key,'Wait for your turn')
    if(a)check(a.key===r.attempt&&now<a.due,'Attempt changed')
    else check(now<s.turnDue,'Turn expired')
  }else check(locked||!a&&r.attempt===undefined,'Attempt changed')
  const plan=beginDisc(s.h,c,r,start,a?.bag??priorBag(s,i))
  if(a)check(a.aim===plan.aim&&['disc','style','angle','loft','shotMode'].every(k=>a.club[k]===plan.club[k]),'Release changed')
  const event=throwDisc(s.h,c,plan,r,now,rollerDraw(s,i))
  if(locked&&r.accuracyTap===timingFor(s.h.round,a.club.disc).endMs)event.accuracyExpired=true
  commit(s,i,event,now)
  c.lastAttempt=r.key
}
function stroke(s,i,r,now){
  const c=s.cards[i],a=c?.attempt
  check(c&&s.phase==='play'&&!c.done&&s.pausedAt==null&&s.h.rules===version&&
    r.hole===s.h.number&&r.seq===c.shots.length&&(!s.expires||now<s.expires),'Shot changed')
  check(legal(c.ball,s.h).includes(r.club)&&Number.isFinite(r.aim)&&Math.abs(r.aim)<=360)
  if(s.mode==='live'){
    check(s.turn===i&&uid(r.attempt)&&r.attempt!==r.key,'Wait for your turn')
    // A Live start reserves the turn across the 35s boundary. A stroke may
    // also win the race with its start while the original turn is still open.
    if(a)check(a.key===r.attempt&&a.club===r.club&&a.aim===r.aim&&JSON.stringify(a.spin)===JSON.stringify(r.spin)&&now<a.due,'Attempt changed')
    else check(now<s.turnDue,'Turn expired')
  }else check(!a&&r.attempt===undefined,'Attempt changed')
  // Check the actual tap limits in strike. Anchor elapsed time to the
  // earliest legal meter opening, never a delayed network acknowledgment.
  const ready=Math.max(c.ready??0,s.notBefore??0,s.created??0)
  const last=powerOnly(s.h,r.club)?r.powerTap:r.accuracyTap
  check(now>=ready&&Number.isFinite(last)&&last<=now-ready+clockTolerance,'Timing outside attempt')
  commit(s,i,strike(s.h,c.ball,r,lieDraw(s,s.users[i],r.seq)),now)
  c.lastAttempt=r.key
}
export function due(s) {
  if(s.phase==='invitation')return s.expires
  if(s.phase!=='play'||s.pausedAt!=null)return null
  const attempts=s.cards.flatMap(c=>c.attempt?[c.attempt.due]:[])
  if(s.mode==='live')return attempts[0]??s.turnDue
  if(s.mode==='async'&&!s.closing)attempts.push(s.expires)
  return attempts.length?Math.min(...attempts):null
}
export function recover(s,now) {
  let changed=false
  while(due(s)!==null&&now>=due(s)){
    const at=due(s)
    changed=true
    if(s.phase==='invitation'){s.phase='expired';delete s.invite;break}
    for(const [i,c] of s.cards.entries())if(c.attempt?.due===at){
      // Delivery failure is not evidence of a missed tap. Leave the prior
      // card untouched, including consecutive misses and the last ready time.
      const a=c.attempt
      if(a.powerTap!==undefined&&committedThrows(s.h.round)){
        if(a.bag)c.bag=a.bag
        const accuracyTap=timingFor(s.h.round,a.club.disc).endMs
        const shot=throwDisc(s.h,c,a,{powerTap:a.powerTap,accuracyTap},at,rollerDraw(s,i))
        commit(s,i,{...shot,accuracyExpired:true},at)
      }else if(a.inputDue!==undefined)c.attempt=null
      else whiff(s,i,at)
    }
    if(s.phase!=='play')break
    if(s.mode==='live'&&!s.cards[s.turn].attempt&&s.turnDue<=at)whiff(s,s.turn,at)
    if(s.mode==='async'&&at>=s.expires){
      s.closing=true
      recoverClose(s)
    }
  }
  return changed
}
const priorBag=(s,i)=>s.history?.find(h=>h.cards[i]?.bag)?.cards[i].bag
export function apply(s,user,r,now){
  const disc=isDisc(s.h.hash)
  check(s.h.rules===(disc?discVersion:version)&&uid(user)&&uid(r.key)&&r.id===s.id)
  check(Object.keys(r).every(k=>['key','id','op','join','club','aim','seq','attempt','powerTap','accuracyTap','missed','offset'].includes(k)||
    k==='spin'&&!disc&&(r.op==='stroke'||r.op==='begin')||
    k==='hole'&&(r.op==='stroke'||s.mode==='live'&&s.h.frontNine||s.h.round&&s.mode!=='async')))
  if(!disc&&Object.hasOwn(r,'spin'))checkSpin(s.h,r.club,r.spin)
  const hash=digest(JSON.stringify([user,r]))
  if(s.receipts[r.key]){check(s.receipts[r.key]===hash,'Duplicate request changed');return false}
  // An arbitrary client-supplied miss cannot replace a stored decision.
  check(r.missed===undefined,'Incomplete shot')
  if((s.h.frontNine&&s.mode==='live'||s.h.round&&s.mode!=='async')&&['begin','finish'].includes(r.op))check(r.hole===s.h.number,'Hole changed')
  const i=s.users.indexOf(user),c=s.cards[i]
  if(r.op==='stroke'){
    check(r.join===undefined&&r.offset===undefined)
    if(disc)discStroke(s,i,r,now)
    else stroke(s,i,r,now)
  }else if(r.op==='accept'){
    check(i===-1&&s.phase==='invitation'&&now<s.expires&&s.invite===r.join&&!!r.join,'Invitation unavailable')
    s.users.push(user);start(s,now)
  }else if(r.op==='pause'||r.op==='resume'){
    check(c&&s.mode==='live'&&s.phase==='play'&&!s.cards.some(v=>v.attempt))
    if(r.op==='pause'){
      check(s.pausedAt==null&&now<s.turnDue&&now>=(s.notBefore??0))
      s.pausedAt=now
    }else{
      check(s.pausedAt!=null)
      s.turnDue+=now-s.pausedAt
      delete s.pausedAt
    }
  }else if(r.op==='cancel'){
    check(i===0&&s.phase==='invitation')
    s.phase='expired';delete s.invite
  }else if(r.op==='begin'){
    const modern=disc&&committedThrows(s.h.round)
    const lock=modern&&r.powerTap!==undefined
    const prior=c?.attempt
    check(c&&!c.done&&s.phase==='play'&&s.pausedAt==null&&c.shots.length===r.seq,'Shot already started or finished')
    check(lock||r.powerTap===undefined&&r.attempt===undefined&&(!modern||s.mode==='live'))
    if(prior){
      check(lock&&s.mode==='live'&&prior.key===r.attempt&&prior.powerTap===undefined&&now<prior.due,'Attempt changed')
    }else check(r.attempt===undefined)
    check(s.mode!=='live'||(i===s.turn&&(prior||now<s.turnDue)&&now>=(s.notBefore??0)),'Wait for your turn')
    check(now>=(c.ready??0)&&(!s.expires||now<s.expires),'Outside play window')
    if(s.mode==='arcade'&&s.h.round)check(now>=(s.notBefore??0),'Wait for the previous shot')
    if(disc){
      // A Live reservation may change only the attempt. Lock the first
      // bag on the scored card, never on an abandoned meter.
      const target=s.mode==='live'||lock?{...c}:c
      const start=lock?Math.max(now-r.powerTap,s.created??0,c.ready??0,s.notBefore??0):now
      c.attempt=beginDisc(s.h,target,r,start,prior?.bag??priorBag(s,i))
      if(lock){
        const a=c.attempt
        const {passMs}=timingFor(s.h.round,a.club.disc)
        check(a.club.shotMode==='approach'&&strength(r.powerTap,false,passMs)>0&&r.powerTap<=now-start+clockTolerance)
        if(prior)check(prior.aim===a.aim&&['disc','style','angle','loft','shotMode'].every(k=>prior.club[k]===a.club[k]))
        a.powerTap=r.powerTap
      }
      if(target!==c&&target.bag)c.attempt.bag=target.bag
    }
    else{
      check(legal(c.ball,s.h).includes(r.club)&&Number.isFinite(r.aim)&&Math.abs(r.aim)<=360)
      c.attempt={key:r.key,at:now,club:r.club,aim:r.aim,...(r.spin?{spin:r.spin}:{}),due:now+swingDuration(s.h,r.club)+clockTolerance}
    }
    const a=c.attempt
    // Keep the input clock separate from the bounded delivery window.
    a.inputDue=a.due
    a.due=prior?.due??Math.max(a.inputDue,now+saveWindow)
  }else if(r.op==='finish'){
    const a=c?.attempt
    check(s.phase==='play'&&a&&a.key===r.attempt&&now<a.due,'Attempt unavailable')
    if(disc){
      check(!committedThrows(s.h.round),'Use committed release')
      if(a.bag)c.bag=a.bag
      commit(s,i,throwDisc(s.h,c,a,r,now,rollerDraw(s,i)),now)
    }
    else{
      const lastTap=powerOnly(s.h,a.club)?r.powerTap:r.accuracyTap
      check(lastTap<=now-a.at+clockTolerance,'Timing outside attempt')
      const e=strike(s.h,c.ball,{...a,powerTap:r.powerTap,accuracyTap:r.accuracyTap},randomInt)
      commit(s,i,e,now)
    }
    if(s.phase==='play'&&s.closing)recoverClose(s)
  }else{
    check(c&&s.phase==='complete'&&s.mode==='async')
    if(r.op==='open'){if(c.review==='sealed')c.review='opened'}
    else if(r.op==='checkpoint'){
      check(c.review==='opened'&&Number.isFinite(r.offset))
      c.offset=Math.min(Math.max(c.offset,r.offset),duration(s.cards[1-i])-1)
    }else if(r.op==='viewed'){
      check(c.review!=='sealed');c.review='viewed';c.offset=0
    }else throw Error('Unsupported operation')
  }
  s.receipts[r.key]=hash
  return true
}
function recoverClose(s) {
  if(!s.cards.some(c=>c.attempt)){
    const i=s.cards.findIndex(c=>c.done)
    close(s,i<0?'draw':'timeout_forfeit',i<0?null:i);s.expired=true
  }
}
const duration=c=>c.shots.reduce((sum,e)=>sum+e.ms,1)
function playback(c){
  if(c.rules===discVersion)return c.shots.map(({at,...event})=>event)
  return c.shots.map(({before,after,club,whiff,duff,penalty,hazard,trace,ms,holed,seq,score,pickup,hitTree,contactMs,stroke})=>
    ({before,after,club,whiff,duff,penalty,hazard,trace,ms,holed,seq,score,pickup,hitTree,contactMs,stroke}))
}
// All client responses are constructed here. Never serialize an entire match or an opponent's pending inputs.
export function view(s,user){
  const i=s.users.indexOf(user)
  check(i!==-1,'Unavailable')
  const v={id:s.id,mode:s.mode,h:s.h,phase:s.phase,expires:s.expires}
  if(s.phase==='invitation')return {...v,invite:s.invite}
  if(!s.cards.length)return v
  const me=s.cards[i],other=s.cards[1-i]
  const bag=me.bag??priorBag(s,i)
  v.me={...(bag?{bag}:{}),ball:me.ball,score:me.score,done:me.done,shots:playback(me),attempt:me.attempt,lastAttempt:me.lastAttempt,ready:me.ready}
  if(s.mode==='live'){
    v.mine=s.turn===i;v.turnDue=s.turnDue;v.notBefore=s.notBefore;v.paused=s.pausedAt!=null
    v.events=s.events.map(e=>({mine:e.i===i,seq:e.seq,at:s.cards[e.i].shots[e.seq-1].at}))
  }
  if(s.mode==='async'&&s.phase==='complete'){v.review=me.review;v.offset=me.offset}
  if(other&&s.mode==='async'&&me.review==='opened')v.other={shots:playback(other).map(({score,...event})=>event)}
  if(other&&(s.mode==='live'||me.review==='viewed'))v.other={score:other.score,shots:playback(other),done:other.done}
  if(s.result&&(s.mode!=='async'||me.review==='viewed')){
    v.result={reason:s.result.reason,won:s.result.winner===i,expired:!!s.expired}
  }
  return v
}
export function summary(s,user){
  const v=view(s,user)
  return {id:v.id,mode:v.mode,name:v.h.course,phase:v.phase,expires:v.expires,review:v.review,mine:v.mine,done:v.me?.done}
}
