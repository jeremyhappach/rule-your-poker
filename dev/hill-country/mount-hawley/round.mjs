// Disposable unranked review. The server holds each card, including the
// turn clock and receipts. A browser can only send the standard meter taps.
import {create,apply,recover,view,uid} from '../../../server/hillCountry/game.mjs'
import {hawley} from '../../../server/hillCountry/import.mjs'

export function practiceNine(user){
  const sessions=new Map()
  return (body,now=Date.now())=>{
    const {id,op}=body
    if(!uid(id))throw Error('Bad round')
    let run=sessions.get(id)
    if(op==='preview'&&!run){
      const {tee,hole=1}=body
      if(!Number.isInteger(tee)||!Number.isInteger(hole))throw Error('Selection')
      run={tee,played:[],state:create(id,user,'arcade',hawley,tee,0,now,hole-1)}
      if(sessions.size>=64)sessions.delete(sessions.keys().next().value)
      sessions.set(id,run)
    }
    if(!run)throw Error('Start a new practice round')
    const s=run.state
    recover(s,now)
    if(op==='next'){
      if(s.phase==='complete'&&s.h.number<9&&body.hole===s.h.number){
        run.played.push(s.cards[0])
        run.state=create(id,user,'arcade',hawley,run.tee,0,now,s.h.number)
        run.state.receipts=s.receipts
      }else if(s.h.number!==body.hole+1)throw Error('Complete this hole first')
    }else if(op==='begin'||op==='finish'){
      const {hole,...intent}=body
      if(hole!==s.h.number)throw Error('Wrong hole')
      apply(s,user,intent,now)
    }else if(op!=='preview'&&op!=='read')throw Error('Practice only')
    const v=view(run.state,user)
    return {...v,now,prior:run.played.map(c=>c.score)}
  }
}
