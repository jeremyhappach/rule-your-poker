import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {arcadeThrows} from '../../server/arcade/throws.mjs'
import {dartsMatch} from '../../server/arcade/dartsMatch.mjs'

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
test('only a complete sight and one height can be locked, only in Bullseye',async()=>{
  const rpc=async()=>assert.fail('unexpected write')
  const cmd={game:'darts',op:'height',id,seq:0,requestId}
  const lock={x:10,y:-12,verticalMs:0}
  for(const input of [null,{}, {...lock,y:null},{...lock,x:190},{...lock,verticalMs:-1},
    {...lock,verticalMs:0.5},{...lock,horizontalMs:1},{...lock,score:5}]){
    await assert.rejects(arcadeThrows(rpc,actor,{...cmd,controls:2,input}),/Invalid throw/)
    await assert.rejects(dartsMatch(rpc,actor,{...cmd,mode:'async',input}),/Invalid throw/)
  }
  await assert.rejects(arcadeThrows(rpc,actor,{...cmd,controls:2,game:'bowling',input:lock}),/invalid_action/)
})

test('the active thrower alone can recover the sight and must use it to finish',async()=>{
  const heightLock={x:1,y:-1,verticalMs:0}
  const cmd={game:'darts',id,mode:'live'}
  const state={...cmd,rules:{version:'darts/2',variant:'501'},users:[actor,randomUUID()],
    turn:0,phase:'play',cards:[null,null],open:[],last:[],visit:1,review:false}
  const rpc=async(name,params)=>{
    assert.equal(name,'darts_step')
    assert.equal(params.p_op,'state')
    return {side:state.users.indexOf(params.p_actor),state,revision:1}
  }
  const send=input=>dartsMatch(rpc,actor,{...cmd,op:'throw',seq:1,requestId,input})
  const input={...heightLock,horizontalMs:470}
  await assert.rejects(send(input),/stale_action/)
  state.heightLock=heightLock
  assert.deepEqual((await dartsMatch(rpc,actor,{...cmd,op:'state'})).heightLock,heightLock)
  assert.equal((await dartsMatch(rpc,state.users[1],{...cmd,op:'state'})).heightLock,undefined)
  for(const change of [{x:-1},{y:1},{verticalMs:520},{points:50}]){
    await assert.rejects(send({...input,...change}),/stale_action/)
  }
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
  const start=await arcadeThrows(rpc,actor,{game:'bowling',op:'start',variant:'Ten-pin',requestId,controls:2})
  assert.equal(calls[0].p_state.ruleset,'bowling/2')
  assert.equal(start.version,'bowling/1') // existing run returned by the lock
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
  row={...row,ruleset:'bowling/3'}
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

test('only new controls can start a game and score archive requests never select play rules',async()=>{
  const calls=[]
  const rpc=async(name,args)=>{
    calls.push(args)
    if(args.p_op==='leaderboard')return {enabled:true,active:null,version:args.p_input.ruleset}
    return {id,game:'darts',user_id:actor,status:'active',revision:0,ruleset:args.p_state.ruleset,state:args.p_state}
  }
  const start={game:'darts',variant:'501',op:'start',requestId}
  await assert.rejects(arcadeThrows(rpc,actor,start),/stale_action/)
  await assert.rejects(arcadeThrows(rpc,actor,{...start,controls:2,previous:true}),/invalid_action/)
  assert.equal(calls.length,0)
  const board={game:'darts',variant:'501',op:'leaderboard',window:'30',controls:2}
  assert.equal((await arcadeThrows(rpc,actor,{...board,previous:true})).version,'darts/1')
  assert.equal((await arcadeThrows(rpc,actor,board)).version,'darts/2')
  assert.equal((await arcadeThrows(rpc,actor,{...start,controls:2})).version,'darts/2')
})

test('a saved run selects either the original release or the two locks, rejecting mixed inputs',async()=>{
  const old={x:0,y:0,releaseMs:650}
  const tuned={x:0,y:0,verticalMs:520,horizontalMs:470}
  for(const [version,valid,bad] of [['darts/1',old,tuned],['darts/2',tuned,old]]){
    let writes=0
    const row={id,game:'darts',ruleset:version,user_id:actor,status:'active',revision:0,
      state:{variant:'501',open:[],last:[],card:{score:501,opening:501,visit:1,thrown:0,darts:0}}}
    const rpc=async(name,args)=>{
      if(args.p_op==='state')return row
      writes++
      assert.equal(args.p_state.ruleset,version)
      return {...row,state:args.p_state,revision:1}
    }
    const command={game:'darts',op:'throw',id,requestId,seq:0,controls:2}
    await assert.rejects(arcadeThrows(rpc,actor,{...command,input:bad}))
    if(version==='darts/2')await assert.rejects(arcadeThrows(rpc,actor,{...command,controls:undefined,input:valid}),/stale_action/)
    assert.equal(writes,0)
    if(version==='darts/2'){
      await assert.rejects(arcadeThrows(rpc,actor,{...command,input:valid}),/stale_action/)
      row.state.heightLock={x:0,y:0,verticalMs:520}
      for(const change of [{x:1},{y:-1},{verticalMs:517},{hit:50}]){
        await assert.rejects(arcadeThrows(rpc,actor,{...command,input:{...valid,...change}}),/stale_action/)
      }
      assert.equal(writes,0)
    }
    const saved=await arcadeThrows(rpc,actor,{...command,input:valid})
    assert.equal(saved.card.score,451)
    assert.equal(writes,1)
  }
})
