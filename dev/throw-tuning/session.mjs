import {practiceStore} from '../throw-practice/store.mjs'
import * as bowling from '../../src/lib/bowling/precision.mjs'
import * as darts from '../../src/lib/darts/precision.mjs'

function requireValid(ok){
  if(!ok)throw Error('arcade:invalid_action')
}

// Adapt the existing isolated practice authority to the real Arcade screen.
// The server retains the grants. Each browser owns its own runs and bests.
export function session(){
  const games=new Map([bowling,darts].map(engine=>[
    engine.id,{engine,store:practiceStore(engine),runs:new Map(),starts:new Map()},
  ]))
  function request(cmd){
    const {op,game,id,variant,seq,requestId}=cmd
    requireValid(games.has(game))
    const {engine,store,runs,starts}=games.get(game)
    const active=[...runs.values()].find(r=>r.status==='active')
    const current=r=>({id:r.id,status:r.status,variant:r.variant,seq:r.seq})
    if(op==='leaderboard'){
      requireValid(engine.variants.includes(variant))
      const recent=runs.get(id)
      const scores=[...runs.values()].filter(r=>r.status==='completed' && r.variant===variant)
      const best=game==='bowling'?Math.max:Math.min
      return {enabled:true,active:active?current(active):null,
        result:recent?.variant===variant?recent.result:null,
        rows:scores.length?[{name:'You',rank:1,self:true,score:best(...scores.map(r=>r.result.score))}]:[]}
    }
    if(op==='start'){
      requireValid(engine.variants.includes(variant) && typeof requestId==='string')
      if(starts.has(requestId))return current(starts.get(requestId))
      if(active)return current(active)
      const {id,grant}=store.request({op:'new',mode:'solo',variant})
      const run={id,grant,variant,status:'active',seq:0}
      runs.set(id,run)
      starts.set(requestId,run)
      return current(run)
    }
    const run=runs.get(id)
    if(!run)throw Error('arcade:not_found')
    if(op==='abandon'){
      requireValid(run.seq===seq && run.status!=='completed')
      run.status='abandoned'
      return current(run)
    }
    requireValid(op==='state'||op==='throw'||(op==='height'&&game==='darts'))
    if(run.status==='abandoned')return current(run)
    const base={id,grant:run.grant}
    const throwing=op==='throw'
    const key=throwing?requestId.replaceAll('-',''):undefined
    if(op==='height'){
      const height=darts.lockHeight(cmd.input)
      if(requestId!==run.lockId){
        requireValid(!run.heightLock && seq===run.seq && run.status==='active')
        run.heightLock=height
        run.lockId=requestId
        run.seq++
      }
    }
    const twoStage=game==='darts'
    const repeated=throwing && key===run.lastKey
    if(throwing && twoStage && !repeated){
      requireValid(seq===run.seq)
      darts.lockedInput(run.heightLock,cmd.input)
    }
    // Practice stores deliveries only. A two-stage run also counts its height saves.
    const ordinal=twoStage?(seq-1)/2:seq
    const state=store.request(throwing?{...base,op,key,seq:ordinal,input:cmd.input}:{...base,op:'read'})
    if(throwing && !repeated){
      run.lastKey=key
      run.heightLock=undefined
    }
    run.seq=twoStage?state.seq*2+Number(!!run.heightLock):state.seq
    if(state.result&&!run.result){
      const score=game==='bowling'?state.card.total:state.card.darts
      const previous=[...runs.values()].filter(r=>r.result && r.variant===run.variant)
      const better=previous.some(r=>game==='bowling'?r.result.score>=score:r.result.score<=score)
      run.status='completed'
      run.result={id,score,card:state.card,record:{kind:!previous.length?'first':better?'complete':'broken'}}
    }
    const event=(state.open.length?state.open:state.last)?.at(-1)
    const compact=events=>events?.map(({frames,...shot})=>shot)??[]
    return {...current(run),heightLock:run.heightLock,version:state.version,result:state.result,card:state.card,
      open:compact(state.open),last:compact(state.last),
      delivery:throwing&&event?.key===key?{...event,key:requestId}:undefined}
  }
  return {request,close(){for(const g of games.values())g.store.close()}}
}
