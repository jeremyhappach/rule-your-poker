import {BRADLEY,TIMBER,isDisc} from '../../src/lib/frolf/identity.mjs'
import {bradley,timberCourse} from '../frolf/competition.mjs'
import {apply,create,due,recover,uid,view} from './game.mjs'
import {hill,mount,peoria,coyote,olmos,areaSurveys,reference,resolveHole} from './import.mjs'
import {order,configuration,isGolfRound} from '../../src/lib/hillCountry/rounds.mjs'
import {exercise} from './practice.mjs'

const args={
  access:[],lobby:[],read:['id'],abandon:['id','revision'],create:['id','key','course','tee','pin','mode','rounds','side','number'],
  stroke:['id','key','attempt','hole','seq','club','aim','spin','powerTap','accuracyTap','missed'],
  begin:['id','key','powerTap','seq','club','aim','spin','hole'],finish:['id','key','attempt','powerTap','accuracyTap','missed','hole']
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
  if(body.difficulty!==undefined)requireValid(op==='create'&&body.frolf===true&&['easy','medium','hard'].includes(body.difficulty))
  requireValid(Object.keys(body).every(k=>['op','game','presentationVersion','frolf','difficulty',...fields].includes(k)))
  if(fields.includes('id'))requireValid(uid(body.id))
  if(fields.includes('key'))requireValid(uid(body.key))
  // Only this authenticated service builds game state. The browser supplies tap offsets and intent.
  const call=(action,params={})=>rpc('arcade_hill_country',{
    p_actor:user,p_action:action,p_run:body.id??null,p_version:body.frolf===true?BRADLEY:hill.hash,
    p_revision:null,p_state:null,p_expiry:null,...params
  })
  if(op==='access')return call(op)
  if(op==='abandon'){
    requireValid((body.frolf===true||body.frolf===undefined)&&Number.isSafeInteger(body.revision)&&body.revision>=0)
    // Abandon is pinned to the owner and stored course, including a lobby resume.
    const version=body.frolf===true?BRADLEY:(await call('read')).state.h.hash
    requireValid(body.frolf===true||isGolfRound(version))
    const row=await call(op,{p_revision:body.revision,p_version:version})
    return {id:row.state.id,phase:row.state.phase,revision:row.revision}
  }
  if(op==='lobby'){
    const {games,board,now}=await call('lobby')
    return {now,board,games:games.map(row=>({...row,mode:'arcade',name:row.name??hill.name})),
      courses:[mount,peoria,coyote,olmos,...areaSurveys].map(({name,id,hash})=>({name,id,hash}))}
  }
  let row
  if(op==='create'){
    requireValid(body.mode==='arcade'&&body.pin===0)
    if(body.frolf===true){
      const {course,rounds,side,tee,number}=body
      requireValid(isDisc(course)&&tee===0&&(course!==TIMBER||rounds===1))
      const cfg={rounds,side}
      const first=rounds===1?number:order(cfg)[0]
      requireValid(Number.isInteger(first)&&first>=1&&first<=18&&(rounds!==1||side==='front'))
      const s=create(body.id,user,'arcade',course===BRADLEY?bradley:timberCourse,0,0,Date.now(),first-1,cfg)
      if(body.difficulty!==undefined)s.difficulty=body.difficulty
      row=await call('create',{p_state:s,p_version:course})
    }else{
    const course=[mount,peoria,coyote,olmos,...areaSurveys].find(c=>c.hash===body.course)
    requireValid(!!course)
    const config=configuration(body.tee,body.rounds,body.side,course.hash)
    const s=create(body.id,user,'arcade',course,config.tee,0,Date.now(),order(config)[0]-1,config)
    s.h=reference(s.h,config.tee)
    row=await call('create',{p_state:s,p_version:course.hash})
    }
  }else{
    row=await call('read')
    requireValid(isDisc(row.state.h.hash)===(body.frolf===true))
    if(row.state.phase==='abandoned')return {id:row.state.id,phase:'abandoned',revision:row.revision,now:row.now}
    if(op!=='read'){
      const cmd={op}
      for(const k of fields)if(body[k]!==undefined)cmd[k]=body[k]
      const s=row.state
      const ref=s.h
      s.h=resolveHole(ref)
      requireValid(s.mode==='arcade'&&s.users.length===1&&s.users[0]===user)
      if(apply(s,user,cmd,row.now)){
        // Freeze the private deadline result alongside the pending attempt.
        let fallback=null
        if(due(s)!==null){
          fallback=structuredClone(s)
          recover(fallback,due(s))
        }
        if(ref.round){s.h=ref;if(fallback)fallback.h=ref}
        row=await call(op==='stroke'?'stroke':'commit',{p_revision:row.revision,p_state:s,p_expiry:fallback})
      }
    }
  }
  const s=row.state
  const closing=s.history?.length&&!s.cards[0].shots.length&&row.now<s.notBefore
  const snapshot=closing?{...s,...s.history.at(-1),history:s.history.slice(0,-1)}:s
  const v=view(snapshot,user)
  v.h=resolveHole(v.h)
  if(v.h.round)v.prior=(snapshot.history??[]).map(h=>h.cards[0].score)
  requireValid(v.mode==='arcade')
  return {...v,now:row.now,revision:row.revision,board:row.board}
}
