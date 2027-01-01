import {olderCard,shotJournal} from '../hillCountry/shotRecovery.mjs'
import {historicHoles} from '../../lib/frolf/historic.mjs'
import {lowerHoles} from '../../lib/frolf/lower/model.mjs'
import {classic,lower,lower910,bradleyLayout,timber,selection,total} from '../../lib/frolf/rounds.mjs'
import {BRADLEY,TIMBER} from '../../lib/frolf/identity.mjs'
import {version,windOptions} from '../../lib/frolf/course.mjs'
import {linksAssetURL} from '../../lib/hillCountry/assets.mjs'

const downloads=new Map()
async function park(layout){
  const key=layout===lower910?'lower910':layout===lower?'lower':layout===classic?'classic':'bradley'
  if(downloads.has(key))return downloads.get(key)
  const download=fetch(linksAssetURL(key)).then(async response=>{
    if(!response.ok)throw Error('Course unavailable')
    const payload=await response.json()
    const holes=layout===lower||layout===lower910?lowerHoles(payload):layout===classic?historicHoles(payload):payload
    if(holes.length!==18)throw Error('Unknown course version')
    return holes
  }).catch(e=>{downloads.delete(key);throw e})
  downloads.set(key,download)
  return download
}

// Keep the command key and Async revision pinned through lost replies.
export function session({id,userId,send,asyncBoard,liveBoard,onAbandoned}){
  let latest
  // Journal only intent, never a predicted score or lie. A new tab must
  // find the same key before the first read can expose another meter.
  const slot=['frolf-finish',userId,asyncBoard?'async':liveBoard?'live':'arcade',id].join(':')
  let storage,legacy
  if(!asyncBoard?.replayId){
    try{storage=localStorage}catch{/* Checked before opening a meter. */}
    try{legacy=sessionStorage}catch{/* Older builds stored only tap offsets. */}
  }
  const read=()=>send({op:'read',id,...(asyncBoard&&ledger.pending?.body?.op==='stroke'
    ?{recoverAttempt:ledger.pending.body.key}:{})})
  const ledger=shotJournal({slot,storage,send:body=>body.op==='read'?read():send(body),asyncBoard,liveBoard})
  const prior=shotJournal({slot,storage:legacy,send,asyncBoard,liveBoard})
  let locking
  function lock(plan,powerTap,endMs,prior){
    if(ledger.pending)return false
    const key=crypto.randomUUID(),attempt=prior?.body?.key
    const start={id,op:'begin',key,seq:latest.me.shots.length,...plan,powerTap,
      ...(attempt?{attempt}:{}),...(asyncBoard?asyncBoard.stamp():{hole:latest.h.number})}
    const fields={...plan,powerTap,attempt:key,accuracyTap:endMs}
    const release=crypto.randomUUID()
    let entry
    try{entry=ledger.stageStroke(latest,release,fields,true,start)}
    catch{entry=ledger.stageStroke(latest,release,fields,false,start)}
    if(!entry)return false
    // Journal before sending. A real tap replaces the endpoint synchronously.
    locking=(async()=>{
      if(prior)await prior.begin
      return send(start)
    })().catch(()=>null)
    return true
  }
  function stage(cmd){
    if(ledger.pending?.lock){
      if(cmd.input.powerMs!==ledger.pending.lock.powerTap)return null
      return ledger.updateLocked(ledger.pending,{accuracyTap:cmd.input.releaseMs})
    }
    const {club,aim}=cmd.plan
    const {powerMs,releaseMs}=cmd.input
    const fields={club,aim,powerTap:powerMs,...(releaseMs===undefined?{}:{accuracyTap:releaseMs}),
      ...(liveBoard?{attempt:cmd.attempt}:{})}
    const key=crypto.randomUUID()
    try{return ledger.stageStroke(latest,key,fields)}
    catch{
      // Storage revoked after start. Still deliver these taps on this mount.
      return ledger.stageStroke(latest,key,fields,false)
    }
  }
  function accept(v){
    // A sealed hole can finish on the deadline while the browser is away.
    // Submitted has no active card. Let the exact journal entry retire first.
    if(v.id===id&&v.phase==='submitted'&&asyncBoard?.afterHole)return v
    if(v.id===id&&v.phase==='abandoned'&&!asyncBoard&&!liveBoard){
      ledger.clear(ledger.pending)
      prior.clear(prior.pending)
      onAbandoned?.()
      throw Error('Round abandoned')
    }
    if(v.phase==='closed'&&asyncBoard){
      ledger.clear(ledger.pending)
      prior.clear(prior.pending)
      asyncBoard.exit()
    }
    if(v.id!==id||v.phase==='closed'||liveBoard&&v.table?.id!==id)throw Error('Match unavailable')
    if(olderCard(latest,v))return latest
    if(v.h.rules!==version||![BRADLEY,TIMBER].includes(v.h.hash))throw Error('Unknown course revision')
    latest=v
    return v
  }
  async function command(cmd){
    const current=cmd.current??(()=>true)
    if(cmd.op==='begin'){
      cmd.body??={id,op:'begin',seq:cmd.seq,club:cmd.input.club,aim:cmd.input.aim,
        ...(asyncBoard?{}:{hole:latest.h.number}),key:crypto.randomUUID(),...asyncBoard?.stamp()}
      let v
      try{v=await send(cmd.body)}
      catch(error){
        if(!current())throw error
        v=await read()
      }
      return current()?accept(v):latest
    }
    const journal=ledger.pending?ledger:prior
    let entry=journal.pending
    let v=cmd.op==='throw'?latest:await read()
    if(entry?.lock&&current()){
      const receipt=await locking
      locking=null
      v=accept(receipt??(cmd.op==='throw'?await read():v))
      const lock=entry.lock
      const sameSlot=()=>v.phase==='play'&&v.h.hash===entry.hash&&v.h.number===entry.hole&&
        v.me.shots.length===lock.seq&&!v.me.done&&(!asyncBoard||asyncBoard.stamp()?.segment===entry.segment)
      if(sameSlot()&&!v.me.attempt?.powerTap&&!v.paused&&(!liveBoard||v.mine)){
        try{v=accept(await send(lock))}
        catch{v=accept(await read())}
      }
      if(sameSlot()&&v.me.attempt?.key===lock.key&&asyncBoard&&entry.body.revision<v.revision){
        entry=journal.updateLocked(entry,{revision:v.revision})
        if(!entry)throw Error('Release changed')
      }
    }
    if(!current())return latest
    v=accept(v)
    if(entry&&!v.review){
      const reply=await journal.reconcile(v,entry,current)
      if(!current())return latest
      v=accept(reply)
      if(v.phase==='submitted')return v
      const key=entry.body?.op==='stroke'?entry.body.key:entry.body?.attempt
      if(key&&v.h.hash===entry.hash&&v.h.number===entry.hole&&(v.me.lastAttempt===key||entry.lock&&v.me.lastAttempt===entry.lock.key)&&
         v.me.shots.length===entry.seq&&!v.me.shots.at(-1)?.whiff)cmd.recovered=entry.seq
      if(journal.pending)throw Error('Release unconfirmed')
    }
    return v
  }
  async function request(cmd){
    const v=await command(cmd)
    if(v.phase==='submitted')return {v}
    const {h,me,prior=[]}=v
    const {rounds,side,number}=h.round
    const layout=h.hash===BRADLEY?bradleyLayout(h.round.woods):timber
    const config=selection(layout,rounds,side,number)
    const review=v.review==='opened'
    const index=review?config.holes.findIndex(item=>item.number===h.number):prior.length
    if(config.holes[index]?.number!==h.number)throw Error('Hole changed')
    const scores=me.done?[...prior,me.score]:prior
    const data=h.hash===BRADLEY?(await park(layout))[h.number-1]:null
    return {...me,id,config,data,index,lie:me.ball?.p??[0,0],scores,totals:total(config,scores),
      wind:windOptions[0],review,v}
  }
  request.lock=lock
  request.stage=stage
  request.pending=()=>!!(ledger.pending||prior.pending)
  request.available=()=>{
    try{
      if(!storage)return false
      storage.setItem(slot+':check','1')
      storage.removeItem(slot+':check')
      return true
    }catch{return false}
  }
  return request
}
