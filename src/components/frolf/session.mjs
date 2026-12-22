import {ledgestone,timber,selection,total} from '../../lib/frolf/rounds.mjs'
import {BRADLEY,TIMBER} from '../../lib/frolf/identity.mjs'
import {version,windOptions} from '../../lib/frolf/course.mjs'
import {linksAssetURL} from '../../lib/hillCountry/assets.mjs'

let download
async function park(){
  return download??=fetch(linksAssetURL('bradley')).then(async response=>{
    if(!response.ok)throw Error('Course unavailable')
    const holes=await response.json()
    if(holes.length!==18)throw Error('Unknown course version')
    return holes
  }).catch(e=>{download=undefined;throw e})
}

// Keep the command key and Async revision pinned through lost replies.
export function session({id,send,asyncBoard,liveBoard}){
  let latest
  async function command(cmd){
    const {op,input}=cmd
    const hole=asyncBoard?{}:{hole:latest?.h.number}
    const fields=op==='begin'?{op,seq:cmd.seq,club:input.club,aim:input.aim}:
      op==='throw'?{op:'finish',attempt:cmd.attempt,powerTap:input.powerMs,
        ...(input.releaseMs===undefined?{}:{accuracyTap:input.releaseMs})}:null
    cmd.body??=fields?{id,...hole,...fields,key:crypto.randomUUID(),...asyncBoard?.stamp()}:{op:'read',id}
    const v=await send(cmd.body)
    if(v.phase==='closed'&&asyncBoard)asyncBoard.exit()
    if(v.id!==id||v.phase==='closed'||liveBoard&&v.table?.id!==id)throw Error('Match unavailable')
    if(latest&&(v.revision<latest.revision||v.prior?.length<latest.prior?.length))return latest
    if(v.h.rules!==version||![BRADLEY,TIMBER].includes(v.h.hash))throw Error('Unknown course revision')
    latest=v
    return v
  }
  return async cmd=>{
    const v=await command(cmd)
    const {h,me,prior=[]}=v
    const {rounds,side,number}=h.round
    const config=selection(h.hash===BRADLEY?ledgestone:timber,rounds,side,number)
    const review=v.review==='opened'
    const index=review?config.holes.findIndex(item=>item.number===h.number):prior.length
    if(config.holes[index]?.number!==h.number)throw Error('Hole changed')
    const scores=me.done?[...prior,me.score]:prior
    const data=h.hash===BRADLEY?(await park())[h.number-1]:null
    return {...me,id,config,data,index,lie:me.ball?.p??[0,0],scores,totals:total(config,scores),
      wind:windOptions[0],review,v}
  }
}
