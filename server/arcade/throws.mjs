import {createHmac,randomBytes} from 'node:crypto'
import * as carry from '../../src/lib/bowling/carry.mjs'
import * as bowling from '../../src/lib/bowling/rules.mjs'
import * as darts from '../../src/lib/darts/rules.mjs'
import * as newBowling from '../../src/lib/bowling/precision.mjs'
import * as newDarts from '../../src/lib/darts/precision.mjs'

import * as meters from '../../src/lib/darts/meters.mjs'

const localKey=randomBytes(32)
// Bind conditions to a single rack delivery, independently of request IDs.
function laneDraw(id,seq){
  let i=0
  return ()=>createHmac('sha256',process.env.RUN21_SUPABASE_SERVICE_ROLE_KEY||localKey)
    .update(JSON.stringify([carry.version,id,seq,i++])).digest().readUInt32BE()/4294967296
}

function check(ok) {
  if (!ok) throw Error('arcade:invalid_action')
}
const uuid = value=>typeof value==='string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value)

// No client snapshot, score, player selector or match mode reaches the database.
// A second request racing this one must submit against the same saved revision.
export async function arcadeThrows(rpc,actor,body) {
  const {game,op,id,variant,seq,input,requestId} = body
  const original=game==='bowling'?bowling:darts
  const current=game==='bowling'?newBowling:newDarts
  const timed=game==='darts' && body.controls===3
  const balanced=game==='bowling' && body.controls===3
  const latest=timed?meters.version:balanced?carry.version:null
  const updated=body.controls===2 || !!latest
  check(current.id===game && (body.controls===undefined || updated) && !Object.keys(body).some(k=>![
    'game','op','id','variant','seq','input','requestId','presentationVersion','window','controls',
    ...(op==='leaderboard'?['previous','legacy']:[]),
  ].includes(k)))
  const call = (operation,action=null,snapshot=null)=>rpc('arcade_throw_step',{
    p_game:game,p_actor:actor,p_op:operation,p_run:id??null,
    p_request:operation==='state' && !action ? null : requestId??null,
    p_revision:seq??null,p_input:action,p_state:snapshot,
  })
  if (op==='leaderboard') {
    check(current.variants.includes(variant) && (!id || uuid(id)) && ['30','all'].includes(body.window))
    check(body.previous===undefined || typeof body.previous==='boolean')
    check(body.legacy===undefined || (latest && typeof body.legacy==='boolean'))
    const ruleset=body.previous||!updated?original.version:latest&&!body.legacy?latest:current.version
    const board=await call(op,{variant,window:body.window,ruleset})
    // An already open old tab may finish v1, but cannot admit a new run.
    if(!updated)return {...board,enabled:false,active:board.active?.version===original.version?board.active:null}
    return board
  }
  const project = r=>{
    check(r.game===game && r.user_id===actor && (r.ruleset===original.version || r.ruleset===current.version || (latest&&r.ruleset===latest)))
    if(!updated && r.ruleset!==original.version)throw Error('arcade:stale_action')
    const {variant,card,open,last} = r.state
    const v3=r.ruleset===meters.version
    return {id:r.id,seq:r.revision,status:r.status,version:r.ruleset,variant,card,open,last,
      ...(v3?{...meters.projection(r.config,r.state,r.serverAt),delivery:meters.lastMiss(r.state,r.revision)}:{}),
      heightLock:(v3||r.ruleset===newDarts.version)&&r.status==='active'?r.state.heightLock:undefined,
      result:r.status==='completed' ? 'Complete' : null}
  }
  if (op==='start') {
    check(current.variants.includes(variant) && uuid(requestId) && id==null && seq==null)
    if(!updated)throw Error('arcade:stale_action')
    return project(await call(op,{variant},{variant,ruleset:latest??current.version,card:current.start(variant),open:[],last:[],complete:false}))
  }
  check(uuid(id))
  if (op==='state') return project(await call('state'))
  check(uuid(requestId) && Number.isSafeInteger(seq) && seq>=0)
  if (op==='arm') {
    check(timed)
    return project(await call(op,meters.arm(input)))
  }
  if (op==='height') {
    check(game==='darts' && updated)
    return project(await call(op,newDarts.lockHeight(input)))
  }
  if (op==='abandon') return project(await call(op))
  check(op==='throw' && input && typeof input==='object' && !Array.isArray(input))
  const view = project(await call('state',timed?input:null))
  // Only an exact prior receipt can succeed here. No new throw may use a stale card.
  if(view.delivery?.timedOut && view.seq===seq+1)return view
  if (view.seq!==seq || view.status!=='active') return project(await call(op,input))
  // The locked run, never a requested score board or a timing payload, selects the rules.
  const engine=view.version===original.version?original:current
  const play = view.version===carry.version
    ?carry.deliver(view.card,input,laneDraw(view.id,seq))
    :view.version===meters.version
    ?meters.deliver({...view.timing,variant:view.variant},view.card,undefined,view.heightLock,input)
    :engine.deliver(view.variant,view.card,undefined,engine===newDarts?newDarts.lockedInput(view.heightLock,input):input)
  const complete = engine.winner(view.variant,[play.card])===0
  const {frames,...details}=play.shot
  const shot={...details,input,key:requestId,seq:seq+1}
  const turn=[...view.open,shot]
  // The receipt retains the replay input. Send the sampled lane film only on
  // the foreground delivery, never copy hundreds of points into each save.
  const next=project(await call(op,input,{variant:view.variant,ruleset:view.version,card:play.card,complete,
    open:play.end ? [] : turn,last:play.end ? turn : view.last}))
  // A concurrent retry must never animate a candidate other than the saved delivery.
  if (next.seq===seq+1&&!next.delivery && (view.version!==carry.version ||
      (next.open.at(-1)??next.last.at(-1))?.key===requestId)) next.delivery={...shot,frames}
  return next
}
