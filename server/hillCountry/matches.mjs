import {apply,create,due,recover,uid,view} from './game.mjs'
import {hill} from './import.mjs'

const actions={
  lobby:[],read:[],create:['mode','peer','course','tee','pin','previous'],
  accept:[],decline:[],cancel:[],pause:[],resume:[],
  begin:['seq','club','aim'],finish:['attempt','powerTap','accuracyTap'],
  open:[],viewed:[],checkpoint:['offset']
}
function requireValid(v){
  if(!v)throw Error('arcade:invalid_action')
}

// Persist only the deterministic future that follows from no more client input.
// Any new shot, review or pause replaces that future under the same revision lock.
export function recoveryPlan(state){
  const plan=[],s=structuredClone(state)
  while(due(s)!==null){
    const at=due(s)
    requireValid(plan.length<8&&recover(s,at))
    plan.push({at,state:structuredClone(s)})
  }
  return plan
}
function present(row,user){
  const {state:s,now,peer,incoming}=row
  requireValid(['live','async'].includes(s.mode))
  const offer=s.phase==='invitation'||s.phase==='expired'
  const v=offer?{id:s.id,mode:s.mode,h:s.h,phase:s.phase,expires:s.expires}:view(s,user)
  return {...v,now,peer,incoming,...(row.table?{table:row.table,revision:row.revision,paused:row.paused}:{})}
}

export async function hillMatch(rpc,user,body){
  const {id,op,key}=body
  requireValid(uid(user)&&typeof op==='string'&&Object.hasOwn(actions,op))
  requireValid(Object.keys(body).every(k=>['game','multiplayer','presentationVersion','id','op','key',...actions[op]].includes(k)))
  const call=(action,params={})=>rpc('hill_country_match',{p_actor:user,p_action:action,p_id:id??null,...params})
  const course={name:hill.name,id:hill.id,hash:hill.hash,tees:hill.holes[0].tees,pins:hill.holes[0].pins.length}
  if(op==='lobby'){
    const {now,peers,games}=await call('lobby')
    return {now,peers,games,courses:[course]}
  }
  requireValid(uid(id)&&(op==='read'||uid(key)))
  if(op==='create'){
    requireValid(body.course===hill.hash&&body.mode==='live'&&uid(body.peer)&&body.peer!==user)
    requireValid(body.previous===undefined||uid(body.previous))
    const {now}=await call('clock')
    const state=create(id,user,body.mode,hill,body.tee,body.pin,now)
    const row=await call('create',{p_peer:body.peer,p_previous:body.previous??null,p_state:state,p_plan:recoveryPlan(state)})
    return present(row,user)
  }
  for(let attempt=0;attempt<4;attempt++){
    const row=await call('read')
    if(op==='read')return present(row,user)
    const {state:s,now,incoming}=row
    const intent={id,op,key}
    for(const k of actions[op])if(body[k]!==undefined)intent[k]=body[k]
    if(op==='decline'){
      requireValid(incoming)
      if(s.phase==='expired')return present(row,user)
      requireValid(s.phase==='invitation')
      s.phase='expired';delete s.invite
    }else{
      if(op==='accept'){
        requireValid(incoming)
        if(s.users[1]===user&&s.receipts[key])return present(row,user)
        intent.join=s.invite
      }
      if(!apply(s,user,intent,now))return present(row,user)
      if(op==='accept')s.accepted=now
    }
    const updated=await call(op,{p_revision:row.revision,p_state:s,p_plan:recoveryPlan(s)})
    // The canonical transfer batch is journaled by deferred triggers at
    // commit. Read the committed terminal snapshot before admitting the flight.
    if(updated.table?.winner&&!updated.table.financial.batch)return present(await call('read'),user)
    if(!updated.retry)return present(updated,user)
  }
  throw Error('arcade:concurrent_action')
}
