import {deliver, lockHeight, lockedInput, start, version, winner} from '../../src/lib/darts/precision.mjs'

import * as meters from '../../src/lib/darts/meters.mjs'

const uuid=value=>typeof value==='string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value)
function check(ok){ if(!ok)throw Error('arcade:invalid_action') }

// The browser submits only aim and the two lock times. Never accept a card,
// computed hit, participant, award, or replay from the request.
export async function dartsMatch(rpc,actor,body){
  const {op,id,mode,requestId,seq,input}=body
  check(uuid(id)&&uuid(actor)&&['live','async'].includes(mode)&&['state','arm','height','throw','review'].includes(op))
  check(Object.keys(body).every(k=>['game','multiplayer','presentationVersion','mode','id','op','requestId','seq','input','controls'].includes(k)))
  if(op==='arm')check(body.controls===3)
  const call=(command,params={})=>rpc('darts_step',{p_id:id,p_actor:actor,p_mode:mode,p_op:command,...params})
  const cards=s=>s.cards.map(card=>card??start(s.rules.variant))
  // Save the first tap in one round trip. The RPC checks actor, turn and revision.
  if(op!=='state')check(uuid(requestId)&&Number.isSafeInteger(seq)&&seq>=0)
  let row=op==='arm'
    ?await call(op,{p_revision:seq,p_request:requestId,p_input:meters.arm(input)})
    :op==='height'
    ?await call(op,{p_revision:seq,p_request:requestId,p_input:lockHeight(input)})
    :await call('state',op==='throw' && body.controls===3
      ?{p_revision:seq,p_request:requestId,p_input:input}:undefined)
  const state=row.state
  const timed=state.rules.version===meters.version
  check(state.id===id&&state.mode===mode&&(state.rules.version===version||timed)&&state.users[row.side]===actor)
  if(timed && body.controls!==3)throw Error('arcade:stale_action')
  if(op==='throw'||op==='review'){
    let play=null
    if(op==='throw'){
      check(input&&typeof input==='object'&&!Array.isArray(input))
      // A stale request can only recover an already committed receipt.
      if(seq===row.revision){
        check(!row.paused&&!row.outcome&&state.phase==='play'&&state.turn===row.side&&!state.review)
        const pair=cards(state)
        play=timed?meters.deliver(state.rules,pair[row.side],pair[1-row.side],state.heightLock,input)
          :deliver(state.rules.variant,pair[row.side],pair[1-row.side],lockedInput(state.heightLock,input))
        pair[row.side]=play.card
        check(play.shot.finish===(winner(state.rules.variant,pair)===row.side))
      }
    }else check(input===undefined)
    if(!(timed && seq+1===row.revision && meters.lastMiss(state,row.revision))){
      row=await call(op,{p_revision:seq,p_request:requestId,p_input:input??null,p_play:play})
    }
    // Financial transfer batches are journaled at transaction commit.
    if(row.table?.winner&&!row.table.financial?.batch){
      const {delivery}=row
      row={...await call('state'),delivery}
    }
  }
  const {state:s,side,revision,paused,table,deadline,matchId,stake,delivery}=row
  const final=row.outcome??(s.phase==='complete'?s:null)
  const ours=s.turn===side
  const review=ours&&s.review&&!final
  const pair=cards(s)
  // A waiting opponent must not receive a delivery from the still-open
  // visit. After dart three only the thrower can recover the missed flight.
  const ourDelivery=ours?!s.review:s.review
  const missed=timed && ourDelivery && !final ? meters.lastMiss(s,revision) : undefined
  return {id,seq:revision,version:s.rules.version,variant:s.rules.variant,
    ...(timed?meters.projection(s.rules,ours&&!final?s:{},row.serverAt,deadline):{}),card:pair[side],rival:pair[1-side],
    heightLock:ours&&!final?s.heightLock:undefined,
    visit:s.visit,open:ours?s.open:[],last:!ours||final?s.last:[],replay:review?s.last:null,
    waiting:!ours&&!final,paused,deadline,table,matchId,stake,delivery:delivery??missed,
    result:final?(final.winner===actor?'You won':final.winner?'Opponent won':'Tie'):null,
    reason:final?.reason}
}
