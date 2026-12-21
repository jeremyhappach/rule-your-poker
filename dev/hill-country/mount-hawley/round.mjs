// Disposable unranked review. The server holds each card, including the
// turn clock and receipts. A browser can only send the standard meter taps.
import {create,apply,recover,view,uid} from '../../../server/hillCountry/game.mjs'
import {mount,hawley} from '../../../server/hillCountry/import.mjs'
import {order,configuration} from '../../../src/lib/hillCountry/rounds.mjs'

export function practiceNine(user){
  const sessions=new Map()
  return (body,now=Date.now())=>{
    const {id,op}=body
    if(!uid(id))throw Error('Bad round')
    let run=sessions.get(id)
    if(op==='preview'&&!run){
      const {tee,hole=1}=body
      if(!Number.isInteger(tee)||!Number.isInteger(hole))throw Error('Selection')
      const cfg=body.side?configuration(tee,body.rounds,body.side):null
      const route=cfg?order(cfg):[1,2,3,4,5,6,7,8,9]
      if(!route.includes(hole))throw Error('Hole outside this round')
      const course=cfg?mount:hawley
      run={tee,course,cfg,route,played:[],state:create(id,user,'arcade',course,tee,0,now,hole-1,cfg??undefined)}
      if(sessions.size>=64)sessions.delete(sessions.keys().next().value)
      sessions.set(id,run)
    }
    if(!run)throw Error('Start a new practice round')
    const s=run.state
    recover(s,now)
    if(op==='next'){
      const next=run.route[run.route.indexOf(s.h.number)+1]
      if(s.phase==='complete'&&next&&body.hole===s.h.number){
        run.played.push(s.cards[0])
        run.state=create(id,user,'arcade',run.course,run.tee,0,now,next-1,run.cfg??undefined)
        run.state.receipts=s.receipts
      }else if(run.route.indexOf(s.h.number)!==run.route.indexOf(body.hole)+1)throw Error('Complete this hole first')
    }else if(op==='begin'||op==='finish'){
      const {hole,...intent}=body
      if(hole!==s.h.number)throw Error('Wrong hole')
      apply(s,user,s.h.round?{...intent,hole}:intent,now)
    }else if(op!=='preview'&&op!=='read')throw Error('Practice only')
    const v=view(run.state,user)
    return {...v,now,prior:run.played.map(c=>c.score),previewStart:run.route.indexOf(v.h.number)-run.played.length}
  }
}
