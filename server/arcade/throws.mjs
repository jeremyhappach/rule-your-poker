import * as bowling from '../../src/lib/bowling/rules.mjs'
import * as darts from '../../src/lib/darts/rules.mjs'

function check(ok) {
  if (!ok) throw Error('arcade:invalid_action')
}
const uuid = value=>typeof value==='string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value)

// No client snapshot, score, player selector or match mode reaches the database.
// A second request racing this one must submit against the same saved revision.
export async function arcadeThrows(rpc,actor,body) {
  const {game,op,id,variant,seq,input,requestId} = body
  const engine = game==='bowling' ? bowling : darts
  check(engine.id===game && !Object.keys(body).some(k=>![
    'game','op','id','variant','seq','input','requestId','presentationVersion','window',
  ].includes(k)))
  const call = (operation,action=null,snapshot=null)=>rpc('arcade_throw_step',{
    p_game:game,p_actor:actor,p_op:operation,p_run:id??null,
    p_request:operation==='state' ? null : requestId??null,
    p_revision:seq??null,p_input:action,p_state:snapshot,
  })
  if (op==='leaderboard') {
    check(engine.variants.includes(variant) && (!id || uuid(id)) && ['30','all'].includes(body.window))
    return call(op,{variant,window:body.window})
  }
  const project = r=>{
    check(r.game===game && r.ruleset===engine.version && r.user_id===actor)
    const {variant,card,open,last} = r.state
    return {id:r.id,seq:r.revision,status:r.status,version:r.ruleset,variant,card,open,last,
      result:r.status==='completed' ? 'Complete' : null}
  }
  if (op==='start') {
    check(engine.variants.includes(variant) && uuid(requestId) && id==null && seq==null)
    return project(await call(op,{variant},{variant,card:engine.start(variant),open:[],last:[],complete:false}))
  }
  check(uuid(id))
  if (op==='state') return project(await call('state'))
  check(uuid(requestId) && Number.isSafeInteger(seq) && seq>=0)
  if (op==='abandon') return project(await call(op))
  check(op==='throw' && input && typeof input==='object' && !Array.isArray(input))
  const view = project(await call('state'))
  // Only an exact prior receipt can succeed here. No new throw may use a stale card.
  if (view.seq!==seq || view.status!=='active') return project(await call(op,input))
  const play = engine.deliver(view.variant,view.card,undefined,input)
  const complete = engine.winner(view.variant,[play.card])===0
  const {frames,...details}=play.shot
  const shot={...details,input,key:requestId,seq:seq+1}
  const turn=[...view.open,shot]
  // The receipt retains the replay input. Send the sampled lane film only on
  // the foreground delivery, never copy hundreds of points into each save.
  const next=project(await call(op,input,{variant:view.variant,card:play.card,complete,
    open:play.end ? [] : turn,last:play.end ? turn : view.last}))
  if (next.seq===seq+1) next.delivery={...shot,frames}
  return next
}
