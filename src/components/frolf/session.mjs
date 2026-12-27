import {historicHoles} from '../../lib/frolf/historic.mjs'
import {classic,ledgestone,timber,selection,total} from '../../lib/frolf/rounds.mjs'
import {BRADLEY,TIMBER,isHistoricBradley} from '../../lib/frolf/identity.mjs'
import {version,windOptions} from '../../lib/frolf/course.mjs'
import {linksAssetURL} from '../../lib/hillCountry/assets.mjs'

const downloads=new Map()
async function park(oldPark){
  const key=oldPark?'classic':'bradley'
  if(downloads.has(key))return downloads.get(key)
  const download=fetch(linksAssetURL(key)).then(async response=>{
    if(!response.ok)throw Error('Course unavailable')
    const payload=await response.json()
    const holes=oldPark?historicHoles(payload):payload
    if(holes.length!==18)throw Error('Unknown course version')
    return holes
  }).catch(e=>{downloads.delete(key);throw e})
  downloads.set(key,download)
  return download
}

// Keep the command key and Async revision pinned through lost replies.
export function session({id,userId,send,asyncBoard,liveBoard,onAbandoned}){
  let latest
  // Only retain the exact unconfirmed finish, never a local score or lie.
  const slot=['frolf-finish',userId,asyncBoard?'async':liveBoard?'live':'arcade',id].join(':')
  let pending
  try{pending=JSON.parse(sessionStorage.getItem(slot))}catch{/* Storage can be disabled. */}
  function remember(value){
    pending=value
    try{
      if(value)sessionStorage.setItem(slot,JSON.stringify(value))
      else sessionStorage.removeItem(slot)
    }catch{/* In-memory recovery still works. */}
  }
  function accept(v){
    if(v.id===id&&v.phase==='abandoned'&&!asyncBoard&&!liveBoard){
      remember(null)
      onAbandoned?.()
      throw Error('Round abandoned')
    }
    if(v.phase==='closed'&&asyncBoard)asyncBoard.exit()
    if(v.id!==id||v.phase==='closed'||liveBoard&&v.table?.id!==id)throw Error('Match unavailable')
    if(latest&&(v.revision<latest.revision||v.prior?.length<latest.prior?.length))return latest
    if(v.h.rules!==version||![BRADLEY,TIMBER].includes(v.h.hash))throw Error('Unknown course revision')
    latest=v
    return v
  }
  async function command(cmd){
    const {op,input}=cmd
    const hole=asyncBoard?{}:{hole:latest?.h.number}
    const fields=op==='begin'?{op,seq:cmd.seq,club:input.club,aim:input.aim}:
      op==='throw'?{op:'finish',attempt:cmd.attempt,powerTap:input.powerMs,
        ...(input.releaseMs===undefined?{}:{accuracyTap:input.releaseMs})}:null
    cmd.body??=fields?{id,...hole,...fields,key:crypto.randomUUID(),...asyncBoard?.stamp()}:{op:'read',id}
    if(op==='throw')remember({body:cmd.body,seq:cmd.seq,hash:latest.h.hash,hole:latest.h.number})
    const saved=pending
    const read=()=>send({op:'read',id})
    let reply
    try{reply=await send(cmd.body)}
    catch(error){
      if(!fields)throw error
      // A lost reply, a rejected commit and a timeout look alike to the
      // transport. The saved attempt and shot sequence distinguish them.
      reply=await read()
    }
    let v=accept(reply)
    if(!saved||saved!==pending||v.review==='opened')return v
    const {body,seq,hash,hole:number}=pending
    const here=()=>body?.id===id&&body.op==='finish'&&hash===v.h.hash&&number===v.h.number
    const active=()=>here()&&v.phase==='play'&&!v.me.done&&v.me.shots.length===seq-1&&
      v.me.attempt?.key===body.attempt&&v.me.attempt?.due>v.now
    const stamp=asyncBoard?.stamp()
    if(active()&&!v.paused&&(!liveBoard||v.mine)&&
       (!asyncBoard||stamp?.revision===body.revision&&stamp?.segment===body.segment)){
      // One bounded retry, using the original key, taps and Async revision.
      // A concurrent finish/expiry wins; read once more on rejection.
      try{reply=await send(body)}catch{reply=await read()}
      v=accept(reply)
    }
    if(saved===pending&&!active()){
      if(here()&&v.me.shots.length===seq&&!v.me.attempt&&!v.me.shots.at(-1)?.whiff)
        cmd.recovered=seq
      remember(null)
    }
    return v
  }
  return async cmd=>{
    const v=await command(cmd)
    const {h,me,prior=[]}=v
    const {rounds,side,number}=h.round
    const oldPark=isHistoricBradley(h.round.woods)
    const config=selection(oldPark?classic:h.hash===BRADLEY?ledgestone:timber,rounds,side,number)
    const review=v.review==='opened'
    const index=review?config.holes.findIndex(item=>item.number===h.number):prior.length
    if(config.holes[index]?.number!==h.number)throw Error('Hole changed')
    const scores=me.done?[...prior,me.score]:prior
    const data=h.hash===BRADLEY?(await park(oldPark))[h.number-1]:null
    return {...me,id,config,data,index,lie:me.ball?.p??[0,0],scores,totals:total(config,scores),
      wind:windOptions[0],review,v}
  }
}
