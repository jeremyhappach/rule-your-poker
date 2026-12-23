// Exercise the real shell and service with isolated in-memory cards.
// mount-hawley-rollback.sql independently exercises the installed RPC.
import {randomUUID,randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
import {adminBrowser} from './admin-browser.mjs'
import {hillArcade} from '../../server/hillCountry/arcade.mjs'
import {MOUNT} from '../../src/lib/hillCountry/rounds.mjs'

const user=randomUUID(),member=randomUUID(),practiceKey=randomBytes(32)
let run,abandoned=0
async function rpc(name,p){
  assert.equal(name,'arcade_hill_country')
  const now=Date.now()
  if(p.p_action==='access')return {enabled:true,practice:p.p_actor===user}
  if(p.p_action==='lobby'){
    const games=p.p_actor===user&&run?.state.phase==='play'?[{
      id:run.state.id,phase:'play',revision:run.revision,name:run.state.h.course,hole:run.state.h.number
    }]:[]
    return {now,games,board:[]}
  }
  assert.equal(p.p_actor,user)
  if(p.p_action==='create')run={state:p.p_state,revision:0}
  assert.equal(p.p_run,run.state.id)
  if(['commit','abandon'].includes(p.p_action)){
    assert.equal(run.state.phase,'play')
    assert.equal(p.p_revision,run.revision)
    if(p.p_action==='abandon'){
      assert.equal(p.p_version,MOUNT)
      run.state.phase='abandoned'
      abandoned++
    }else run.state=p.p_state
    run.revision++
  }
  return structuredClone({...run,now})
}
await adminBrowser((body,actor)=>hillArcade(rpc,actor,body,practiceKey),user,member)
assert.equal(abandoned,2)
