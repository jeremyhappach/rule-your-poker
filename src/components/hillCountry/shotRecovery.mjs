// Only save the meter decision. The server owns the lie, outcome and score.
// The journal never guesses a revision. Frolf reconciles its committed power first.
export function shotJournal({slot,storage,send,asyncBoard,liveBoard}){
  let pending,inFlight
  try{pending=JSON.parse(storage?.getItem(slot))}catch{/* Storage can be disabled. */}
  function remember(entry){
    pending=entry
    try{storage?.setItem(slot,JSON.stringify(entry))}catch{/* Keep in memory. */}
    return entry
  }
  function clear(entry){
    if(!entry||entry!==pending)return
    pending=null
    try{
      // An old mount must not erase another tab's newer finish.
      const saved=JSON.parse(storage?.getItem(slot))
      if((saved?.body??saved)?.key===(entry.body??entry).key)storage.removeItem(slot)
    }catch{/* A retained key is always checked against the saved card. */}
  }
  function stage(v,key,attempt,fields){
    const body={id:v.id,op:'finish',key,attempt,...fields}
    if(!asyncBoard&&(v.h.round||liveBoard&&v.h.frontNine))body.hole=v.h.number
    return remember({body,seq:v.me.shots.length+1,hash:v.h.hash,hole:v.h.number,segment:asyncBoard?.stamp()?.segment})
  }
  // Persist the entire decision before showing its path. It can be delivered
  // directly from a new mount, even if a Live start reply never arrived.
  function stageStroke(v,key,fields,persist=true,lock){
    const body={id:v.id,op:'stroke',key,seq:v.me.shots.length,hole:v.h.number,...asyncBoard?.stamp(),...fields}
    const entry={body,seq:body.seq+1,hash:v.h.hash,hole:body.hole,segment:body.segment,revision:v.revision,...(lock?{lock}:{})}
    if(storage&&persist){
      const previous=storage.getItem(slot)
      if(previous){
        pending=JSON.parse(previous)
        return null
      }
      storage.setItem(slot,JSON.stringify(entry))
    }
    pending=entry
    return entry
  }
  // Only this pending Frolf decision can replace its default endpoint.
  function updateLocked(entry,changes){
    if(!entry?.lock||pending!==entry||inFlight?.entry===entry)return null
    try{
      const saved=JSON.parse(storage?.getItem(slot)??'null')
      if(saved&&saved.body?.key!==entry.body.key)return null
    }catch{/* Storage may have been revoked after lock. */}
    return remember({...entry,body:{...entry.body,...changes}})
  }
  function disposition(v,entry){
    const {body,hash,hole,seq,segment}=entry
    if(v.id!==body.id||v.revision<entry.revision)return 'wait'
    if(['closed','submitted','abandoned','expired'].includes(v.phase))return 'advanced'
    if(!v.h||!v.me)return 'wait'
    if(v.h.hash!==hash||v.h.number!==hole||v.me.shots.length>=seq||v.me.done||v.phase==='complete')return 'advanced'
    if(v.me.shots.length!==seq-1||v.phase!=='play'||v.paused||liveBoard&&!v.mine)return 'wait'
    if(v.me.attempt&&v.me.attempt.key!==body.attempt)return 'wait'
    if(asyncBoard&&asyncBoard.stamp()?.segment!==segment)return 'wait'
    return 'deliver'
  }
  async function deliver(v,entry,current){
    if(disposition(v,entry)==='deliver'){
      try{v=await send(entry.body)}
      catch(error){
        if(!current()||entry!==pending)throw error
        // A rejected or lost response cannot decide whether the shot landed.
        v=await send({id:entry.body.id,op:'read'})
      }
    }
    if(current()&&disposition(v,entry)==='advanced')clear(entry)
    return v
  }
  function reconcile(v,entry=pending,current=()=>true){
    if(entry&&inFlight?.entry===entry)return inFlight.promise
    const promise=resolve(v,entry,current).finally(()=>{
      if(inFlight?.promise===promise)inFlight=undefined
    })
    inFlight={entry,promise}
    return promise
  }
  async function resolve(v,entry,current){
    if(!entry||entry!==pending||!current()||v.review==='opened')return v
    // A previous build may have saved a meter timeout for delivery.
    // Keep the authoritative card, but never send that timeout as a shot.
    if((entry.body??entry).missed===true){
      clear(entry)
      return v
    }
    if(entry.body?.op==='stroke')return deliver(v,entry,current)
    // A pre-upgrade Links tab stored the raw request. Import only an exact
    // matching finish. A saved begin is never permission to start a swing.
    if(!entry.body&&entry.op==='finish'&&entry.id===v.id&&entry.attempt&&
       entry.attempt===v.me?.attempt?.key&&(entry.hole===undefined||entry.hole===v.h.number)){
      entry=remember({body:entry,seq:v.me.shots.length+1,hash:v.h.hash,hole:v.h.number,segment:entry.segment})
    }
    const {body,seq,hash,hole,segment}=entry
    const active=()=>v.id===body?.id&&body.op==='finish'&&v.phase==='play'&&
      v.h?.hash===hash&&v.h.number===hole&&!v.me.done&&v.me.shots.length===seq-1&&
      !!body.attempt&&v.me.attempt?.key===body.attempt&&v.me.attempt.due>v.now
    if(active()&&!v.paused&&(!liveBoard||v.mine)){
      const stamp=asyncBoard?.stamp()
      // Pin once, after the matching begin acknowledgment (possibly a read).
      // A peer may subsequently advance the global revision. The sealed
      // coordinator still checks this actor's partRevision and segment.
      if(asyncBoard&&body.revision===undefined&&stamp&&stamp.segment===segment){
        Object.assign(body,stamp)
        remember(entry)
      }
      if(!asyncBoard||stamp&&stamp.segment===body.segment&&stamp.revision>=body.revision){
        for(let n=0;n<2&&active()&&current()&&pending===entry;n++){
          try{v=await send(body);break}
          catch(error){
            if(!current()||pending!==entry)throw error
            v=await send({id:body.id,op:'read'})
            if(v.paused||liveBoard&&!v.mine||asyncBoard&&asyncBoard.stamp()?.segment!==body.segment)break
            if(error.status===409&&error.message!=='delayed:stale_action')break
          }
        }
      }
    }
    if(current()&&!active())clear(entry)
    return v
  }
  return {stage,stageStroke,updateLocked,reconcile,clear,get pending(){return pending}}
}

export function olderCard(old,v){
  if(!old||old.id!==v.id)return false
  if(v.revision<old.revision||v.h&&(v.prior?.length??0)<(old.prior?.length??0))return true
  if(!v.h||!old.h||!v.me||!old.me)return false
  if(v.h.number!==old.h.number||v.h.hash!==old.h.hash)
    return v.revision!==undefined&&old.revision===v.revision&&v.prior?.length===old.prior?.length
  if(v.me.shots.length<old.me.shots.length||old.me.done&&!v.me.done)return true
  return v.revision!==undefined&&v.revision===old.revision&&(
    v.me.attempt?.key!==old.me.attempt?.key||v.me.score!==old.me.score||
    v.me.shots.length!==old.me.shots.length||v.me.done!==old.me.done||
    v.me.lastAttempt!==old.me.lastAttempt||v.events?.length!==old.events?.length||
    JSON.stringify(v.me.ball)!==JSON.stringify(old.me.ball))
}
