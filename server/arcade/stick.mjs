import {randomUUID} from 'node:crypto'
import {rack,play,version,tableFor,nine} from '../../src/lib/stick/engine.mjs'

const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(x)
function check(ok){if(!ok)throw Error('arcade:invalid_action')}

export async function stick(rpc,actor,body){
 const {op,mode,id=null,requestId,seq,input}=body
 check(uuid(actor)&&['practice','live','async'].includes(mode)&&['state','play','submit','watch'].includes(op))
 check(uuid(id)||(!id&&op==='state'&&mode==='practice'))
 check(Object.keys(body).every(k=>['game','mode','op','id','requestId','seq','input','presentationVersion','stickVersion'].includes(k)))
 const call=(op,args={})=>rpc('stick_step',{p_actor:actor,p_mode:mode,p_id:id,p_op:op,...args})
 let row=await call('state')
 const {side,state}=row
 check(state.users[side]===actor&&state.mode===mode&&(!id||state.id===id))
 const geometry=tableFor(state.rules.version)
 if(geometry!==nine&&body.stickVersion!==version)throw Error('arcade:refresh_required')
 if(op!=='state'){
  check(uuid(requestId)&&Number.isSafeInteger(seq)&&seq>=0)
  let result=null
  if(op==='play'){
   check(input&&typeof input==='object'&&Object.keys(input).every(k=>['action','angle','power','spin','call','place'].includes(k)))
   if(seq===row.revision){
    check(!row.paused&&!row.outcome&&state.phase==='play'&&state.turn===side)
    const before=state.board??rack(state.seed,geometry)
    const upgrade=mode==='practice'&&input.action==='rerack'&&geometry===nine&&
     body.stickVersion===version&&row.practiceRules?.version===version
    result={before,...play(before,side,input,randomUUID(),mode==='practice',upgrade?tableFor(version):geometry)}
    if(upgrade)result.nextRules=row.practiceRules
   }
  }else if(op==='watch')check(Number.isInteger(input?.watched))
  else check(input===undefined)
  row=await call(op,{p_revision:seq,p_request:requestId,p_input:input??null,p_play:result})
  if(row.table?.winner&&!row.table.financial?.batch){
   const {delivery}=row
   row={...await call('state'),delivery}
  }
 }
 const {state:s,revision,paused,table,stake,matchId,deadline,outcome,delivery,watched}=row
 const complete=!!outcome||s.phase==='complete'
 const waiting=s.phase==='waiting'||s.turn!==side
 const last=s.last??[]
 return {id:s.id,version:s.rules.version,seq:revision,side,turn:s.turn,visit:s.visit,paused,table,stake,matchId,deadline,delivery,watched,
  board:s.board??rack(s.seed,tableFor(s.rules.version)),waiting,submit:s.phase==='submit',shots:s.open?.length??0,
  latest:mode==='live'?last.at(-1):s.open?.at(-1),
   // The submitting player can recover their own stroke if the reply was lost.
   // Never push it into the other player's ordered review a second time.
   finalShot:mode==='async'&&complete&&s.phase==='complete'&&last.at(-1)?.actor===actor?last.at(-1):undefined,
  replay:mode==='async'&&last[0]?.actor!==actor?last:[],
  result:complete?((outcome?.winner??s.winner)===actor?'You won':'Opponent won'):null,
  reason:outcome?.reason??s.reason}
}
