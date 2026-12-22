import {throwPair} from '../../frolf/competition.mjs'
import {randomUUID as id} from 'node:crypto'
import {linksStep} from '../../../server/hillCountry/async.mjs'
import {bearing,clubs,dist,elevation,powerOnly,potential,recommend} from '../../../src/lib/hillCountry/rules.mjs'

// Ordinary legal meter inputs. Aim along long bends, then at the pin.
// A low-power first shot exercises a second, distinct line of play.
export function swing(h,c,short=false){
  if(h.rules==='ptown-frolf/1')return throwPair(h,c,short)
  const b=c.ball,k=recommend(h,b),putt=powerOnly(h,k)
  const target=h.scene.dogleg?h.scene.route.slice(1,-1).find(p=>p[1]>b.p[1]+105)??h.pin:h.pin
  const d=dist(b.p,target),aim=bearing(b.p,target)
  const carry=putt?d*3+.35:d+elevation(h,target)-elevation(h,b.p)
  const strength=short&&c.shots.length===0?.22:Math.max(.01,Math.min(1,carry/(clubs[k][1]+(putt?0:clubs[k][3]))*100/potential(b)))
  return [{type:'begin',club:k,aim,seq:c.shots.length,key:id()},
    {type:'finish',key:id(),powerTap:Math.round(h.meterMs*strength),...putt?{}:{accuracyTap:1.88*h.meterMs}}]
}
export function asyncHole(config,child,user,round,short=false){
  let now=1000
  const step=(b,intent)=>linksStep(b,config,child,user,intent,now,172800000,round)
  let board=step(null,{type:'start'})
  while(!board.card.done){
    if(board.card.shots.length>20)throw Error('Unfinished test hole '+board.h.number)
    const [begin,end]=swing(board.h,board.card,short)
    board=step(board,begin)
    now+=end.accuracyTap??end.powerTap
    board=step(board,{...end,attempt:begin.key})
    now=board.card.ready+1
  }
  return board
}
