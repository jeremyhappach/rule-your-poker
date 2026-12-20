import {apply,create,due,recover,uid,view} from './game.mjs'
import {hill} from './import.mjs'
import {exercise} from './practice.mjs'

const args={
  access:[],lobby:[],read:['id'],create:['id','key','course','tee','pin','mode'],
  begin:['id','key','seq','club','aim'],finish:['id','key','attempt','powerTap','accuracyTap']
}
function requireValid(value){
  if(!value)throw Error('arcade:invalid_action')
}
export async function hillArcade(rpc,user,body,practiceKey){
  if(body.practice===true){
    // Recheck the live role and account on every action, including reads.
    const access=await hillArcade(rpc,user,{op:'access'})
    requireValid(access?.enabled===true&&access.practice===true)
    return exercise(user,body,practiceKey,Date.now())
  }
  const op=body.op
  requireValid(uid(user)&&typeof op==='string'&&Object.hasOwn(args,op))
  const fields=args[op]
  requireValid(Object.keys(body).every(k=>['op','game','presentationVersion',...fields].includes(k)))
  if(fields.includes('id'))requireValid(uid(body.id))
  if(fields.includes('key'))requireValid(uid(body.key))
  // Only this authenticated service builds game state. The browser supplies tap offsets and intent.
  const call=(action,params={})=>rpc('arcade_hill_country',{
    p_actor:user,p_action:action,p_run:body.id??null,p_version:hill.hash,
    p_revision:null,p_state:null,p_expiry:null,...params
  })
  if(op==='access')return call(op)
  if(op==='lobby'){
    const {games,board,now}=await call('lobby')
    return {now,board,games:games.map(row=>({...row,mode:'arcade',name:hill.name})),
      courses:[{name:hill.name,id:hill.id,hash:hill.hash,tees:hill.holes[0].tees,pins:hill.holes[0].pins.length,
        pinPoints:hill.holes[0].pins}]}
  }
  let row
  if(op==='create'){
    requireValid(body.course===hill.hash&&body.mode==='arcade')
    const s=create(body.id,user,'arcade',hill,body.tee,body.pin,Date.now())
    row=await call('create',{p_state:s})
  }else{
    row=await call('read')
    if(op!=='read'){
      const cmd={op}
      for(const k of fields)cmd[k]=body[k]
      const s=row.state
      requireValid(s.mode==='arcade'&&s.users.length===1&&s.users[0]===user)
      if(apply(s,user,cmd,row.now)){
        // Freeze the normal rules engine's exact whiff at begin. Postgres can commit
        // this transition autonomously without a second implementation of the rules.
        let fallback=null
        if(due(s)!==null){
          fallback=structuredClone(s)
          recover(fallback,due(s))
        }
        row=await call('commit',{p_revision:row.revision,p_state:s,p_expiry:fallback})
      }
    }
  }
  const v=view(row.state,user)
  requireValid(v.mode==='arcade')
  return {...v,now:row.now,revision:row.revision,board:row.board}
}
