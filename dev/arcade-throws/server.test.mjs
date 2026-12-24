import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {arcadeThrows} from '../../server/arcade/throws.mjs'

const actor=randomUUID(),id=randomUUID(),requestId=randomUUID()
test('only solo formats and input parameters reach the privileged adapter',async()=>{
  const rpc=async()=>assert.fail('unexpected rpc')
  for(const invalid of [
    {game:'darts',op:'start',variant:'701',requestId},
    {game:'bowling',op:'start',variant:'501',requestId},
    {game:'darts',op:'state',id,actor:randomUUID()},
    {game:'darts',op:'state',id,multiplayer:true},
    {game:'bowling',op:'throw',id,requestId,seq:0,score:300},
    {game:'darts',op:'throw',id,requestId,seq:0,state:{}},
    {game:'bowling',op:'throw',id,requestId,seq:-1,input:{}},
    {game:'darts',op:'leaderboard',variant:'301',window:'any'},
    {game:'darts',op:'review',id,requestId,seq:0},
  ])await assert.rejects(arcadeThrows(rpc,actor,invalid),/invalid_action/)
})
test('replay cannot compute another delivery against a later revision',async()=>{
  const calls=[]
  let row
  const rpc=async (name,args)=>{
    assert.equal(args.p_actor,actor)
    calls.push(args)
    if(args.p_op==='start')row={id,game:'bowling',ruleset:'bowling/1',user_id:actor,
      status:'active',state:args.p_state,revision:0}
    if(args.p_op==='throw' && args.p_state)row={...row,revision:1,state:args.p_state}
    return row
  }
  const start=await arcadeThrows(rpc,actor,{game:'bowling',op:'start',variant:'Ten-pin',requestId})
  assert.equal(start.seq,0)
  const body={game:'bowling',op:'throw',id,seq:0,requestId:randomUUID(),input:{start:6,aim:0,powerMs:1070,hookMs:725}}
  const first=await arcadeThrows(rpc,actor,body)
  assert.deepEqual(first.card.pins,[4,6])
  assert.ok(first.delivery.frames.length)
  assert.equal(row.state.open[0].frames,undefined)
  assert.deepEqual(row.state.open[0].input,body.input)
  const replay=await arcadeThrows(rpc,actor,body)
  assert.equal(replay.seq,1)
  assert.equal(replay.delivery,undefined)
  assert.equal(calls.at(-1).p_state,null)
  assert.equal(calls.at(-1).p_revision,0)
  assert.equal(calls.at(-1).p_request,body.requestId)
  row={...row,ruleset:'bowling/2'}
  await assert.rejects(arcadeThrows(rpc,actor,{game:'bowling',op:'state',id}),/invalid_action/)
})
test('forged landing cannot reach a score write',async()=>{
  let writes=0
  const rpc=async(name,args)=>{
    if(args.p_op!=='state')writes++
    return {id,game:'darts',ruleset:'darts/1',user_id:actor,status:'active',revision:0,
      state:{variant:'501',open:[],last:[],card:{score:501}}}
  }
  await assert.rejects(arcadeThrows(rpc,actor,{game:'darts',op:'throw',id,requestId,seq:0,
    input:{x:0,y:-103,releaseMs:650,hit:{points:501}}}))
  assert.equal(writes,0)
})
